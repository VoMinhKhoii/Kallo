import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/settings/screens/identity_section.dart';
import 'package:kallo_mobile/features/settings/widgets/profile/identity_load_error.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/feedback/skeleton.dart';
import 'package:kallo_mobile/shared/widgets/form/save_dock.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_primitives.dart';

import '../circle/circle_feed_test_support.dart';
import '../onboarding/onboarding_test_support.dart';
import 'settings_test_support.dart';

const _me = CircleProfile(
  userId: testUserId,
  handle: 'minhkhoi',
  displayName: 'Minh Khôi',
  hasCustomAvatar: true,
);

const _profileJson = <String, dynamic>{
  'userId': testUserId,
  'handle': 'minhkhoi',
  'displayName': 'Minh Khôi',
};

class _GatedApi extends ApiClient {
  final deleteGate = Completer<void>();
  final postGate = Completer<void>();
  int deleteCalls = 0;
  int postCalls = 0;

  @override
  Future<T> delete<T>(String path, [Object? body]) async {
    deleteCalls += 1;
    await deleteGate.future;
    return {'profile': _profileJson} as T;
  }

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    postCalls += 1;
    await postGate.future;
    return {'profile': _profileJson} as T;
  }
}

Future<_GatedApi> _open(WidgetTester tester) async {
  final api = _GatedApi();
  await pumpSettingsPage(
    tester,
    const IdentityScreen(),
    overrides: [
      myCircleProfileProvider.overrideWith((ref) async => _me),
      apiClientProvider.overrideWithValue(api),
      signedInUserIdProvider.overrideWithValue(testUserId),
    ],
  );
  return api;
}

final _account = StateProvider<String?>((ref) => testUserId);

Map<String, dynamic> _profileFor(String userId, [String name = 'Minh Khôi']) =>
    {
      'profile': {'userId': userId, 'handle': 'minhkhoi', 'displayName': name},
    };

ApiError _unavailable() =>
    ApiError('SERVICE_UNAVAILABLE', 503, false, 'Service unavailable');

Future<ProviderContainer> _openLive(
  WidgetTester tester,
  FakeApiClient api,
) async {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await pumpSettingsPage(
    tester,
    const IdentityScreen(),
    overrides: [
      apiClientProvider.overrideWithValue(api),
      signedInUserIdProvider.overrideWith((ref) => ref.watch(_account)),
    ],
  );
  return ProviderScope.containerOf(tester.element(find.byType(IdentityScreen)));
}

int _profileReads(FakeApiClient api) =>
    api.requests.where((r) => r.path == '/api/v1/groups/profile').length;

Finder get _retry => find.descendant(
  of: find.byType(IdentityLoadError),
  matching: find.byType(KalloButton),
);

KalloButton _retryButton(WidgetTester tester) =>
    tester.widget<KalloButton>(_retry);

KalloButton _saveName(WidgetTester tester) => tester.widget<KalloButton>(
  find.descendant(
    of: find.byType(SaveDock),
    matching: find.byType(KalloButton),
  ),
);

CupertinoButton _editPhoto(WidgetTester tester) =>
    tester.widget<CupertinoButton>(
      find.ancestor(
        of: find.text(tr('settings.identity.avatarEdit')),
        matching: find.byType(CupertinoButton),
      ),
    );

Finder get _photoProgress => find.byKey(IdentityScreen.photoProgressKey);

void main() {
  setUpAll(() => initOnboardingTest(fonts: false));

  testWidgets('removing a photo spins the photo control, not Save name', (
    tester,
  ) async {
    final api = await _open(tester);
    await tester.enterText(find.byType(EditableText), 'Minh Anh');
    await tester.pumpAndSettle();
    expect(_saveName(tester).loading, isFalse);
    expect(_saveName(tester).disabled, isFalse);

    await tester.tap(find.text(tr('settings.identity.avatarEdit')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(tr('settings.identity.avatarRemove')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(api.deleteCalls, 1);
    expect(_photoProgress, findsOneWidget);
    expect(_editPhoto(tester).onPressed, isNull);
    expect(_saveName(tester).loading, isFalse);
    expect(_saveName(tester).disabled, isTrue);

    await tester.tap(
      find.descendant(
        of: find.byType(SaveDock),
        matching: find.byType(KalloButton),
      ),
    );
    await tester.pump();
    expect(api.postCalls, 0);

    api.deleteGate.complete();
    await tester.pumpAndSettle();

    expect(_photoProgress, findsNothing);
    expect(_editPhoto(tester).onPressed, isNotNull);
    expect(_saveName(tester).disabled, isFalse);
  });

  testWidgets('saving a name spins Save name and locks the photo control', (
    tester,
  ) async {
    final api = await _open(tester);
    await tester.enterText(find.byType(EditableText), 'Minh Anh');
    await tester.pumpAndSettle();

    await tester.tap(
      find.descendant(
        of: find.byType(SaveDock),
        matching: find.byType(KalloButton),
      ),
    );
    await tester.pump();

    expect(api.postCalls, 1);
    expect(_saveName(tester).loading, isTrue);
    expect(_photoProgress, findsNothing);
    expect(_editPhoto(tester).onPressed, isNull);

    api.postGate.complete();
    await tester.pumpAndSettle();

    expect(_editPhoto(tester).onPressed, isNotNull);
    expect(api.deleteCalls, 0);
  });

  testWidgets('a failed profile read offers one retry of the profile alone', (
    tester,
  ) async {
    Completer<void>? gate;
    var fail = true;
    final api = FakeApiClient((request) async {
      if (gate != null) await gate.future;
      if (fail) throw _unavailable();
      return _profileFor(testUserId);
    });
    await _openLive(tester, api);

    expect(find.text(tr('settings.identity.loadError')), findsOneWidget);
    expect(find.byType(SkeletonPulse), findsNothing);
    expect(find.byType(EditableText), findsNothing);
    expect(_retryButton(tester).variant, KalloButtonVariant.cta);
    expect(_retryButton(tester).loading, isFalse);
    expect(_profileReads(api), 1);

    gate = Completer<void>();
    fail = false;
    await tester.tap(find.text(tr('common.retry')));
    await tester.pump();
    expect(_retryButton(tester).loading, isTrue);
    await tester.tap(_retry);
    await tester.pump();
    expect(_profileReads(api), 2);

    gate.complete();
    await tester.pumpAndSettle();
    expect(find.text(tr('settings.identity.loadError')), findsNothing);
    expect(find.text('Minh Khôi'), findsOneWidget);
    expect(api.requests.map((r) => r.path).toSet(), {'/api/v1/groups/profile'});
  });

  testWidgets('a transient refresh failure keeps the loaded editor', (
    tester,
  ) async {
    Object? failure;
    final api = FakeApiClient((request) async {
      if (failure != null) throw failure;
      return _profileFor(testUserId);
    });
    final container = await _openLive(tester, api);
    expect(find.text('Minh Khôi'), findsOneWidget);

    failure = _unavailable();
    container.invalidate(myCircleProfileProvider);
    await tester.pumpAndSettle();
    expect(find.text('Minh Khôi'), findsOneWidget);
    expect(find.text(tr('settings.identity.loadError')), findsNothing);

    failure = ApiError('NOT_AUTHENTICATED', 401, false, 'Signed out');
    container.invalidate(myCircleProfileProvider);
    await tester.pumpAndSettle();
    expect(find.text('Minh Khôi'), findsNothing);
    expect(find.text(tr('settings.identity.loadError')), findsOneWidget);
  });

  testWidgets('another account never sees the previous profile', (
    tester,
  ) async {
    var fail = false;
    final api = FakeApiClient((request) async {
      if (fail) throw _unavailable();
      return _profileFor(testUserId);
    });
    final container = await _openLive(tester, api);
    expect(find.text('Minh Khôi'), findsOneWidget);

    fail = true;
    container.read(_account.notifier).state = 'someone-else';
    await tester.pumpAndSettle();
    expect(find.text('Minh Khôi'), findsNothing);
    expect(find.text(tr('settings.identity.loadError')), findsOneWidget);
  });

  testWidgets('a failed name save keeps the edit and says so under it', (
    tester,
  ) async {
    var nameFails = true;
    final api = FakeApiClient((request) async {
      if (request.path == '/api/v1/groups/profile/name') {
        if (nameFails) throw _unavailable();
        return _profileFor(testUserId, 'Minh Anh');
      }
      return _profileFor(testUserId);
    });
    await _openLive(tester, api);

    await tester.enterText(find.byType(EditableText), 'Minh Anh');
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(SaveDock),
        matching: find.byType(KalloButton),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Minh Anh'), findsOneWidget);
    expect(find.text(tr('settings.identity.nameSaveFailed')), findsOneWidget);
    expect(find.text(tr('settings.identity.nameError')), findsNothing);
    expect(find.text(tr('settings.identity.linkWarning')), findsOneWidget);
    final errorTop =
        tester.getTopLeft(find.text(tr('settings.identity.nameSaveFailed'))).dy;
    expect(
      errorTop,
      greaterThan(tester.getBottomLeft(find.byType(EditableText)).dy),
    );
    expect(
      errorTop,
      lessThan(
        tester.getTopLeft(find.text(tr('settings.identity.linkWarning'))).dy,
      ),
    );

    await tester.enterText(find.byType(EditableText), 'Minh Anh ');
    await tester.pump();
    expect(find.text(tr('settings.identity.nameSaveFailed')), findsNothing);

    nameFails = false;
    await tester.tap(
      find.descendant(
        of: find.byType(SaveDock),
        matching: find.byType(KalloButton),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(tr('settings.identity.nameSaveFailed')), findsNothing);
    expect(
      api.requests.where((r) => r.path == '/api/v1/groups/profile/name'),
      hasLength(2),
    );
  });

  testWidgets('a late failure never flags newer text', (tester) async {
    final gate = Completer<void>();
    final api = FakeApiClient((request) async {
      if (request.path == '/api/v1/groups/profile/name') {
        await gate.future;
        throw _unavailable();
      }
      return _profileFor(testUserId);
    });
    await _openLive(tester, api);

    await tester.enterText(find.byType(EditableText), 'Minh Anh');
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(SaveDock),
        matching: find.byType(KalloButton),
      ),
    );
    await tester.pump();
    await tester.enterText(find.byType(EditableText), 'Minh Ánh');
    await tester.pump();

    gate.complete();
    await tester.pumpAndSettle();
    expect(find.text('Minh Ánh'), findsOneWidget);
    expect(find.text(tr('settings.identity.nameSaveFailed')), findsNothing);
  });
}
