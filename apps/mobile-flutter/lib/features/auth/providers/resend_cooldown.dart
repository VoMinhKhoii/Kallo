import 'dart:async';

import 'package:flutter/foundation.dart';

import '../logic/email_code_rules.dart';

class ResendCooldown extends ValueNotifier<int> {
  ResendCooldown() : super(kResendCooldownSeconds) {
    start();
  }

  Timer? _timer;

  void start() {
    _timer?.cancel();
    value = kResendCooldownSeconds;
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (value <= 1) timer.cancel();
      value = value <= 1 ? 0 : value - 1;
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }
}
