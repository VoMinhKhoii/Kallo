import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/social/circle.dart';
import '../../../../services/auth/session_provider.dart';
import '../circle_providers.dart' show mealShareInvitesProvider;
import '../feed_providers.dart' show circleSelectedViewProvider;
import '../local_blocks.dart';

@immutable
class RequestedInvite {
  const RequestedInvite(this.id, {this.cachedBeforeTap});

  final String id;
  final List<MealShareInvite>? cachedBeforeTap;

  bool isVerifiedBy(List<MealShareInvite>? fetched) =>
      fetched != null && !identical(fetched, cachedBeforeTap);
}

final requestedInviteProvider =
    NotifierProvider<RequestedInviteNotifier, RequestedInvite?>(
      RequestedInviteNotifier.new,
    );

class RequestedInviteNotifier extends Notifier<RequestedInvite?> {
  @override
  RequestedInvite? build() {
    ref.watch(signedInUserIdProvider);
    ref.listen(circleSelectedViewProvider, (_, selected) {
      if (selected != null) clear();
    });
    return null;
  }

  void open(String inviteId) {
    if (ref.read(signedInUserIdProvider) == null) return clear();
    state = RequestedInvite(
      inviteId,
      cachedBeforeTap:
          ref.exists(mealShareInvitesProvider)
              ? ref.read(mealShareInvitesProvider).valueOrNull
              : null,
    );
    ref.invalidate(mealShareInvitesProvider);
  }

  void clear() => state = null;

  void finish(RequestedInvite? request) {
    if (identical(state, request)) clear();
  }
}

typedef InviteInbox = ({List<MealShareInvite> offers, bool requestedGone});

final inviteInboxProvider = Provider.autoDispose<AsyncValue<InviteInbox>>((
  ref,
) {
  final visible = ref.watch(visibleMealShareInvitesProvider);
  final request = ref.watch(requestedInviteProvider);
  if (request == null) {
    return visible.whenData((offers) => (offers: offers, requestedGone: false));
  }
  final verified = request.isVerifiedBy(
    ref.watch(mealShareInvitesProvider).valueOrNull,
  );
  final requested =
      visible.valueOrNull
          ?.where((invite) => invite.id == request.id)
          .firstOrNull;
  if (requested == null && !verified && !visible.hasError) {
    return const AsyncLoading();
  }
  return visible.whenData(
    (offers) => (
      offers: [
        if (requested != null) requested,
        for (final invite in offers)
          if (!identical(invite, requested)) invite,
      ],
      requestedGone: requested == null,
    ),
  );
});
