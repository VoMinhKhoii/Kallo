import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';
import 'package:kallo_mobile/services/billing/feature_lock.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

class _PlanApi extends Fake implements ApiClient {
  _PlanApi(this.plan);

  final Map<String, dynamic> plan;

  @override
  Future<T> get<T>(String path) async => plan as T;
}

void main() {
  for (final (name, plan, locked) in [
    ('free', {'tier': 'free', 'purchasesEnabled': true}, true),
    (
      'complimentary',
      {'tier': 'premium', 'complimentary': true, 'purchasesEnabled': true},
      true,
    ),
    ('paid', {'tier': 'premium', 'purchasesEnabled': true}, false),
    ('free, store closed', {'tier': 'free', 'purchasesEnabled': false}, false),
  ]) {
    test('the microphone leads to the paywall for $name: $locked', () async {
      final container = ProviderContainer(
        overrides: [
          entitlementsUserIdProvider.overrideWithValue('sample'),
          apiClientProvider.overrideWithValue(_PlanApi(plan)),
        ],
      );
      addTearDown(container.dispose);
      final value = container.listen(voicePaywallProvider, (_, _) {});
      expect(value.read(), isFalse);
      await container.read(entitlementsProvider('sample').future);
      await container.pump();
      expect(value.read(), locked);
    });
  }
}
