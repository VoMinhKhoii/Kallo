import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show AuthException;

import '../../../services/http/api_client.dart';
import '../../../services/billing/entitlements_provider.dart';
import '../../../services/auth/session_provider.dart';
import '../../../shared/widgets/form/kallo_text_field.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../shared/widgets/surface/scroll_separator.dart';
import '../../paywall/logic/store_subscriptions.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';
import '../logic/delete_subscription_warning.dart';
import '../logic/settings_spacing.dart';
import '../widgets/list/settings_group.dart';
import '../../../shared/widgets/list/list_row.dart';
import '../../../shared/widgets/chrome/sub_page_header.dart';
import '../../../shared/widgets/typography/section_header_row.dart';

enum _AccountCheck { same, gone, unverified }

/// Pushed delete-account screen: plain-language consequences and a type-to-
/// confirm gate before the irreversible deletion.
class AccountDeleteScreen extends ConsumerStatefulWidget {
  const AccountDeleteScreen({super.key});

  @override
  ConsumerState<AccountDeleteScreen> createState() =>
      _AccountDeleteScreenState();
}

class _AccountDeleteScreenState extends ConsumerState<AccountDeleteScreen> {
  final _controller = TextEditingController();
  bool _deleting = false;
  String? _failedFor;
  String? _noticeKey;

  @override
  void initState() {
    super.initState();
    _controller.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  bool get _canDelete =>
      _controller.text.trim() == tr('settings.account.deleteConfirmWord') &&
      !_deleting;

  Future<_AccountCheck> _checkAccount(
    AuthController auth,
    String? owner,
  ) async {
    if (owner == null || owner != _failedFor) return _AccountCheck.unverified;
    try {
      final id = await auth.fetchAccountId();
      return id == owner ? _AccountCheck.same : _AccountCheck.unverified;
    } on AuthException catch (error) {
      return error.code == 'user_not_found'
          ? _AccountCheck.gone
          : _AccountCheck.unverified;
    } catch (_) {
      return _AccountCheck.unverified;
    }
  }

  Future<void> _delete() async {
    if (!_canDelete) return;
    final session = ref.read(currentSessionReaderProvider);
    final owner = session()?.user.id;
    final auth = ref.read(authControllerProvider);
    final api = ref.read(apiClientProvider);
    setState(() => _deleting = true);
    var account = _AccountCheck.same;
    if (_failedFor != null) {
      account = await _checkAccount(auth, owner);
      if (!mounted) return;
      if (session()?.user.id != owner) return _abandonAttempt();
      if (account == _AccountCheck.unverified) {
        setState(() {
          _deleting = false;
          _noticeKey = 'settings.account.deleteUnverified';
        });
        return;
      }
    }
    if (account == _AccountCheck.same) {
      try {
        await api.deleteAccount();
      } catch (_) {
        if (!mounted) return;
        if (session()?.user.id != owner) return _abandonAttempt();
        setState(() {
          _deleting = false;
          _failedFor = owner;
          _noticeKey = 'settings.account.deleteUnconfirmed';
        });
        return;
      }
      if (session()?.user.id != owner) {
        if (mounted) _abandonAttempt();
        return;
      }
    }

    // The account is gone server-side. A local sign-out failure should not make
    // the destructive action look like it failed.
    try {
      await auth.signOut();
    } catch (_) {
      // Ignore: routing to sign-in clears the user's path out of the deleted
      // account state, and Supabase will refresh/reject the stale session.
    }
    if (!mounted) return;
    context.go('/sign-in');
  }

  void _abandonAttempt() {
    _deleting = false;
    _forgetAttempt();
  }

  void _forgetAttempt() {
    _controller.clear();
    setState(() {
      _failedFor = null;
      _noticeKey = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<String?>(signedInUserIdProvider, (previous, next) {
      if (previous != next && !_deleting) _forgetAttempt();
    });
    final userId = ref.watch(entitlementsUserIdProvider);
    final entitlement = ref.watch(entitlementsProvider(userId)).valueOrNull;

    return Screen(
      bounded: true,
      bottom: false,
      child: ScrollSeparator(
        header: SubPageHeader(
          title: tr('settings.account.deleteScreenTitle'),
          parentTitle: tr('settings.title'),
        ),
        child: SingleChildScrollView(
          padding: SettingsSpacing.rowList(context),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // ── The subscription — deleting does not cancel it ──────────
              // The warning reads as a footnote under the one thing to do
              // about it, not as a red panel: nothing here is an error yet.
              if (entitlement?.managementUrl != null) ...[
                SettingsGroup(
                  label: tr('settings.subscription.groupLabel'),
                  children: [
                    ListRow(
                      label: tr('settings.account.deleteManageSubscription'),
                      trailing: Icon(
                        LucideIcons.externalLink300,
                        size: KalloIcons.tertiary,
                        color: kInkMuted,
                      ),
                      onTap:
                          () => openStoreSubscriptions(
                            context,
                            entitlement!.managementUrl!,
                          ),
                    ),
                  ],
                ),
                const SizedBox(height: KalloSpacing.sp2),
              ],
              Text(
                tr(
                  deleteSubscriptionWarningKey(
                    managementStore: entitlement?.managementStore,
                  ),
                ),
                style: dashMeta(),
              ),
              const SizedBox(height: KalloSpacing.sp6),

              // ── The gate — type the word, read what it costs ────────────
              GroupLabel(
                tr(
                  'settings.account.deleteConfirmLabel',
                  namedArgs: {'word': tr('settings.account.deleteConfirmWord')},
                ),
              ),
              const SizedBox(height: SettingsSpacing.label),
              KalloTextField(
                controller: _controller,
                hintText: tr('settings.account.deleteConfirmWord'),
                // The value has to match a literal word — autocorrect and
                // suggestions can only get in the way of typing it.
                autocorrect: false,
                enableSuggestions: false,
                textCapitalization: TextCapitalization.characters,
              ),
              const SizedBox(height: KalloSpacing.sp2),
              Text(tr('settings.account.deleteConsequence'), style: dashMeta()),
              const SizedBox(height: KalloSpacing.sp6),
              if (_noticeKey != null) ...[
                Semantics(
                  liveRegion: true,
                  child: Text(
                    tr(_noticeKey!),
                    textAlign: TextAlign.center,
                    style: dashBody(color: KalloColors.danger),
                  ),
                ),
                const SizedBox(height: KalloSpacing.sp3),
              ],
              _DeleteButton(
                enabled: _canDelete,
                deleting: _deleting,
                onTap: _delete,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The one SOLID-red button in the app.
///
/// It is not a [KalloButton] variant on purpose: the system's `danger` is a
/// quiet red-on-transparent affordance for reversible destructive rows, and
/// this is the irreversible confirm at the end of a type-to-confirm gate — the
/// one place a filled red belongs. Everything else about it is the button
/// system: 50pt, fully rounded, the shared [kButtonLabel].
class _DeleteButton extends StatelessWidget {
  const _DeleteButton({
    required this.enabled,
    required this.deleting,
    required this.onTap,
  });

  final bool enabled;
  final bool deleting;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      enabled: enabled,
      excludeSemantics: true,
      label: tr('settings.account.deleteConfirmAction'),
      onTap: enabled ? onTap : null,
      child: Opacity(
        opacity: enabled ? 1.0 : 0.4,
        child: GestureDetector(
          onTap: enabled ? onTap : null,
          child: Container(
            constraints: const BoxConstraints(minHeight: 50),
            padding: const EdgeInsets.symmetric(vertical: 14),
            decoration: BoxDecoration(
              color: KalloColors.danger,
              borderRadius: BorderRadius.circular(KalloRadii.button),
            ),
            child: Center(
              child:
                  deleting
                      ? CupertinoActivityIndicator(
                        radius: 8,
                        color: KalloColors.onDanger,
                      )
                      : Text(
                        tr('settings.account.deleteConfirmAction'),
                        style: kButtonLabel(color: KalloColors.onDanger),
                      ),
            ),
          ),
        ),
      ),
    );
  }
}
