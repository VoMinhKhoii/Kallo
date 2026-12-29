import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../services/auth/session_provider.dart';
import '../../../../shared/widgets/feedback/adjacent_retry.dart';
import '../../../../shared/widgets/form/kallo_switch.dart';
import '../../../../shared/widgets/list/list_row.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../onboarding/providers/onboarding_providers.dart'
    show profileProvider;
import '../../../privacy/data/auto_share_choice_providers.dart';
import '../../data/profile_preferences.dart';

enum AutoSharePhase { idle, saving, checking }

class AutoShareRow extends ConsumerStatefulWidget {
  const AutoShareRow({super.key, required this.value});

  final bool? value;

  static const checkAgainKey = ValueKey('auto-share-check-again');

  @override
  ConsumerState<AutoShareRow> createState() => _AutoShareRowState();
}

class _AutoShareRowState extends ConsumerState<AutoShareRow> {
  late bool? _stored = widget.value;
  bool? _target;
  AutoSharePhase _phase = AutoSharePhase.idle;
  int _generation = 0;

  bool get _busy => _phase != AutoSharePhase.idle;

  @override
  void didUpdateWidget(covariant AutoShareRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_busy && widget.value != oldWidget.value) {
      _stored = widget.value;
      _target = null;
    }
  }

  bool _current(int generation, String? owner) =>
      generation == _generation && ref.read(signedInUserIdProvider) == owner;

  Future<void> _toggle(bool enabled) async {
    if (_busy) return;
    final owner = ref.read(signedInUserIdProvider);
    final generation = ++_generation;
    setState(() {
      _target = enabled;
      _phase = AutoSharePhase.saving;
    });
    try {
      final stored = await setAutoShareToCircle(context, enabled);
      if (!mounted || !_current(generation, owner)) return;
      _settle(stored);
    } catch (_) {
      if (!mounted || !_current(generation, owner)) return;
      await _verify(generation, owner);
    }
  }

  Future<void> _checkAgain() async {
    if (_busy) return;
    final owner = ref.read(signedInUserIdProvider);
    final generation = ++_generation;
    setState(() => _phase = AutoSharePhase.checking);
    await _verify(generation, owner);
  }

  Future<void> _verify(int generation, String? owner) async {
    try {
      final stored = await readAutoShareToCircle(context);
      if (!mounted || !_current(generation, owner)) return;
      ref
          .read(autoShareChoiceProvider.notifier)
          .adopt(stored, chosen: stored == _target);
      if (stored != widget.value) ref.invalidate(profileProvider);
      _settle(stored);
    } catch (_) {
      if (!mounted || !_current(generation, owner)) return;
      _settle(null);
    }
  }

  void _settle(bool? stored) {
    setState(() {
      _stored = stored;
      _phase = AutoSharePhase.idle;
      if (stored == _target) _target = null;
    });
  }

  void _reset() {
    _generation++;
    setState(() {
      _stored = widget.value;
      _target = null;
      _phase = AutoSharePhase.idle;
    });
  }

  String? get _subline {
    if (_phase == AutoSharePhase.saving) {
      return tr(
        _target == true
            ? 'settings.sharing.turningOn'
            : 'settings.sharing.turningOff',
      );
    }
    final stored = _stored;
    if (stored == null || _target == null) return null;
    return tr(
      stored ? 'settings.sharing.stillOn' : 'settings.sharing.stillOff',
    );
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<String?>(signedInUserIdProvider, (previous, next) {
      if (previous != next) _reset();
    });
    final label = tr('settings.sharing.autoShareLabel');
    final subline = _subline;
    final saving = _phase == AutoSharePhase.saving;
    final alert = subline != null && !saving;
    return Semantics(
      liveRegion: alert,
      child: ListRow(
        icon: LucideIcons.users300,
        label: label,
        subline: subline,
        sublineColor: alert ? KalloColors.danger : null,
        status:
            _stored == null && !saving
                ? AdjacentRetry(
                  key: AutoShareRow.checkAgainKey,
                  message: tr('settings.sharing.unknown'),
                  action: tr('settings.sharing.checkAgain'),
                  busy: _busy,
                  padding: ListRow.statusPadding,
                  onRetry: _checkAgain,
                )
                : null,
        trailing: switch (_stored) {
          _ when saving => const CupertinoActivityIndicator(),
          null => null,
          final bool stored => KalloSwitch(
            value: stored,
            onChanged: _toggle,
            semanticLabel: label,
          ),
        },
      ),
    );
  }
}
