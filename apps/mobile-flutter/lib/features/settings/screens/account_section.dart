import 'dart:convert';
import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kallo_icons/kallo_icons.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../services/env/env.dart';
import '../../../services/http/api_client.dart';
import '../../../models/http/api_error.dart';
import '../../../services/auth/session_provider.dart';
import '../../../shared/widgets/brand/apple_logo.dart';
import '../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../shared/widgets/brand/google_logo.dart';
import '../../../shared/widgets/feedback/adjacent_retry.dart';
import '../../../shared/widgets/list/list_row.dart';
import '../../../shared/widgets/toast/top_toast.dart';
import '../../../theme/kallo_theme.dart';
import '../data/linked_identities.dart';
import '../logic/share_origin.dart';
import '../widgets/list/settings_group.dart';
import 'account_delete_screen.dart';
import '../widgets/chrome/settings_navigator.dart';

/// OAuth redirect for the manual-link browser flow — reuses the `nham://`
/// deep link the app already registers (Android intent-filter + iOS URL scheme).
const String _kLinkRedirect =
    Env.isBeta ? 'nham-beta://auth-callback' : 'nham://auth-callback';

/// File-private helper: show a top-anchored error toast.
void _showErrorToast(BuildContext context, String message) =>
    showTopToast(context, message, variant: TopToastVariant.error);

/// Account section of the settings list: linked sign-in methods, export data,
/// and permanent account deletion. Account deletion is an App Store requirement
/// whenever the app offers account creation.
///
/// Sign out is deliberately NOT here: it is the bottom-most row of the whole
/// settings screen (`widgets/sign_out_row.dart`), so the session action people
/// reach for by habit isn't stacked against the irreversible delete row.
///
/// All rows live under ONE [SettingsGroup] — the linked-account rows and the
/// export/delete actions share the section — so the linked-account
/// async state (identities, in-flight link/unlink) is held here rather than in a
/// nested widget.
///
/// Linking uses the OAuth browser flow (no id-token link API), so it hands off
/// to the browser and returns via the `nham://auth-callback` deep link; we
/// refresh identities on the next app resume. The last remaining identity can't
/// be removed (it would lock the user out).
class AccountSection extends ConsumerStatefulWidget {
  const AccountSection({super.key, this.errorCovered = false});

  final bool errorCovered;

  @override
  ConsumerState<AccountSection> createState() => _AccountSectionState();
}

class _AccountSectionState extends ConsumerState<AccountSection> {
  bool _exporting = false;

  // ── Linked sign-in methods state ──────────────────────────────────────
  String? _busyProvider; // provider with an action in flight
  bool _linkInFlight = false; // a browser link round-trip is pending
  AppLifecycleListener? _lifecycle;

  @override
  void initState() {
    super.initState();
    // Linking hands off to the browser; refresh identities when we return.
    _lifecycle = AppLifecycleListener(
      onResume: () {
        if (_linkInFlight) {
          _linkInFlight = false;
          _reload();
        }
      },
    );
  }

  @override
  void dispose() {
    _lifecycle?.dispose();
    super.dispose();
  }

  List<UserIdentity>? get _identities =>
      ref.read(linkedIdentitiesProvider).valueOrNull;

  Future<void> _reload() async {
    final isRefresh = _identities != null;
    try {
      ref.invalidate(linkedIdentitiesProvider);
      await ref.read(linkedIdentitiesProvider.future);
    } catch (_) {
      if (mounted && isRefresh) {
        _showErrorToast(context, tr('settings.account.loadError'));
      }
    }
    if (mounted) setState(() => _busyProvider = null);
  }

  bool _isLinked(String provider) =>
      _identities?.any((i) => i.provider == provider) ?? false;

  Future<void> _connect(OAuthProvider provider) async {
    if (_busyProvider != null) return;
    setState(() {
      _busyProvider = provider.name;
      _linkInFlight = true;
    });
    try {
      await ref
          .read(authControllerProvider)
          .linkIdentity(provider, redirectTo: _kLinkRedirect);
      // The browser opened; the link completes via the deep link + onResume.
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _busyProvider = null;
        _linkInFlight = false;
      });
      _showErrorToast(context, tr('settings.account.linkError'));
    }
  }

  Future<void> _disconnect(UserIdentity identity) async {
    if ((_identities?.length ?? 0) <= 1 || _busyProvider != null) return;
    // This site is why the neutral pair had to go rather than be tuned: its
    // action is called "Huỷ liên kết", so a verb affirmative once sat directly
    // above "Huỷ" — the destructive button opening with the cancel word. Naming
    // the safe side "Giữ lại" removes the collision without removing the verb.
    final confirmed = await showKalloConfirm(
      context,
      title: tr('settings.account.disconnectConfirmTitle'),
      confirmLabel: tr('common.actions.disconnect'),
      cancelLabel: tr('common.actions.keep'),
      destructive: true,
    );
    if (!confirmed) return;
    setState(() => _busyProvider = identity.provider);
    try {
      await ref.read(authControllerProvider).unlinkIdentity(identity);
      await _reload();
    } catch (_) {
      if (!mounted) return;
      setState(() => _busyProvider = null);
      _showErrorToast(context, tr('settings.account.unlinkError'));
    }
  }

  /// One linked-account row: "Connected via …" (tap to disconnect) or "Connect
  /// …" (tap to link). The last remaining identity can't be removed (lockout).
  ///
  /// The gutter shows the provider's real brand mark ([leading]) — Google's
  /// four-colour G, Apple in ink — rather than a generic Lucide glyph, mirroring
  /// web `components/settings/account/linked-accounts.tsx`.
  Widget _providerRow(
    OAuthProvider provider,
    Widget leading,
    String connectLabel,
    String connectedLabel,
  ) {
    // The identity provider string ('google' / 'apple') is the enum's own name.
    final key = provider.name;
    final total = _identities?.length ?? 0;
    if (_isLinked(key)) {
      return ListRow(
        leading: leading,
        label: connectedLabel,
        busy: _busyProvider == key,
        // Can't remove the last sign-in method (lockout), or mid-action.
        enabled: _busyProvider == null && total > 1,
        onTap:
            () =>
                _disconnect(_identities!.firstWhere((i) => i.provider == key)),
      );
    }
    return ListRow(
      leading: leading,
      label: connectLabel,
      busy: _busyProvider == key,
      enabled: _busyProvider == null && _identities != null,
      onTap: () => _connect(provider),
    );
  }

  Future<void> _export(BuildContext row) async {
    if (_exporting) return;
    final origin = shareOrigin(row);
    final session = ref.read(currentSessionReaderProvider);
    final userId = session()?.user.id;
    setState(() => _exporting = true);
    try {
      final data = await ref.read(apiClientProvider).exportMyData();
      if (session()?.user.id != userId) return;
      final pretty = const JsonEncoder.withIndent('  ').convert(data);
      final dir = await getTemporaryDirectory();
      final stamp = DateTime.now().toIso8601String().split('T').first;
      final file = File('${dir.path}/kallo-data-$stamp.json');
      await file.writeAsString(pretty);
      if (session()?.user.id != userId) return;
      await Share.shareXFiles([
        XFile(file.path),
      ], sharePositionOrigin: origin());
    } catch (error) {
      if (mounted) {
        final key =
            error is ApiError && error.code == 'RATE_LIMITED'
                ? 'exportRateLimited'
                : 'exportError';
        _showErrorToast(context, tr('settings.account.$key'));
      }
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  void _openDelete() {
    pushSettingsPage(context, const AccountDeleteScreen());
  }

  @override
  Widget build(BuildContext context) {
    final identities = ref.watch(linkedIdentitiesProvider);
    final rows = <Widget>[];

    // Linked sign-in methods — or a single retry row if the initial fetch
    // failed and nothing loaded (silently-disabled rows would misrepresent the
    // user's linked methods).
    if (identities.valueOrNull == null && identities.hasError) {
      if (!widget.errorCovered) {
        rows.add(
          ListRow(
            icon: LucideIcons.keyRound300,
            status: AdjacentRetry(
              message: tr('settings.account.loadError'),
              busy: identities.isLoading,
              padding: const EdgeInsets.symmetric(vertical: KalloSpacing.sp2),
              onRetry: _reload,
            ),
          ),
        );
      }
    } else {
      rows.add(
        _providerRow(
          OAuthProvider.google,
          const GoogleLogo(size: KalloIcons.size),
          tr('settings.account.connectGoogle'),
          tr('settings.account.googleConnected'),
        ),
      );
      // Apple sign-in is only offered on Apple platforms (App Store 4.8).
      if (Platform.isIOS || Platform.isMacOS) {
        rows.add(
          _providerRow(
            OAuthProvider.apple,
            const AppleLogo(size: KalloIcons.size),
            tr('settings.account.connectApple'),
            tr('settings.account.appleConnected'),
          ),
        );
      }
    }

    rows.add(
      Builder(
        builder:
            (row) => ListRow(
              icon: LucideIcons.download300,
              label: tr('settings.account.exportTitle'),
              busy: _exporting,
              onTap: () => _export(row),
            ),
      ),
    );
    rows.add(
      ListRow(
        icon: LucideIcons.trash2300,
        activeIcon: FilledIcons.trash,
        selected: SettingsNavigator.selectedOf(context) == AccountDeleteScreen,
        label: tr('settings.account.delete'),
        danger: true,
        // Not this row's own action: deleting the account while an export is
        // still writing out is what this guards.
        enabled: !_exporting,
        onTap: _openDelete,
      ),
    );

    return SettingsGroup(label: tr('settings.account.title'), children: rows);
  }
}
