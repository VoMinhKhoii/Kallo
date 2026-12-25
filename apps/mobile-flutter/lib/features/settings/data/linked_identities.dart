import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show UserIdentity;

import '../../../services/auth/session_provider.dart';

final linkedIdentitiesProvider = FutureProvider.autoDispose<List<UserIdentity>>(
  (ref) {
    if (ref.watch(signedInUserIdProvider) == null) return const [];
    return ref.watch(authControllerProvider).getUserIdentities();
  },
);
