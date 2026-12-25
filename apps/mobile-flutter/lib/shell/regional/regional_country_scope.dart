import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/onboarding/providers/onboarding_providers.dart';
import '../../services/auth/session_provider.dart';
import '../../shared/regional/regional.dart';
import 'regional_country_store.dart';

class RegionalCountryScope extends ConsumerStatefulWidget {
  const RegionalCountryScope({required this.child, super.key});

  final Widget child;

  @override
  ConsumerState<RegionalCountryScope> createState() =>
      _RegionalCountryScopeState();
}

class _RegionalCountryScopeState extends ConsumerState<RegionalCountryScope> {
  late AccountCountry? _known = ref.read(savedCountryProvider);

  void _learn(AccountCountry? country) {
    if (country == _known) return;
    _known = country;
    final store = ref.read(regionalCountryStoreProvider);
    Future.microtask(() => store.save(country));
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionProvider);
    final userId = ref.watch(signedInUserIdProvider);
    final profile = ref.watch(profileProvider);
    if (userId == null) {
      if (!session.isLoading) _learn(null);
    } else if (!profile.isLoading && !profile.hasError) {
      _learn((
        userId: userId,
        country: profile.valueOrNull?.countryOfResidence,
        weekStartsOn: profile.valueOrNull?.weekStartsOn,
      ));
    }
    final own = _known?.userId == userId ? _known : null;
    return RegionalScope(
      country: own?.country,
      weekStartsOn: own?.weekStartsOn,
      child: widget.child,
    );
  }
}
