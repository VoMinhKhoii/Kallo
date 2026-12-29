import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../shared/widgets/motion/spring_value.dart';
import '../../logic/composer/composer_modes.dart';
import '../../logic/logging_spacing.dart';
import 'composer_card_surface.dart';
import 'composer_menu.dart';
import 'bar/composer_controls.dart';
import 'bar/composer_field.dart';
import '../relog/mention_text_controller.dart';
import '../voice/voice_bar.dart';
import '../timeline/hidden_while_keyboard_up.dart';

/// Imperative handle for [MealInput] — the RN `MealInputHandle`
/// (`getText` / `clear` / `focus` / `setText`). The feed clears the field on
/// submit and seeds it from suggestion taps.
class MealInputController {
  _MealInputState? _state;

  String getText() => _state?._controller.text ?? '';
  void clear() => _state?._setText('');
  void focus() => _state?._focusNode.requestFocus();
  void setText(String text) => _state?._setText(text);
  void dictate(String? userId, {bool Function()? current}) =>
      _state?._dictate(userId, current);
}

/// Natural-language meal composer: a growing multiline input + submit/stop.
class MealInput extends StatefulWidget {
  const MealInput({
    super.key,
    required this.controller,
    required this.onSubmit,
    required this.modes,
    this.onCancel,
    this.onMenuOpenChanged,
    this.notice,
    this.analyzing = false,
    this.textController,
    this.onSync,
    this.popupSlot,
  });

  final MealInputController controller;
  final ValueChanged<String> onSubmit;
  final VoidCallback? onCancel;

  /// While true the action button shows Stop — but the field stays editable so
  /// a new meal can be typed mid-analysis (requestId-supersede handles it).
  final bool analyzing;

  final ComposerModes modes;
  final ValueChanged<bool>? onMenuOpenChanged;

  /// An optional band across the TOP of the card, inside its border — the
  /// under-logged-day note, so message and remedy read as one object. It
  /// steps aside while the keyboard is up, so the field keeps its line.
  final Widget? notice;

  /// The field's text controller, supplied when the caller needs to read or
  /// tint what is in it — the feed passes its [MentionTextEditingController] so
  /// relog picks render as tinted runs in the real field. Omitted (the
  /// quick-log sheet), the composer owns a plain one.
  final MentionTextEditingController? textController;

  /// Fired whenever the value OR the caret may have moved — the relog picker
  /// keys off the token left of a caret that moves without the text changing.
  final VoidCallback? onSync;

  /// Content stacked above the whole card — the `/` picker, outside the card's
  /// border, the way it floats over the composer on the web.
  final Widget? popupSlot;

  @override
  State<MealInput> createState() => _MealInputState();
}

class _MealInputState extends State<MealInput> {
  /// Owned only when the caller didn't supply one — disposing a borrowed
  /// controller would break the feed the moment the composer rebuilt.
  /// INVARIANT: a caller supplies [MealInput.textController] for this widget's
  /// whole life or never at all (the feed always; the quick-log sheet never).
  /// `late final` bakes that in: starting at null and passing one later would
  /// strand this undisposed, since [dispose] frees it only while
  /// `_ownsController` holds.
  late final MentionTextEditingController _ownedController =
      MentionTextEditingController();
  bool _ownsController = false;

  MentionTextEditingController get _controller =>
      widget.textController ?? _ownedController;

  final FocusNode _focusNode = FocusNode();
  VoiceRequest? _voice;
  VoidCallback? _markEdit;

  void _dictate(String? userId, bool Function()? current) {
    if (_voice != null || userId == null || widget.analyzing) return;
    final before = _controller.text;
    final mode = widget.modes.mode;
    final input = widget.controller;
    _focusNode.unfocus();
    setState(() {
      _voice = VoiceRequest(
        userId: userId,
        previous: before,
        isCurrent:
            () =>
                mounted &&
                input == widget.controller &&
                !widget.analyzing &&
                mode == widget.modes.mode &&
                (current?.call() ?? true) &&
                before == _controller.text,
      );
    });
  }

  void _finishVoice(String? text, VoidCallback? markEdit) {
    if (!mounted) return;
    if (text != null && _voice?.isCurrent() == true) {
      _setText(text);
      _markEdit = markEdit;
    }
    setState(() => _voice = null);
  }

  @override
  void initState() {
    super.initState();
    widget.controller._state = this;
    _ownsController = widget.textController == null;
    _controller.addListener(_onChanged);
    _focusNode.addListener(_rebuild);
  }

  @override
  void didUpdateWidget(MealInput oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.controller != widget.controller) {
      oldWidget.controller._state = null;
      widget.controller._state = this;
    }
    // Move the listener with the controller, or a swapped-in field goes silent.
    if (oldWidget.textController != widget.textController) {
      (oldWidget.textController ?? _ownedController).removeListener(_onChanged);
      _ownsController = widget.textController == null;
      _controller.addListener(_onChanged);
    }
  }

  @override
  void dispose() {
    widget.controller._state = null;
    _controller.removeListener(_onChanged);
    if (_ownsController) _ownedController.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  /// One handler for every "value or caret may have moved" signal. Mentions are
  /// re-located FIRST, so a broken label has dropped its reference before the
  /// picker re-reads the token.
  void _onChanged() {
    _controller.syncMentions();
    widget.onSync?.call();
    _rebuild();
  }

  void _rebuild() => setState(() {});

  void _setText(String text) {
    _markEdit = null;
    _controller.setTextAndSync(text);
  }

  /// A relog pick writes its `/Name` label into the value, so a picks-only
  /// submission is already non-empty text — there is nothing submittable that
  /// lives outside the field.
  bool get _canSubmit => _controller.text.trim().isNotEmpty;

  bool get _grown => _focusNode.hasFocus || _controller.text.isNotEmpty;

  void _submit() {
    if (!_canSubmit || _voice != null) return;
    _markEdit = null;
    HapticFeedback.lightImpact();
    // Drop the keyboard before the answer arrives: it covers half the feed, and
    // leaving focus put meant dismissing it yourself to read the reply. Every
    // flow that wants the field back asks (MealInputController.focus).
    _focusNode.unfocus();
    widget.onSubmit(_controller.text);
  }

  @override
  Widget build(BuildContext context) {
    // The child COUNT is stable — the slot is an empty box when the picker is
    // closed (`feed_composer.dart` passes null): dropping a child changes this
    // subtree's root type, `Widget.canUpdate` fails, and the re-inflated field
    // closes its input connection while the FocusNode still holds focus — that
    // was `/` killing the keyboard. The picker yields first, then the card: a
    // NON-flex child is laid out BEFORE the flex is divided, so the card takes
    // what it needs, capped at the dock it alone outruns on a long message (it
    // spilled DOWN past the keyboard). Unbounded that cap is infinity: a no-op.
    if (_voice case final request?) {
      return ComposerCardSurface(
        child: VoiceBar(request: request, onFinish: _finishVoice),
      );
    }
    return LayoutBuilder(
      builder:
          (context, box) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Flexible(child: widget.popupSlot ?? const SizedBox.shrink()),
              ConstrainedBox(
                constraints: BoxConstraints(maxHeight: box.maxHeight),
                child: ComposerMenu(
                  modes: widget.modes,
                  onOpenChanged: widget.onMenuOpenChanged,
                  builder: _buildCard,
                ),
              ),
            ],
          ),
    );
  }

  Widget _buildCard(BuildContext context, KalloMorphMenuHandle menu) {
    return TextFieldTapRegion(
      child: ComposerCardSurface(
        child: SpringValue(
          target: _grown ? 1 : 0,
          builder:
              (_, spring, _) =>
                  _buildRows(menu, growth: spring.clamp(0.0, 1.0)),
        ),
      ),
    );
  }

  Widget _buildRows(KalloMorphMenuHandle menu, {required double growth}) =>
      Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (widget.notice != null)
            HiddenWhileKeyboardUp(
              child: Padding(
                padding: LoggingSpacing.composerNotice,
                child: widget.notice!,
              ),
            ),
          Flexible(
            child: ComposerField(
              controller: _controller,
              onChanged: (_) {
                _markEdit?.call();
                _markEdit = null;
              },
              focusNode: _focusNode,
              growth: growth,
              cheat: widget.modes.cheatOn && _grown,
              extraControl:
                  widget.modes.onVoice != null && widget.modes.onCamera != null,
              controls: ComposerControls(
                modes: widget.modes,
                menu: menu,
                grown: _grown,
                growth: growth,
                analyzing: widget.analyzing,
                canSubmit: _canSubmit,
                onSubmit: _submit,
                onCancel: widget.onCancel,
              ),
            ),
          ),
        ],
      );
}
