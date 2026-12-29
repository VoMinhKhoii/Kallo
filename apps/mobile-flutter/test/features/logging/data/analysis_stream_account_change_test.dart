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

const _input = StreamAnalyzeInput(
  message: 'two fried eggs on toast',
  loggedDate: '2026-12-10',
  timezoneOffset: 0,
);

const _answer = AnalysisCompleteEvent(analysisId: 'analysis-of-user-a');

class _Ref implements WidgetRef {
  _Ref(this._container);
  final ProviderContainer _container;

  @override
  void invalidate(ProviderOrFamily provider) => _container.invalidate(provider);

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw UnsupportedError('not needed by these tests');
}

void _accountChanges(ProviderContainer container, {required String? to}) {
  resetComposerStateForAccountChange(
    _Ref(container),
    previousUserId: 'user-a',
    nextUserId: to,
  );
}

(ProviderContainer, _ScriptedApi) _analysisRunningForUserA() {
  final api = _ScriptedApi();
  final container = ProviderContainer(
    overrides: [apiClientProvider.overrideWithValue(api)],
  );
  addTearDown(container.dispose);
  unawaited(container.read(streamAnalysisProvider.notifier).analyze(_input));
  return (container, api);
}

Future<void> _deliver(_ScriptedApi api) async {
  api.events.add(_answer);
  await Future<void>.delayed(Duration.zero);
}

void main() {
  group('a meal analysis is scoped to the account that sent it', () {
    test('an answer waiting to be saved leaves with the account', () async {
      final (container, api) = _analysisRunningForUserA();
      await _deliver(api);
      expect(
        container.read(streamAnalysisProvider).analysisId,
        'analysis-of-user-a',
      );

      _accountChanges(container, to: 'user-b');

      final stream = container.read(streamAnalysisProvider);
      expect(stream.status, StreamStatus.idle);
      expect(stream.analysisId, isNull);
      expect(stream.loggedDate, isNull);
    });

    test(
      'an analysis still running stops when the account signs out',
      () async {
        final (container, api) = _analysisRunningForUserA();

        _accountChanges(container, to: null);
        expect(
          container.read(streamAnalysisProvider).status,
          StreamStatus.idle,
        );
        await _deliver(api);

        final stream = container.read(streamAnalysisProvider);
        expect(stream.status, StreamStatus.idle);
        expect(stream.analysisId, isNull);
      },
    );

    test('an answer that lands after the switch is not shown', () async {
      final (container, api) = _analysisRunningForUserA();

      _accountChanges(container, to: 'user-b');
      await _deliver(api);

      final stream = container.read(streamAnalysisProvider);
      expect(stream.status, StreamStatus.idle);
      expect(stream.analysisId, isNull);
    });

    test('a token refresh for the same account keeps the answer', () async {
      final (container, api) = _analysisRunningForUserA();
      await _deliver(api);

      _accountChanges(container, to: 'user-a');

      expect(
        container.read(streamAnalysisProvider).analysisId,
        'analysis-of-user-a',
      );
    });
  });
}
