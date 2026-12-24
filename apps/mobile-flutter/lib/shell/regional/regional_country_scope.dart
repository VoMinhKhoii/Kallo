import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/onboarding/data/profile_row.dart';
import '../../features/onboarding/providers/onboarding_providers.dart';
import '../../services/auth/session_provider.dart';
import '../../shared/regional/regional.dart';
import 'regional_country_store.dart';

final accountCountryProvider = NotifierProvider<_Country, AccountCountry?>(
  _Country.new,
);

class _Country extends Notifier<AccountCountry?> {
  @override
  AccountCountry? build() {
    ref.listen(profileProvider, (_, next) {
      if (!_settled(next)) return;
      final country = _owned(next);
      if (country == state) return;
      state = country;
      unawaited(ref.read(regionalCountryStoreProvider).save(country));
    });
    return _owned(ref.read(profileProvider)) ?? ref.read(savedCountryProvider);
  }

  bool _settled(AsyncValue<ProfileRow?> profile) =>
      !profile.isLoading &&
      !profile.hasError &&
      !ref.read(sessionProvider).isLoading;

  AccountCountry? _owned(AsyncValue<ProfileRow?> profile) {
    final userId = ref.read(signedInUserIdProvider);
    if (userId == null || !_settled(profile)) return null;
    return (userId: userId, country: profile.valueOrNull?.countryOfResidence);
  }
}

class RegionalCountryScope extends ConsumerWidget {
  const RegionalCountryScope({required this.child, super.key});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final saved = ref.watch(accountCountryProvider);
    final userId = ref.watch(signedInUserIdProvider);
    return RegionalScope(
      country: saved?.userId == userId ? saved?.country : null,
      child: child,
    );
  }
}
