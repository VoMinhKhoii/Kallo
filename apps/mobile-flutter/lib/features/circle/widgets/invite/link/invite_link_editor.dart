import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../models/http/api_error.dart';
import '../../../../../shared/widgets/toast/top_toast.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/handle_validation.dart';
import '../invite_controls.dart';
import 'profile_writes.dart';

class InviteLinkEditor extends ConsumerStatefulWidget {
  const InviteLinkEditor({
    super.key,
    required this.handle,
    required this.onClose,
  });

  final String handle;
  final VoidCallback onClose;

  @override
  ConsumerState<InviteLinkEditor> createState() => _InviteLinkEditorState();
}

class _InviteLinkEditorState extends ConsumerState<InviteLinkEditor> {
  late final TextEditingController _controller = TextEditingController(
    text: widget.handle,
  )..addListener(_onDraftChanged);
  final Set<String> _taken = {};
  String? _failed;
  String? _pending;

  String get _normalized => normalizeHandle(_controller.text);

  bool get _canSave =>
      _pending == null &&
      isValidHandleShape(_normalized) &&
      _normalized != widget.handle &&
      !_taken.contains(_normalized);

  String? get _error {
    final draft = _normalized;
    if (_taken.contains(draft)) return tr('groups.invite.endTaken');
    if (_failed == draft) return tr('groups.invite.endError');
    if (showsHandleIssue(draft)) return tr('groups.invite.endInvalid');
    return null;
  }

  void _onDraftChanged() => setState(() {});

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_canSave) return;
    final attempt = _normalized;
    setState(() {
      _pending = attempt;
      _failed = null;
    });
    try {
      await saveInviteHandle(ref, attempt);
      if (!mounted) return;
      setState(() => _pending = null);
      if (_normalized != attempt) return;
      FocusScope.of(context).unfocus();
      showTopToast(context, tr('groups.invite.endSaved'));
      widget.onClose();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _pending = null;
        if (error is ApiError && error.code == 'CONFLICT') {
          _taken.add(attempt);
        } else {
          _failed = attempt;
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final error = _error;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: KalloSpacing.sp2),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InviteEditorLabel(label: tr('groups.invite.editTitle')),
          TextField(
            controller: _controller,
            autofocus: true,
            autocorrect: false,
            enableSuggestions: false,
            textCapitalization: TextCapitalization.none,
            maxLength: kHandleMaxLength,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => _save(),
            style: dashBody(),
            decoration: const InputDecoration(
              prefixText: '…/invite/',
              isDense: true,
              counterText: '',
            ),
          ),
          const SizedBox(height: KalloSpacing.sp1),
          Semantics(
            liveRegion: error != null,
            child: Text(
              error ?? tr('groups.invite.editHint'),
              style: dashMeta(
                color: error != null ? KalloColors.danger : kInkMuted,
              ),
            ),
          ),
          const SizedBox(height: KalloSpacing.sp3),
          InviteEditorActions(
            canSave: _canSave,
            saving: _pending != null,
            onSave: _save,
            onCancel: widget.onClose,
          ),
        ],
      ),
    );
  }
}
