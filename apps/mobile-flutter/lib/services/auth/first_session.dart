import 'package:supabase_flutter/supabase_flutter.dart' show User;

bool isFirstSession(User? user) {
  if (user == null) return false;
  final created = DateTime.tryParse(user.createdAt);
  if (created == null) return false;
  final signIn = DateTime.tryParse(user.lastSignInAt ?? '') ?? created;
  return signIn.difference(created).abs() < const Duration(seconds: 60);
}
