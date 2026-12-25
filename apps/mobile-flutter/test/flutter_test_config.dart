import 'dart:async';

import 'package:kallo_mobile/shared/regional/regional.dart';

Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  regionalNow = () => DateTime(2026, 12, 17);
  await testMain();
}
