import 'dart:async';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/shared/regional/regional.dart';
import 'package:kallo_mobile/shell/regional/regional_country_scope.dart';
import 'package:kallo_mobile/shell/regional/regional_country_store.dart';

class _Store extends RegionalCountryStore {
  final saved = <String?>[];

  @override
  Future<void> save(String? country) async => saved.add(country);
}

void main() {
  final day = DateTime(2026, 12, 9);

  Future<_Store> pump(
    WidgetTester tester, {
    required String? userId,
    required Future<ProfileRow?> profile,
    String? saved,
  }) async {
    final store = _Store();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          signedInUserIdProvider.overrideWithValue(userId),
          profileProvider.overrideWith((ref) => profile),
          savedCountryProvider.overrideWithValue(saved),
          regionalCountryStoreProvider.overrideWithValue(store),
        ],
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: RegionalCountryScope(
            child: Builder(
              builder: (context) => Text(context.regional.shortDay(day)),
            ),
          ),
        ),
      ),
    );
    return store;
  }

  testWidgets('the saved country holds until the profile arrives', (
    tester,
  ) async {
    final profile = Completer<ProfileRow?>();
    final store = await pump(
      tester,
      userId: 'u1',
      profile: profile.future,
      saved: 'United Kingdom',
    );
    expect(find.text('9 Dec'), findsOneWidget);

    profile.complete(
      ProfileRow.fromJson({'countryOfResidence': 'United States'}),
    );
    await tester.pumpAndSettle();
    expect(find.text('Dec 9'), findsOneWidget);
    expect(store.saved, ['United States']);
  });

  testWidgets('signed out ignores the last account and forgets it', (
    tester,
  ) async {
    final store = await pump(
      tester,
      userId: null,
      profile: Future.value(),
      saved: 'United Kingdom',
    );
    expect(find.text('Dec 9'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(store.saved, [null]);
  });

  test('the store keeps one country and clears it', () async {
    final dir = await Directory.systemTemp.createTemp('regional');
    addTearDown(() => dir.delete(recursive: true));
    final store = RegionalCountryStore(directory: () async => dir);

    expect(await store.load(), isNull);
    await store.save('Vietnam');
    expect(await store.load(), 'Vietnam');
    await store.save(null);
    expect(await store.load(), isNull);
  });
}
