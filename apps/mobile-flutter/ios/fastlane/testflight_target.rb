class TestFlightTarget
  BETA_CONFIG = File.expand_path("../Flutter/Beta.xcconfig", __dir__)

  attr_reader :bundle_id

  def initialize(profile, ref: ENV["GITHUB_REF_NAME"], beta_config: File.file?(BETA_CONFIG))
    @profile = profile
    case profile
    when "kallo_beta"
      unless beta_config
        raise ArgumentError, "Kallo Beta needs Beta.xcconfig. Use build/ios-kallo-beta with profile=kallo_beta."
      end
      @bundle_id = "com.khoivo.nham.beta"
    when "app_store_release"
      if beta_config || ref == "build/ios-kallo-beta"
        raise ArgumentError, "A Kallo Beta checkout only ships Kallo Beta. Choose profile=kallo_beta."
      end
      @bundle_id = "com.khoivo.nham"
    else
      raise ArgumentError, "Set KALLO_BUILD_PROFILE to kallo_beta for testing or app_store_release for an approved Kallo release candidate."
    end
  end

  def verify!(identifier, source)
    return if identifier == bundle_id

    raise ArgumentError, "#{source} must be #{bundle_id} for #{@profile}, got #{identifier.inspect}."
  end
end

if $PROGRAM_NAME == __FILE__
  profile = ENV["KALLO_BUILD_PROFILE"]
  target = TestFlightTarget.new(profile)
  File.open(ENV.fetch("GITHUB_ENV"), "a") { |file| file.puts "ASC_APP_IDENTIFIER=#{target.bundle_id}" }
  puts "TestFlight target #{profile} (#{target.bundle_id})"
end
