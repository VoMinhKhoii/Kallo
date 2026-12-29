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
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

class _Store extends RegionalCountryStore {
  final saved = <AccountCountry?>[];

  @override
  Future<void> save(AccountCountry? country) async => saved.add(country);
}

Session _session(String userId) => Session(
  accessToken: 'token',
  tokenType: 'bearer',
  user: User(
    id: userId,
    appMetadata: const {},
    userMetadata: const {},
    aud: 'authenticated',
    createdAt: '2026-01-01T00:00:00Z',
  ),
);

void main() {
  final day = DateTime(2026, 12, 9);
  const british = (userId: 'a', country: 'United Kingdom', weekStartsOn: null);

  late StreamController<Session?> sessions;
  late Map<String, Completer<ProfileRow?>> profiles;
  late _Store store;

  Future<void> pump(WidgetTester tester, {AccountCountry? saved}) {
    sessions = StreamController();
    profiles = {'a': Completer(), 'b': Completer()};
    store = _Store();
    return tester.pumpWidget(
      ProviderScope(
        overrides: [
          sessionProvider.overrideWith((ref) => sessions.stream),
          profileProvider.overrideWith((ref) {
            final userId = ref.watch(signedInUserIdProvider);
            return userId == null ? null : profiles[userId]!.future;
          }),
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
  }

  Future<void> signIn(WidgetTester tester, String? userId) async {
    sessions.add(userId == null ? null : _session(userId));
    await tester.pump();
    await tester.pump();
  }

  void finish(String userId, String country) =>
      profiles[userId]!.complete(ProfileRow({'countryOfResidence': country}));

  testWidgets('the saved country holds while the profile loads', (
    tester,
  ) async {
    await pump(tester, saved: british);
    await signIn(tester, 'a');
    expect(find.text('9 Dec'), findsOneWidget);

    finish('a', 'United States');
    await tester.pumpAndSettle();
    expect(find.text('Dec 9'), findsOneWidget);
    expect(store.saved, [
      (userId: 'a', country: 'United States', weekStartsOn: null),
    ]);
  });

  testWidgets('the saved country holds when the profile cannot load', (
    tester,
  ) async {
    await pump(tester, saved: british);
    await signIn(tester, 'a');
    profiles['a']!.completeError(Exception('offline'));
    await tester.pumpAndSettle();
    expect(find.text('9 Dec'), findsOneWidget);
    expect(store.saved, isEmpty);
  });

  testWidgets('another account never reads the saved country', (tester) async {
    await pump(tester, saved: british);
    await signIn(tester, 'b');
    expect(find.text('Dec 9'), findsOneWidget);
  });

  testWidgets('signing out forgets the country', (tester) async {
    await pump(tester);
    await signIn(tester, 'a');
    finish('a', 'United Kingdom');
    await tester.pumpAndSettle();
    expect(find.text('9 Dec'), findsOneWidget);

    await signIn(tester, null);
    await tester.pumpAndSettle();
    expect(find.text('Dec 9'), findsOneWidget);
    expect(store.saved.last, isNull);
  });

  test('the store keeps one country and clears it', () async {
    final dir = await Directory.systemTemp.createTemp('regional');
    addTearDown(() => dir.delete(recursive: true));
    final store = RegionalCountryStore(directory: () async => dir);

    expect(await store.load(), isNull);
    await store.save(british);
    expect(await store.load(), british);
    await store.save(null);
    expect(await store.load(), isNull);
  });
}
