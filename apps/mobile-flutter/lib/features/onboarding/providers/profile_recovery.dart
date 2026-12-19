import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../models/http/api_error.dart';
import '../../../services/auth/session_provider.dart';
import 'onboarding_providers.dart';

typedef ProfileRecoveryState = ({bool showError, bool busy});

const kProfileSlowAfter = Duration(seconds: 15);

const kProfileRecheckDelays = [
  Duration(seconds: 15),
  Duration(seconds: 30),
  Duration(seconds: 60),
  Duration(seconds: 120),
];

enum _Phase { loading, slow, failed, refused, loaded }

class ProfileRecovery extends AutoDisposeNotifier<ProfileRecoveryState> {
  AppLifecycleListener? _lifecycle;
  Timer? _deadline;
  Timer? _recheck;
  int _rechecks = 0;
  bool _hidden = false;
  bool _showError = false;
  _Phase _phase = _Phase.loading;

  ProfileRecoveryState get _current => (
    showError: _showError,
    busy: _showError && _phase == _Phase.loading,
  );

  @override
  ProfileRecoveryState build() {
    ref.watch(signedInUserIdProvider);
    _rechecks = 0;
    _lifecycle = AppLifecycleListener(onHide: _onHide, onResume: _onResume);
    ref.onDispose(() {
      _lifecycle?.dispose();
      _lifecycle = null;
      _stopTimers();
    });

    final profile = ref.read(profileProvider);
    ref.listen(profileProvider, (_, next) {
      _apply(next);
      state = _current;
    });
    _showError = profile.hasError && !profile.isReloading;
    _apply(profile);
    return _current;
  }

  void retry() {
    if (_phase == _Phase.loading || !_showError) return;
    _load();
  }

  void _load() {
    ref.invalidate(profileProvider);
    _beginLoading();
    state = _current;
  }

  void _beginLoading() {
    _phase = _Phase.loading;
    _stopTimers();
    _startDeadline();
  }

  void _apply(AsyncValue<Object?> profile) {
    if (profile.isLoading) return _beginLoading();
    _stopTimers();
    _showError = profile.hasError;
    _phase =
        !profile.hasError
            ? _Phase.loaded
            : _isPermanent(profile.error)
            ? _Phase.refused
            : _Phase.failed;
    if (_phase == _Phase.failed) _scheduleRecheck();
  }

  void _startDeadline() {
    if (_hidden) return;
    _deadline = Timer(kProfileSlowAfter, () {
      _phase = _Phase.slow;
      _showError = true;
      state = _current;
      _scheduleRecheck();
    });
  }

  void _scheduleRecheck() {
    if (_hidden) return;
    final last = kProfileRecheckDelays.length - 1;
    _recheck = Timer(kProfileRecheckDelays[_rechecks.clamp(0, last)], () {
      _rechecks++;
      _load();
    });
  }

  void _onHide() {
    _hidden = true;
    _stopTimers();
  }

  void _onResume() {
    if (!_hidden) return;
    _hidden = false;
    scheduleMicrotask(() {
      if (_lifecycle == null) return;
      switch (_phase) {
        case _Phase.slow || _Phase.failed:
          _load();
        case _Phase.loading:
          _beginLoading();
        case _Phase.refused || _Phase.loaded:
      }
    });
  }

  void _stopTimers() {
    _deadline?.cancel();
    _recheck?.cancel();
  }

  bool _isPermanent(Object? error) =>
      error is ApiError &&
      error.status >= 400 &&
      error.status < 500 &&
      error.status != 408 &&
      error.status != 429;
}

final profileRecoveryProvider =
    NotifierProvider.autoDispose<ProfileRecovery, ProfileRecoveryState>(
      ProfileRecovery.new,
    );
