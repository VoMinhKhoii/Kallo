import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/handle_validation.dart';
import 'link/profile_writes.dart';

class DisplayNameRow extends ConsumerStatefulWidget {
  const DisplayNameRow({super.key, required this.profile});

  final CircleProfile profile;

  @override
  ConsumerState<DisplayNameRow> createState() => _DisplayNameRowState();
}

class _DisplayNameRowState extends ConsumerState<DisplayNameRow> {
  late String _saved = _nameOf(widget);
  late final TextEditingController _controller = TextEditingController(
    text: _saved,
  )..addListener(_onDraftChanged);
  String? _pending;
  String? _failed;

  static String _nameOf(DisplayNameRow row) =>
      row.profile.displayName?.trim() ?? '';

  String get _draft => _controller.text.trim();

  bool get _changed => _draft.isNotEmpty && _draft != _saved;

  void _onDraftChanged() => setState(() {});

  @override
  void didUpdateWidget(DisplayNameRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    final name = _nameOf(widget);
    if (name == _nameOf(oldWidget)) return;
    final untouched = _draft == _saved;
    _saved = name;
    if (untouched) _controller.text = name;
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_pending != null || !_changed) return;
    final attempt = _draft;
    setState(() {
      _pending = attempt;
      _failed = null;
    });
    try {
      await saveInviteDisplayName(ref, attempt);
      if (!mounted) return;
      setState(() {
        _pending = null;
        _saved = attempt;
      });
      if (_draft != attempt) return;
      FocusScope.of(context).unfocus();
      showTopToast(context, tr('groups.invite.appearSaved'));
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _pending = null;
        _failed = attempt;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final saving = _pending != null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 60),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ExcludeSemantics(
                      child: Text(
                        tr('groups.invite.appearTitle'),
                        style: dashMeta(),
                      ),
                    ),
                    Semantics(
                      label: tr('groups.invite.appearTitle'),
                      child: TextField(
                        controller: _controller,
                        maxLength: kDisplayNameMax,
                        textInputAction: TextInputAction.done,
                        textCapitalization: TextCapitalization.words,
                        onSubmitted: (_) => _save(),
                        style: dashBody(),
                        decoration: InputDecoration(
                          hintText: tr('groups.invite.appearPlaceholder'),
                          isCollapsed: true,
                          contentPadding: EdgeInsets.zero,
                          filled: false,
                          counterText: '',
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              if (_changed || saving)
                CupertinoButton(
                  minimumSize: const Size.square(KalloIcons.hit),
                  padding: const EdgeInsets.only(
                    left: KalloSpacing.sp3,
                    top: KalloSpacing.sp5,
                  ),
                  onPressed: saving ? null : _save,
                  child:
                      saving
                          ? const CupertinoActivityIndicator(radius: 9)
                          : Text(
                            tr('groups.invite.save'),
                            style: kButtonLabel(),
                          ),
                ),
            ],
          ),
        ),
        if (_failed != null && _failed == _draft)
          Padding(
            padding: const EdgeInsets.only(bottom: KalloSpacing.sp2),
            child: Semantics(
              liveRegion: true,
              child: Text(
                tr('groups.invite.appearError'),
                style: dashMeta(color: KalloColors.danger),
              ),
            ),
          ),
      ],
    );
  }
}
