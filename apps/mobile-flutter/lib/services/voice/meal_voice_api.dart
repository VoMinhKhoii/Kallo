import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../models/http/api_error.dart';
import '../http/api_client.dart';

enum VoiceProblem implements Exception {
  permission,
  unsupported,
  recording,
  changed,
  noSpeech,
  limit,
  network,
  paid,
  consent;

  static VoiceProblem from(Object error) => switch (error) {
    VoiceProblem problem => problem,
    ApiError(status: 402) => paid,
    ApiError(status: 403) => consent,
    ApiError(status: 422) => noSpeech,
    ApiError(status: 429) => limit,
    _ => network,
  };
}

typedef VoiceAccess = ({bool canShare, String? reviewEpoch});

typedef VoiceDraft = ({String text, bool shared});

class MealVoiceApi {
  const MealVoiceApi(this._api);

  final ApiClient _api;
  static const _path = '/api/v1/logging/voice';

  Future<VoiceAccess> access(String userId) async {
    final result = await _api
        .get<Map<String, dynamic>>(_path)
        .timeout(const Duration(seconds: 10));
    final epoch = result['reviewEpoch'];
    if (result['userId'] != userId ||
        result['canShare'] is! bool ||
        !result.containsKey('reviewEpoch') ||
        (epoch != null && epoch is! String)) {
      throw VoiceProblem.network;
    }
    return (
      canShare: result['canShare'] as bool,
      reviewEpoch: epoch as String?,
    );
  }

  Future<VoiceDraft> transcribe(
    String userId,
    Uint8List pcm, {
    required bool share,
    required String? reviewEpoch,
    required Future<void> abort,
  }) async {
    final result = await _api
        .postCancellable<Map<String, dynamic>>(_path, {
          'userId': userId,
          'pcm': base64Encode(pcm),
          'shareForReview': share,
          'reviewEpoch': reviewEpoch,
          'consent': 'vertex-us-v1',
        }, abort: abort)
        .timeout(const Duration(seconds: 30));
    final text = result['text'];
    final shared = result['shared'];
    if (text is! String ||
        text.trim().isEmpty ||
        text.length > 2000 ||
        shared is! bool) {
      throw VoiceProblem.network;
    }
    return (text: text, shared: shared);
  }

  Future<void> deleteSample(String userId) async {
    final result = await _api
        .delete<Map<String, dynamic>>(_path, {'userId': userId})
        .timeout(const Duration(seconds: 15));
    if (result['ok'] != true) throw VoiceProblem.network;
  }
}

final mealVoiceApiProvider = Provider<MealVoiceApi>(
  (ref) => MealVoiceApi(ref.watch(apiClientProvider)),
);
