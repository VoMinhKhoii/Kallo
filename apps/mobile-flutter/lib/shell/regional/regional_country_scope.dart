import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/onboarding/providers/onboarding_providers.dart';
import '../../services/auth/session_provider.dart';
import '../../shared/regional/regional.dart';
import 'regional_country_store.dart';

class RegionalCountryScope extends ConsumerWidget {
  const RegionalCountryScope({required this.child, super.key});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen(profileProvider, (_, next) {
      if (next.isLoading || next.hasError) return;
      unawaited(
        ref
            .read(regionalCountryStoreProvider)
            .save(next.valueOrNull?.countryOfResidence),
      );
    });
    final signedIn = ref.watch(signedInUserIdProvider) != null;
    final profile = ref.watch(profileProvider);
    return RegionalScope(
      country:
          profile.hasValue
              ? profile.valueOrNull?.countryOfResidence
              : signedIn
              ? ref.watch(savedCountryProvider)
              : null,
      child: child,
    );
  }
}
