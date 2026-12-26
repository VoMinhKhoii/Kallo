import 'dart:async';
import 'dart:io';

import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'package:kallo_mobile/features/settings/screens/account_section.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';

import '../../../l10n_test_loader.dart';
import '../settings_test_support.dart';

class _OfflineAuthController extends AuthController {
  _OfflineAuthController()
    : super(GoTrueClient(url: 'http://localhost', autoRefreshToken: false));

  var identityCalls = 0;
  Completer<void>? gate;

  @override
  Future<List<UserIdentity>> getUserIdentities() async {
    identityCalls += 1;
    await gate?.future;
    throw StateError('offline');
  }
}

class _ExportClient extends ApiClient {
  _ExportClient(this.reply);

  final Future<void> reply;

  @override
  Future<Map<String, dynamic>> exportMyData() async {
    await reply;
    return {'formatVersion': 1};
  }
}

Session _sessionOf(String userId) => Session(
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
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets('a failed sign-in methods read keeps the key icon and retries', (
    tester,
  ) async {
    final auth = _OfflineAuthController();
    await pumpSettingsPage(
      tester,
      const Scaffold(body: SingleChildScrollView(child: AccountSection())),
      locale: const Locale('en'),
      overrides: [
        authControllerProvider.overrideWithValue(auth),
        signedInUserIdProvider.overrideWithValue('viewer'),
      ],
    );

    final label = find.textContaining('Couldn’t load sign-in methods.');
    expect(label, findsOneWidget);
    final row = find.ancestor(of: label, matching: find.byType(ListRow));
    expect(tester.widget<ListRow>(row).icon, LucideIcons.keyRound300);

    auth.gate = Completer<void>();
    await tester.tap(find.text('Try again'));
    await tester.pump();
    expect(label, findsOneWidget);
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(find.text('Export my data'), findsOneWidget);
    await tester.tap(find.byType(AdjacentRetry));
    await tester.pump();
    expect(auth.identityCalls, 2);

    auth.gate!.complete();
    await tester.pumpAndSettle();
    expect(find.text('Try again'), findsOneWidget);
    expect(auth.identityCalls, 2);
    expect(tester.widget<ListRow>(row).icon, LucideIcons.keyRound300);
  });

  group('the data export', () {
    late Completer<void> reply;
    late List<MethodCall> shared;
    late String? signedIn;
    late Directory folder;

    setUp(() {
      reply = Completer<void>();
      shared = [];
      signedIn = 'viewer';
      folder = Directory.systemTemp.createTempSync('kallo-export');
      final messenger =
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
      const paths = MethodChannel('plugins.flutter.io/path_provider');
      const share = MethodChannel('dev.fluttercommunity.plus/share');
      messenger.setMockMethodCallHandler(paths, (_) async => folder.path);
      messenger.setMockMethodCallHandler(share, (call) async {
        shared.add(call);
        return '';
      });
      addTearDown(() {
        messenger.setMockMethodCallHandler(paths, null);
        messenger.setMockMethodCallHandler(share, null);
        folder.deleteSync(recursive: true);
      });
    });

    final row = find.ancestor(
      of: find.text('Export my data'),
      matching: find.byType(ListRow),
    );

    Future<void> tapExport(WidgetTester tester, {double above = 0}) async {
      await pumpSettingsPage(
        tester,
        Scaffold(
          body: SingleChildScrollView(
            child: Padding(
              padding: EdgeInsets.only(top: above),
              child: const AccountSection(),
            ),
          ),
        ),
        locale: const Locale('en'),
        overrides: [
          authControllerProvider.overrideWithValue(_OfflineAuthController()),
          signedInUserIdProvider.overrideWithValue('viewer'),
          currentSessionReaderProvider.overrideWithValue(
            () => signedIn == null ? null : _sessionOf(signedIn!),
          ),
          apiClientProvider.overrideWithValue(_ExportClient(reply.future)),
        ],
      );
      await tester.tapAt(tester.getRect(row).topCenter + const Offset(0, 10));
      await tester.pump();
    }

    Future<void> answer(WidgetTester tester) async {
      reply.complete();
      for (var i = 0; i < 10; i++) {
        await tester.pump();
        await tester.runAsync(
          () => Future<void>.delayed(const Duration(milliseconds: 10)),
        );
      }
      await tester.pumpAndSettle();
    }

    Rect sentOrigin() {
      final sent = shared.single.arguments as Map<Object?, Object?>;
      return Rect.fromLTWH(
        sent['originX']! as double,
        sent['originY']! as double,
        sent['originWidth']! as double,
        sent['originHeight']! as double,
      );
    }

    testWidgets('anchors system sharing to its row', (tester) async {
      await tapExport(tester);
      await answer(tester);
      expect(sentOrigin(), tester.getRect(row));
    });

    testWidgets('keeps the anchor inside the window', (tester) async {
      await tapExport(tester, above: 730);
      await answer(tester);
      final visible = tester.getRect(row);
      expect(visible.bottom, greaterThan(844));
      expect(
        sentOrigin(),
        Rect.fromLTRB(visible.left, visible.top, visible.right, 844),
      );
    });

    testWidgets('anchors to the window when a rotation hides the row', (
      tester,
    ) async {
      await tapExport(tester, above: 730);
      tester.view.physicalSize = const Size(844, 390);
      await tester.pump();
      await answer(tester);
      expect(sentOrigin(), const Rect.fromLTWH(0, 0, 844, 390));
    });

    testWidgets('still shares after the row scrolls out of the list', (
      tester,
    ) async {
      await tapExport(tester);
      final tapped = tester.getRect(row);
      await tester.pumpWidget(const SizedBox());
      await answer(tester);
      expect(sentOrigin(), tapped);
    });

    for (final next in [null, 'someone-else']) {
      testWidgets('shares nothing once $next is signed in', (tester) async {
        await tapExport(tester);
        signedIn = next;
        await answer(tester);
        expect(shared, isEmpty);
        expect(folder.listSync(), isEmpty);
      });
    }
  });
}
