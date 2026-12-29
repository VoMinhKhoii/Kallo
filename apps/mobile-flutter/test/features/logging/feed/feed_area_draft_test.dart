import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/data/logging_ui_state.dart';
import 'package:kallo_mobile/features/logging/data/stream_analysis_controller.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/action_button.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input.dart';
import 'package:kallo_mobile/features/logging/widgets/feed/feed_area.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/models/http/stream_analyze_input.dart';
import 'package:kallo_mobile/models/logging/relog.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';

/// Switching accounts with the Log screen MOUNTED must not tear a live
/// controller out from under it.
///
/// The composer's [MentionTextEditingController] used to live in a provider
/// that watched the signed-in user. FeedArea captured it once into a
/// `late final` and handed it to the relog picker, the analysis run, the
/// submitter and MealInput's TextField — so an A→B switch (userId stays
/// non-null, LoggingScreen stays mounted) disposed it under all of them, and
/// `MealInput.dispose()`'s `removeListener` threw on a dead controller.
class _FakeApi extends ApiClient {
  final sent = <StreamAnalyzeInput>[];
  final streams = <StreamController<StreamEvent>>[];

  @override
  Stream<StreamEvent> analyzeMeal(StreamAnalyzeInput input) {
    sent.add(input);
    streams.add(StreamController<StreamEvent>.broadcast());
    return streams.last.stream;
  }

  @override
  Future<T> get<T>(String path) async =>
      <String, dynamic>{
            'persistedMeals': <dynamic>[],
            'pendingConfirmations': <dynamic>[],
          }
          as T;
}

const _profile = LoggingProfile(
  userId: 'user-a',
  calorieTarget: 2000,
  proteinTargetG: 150,
  carbsTargetG: 250,
  fatTargetG: 65,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpL10nBinding();
  setUpAll(loadAppFonts);

  /// The Log screen, on one app-lifetime container, with [body] as the route.
  Widget app(ProviderContainer container, Widget body) =>
      UncontrolledProviderScope(
        container: container,
        child: EasyLocalization(
          supportedLocales: const [Locale('en')],
          path: 'assets/l10n',
          fallbackLocale: const Locale('en'),
          assetLoader: const FsL10nLoader(),
          child: Builder(
            builder:
                (context) => MaterialApp(
                  localizationsDelegates: context.localizationDelegates,
                  supportedLocales: context.supportedLocales,
                  locale: context.locale,
                  home: Scaffold(body: body),
                ),
          ),
        ),
      );

  const feed = FeedArea(profile: _profile, date: '2026-01-01');

  final owner = StateProvider<String?>((ref) => _profile.userId);
  late ProviderContainer container;
  late _FakeApi api;

  Future<void> pumpFeed(WidgetTester tester) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    api = _FakeApi();
    container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        aiConsentProvider.overrideWithValue(true),
        loggingUiOwnerProvider.overrideWith((ref) => ref.watch(owner)),
        signedInUserIdProvider.overrideWith((ref) => ref.watch(owner)),
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(app(container, feed));
    await tester.pumpAndSettle();
  }

  Future<void> send(WidgetTester tester) async {
    await tester.pump();
    await tester.tap(find.byType(ComposerActionButton));
    await tester.pump();
    expect(container.read(streamAnalysisProvider).isAnalyzing, isTrue);
  }

  testWidgets(
    'a rate limit shows the specific reason and keeps the note on its card',
    (tester) async {
      await pumpFeed(tester);
      await tester.enterText(find.byType(TextField), 'phở bò');
      await send(tester);
      const reason = 'Bữa trước vẫn đang được phân tích';
      api.streams.single.add(
        const StreamErrorEvent(
          status: 429,
          code: 'RATE_LIMITED',
          message: reason,
          retryable: true,
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(reason), findsWidgets);
      expect(find.text('phở bò'), findsOneWidget);
      expect(container.read(composerDraftProvider).text, isEmpty);
      await tester.tap(find.text('Try again'));
      await tester.pump();
      expect(api.sent, hasLength(2));
      expect(api.sent.last.toJson(), api.sent.first.toJson());
      await tester.tap(find.byType(ComposerActionButton));
      await tester.pumpAndSettle();
      expect(container.read(composerDraftProvider).text, 'phở bò');
    },
  );

  testWidgets('Cancel returns the editable meal and retires its request', (
    tester,
  ) async {
    await pumpFeed(tester);
    await tester.enterText(find.byType(TextField), 'phở bò');
    await send(tester);
    final first = api.streams.single;
    final staleCancel =
        tester.widget<MealInput>(find.byType(MealInput)).onCancel!;
    await tester.tap(find.byType(ComposerActionButton));
    expect(first.hasListener, isFalse);
    expect(container.read(streamAnalysisProvider).status, StreamStatus.idle);
    expect(container.read(composerDraftProvider).text, 'phở bò');

    await tester.enterText(find.byType(TextField), 'bún chả');
    await send(tester);
    staleCancel();
    first.add(const AnalysisCompleteEvent(analysisId: 'late'));
    await tester.pump();
    expect(api.sent.last.message, 'bún chả');
    expect(api.sent.last.attemptId, isNot(api.sent.first.attemptId));
    expect(container.read(streamAnalysisProvider).isAnalyzing, isTrue);
    await tester.tap(find.byType(ComposerActionButton));
    await tester.pumpAndSettle();
    expect(container.read(composerDraftProvider).text, 'bún chả');
  });

  testWidgets('Cancel restores the original picks through a retry', (
    tester,
  ) async {
    await pumpFeed(tester);
    final composer =
        tester.widget<MealInput>(find.byType(MealInput)).textController!;
    const pick = RelogMealRef(sourceMealId: 'meal-1');
    composer.insertPick('/Cơm tấm', pick, 'pick-1');
    composer.setTextAndSync('${composer.text}và trứng');
    final text = composer.text;
    await send(tester);
    expect(composer.text, isEmpty);
    expect(composer.entries, isEmpty);
    expect(api.sent.single.message, 'và trứng');
    expect(api.sent.single.refs, [pick]);
    api.streams.single.add(
      const StreamErrorEvent(
        code: 'timeout',
        message: 'internal timeout',
        retryable: true,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('internal timeout'), findsNothing);
    expect(find.text('Couldn’t analyze this meal.'), findsWidgets);
    await tester.tap(find.text('Try again'));
    await tester.pump();
    expect(api.sent, hasLength(2));
    expect(api.sent.last.toJson(), api.sent.first.toJson());
    await tester.tap(find.byType(ComposerActionButton));
    await tester.pumpAndSettle();
    expect(composer.text, text);
    expect(composer.entries.single.ref, pick);
    expect(find.text('Try again'), findsNothing);
  });

  testWidgets('Cancel leaves a newer draft untouched', (tester) async {
    await pumpFeed(tester);
    await tester.enterText(find.byType(TextField), 'phở bò');
    await send(tester);
    final cancel = tester.widget<MealInput>(find.byType(MealInput)).onCancel!;
    await tester.enterText(find.byType(TextField), 'bún chả');
    cancel();
    await tester.pumpAndSettle();
    expect(container.read(composerDraftProvider).text, 'bún chả');
    expect(api.streams.single.hasListener, isFalse);
  });

  testWidgets('Cancel on another day returns the meal only on its own day', (
    tester,
  ) async {
    await pumpFeed(tester);
    await tester.enterText(find.byType(TextField), 'phở bò');
    await send(tester);
    await tester.pumpWidget(
      app(container, const FeedArea(profile: _profile, date: '2026-01-02')),
    );
    await tester.tap(find.byType(ComposerActionButton));
    await tester.pumpAndSettle();
    expect(container.read(composerDraftProvider).text, isEmpty);
    await tester.enterText(find.byType(TextField), 'bún chả');
    await send(tester);
    api.streams.last.add(const AnalysisCompleteEvent(analysisId: 'staged'));
    await tester.pump();
    await tester.pumpWidget(app(container, feed));
    await tester.pumpAndSettle();
    expect(container.read(composerDraftProvider).text, 'phở bò');
  });

  testWidgets(
    'an account reset cannot act like Cancel or replay a failed meal',
    (tester) async {
      await pumpFeed(tester);
      await tester.enterText(find.byType(TextField), 'phở bò');
      await send(tester);
      api.streams.single.add(
        const StreamErrorEvent(code: 'timeout', message: '', retryable: true),
      );
      await tester.pumpAndSettle();
      expect(find.text('Try again'), findsOneWidget);
      container.read(owner.notifier).state = 'user-b';
      container.invalidate(streamAnalysisProvider);
      await tester.pumpAndSettle();
      expect(container.read(composerDraftProvider).text, isEmpty);
      expect(find.text('Try again'), findsNothing);
      expect(find.text('phở bò'), findsNothing);
    },
  );

  testWidgets('a stream reset while sending never refills the next account', (
    tester,
  ) async {
    await pumpFeed(tester);
    await tester.enterText(find.byType(TextField), 'phở bò');
    await send(tester);
    final staleCancel =
        tester.widget<MealInput>(find.byType(MealInput)).onCancel!;
    container.read(owner.notifier).state = 'user-b';
    container.invalidate(streamAnalysisProvider);
    await tester.pump();
    staleCancel();
    final events = api.streams.single;
    expect(events.hasListener, isFalse);
    events.add(const AnalysisCompleteEvent(analysisId: 'late'));
    await tester.pumpAndSettle();
    expect(container.read(streamAnalysisProvider).status, StreamStatus.idle);
    expect(container.read(composerDraftProvider).text, isEmpty);
  });

  testWidgets('an account switch under a mounted composer empties it, safely', (
    tester,
  ) async {
    await pumpFeed(tester);

    await tester.enterText(find.byType(TextField), 'bún chả half eaten');
    await tester.pumpAndSettle();
    expect(find.text('bún chả half eaten'), findsOneWidget);

    // Account B signs in on the same device while the feed is on screen.
    container.read(owner.notifier).state = 'user-b';
    await tester.pumpAndSettle();

    expect(
      find.text('bún chả half eaten'),
      findsNothing,
      reason: "one account's draft must not greet the next",
    );

    // And the composer still WORKS: the old controller was disposed under the
    // field, so the next keystroke notified a dead ChangeNotifier.
    await tester.enterText(find.byType(TextField), 'cơm tấm');
    await tester.pumpAndSettle();
    expect(
      tester.takeException(),
      isNull,
      reason: 'nothing may be used after being disposed',
    );
    expect(find.text('cơm tấm'), findsOneWidget);
  });

  testWidgets('the draft survives the Log route being popped', (tester) async {
    // Log is a full-screen push: its whole subtree dies on every pop. What the
    // user would call "mine" — the half-typed meal — lives in the container as
    // plain data and seeds the next visit's controller (TestFlight regression,
    // 2026-08-31).
    await pumpFeed(tester);
    await tester.enterText(find.byType(TextField), 'phở bò tái');
    await tester.pumpAndSettle();

    await tester.pumpWidget(app(container, const SizedBox.shrink()));
    await tester.pumpAndSettle();
    await tester.pumpWidget(app(container, feed));
    await tester.pumpAndSettle();

    expect(find.text('phở bò tái'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
