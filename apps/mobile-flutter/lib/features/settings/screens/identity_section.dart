import 'dart:async';
import 'dart:io' show File;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../../shared/widgets/feedback/loading/load_swap.dart';
import '../../../models/social/circle.dart';
import '../../../services/auth/session_provider.dart';
import '../../../shared/logic/keyed_action_lock.dart';
import '../../../shared/widgets/feedback/error_note.dart';
import '../../../shared/widgets/form/kallo_text_field.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../shared/widgets/avatar/profile_avatar.dart';
import '../../../shared/widgets/surface/scroll_separator.dart';
import '../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../shared/widgets/feedback/skeleton.dart';
import '../../../shared/widgets/toast/top_toast.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';
import '../../circle/data/circle_providers.dart';
import '../logic/settings_spacing.dart';
import '../widgets/profile/identity_load_error.dart';
import '../widgets/profile/photo_action_sheet.dart';
import '../../../shared/widgets/form/save_dock.dart';
import '../../../shared/widgets/chrome/sub_page_header.dart';
import '../../../shared/widgets/typography/section_header_row.dart';
import '../../../models/http/api_error.dart';

const int _maxAvatarBytes = 5 * 1024 * 1024;
const int _displayNameMax = 50;

enum IdentityOperation { photo, name }

/// Identity editor — avatar photo + "what should we call you". Pushed from
/// the settings list. Renaming re-derives the invite handle server-side, so
/// the screen warns that old invite links stop working. Mirrors the web
/// settings identity panel against the same `/api/v1/groups/profile/*` REST
/// contract.
class IdentityScreen extends ConsumerStatefulWidget {
  const IdentityScreen({super.key});

  static const photoProgressKey = ValueKey('identity-photo-progress');

  @override
  ConsumerState<IdentityScreen> createState() => _IdentityScreenState();
}

class _IdentityScreenState extends ConsumerState<IdentityScreen> {
  final _name = TextEditingController();
  String? _seededFor;
  String? _rejectedName;
  late final _action = KeyedActionLock<IdentityOperation>(
    onChange: () {
      if (mounted) setState(() {});
    },
  );

  bool get _busy => _action.locked;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  String _contentTypeFor(XFile file) {
    final mime = file.mimeType;
    if (mime != null && mime.isNotEmpty) return mime;
    final name = file.name.toLowerCase();
    if (name.endsWith('.png')) return 'image/png';
    if (name.endsWith('.webp')) return 'image/webp';
    return 'image/jpeg';
  }

  Future<void> _pickAndUpload() async {
    if (_busy) return;
    try {
      final picked = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 1024,
        imageQuality: 85,
      );
      if (picked == null || !mounted) return;
      await _action.run(IdentityOperation.photo, () async {
        // Check the on-disk size before reading the whole file into memory — a
        // large PNG/HEIC that bypassed picker compression shouldn't be buffered
        // just to reject it.
        final file = File(picked.path);
        if (await file.length() > _maxAvatarBytes) {
          if (!mounted) return;
          showTopToast(context, tr('settings.identity.avatarTooLarge'));
          return;
        }
        final bytes = await file.readAsBytes();
        if (!mounted) return;
        await uploadCircleAvatar(
          ref,
          bytes: bytes,
          filename: picked.name,
          contentType: _contentTypeFor(picked),
        );
        if (!mounted) return;
        showTopToast(context, tr('settings.identity.avatarSaved'));
      });
    } on PlatformException {
      if (mounted) {
        showTopToast(context, tr('settings.feedback.photoPermission'));
      }
    } on ApiError {
      if (mounted) showTopToast(context, tr('settings.identity.avatarError'));
    } catch (_) {
      // Cancellation / unknown — leave the screen as-is.
    }
  }

  Future<void> _removeAvatar() async {
    await _action.run(IdentityOperation.photo, () async {
      try {
        await removeCircleAvatar(ref);
        if (!mounted) return;
        showTopToast(context, tr('settings.identity.avatarRemoved'));
      } on ApiError {
        if (mounted) showTopToast(context, tr('settings.identity.avatarError'));
      }
    });
  }

  Future<void> _saveName(CircleProfile profile) async {
    final next = _name.text.trim();
    final saved = profile.displayName?.trim() ?? '';
    if (_busy || next == saved) return;
    // Every other path here toasts — an empty name shouldn't be a silent no-op.
    if (next.isEmpty) {
      showTopToast(context, tr('settings.identity.nameRequired'));
      return;
    }
    final owner = _seededFor;
    setState(() => _rejectedName = null);
    await _action.run(IdentityOperation.name, () async {
      try {
        await renameCircleProfile(ref, next);
        if (!mounted) return;
        showTopToast(context, tr('settings.identity.nameSaved'));
      } catch (_) {
        if (mounted && _seededFor == owner) {
          setState(() => _rejectedName = next);
        }
      }
    });
  }

  CircleProfile? _visibleProfile(
    AsyncValue<CircleProfile> profileAsync,
    String? userId,
  ) {
    final profile = profileAsync.valueOrNull;
    if (profile == null || userId == null || profile.userId != userId) {
      return null;
    }
    final error = profileAsync.error;
    if (error is ApiError && (error.status == 401 || error.status == 403)) {
      return null;
    }
    return profile;
  }

  void _retryProfile() {
    if (ref.read(myCircleProfileProvider).isLoading) return;
    ref.invalidate(myCircleProfileProvider);
  }

  bool get _nameRejected =>
      _rejectedName != null && _rejectedName == _name.text.trim();

  @override
  Widget build(BuildContext context) {
    final userId = ref.watch(signedInUserIdProvider);
    final profileAsync = ref.watch(myCircleProfileProvider);
    final profile = _visibleProfile(profileAsync, userId);
    // Seed the field BEFORE anything reads it: the dock's "changed?" compares
    // this text with the saved name, and an unseeded field reads as an edit.
    if (profile != null && _seededFor != profile.userId) {
      _seededFor = profile.userId;
      _rejectedName = null;
      _name.text = profile.displayName?.trim() ?? '';
    }

    return Screen(
      bounded: true,
      bottom: false,
      child: ScrollSeparator(
        header: SubPageHeader(
          title: tr('settings.identity.title'),
          parentTitle: tr('settings.title'),
        ),
        overlay: profile != null ? _dock(profile) : null,
        child: LoadSwap(
          placeholder: const _IdentitySkeleton(),
          child:
              profile != null
                  ? _body(profile)
                  : profileAsync.hasError
                  ? IdentityLoadError(
                    busy: profileAsync.isLoading,
                    onRetry: _retryProfile,
                  )
                  : null,
        ),
      ),
    );
  }

  /// The name as saved, so the dock can tell an edit from a no-op.
  bool _nameChanged(CircleProfile profile) =>
      _name.text.trim() != (profile.displayName?.trim() ?? '');

  Widget _dock(CircleProfile profile) => SaveDock(
    visible: _nameChanged(profile),
    loading: _action.isPending(IdentityOperation.name),
    enabled: !_busy,
    label: tr('settings.identity.nameSave'),
    onPressed: () => unawaited(_saveName(profile)),
  );

  Future<void> _editPhoto(CircleProfile profile) async {
    if (_busy) return;
    final action = await showPhotoActions(
      context,
      hasCustomAvatar: profile.hasCustomAvatar,
    );
    switch (action) {
      case PhotoAction.pick:
        await _pickAndUpload();
      case PhotoAction.remove:
        await _removeAvatar();
      case null:
        break;
    }
  }

  Widget _body(CircleProfile profile) {
    final padding = SettingsSpacing.rowList(context);
    return ListView(
      padding: padding.copyWith(bottom: padding.bottom + SaveDock.clearance),
      children: [
        // ── Avatar — the picture, and one quiet way to change it ─────────
        Center(child: ProfileAvatarDisc(profile: profile, size: 88)),
        Center(
          child: CupertinoButton(
            minimumSize: const Size.square(KalloIcons.hit),
            padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp3),
            onPressed: _busy ? null : () => unawaited(_editPhoto(profile)),
            child: _photoLabel(),
          ),
        ),
        const SizedBox(height: KalloSpacing.sp3),

        // ── Name — the field, and what renaming costs ────────────────────
        GroupLabel(tr('settings.identity.nameLabel')),
        const SizedBox(height: SettingsSpacing.label),
        KalloTextField(
          controller: _name,
          maxLength: _displayNameMax,
          hintText: tr('settings.identity.namePlaceholder'),
          textInputAction: TextInputAction.done,
          onChanged: (_) => setState(() => _rejectedName = null),
          onSubmitted: (_) => _saveName(profile),
        ),
        const SizedBox(height: KalloSpacing.sp2),
        if (_nameRejected) ...[
          ErrorNote(tr('settings.identity.nameSaveFailed')),
          const SizedBox(height: KalloSpacing.sp2),
        ],
        Text(tr('settings.identity.linkWarning'), style: dashMeta()),
      ],
    );
  }

  Widget _photoLabel() {
    final label = Text(tr('settings.identity.avatarEdit'), style: dashBody());
    if (!_action.isPending(IdentityOperation.photo)) return label;
    return Stack(
      alignment: Alignment.center,
      children: [
        Opacity(opacity: 0, alwaysIncludeSemantics: true, child: label),
        const CupertinoActivityIndicator(
          key: IdentityScreen.photoProgressKey,
          radius: 9,
        ),
      ],
    );
  }
}

class _IdentitySkeleton extends StatelessWidget {
  const _IdentitySkeleton();

  @override
  Widget build(BuildContext context) => Semantics(
    label: tr('common.loading'),
    child: SkeletonPulse(
      child: ListView(
        padding: SettingsSpacing.rowList(context),
        children: [
          const Center(child: SkeletonCircle(size: 88)),
          SizedBox(
            height: KalloIcons.hit,
            child: Center(child: TextBone(dashBody(), width: 104)),
          ),
          const SizedBox(height: KalloSpacing.sp3),
          TextBone(kGroupLabel(), width: 56),
          const SizedBox(height: SettingsSpacing.label),
          const SkeletonBar(height: 52, radius: KalloRadii.pill),
          const SizedBox(height: KalloSpacing.sp2),
          TextBone(dashMeta(), widthFactor: 0.9),
          TextBone(dashMeta(), widthFactor: 0.6),
        ],
      ),
    ),
  );
}
