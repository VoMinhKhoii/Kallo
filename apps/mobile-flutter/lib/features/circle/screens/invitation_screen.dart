import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../models/http/api_error.dart';
import '../../../services/auth/session_provider.dart';
import '../../../services/billing/feature_lock.dart';
import '../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../shared/widgets/toast/top_toast.dart';
import '../../../shell/nav/nav_actions.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';
import '../data/circle_providers.dart';
import '../data/feed_providers.dart';
import '../data/links/invites.dart';
import '../widgets/links/invitation_words.dart';
import '../widgets/states/invitation_skeleton.dart';

class InvitationScreen extends ConsumerStatefulWidget {
  const InvitationScreen({required this.inviteRef, super.key});

  final String inviteRef;

  @override
  ConsumerState<InvitationScreen> createState() => _InvitationScreenState();
}

class _InvitationScreenState extends ConsumerState<InvitationScreen> {
  bool _accepting = false;
  bool _gone = false;
  Invitation? _answered;

  String _t(String key, [Map<String, String>? args]) =>
      tr('groups.invitation.$key', namedArgs: args);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) ref.read(pendingInviteSlugProvider.notifier).state = null;
    });
  }

  void _signIn() {
    ref.read(pendingInviteSlugProvider.notifier).state = widget.inviteRef;
    context.go('/sign-in');
  }

  Future<void> _accept(Invitation invitation) async {
    if (_accepting) return;
    final container = ProviderScope.containerOf(context, listen: false);
    setState(() => _accepting = true);
    try {
      final accepted = await acceptInvitation(container, widget.inviteRef);
      if (mounted) setState(() => _answered = accepted);
    } catch (error) {
      if (!mounted) return;
      switch (error) {
        case _ when isFeatureLocked(error):
          setState(() => _accepting = false);
          await _explainLimit(invitation);
        case ApiError(status: 404):
          setState(() => _gone = true);
        case ApiError(status: 409):
          setState(() => _answered = invitation.asFull);
        default:
          showTopToast(
            context,
            _t('writeError'),
            variant: TopToastVariant.error,
          );
      }
    } finally {
      if (mounted) setState(() => _accepting = false);
    }
  }

  Future<void> _explainLimit(Invitation invitation) async {
    final group = invitation.groupName;
    final limit = group == null ? 'limitFriend' : 'limitGroup';
    final viewPlans = await showKalloConfirm(
      context,
      title: _t(limit),
      description: _t('${limit}Note', {'name': group ?? invitation.from}),
      confirmLabel: _t('viewPlans'),
      cancelLabel: _t('notNow'),
    );
    if (viewPlans && mounted) openPaywall(context);
  }

  void _openGroup(String groupId) {
    ref.read(circleSelectedViewProvider.notifier).state = groupId;
    context.go('/circle');
  }

  @override
  Widget build(BuildContext context) {
    final viewer = ref.watch(signedInUserIdProvider);
    return Screen(
      child: Stack(
        children: [
          Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(
                horizontal: KalloSpacing.sp6,
                vertical: KalloSpacing.sp12,
              ),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 320),
                child: SizedBox(width: double.infinity, child: _body(viewer)),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(KalloSpacing.sp3),
            child: IconButton(
              icon: const Icon(LucideIcons.x300, size: KalloIcons.size),
              tooltip: tr('common.close'),
              color: KalloColors.textMuted,
              onPressed:
                  () => popOr(
                    context,
                    (router) =>
                        router.go(viewer == null ? '/start' : '/circle'),
                  ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _body(String? viewer) {
    final provider = invitationProvider((
      viewer: viewer,
      ref: widget.inviteRef,
    ));
    final state = ref.watch(provider);
    ref.listen(provider, (_, next) {
      if (!next.isLoading) return;
      setState(() {
        _answered = null;
        _gone = false;
      });
    });
    if (_gone) return _unavailable(viewer);
    return state.when(
      skipLoadingOnRefresh: false,
      loading: () => const InvitationSkeleton(),
      error:
          (error, _) =>
              error is ApiError && error.status == 404
                  ? _unavailable(viewer)
                  : _page(
                    InvitationWords(name: _t('loadError')),
                    tr('groups.error.retry'),
                    () => ref.invalidate(provider),
                  ),
      data: (preview) => _invitation(_answered ?? preview, viewer),
    );
  }

  Widget _invitation(Invitation invitation, String? viewer) {
    final words = InvitationWords.of(invitation);
    final isGroup = invitation.groupName != null;
    final groupId = invitation.groupId;
    if (invitation.status == InvitationStatus.open) {
      return viewer == null
          ? _page(words, _t(isGroup ? 'signInGroup' : 'signInFriend'), _signIn)
          : _page(
            words,
            _t(isGroup ? 'join' : 'accept'),
            () => _accept(invitation),
          );
    }
    if (viewer == null) return words;
    return groupId == null
        ? _circle(words)
        : _page(words, _t('openGroup'), () => _openGroup(groupId));
  }

  Widget _unavailable(String? viewer) {
    final words = InvitationWords(
      name: _t('unavailable'),
      below: _t('unavailableNote'),
    );
    return viewer == null ? words : _circle(words);
  }

  Widget _circle(Widget words) =>
      _page(words, _t('openCircle'), () => context.go('/circle'));

  Widget _page(Widget words, String action, VoidCallback onPressed) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: [
      words,
      const SizedBox(height: KalloSpacing.sp8),
      KalloButton(title: action, loading: _accepting, onPressed: onPressed),
    ],
  );
}
