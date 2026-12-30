require "minitest/autorun"
require "yaml"
require "open3"
require "tempfile"
require_relative "../../ios/fastlane/testflight_target"

class TestFlightTargetTest < Minitest::Test
  WORKFLOW = YAML.safe_load(File.read(ARGV.shift))
  BETA = "com.khoivo.nham.beta"
  STORE = "com.khoivo.nham"

  def test_manual_dispatch_defaults_to_beta_before_secrets
    trigger = WORKFLOW["on"] || WORKFLOW[true]
    profile = trigger.fetch("workflow_dispatch").fetch("inputs").fetch("profile")
    assert_equal "kallo_beta", profile["default"]
    assert_equal %w[kallo_beta app_store_release], profile["options"]
    job = WORKFLOW.fetch("jobs").fetch("beta")
    assert_equal '${{ inputs.profile }}', job["env"]["KALLO_BUILD_PROFILE"]
    refute job["env"].key?("ASC_APP_IDENTIFIER")
    steps = job.fetch("steps")
    check = steps.index { |s| s["run"] == "ruby fastlane/testflight_target.rb" }
    assert_operator check, :<, steps.index { |s| s.to_s.include?("secrets.") }
  end

  def test_dispatch_exports_only_the_selected_bundle
    beta = File.file?("ios/Flutter/Beta.xcconfig")
    ref = beta ? "build/ios-kallo-beta" : "main"
    Tempfile.create("github-env") do |file|
      env = { "GITHUB_ENV" => file.path, "GITHUB_REF_NAME" => ref }
      [nil, "unknown", "kallo_beta", "app_store_release"].each do |profile|
        file.truncate(0)
        env["KALLO_BUILD_PROFILE"] = profile
        _, error, status = Open3.capture3(env, RbConfig.ruby, "ios/fastlane/testflight_target.rb")
        if profile == (beta ? "kallo_beta" : "app_store_release")
          assert status.success?, error
          assert_equal "ASC_APP_IDENTIFIER=#{beta ? BETA : STORE}\n", File.read(file.path)
        else
          refute status.success?
          assert_empty File.read(file.path)
        end
      end
    end
  end

  def test_no_fallback_to_the_store_app
    [nil, "", "beta", "unknown"].each do |profile|
      assert_raises(ArgumentError) { TestFlightTarget.new(profile) }
    end
    assert_raises(ArgumentError) { TestFlightTarget.new("kallo_beta", beta_config: false) }
    assert_raises(ArgumentError) do
      TestFlightTarget.new("app_store_release", ref: "build/ios-kallo-beta", beta_config: false)
    end
  end

  def test_release_settings_left_in_a_beta_checkout_cannot_select_regular_kallo
    [nil, "other-branch"].each do |ref|
      assert_raises(ArgumentError) do
        TestFlightTarget.new("app_store_release", ref: ref, beta_config: true)
      end
    end
  end

  def test_only_a_matching_bundle_can_pass
    { "kallo_beta" => BETA, "app_store_release" => STORE }.each do |profile, id|
      target = TestFlightTarget.new(profile, ref: "feature", beta_config: id == BETA)
      assert_equal id, target.bundle_id
      target.verify!(id, "bundle")
      [nil, "", BETA, STORE].reject { |value| value == id }.each do |other|
        assert_raises(ArgumentError) { target.verify!(other, "bundle") }
      end
    end
  end

  def test_all_local_lanes_check_the_destination_before_requesting_credentials
    probe = <<~'RUBY'
      def default_platform(*) end
      def desc(*) end
      def platform(*) yield end
      def lane(name, &block) define_singleton_method(name, &block) end
      def app_store_connect_api_key(*) throw :credentials, "credentials" end

      load "ios/fastlane/Fastfile"
      %i[validate signing beta].each do |name|
        puts catch(:credentials) { send(name) }
      rescue ArgumentError => e
        raise unless e.message.match?(/KALLO_BUILD_PROFILE|ASC_APP_IDENTIFIER/)
        puts "blocked"
      end
    RUBY
    beta = File.file?("ios/Flutter/Beta.xcconfig")
    profile = beta ? "kallo_beta" : "app_store_release"
    id = beta ? BETA : STORE
    cases = [[nil, nil], [nil, id], [profile, nil], [profile, beta ? STORE : BETA], [profile, id]]
    cases.each do |name, bundle|
      env = { "KALLO_BUILD_PROFILE" => name, "ASC_APP_IDENTIFIER" => bundle,
              "GITHUB_REF_NAME" => nil, "GITHUB_ENV" => nil, "KALLO_API_BASE_URL" => "https://kallo.fit" }
      output, error, status = Open3.capture3(env, RbConfig.ruby, "-e", probe)
      assert status.success?, error
      expected = [name, bundle] == [profile, id] ? "credentials" : "blocked"
      assert_equal [expected] * 3, output.lines.map(&:chomp), "profile=#{name}, bundle=#{bundle}"
    end
  end

  def test_lane_checks_the_selected_bundle_and_the_exported_ipa
    fastfile = File.read("ios/fastlane/Fastfile")
    lane = fastfile.split("lane :beta do").fetch(1)
    steps = [
      'destination = testflight_destination',
      'get_ipa_info_plist_value(ipa: ipa, key: "CFBundleIdentifier")',
      'destination.verify!(identifier, "IPA CFBundleIdentifier")',
      'upload_to_testflight(',
      'ipa: ipa,',
      'skip_submission: true',
    ]
    steps.each do |step|
      _, found, lane = lane.partition(step)
      refute_empty found, "Expected #{step} in the upload lane"
    end
  end
end
