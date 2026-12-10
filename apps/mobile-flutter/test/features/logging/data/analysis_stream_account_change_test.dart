import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_providers.dart';
import 'package:kallo_mobile/features/logging/data/stream_analysis_controller.dart';
import 'package:kallo_mobile/models/http/stream_analyze_input.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

class _ScriptedApi extends ApiClient {
  final StreamController<StreamEvent> events =
      StreamController<StreamEvent>.broadcast();

  @override
  Stream<StreamEvent> analyzeMeal(StreamAnalyzeInput input) => events.stream;
}

class _Ref implements WidgetRef {
  _Ref(this._container);
  final ProviderContainer _container;

  @override
  void invalidate(ProviderOrFamily provider) => _container.invalidate(provider);

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw UnsupportedError('not needed by these tests');
}

const _input = StreamAnalyzeInput(
  message: 'two fried eggs on toast',
  loggedDate: '2026-12-10',
  timezoneOffset: 0,
);

Future<(ProviderContainer, _ScriptedApi)> _answerWaitingToBeSaved() async {
  final api = _ScriptedApi();
  final container = ProviderContainer(
    overrides: [apiClientProvider.overrideWithValue(api)],
  );
  unawaited(container.read(streamAnalysisProvider.notifier).analyze(_input));
  api.events.add(const AnalysisCompleteEvent(analysisId: 'analysis-of-user-a'));
  await Future<void>.delayed(Duration.zero);
  expect(
    container.read(streamAnalysisProvider).analysisId,
    'analysis-of-user-a',
  );
  return (container, api);
}

void main() {
  group('a meal analysis is scoped to the account that sent it', () {
    test('signing out drops an answer that was waiting to be saved', () async {
      final (container, _) = await _answerWaitingToBeSaved();
      addTearDown(container.dispose);

      resetComposerStateForAccountChange(
        _Ref(container),
        previousUserId: 'user-a',
        nextUserId: 'user-b',
      );

      final stream = container.read(streamAnalysisProvider);
      expect(stream.status, StreamStatus.idle);
      expect(stream.analysisId, isNull);
      expect(stream.loggedDate, isNull);
    });

    test('signing out stops an analysis that is still running', () async {
      final api = _ScriptedApi();
      final container = ProviderContainer(
        overrides: [apiClientProvider.overrideWithValue(api)],
      );
      addTearDown(container.dispose);
      unawaited(
        container.read(streamAnalysisProvider.notifier).analyze(_input),
      );

      resetComposerStateForAccountChange(
        _Ref(container),
        previousUserId: 'user-a',
        nextUserId: null,
      );
      api.events.add(
        const AnalysisCompleteEvent(analysisId: 'analysis-of-user-a'),
      );
      await Future<void>.delayed(Duration.zero);

      final stream = container.read(streamAnalysisProvider);
      expect(stream.status, StreamStatus.idle);
      expect(stream.analysisId, isNull);
    });

    test('a token refresh for the same account keeps the answer', () async {
      final (container, _) = await _answerWaitingToBeSaved();
      addTearDown(container.dispose);

      resetComposerStateForAccountChange(
        _Ref(container),
        previousUserId: 'user-a',
        nextUserId: 'user-a',
      );

      expect(
        container.read(streamAnalysisProvider).analysisId,
        'analysis-of-user-a',
      );
    });
  });
}
