import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/nutrition/providers/food_candidates_provider.dart';
import 'package:kallo_mobile/models/nutrition/nutrition.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

class _CountingApi extends ApiClient {
  int posts = 0;

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    posts += 1;
    return <String, dynamic>{'nutrient': 'protein', 'foods': <dynamic>[]} as T;
  }
}

final _account = StateProvider<String?>((ref) => 'user-a');

void main() {
  test('nutrient candidates are fetched again for the next account', () async {
    final api = _CountingApi();
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        signedInUserIdProvider.overrideWith((ref) => ref.watch(_account)),
      ],
    );
    addTearDown(container.dispose);
    final nutrient = NutritionNutrientKey.values.first;
    await container.read(foodCandidatesProvider(nutrient).future);
    expect(api.posts, 1);

    container.read(_account.notifier).state = 'user-b';
    await container.read(foodCandidatesProvider(nutrient).future);

    expect(api.posts, 2);
  });
}
