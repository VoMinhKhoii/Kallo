import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/manual_log_providers.dart';
import 'package:kallo_mobile/features/nutrition/providers/food_candidates_provider.dart';
import 'package:kallo_mobile/models/nutrition/nutrition.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

class _CountingApi extends ApiClient {
  int gets = 0;
  int posts = 0;

  @override
  Future<T> get<T>(String path) async {
    gets += 1;
    return <String, dynamic>{'results': <dynamic>[]} as T;
  }

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    posts += 1;
    return <String, dynamic>{'nutrient': 'protein', 'foods': <dynamic>[]} as T;
  }
}

final _account = StateProvider<String?>((ref) => 'user-a');

(ProviderContainer, _CountingApi) _signedInAsUserA() {
  final api = _CountingApi();
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      signedInUserIdProvider.overrideWith((ref) => ref.watch(_account)),
    ],
  );
  addTearDown(container.dispose);
  return (container, api);
}

void main() {
  group('a cached food lookup belongs to the account that asked', () {
    test('recent foods are fetched again for the next account', () async {
      final (container, api) = _signedInAsUserA();
      final kept = container.listen(ingredientSearchProvider(''), (_, __) {});
      addTearDown(kept.close);
      await container.read(ingredientSearchProvider('').future);
      expect(api.gets, 1);

      container.read(_account.notifier).state = 'user-b';
      await container.read(ingredientSearchProvider('').future);

      expect(api.gets, 2);
    });

    test('the same account reuses its recent foods', () async {
      final (container, api) = _signedInAsUserA();
      final kept = container.listen(ingredientSearchProvider(''), (_, __) {});
      addTearDown(kept.close);
      await container.read(ingredientSearchProvider('').future);
      await container.read(ingredientSearchProvider('').future);

      expect(api.gets, 1);
    });

    test(
      'nutrient candidates are fetched again for the next account',
      () async {
        final (container, api) = _signedInAsUserA();
        const nutrient = NutritionNutrientKey.values;
        await container.read(foodCandidatesProvider(nutrient.first).future);
        expect(api.posts, 1);

        container.read(_account.notifier).state = 'user-b';
        await container.read(foodCandidatesProvider(nutrient.first).future);

        expect(api.posts, 2);
      },
    );
  });
}
