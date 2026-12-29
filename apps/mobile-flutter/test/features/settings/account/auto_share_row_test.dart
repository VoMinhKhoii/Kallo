import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/data/auto_share_choice_providers.dart';
import 'package:kallo_mobile/features/settings/widgets/account/auto_share_row.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/form/kallo_switch.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../l10n_test_loader.dart';
import '../settings_test_support.dart';

class _SharingApi extends ApiClient {
  final writes = <Object?>[];
  var reads = 0;
  Completer<void>? writeGate;
  Completer<void>? readGate;
  Object? writeFailure;
  Object? readFailure;
  bool stored = true;

  @override
  Future<T> put<T>(String path, [Object? body]) async {
    expect(path, '/api/v1/profile/sharing');
    writes.add(body);
    await writeGate?.future;
    if (writeFailure != null) throw writeFailure!;
    stored = (body! as Map)['autoShareToCircle'] as bool;
    return {'autoShareToCircle': stored} as T;
  }

  @override
  Future<T> get<T>(String path) async {
    expect(path, '/api/v1/onboarding/profile');
    reads += 1;
    await readGate?.future;
    if (readFailure != null) throw readFailure!;
    return {'autoShareToCircle': stored} as T;
  }
}

final _account = StateProvider<String?>((ref) => 'viewer');

ApiError _unavailable() =>
    ApiError('SERVICE_UNAVAILABLE', 503, false, 'Service unavailable');

Future<ProviderContainer> _pump(
  WidgetTester tester,
  _SharingApi api, {
  bool? value = true,
  Locale locale = const Locale('en'),
}) async {
  await pumpSettingsPage(
    tester,
    Scaffold(body: Center(child: AutoShareRow(value: value))),
    locale: locale,
    overrides: [
      apiClientProvider.overrideWithValue(api),
      currentSessionProvider.overrideWith((ref) => null),
      signedInUserIdProvider.overrideWith((ref) => ref.watch(_account)),
      profileProvider.overrideWith(
        (ref) async => ProfileRow({'autoShareToCircle': value}),
      ),
    ],
  );
  return ProviderScope.containerOf(tester.element(find.byType(AutoShareRow)));
}

Finder get _switch => find.byType(KalloSwitch);

ListRow _row(WidgetTester tester) => tester.widget<ListRow>(
  find.descendant(
    of: find.byType(AutoShareRow),
    matching: find.byType(ListRow),
  ),
);

AdjacentRetry _retry(WidgetTester tester) =>
    tester.widget<AdjacentRetry>(find.byKey(AutoShareRow.checkAgainKey));

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets(
    'an unavailable setting is checked without suggesting it is off',
    (tester) async {
      final api = _SharingApi();
      const missing = ProfileRow({});
      expect(missing.autoShareToCircle, isNull);
      expect(
        const ProfileRow({'autoShareToCircle': 'off'}).autoShareToCircle,
        isNull,
      );
      await _pump(tester, api, value: missing.autoShareToCircle);
      expect(_switch, findsNothing);
      expect(_retry(tester).message, tr('settings.sharing.unknown'));

      await tester.tap(find.byKey(AutoShareRow.checkAgainKey));
      await tester.pumpAndSettle();
      expect(api.reads, 1);
      expect(api.writes, isEmpty);
      expect(tester.widget<KalloSwitch>(_switch).value, isTrue);
      expect(_row(tester).subline, isNull);
    },
  );

  testWidgets('holds the saved state with Turning off… while the write runs', (
    tester,
  ) async {
    final api = _SharingApi()..writeGate = Completer<void>();
    await _pump(tester, api);

    await tester.tap(_switch);
    await tester.pump();
    expect(_switch, findsNothing);
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(_row(tester).subline, tr('settings.sharing.turningOff'));
    expect(_row(tester).sublineColor, isNull);
    expect(api.writes, [
      {'autoShareToCircle': false},
    ]);

    api.writeGate!.complete();
    await tester.pumpAndSettle();
    expect(tester.widget<KalloSwitch>(_switch).value, isFalse);
    expect(_row(tester).subline, isNull);
    expect(api.reads, 0);
  });

  testWidgets('a failed write that left sharing on keeps the switch on', (
    tester,
  ) async {
    final api = _SharingApi()..writeFailure = _unavailable();
    final container = await _pump(tester, api);

    await tester.tap(_switch);
    await tester.pumpAndSettle();
    expect(api.writes, hasLength(1));
    expect(api.reads, 1);
    expect(container.read(autoShareChoiceProvider), isNull);
    expect(tester.widget<KalloSwitch>(_switch).value, isTrue);
    expect(_row(tester).subline, tr('settings.sharing.stillOn'));
    expect(_row(tester).sublineColor, KalloColors.danger);
    expect(find.text(tr('settings.sharing.error')), findsNothing);

    api.writeFailure = null;
    await tester.tap(_switch);
    await tester.pumpAndSettle();
    expect(api.writes, hasLength(2));
    expect(tester.widget<KalloSwitch>(_switch).value, isFalse);
    expect(_row(tester).subline, isNull);
  });

  testWidgets('a lost reply after the change landed shows off normally', (
    tester,
  ) async {
    final api = _SharingApi()..writeFailure = _unavailable();
    api.readGate = Completer<void>();
    final container = await _pump(tester, api);

    await tester.tap(_switch);
    await tester.pump();
    api.stored = false;
    await tester.pump();
    expect(_switch, findsNothing);
    expect(_row(tester).subline, tr('settings.sharing.turningOff'));

    api.readGate!.complete();
    await tester.pumpAndSettle();
    expect(tester.widget<KalloSwitch>(_switch).value, isFalse);
    expect(_row(tester).subline, isNull);
    expect(api.writes, hasLength(1));
    expect(container.read(autoShareChoiceProvider), isFalse);
  });

  testWidgets('an unreadable result is unknown until Check again reads it', (
    tester,
  ) async {
    final api =
        _SharingApi()
          ..writeFailure = _unavailable()
          ..readFailure = _unavailable();
    await _pump(tester, api);

    await tester.tap(_switch);
    await tester.pumpAndSettle();
    expect(_switch, findsNothing);
    expect(
      _retry(tester).message,
      'Couldn’t check this setting.\nNew meals may be shared.',
    );
    expect(find.text(tr('settings.sharing.checkAgain')), findsOneWidget);

    api
      ..readFailure = null
      ..readGate = Completer<void>();
    await tester.tap(find.byKey(AutoShareRow.checkAgainKey));
    await tester.pump();
    expect(_retry(tester).message, tr('settings.sharing.unknown'));
    expect(
      find.descendant(
        of: find.byKey(AutoShareRow.checkAgainKey),
        matching: find.byType(CupertinoActivityIndicator),
      ),
      findsOneWidget,
    );
    await tester.tap(find.byKey(AutoShareRow.checkAgainKey));
    await tester.pump();
    expect(api.reads, 2);

    api.readGate!.complete();
    await tester.pumpAndSettle();
    expect(api.writes, hasLength(1));
    expect(tester.widget<KalloSwitch>(_switch).value, isTrue);
    expect(_row(tester).subline, tr('settings.sharing.stillOn'));
  });

  testWidgets('turning on is just as truthful', (tester) async {
    final api =
        _SharingApi()
          ..stored = false
          ..writeGate = Completer<void>()
          ..writeFailure = _unavailable();
    await _pump(tester, api, value: false, locale: const Locale('vi'));

    await tester.tap(_switch);
    await tester.pump();
    expect(_row(tester).subline, 'Đang bật…');

    api.writeGate!.complete();
    await tester.pumpAndSettle();
    expect(tester.widget<KalloSwitch>(_switch).value, isFalse);
    expect(
      _row(tester).subline,
      'Chưa thể bật. Bữa ăn mới vẫn ở chế độ riêng tư.',
    );
  });

  testWidgets('a reply for a previous account is dropped', (tester) async {
    final api =
        _SharingApi()
          ..writeGate = Completer<void>()
          ..writeFailure = _unavailable();
    final container = await _pump(tester, api);

    await tester.tap(_switch);
    await tester.pump();
    container.read(_account.notifier).state = 'someone-else';
    await tester.pump();
    api.writeGate!.complete();
    await tester.pumpAndSettle();

    expect(api.reads, 0);
    expect(tester.widget<KalloSwitch>(_switch).value, isTrue);
    expect(_row(tester).subline, isNull);
  });
}
