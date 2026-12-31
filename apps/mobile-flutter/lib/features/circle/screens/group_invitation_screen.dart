import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../models/http/api_error.dart';
import '../../../services/auth/session_provider.dart';
import '../../../services/billing/feature_lock.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../shared/widgets/toast/top_toast.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';
import '../data/chat_group_providers.dart';
import '../data/circle_providers.dart';
import '../data/feed_providers.dart';
import '../data/links/group_links.dart';
import '../logic/circle_deep_links.dart' show validGroupCode;

class GroupInvitationScreen extends ConsumerStatefulWidget {
  const GroupInvitationScreen({required this.code, super.key});
  final String code;
  @override
  ConsumerState<GroupInvitationScreen> createState() => _InvitationState();
}

class _InvitationState extends ConsumerState<GroupInvitationScreen> {
  bool _saving = false;
  String _t(String key) => tr('groups.groupLink.$key');

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        final pending = ref.read(pendingInviteSlugProvider.notifier);
        if (pending.state == 'g/${widget.code}') pending.state = null;
      }
    });
  }

  Future<void> _submit(GroupLinkKey key, String? requestId) async {
    if (_saving) return;
    final container = ProviderScope.containerOf(context, listen: false);
    setState(() => _saving = true);
    try {
      await respondToLink(container, key, requestId);
    } catch (error) {
      if (!mounted || container.read(signedInUserIdProvider) != key.viewer) {
        return;
      }
      if (handledFeatureLock(context, error)) return;
      showTopToast(
        context,
        tr(
          error is ApiError && error.status == 409
              ? 'groups.groupLink.atCapacity'
              : 'groups.groupLink.writeError',
        ),
        variant: TopToastVariant.error,
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final viewer = ref.watch(signedInUserIdProvider);
    final code = widget.code;
    return Screen(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(KalloSpacing.sp6),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 400),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(LucideIcons.usersRound300, size: 32),
                const SizedBox(height: KalloSpacing.sp4),
                Text(
                  _t('title'),
                  style: dashMeta(),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: KalloSpacing.sp3),
                if (!validGroupCode(code))
                  Text(
                    _t('expired'),
                    style: dashBody(),
                    textAlign: TextAlign.center,
                  )
                else if (viewer == null) ...[
                  Text(
                    _t('signedOut'),
                    style: dashBody(),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: KalloSpacing.sp4),
                  KalloButton(
                    title: _t('signIn'),
                    onPressed: () {
                      ref.read(pendingInviteSlugProvider.notifier).state =
                          'g/$code';
                      context.go('/sign-in');
                    },
                  ),
                ] else
                  _preview((viewer: viewer, id: code)),
                const SizedBox(height: KalloSpacing.sp3),
                KalloButton(
                  title: viewer == null ? tr('common.cancel') : _t('circle'),
                  variant: KalloButtonVariant.ghost,
                  onPressed:
                      () => context.go(viewer == null ? '/start' : '/circle'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _preview(GroupLinkKey key) {
    final provider = groupPreviewProvider(key);
    final state = ref.watch(provider);
    void refresh() => ref.invalidate(provider);
    return state.when(
      skipLoadingOnRefresh: false,
      loading: () => const CupertinoActivityIndicator(),
      error: (err, _) {
        final gone = err is ApiError && err.status == 404;
        return Column(
          children: [
            Text(
              _t(gone ? 'expired' : 'loadError'),
              style: dashBody(),
              textAlign: TextAlign.center,
            ),
            if (!gone) KalloButton(title: _t('retry'), onPressed: refresh),
          ],
        );
      },
      data: (preview) {
        final group = preview.groupId;
        final pending = preview.requestId != null;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              preview.name,
              style: dashHeadline(),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: KalloSpacing.sp3),
            Text(
              _t(
                group != null
                    ? 'member'
                    : pending
                    ? 'pending'
                    : preview.declined
                    ? 'refused'
                    : 'requestNote',
              ),
              style: dashBody(),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: KalloSpacing.sp6),
            if (group != null)
              KalloButton(
                title: _t('openGroup'),
                onPressed: () {
                  ref.invalidate(chatGroupsProvider);
                  ref.invalidate(chatGroupDetailProvider(group));
                  ref.read(circleSelectedViewProvider.notifier).state = group;
                  context.go('/circle');
                },
              )
            else ...[
              if (pending)
                KalloButton(
                  title: _t('refresh'),
                  disabled: _saving,
                  onPressed: refresh,
                ),
              KalloButton(
                title: _t(
                  pending
                      ? 'withdraw'
                      : preview.declined
                      ? 'askAgain'
                      : 'request',
                ),
                variant:
                    pending
                        ? KalloButtonVariant.ghost
                        : KalloButtonVariant.primary,
                loading: _saving,
                onPressed: () => _submit(key, preview.requestId),
              ),
            ],
          ],
        );
      },
    );
  }
}
