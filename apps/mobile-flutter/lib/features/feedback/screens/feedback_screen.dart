import 'dart:io' show File, Platform;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../services/http/api_client.dart';
import '../../../shared/widgets/chrome/sub_page_header.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../shared/widgets/surface/scroll_separator.dart';
import '../logic/feedback_problem.dart';
import '../logic/feedback_sender.dart';
import '../widgets/feedback_form.dart';
import '../widgets/feedback_success.dart';

/// Marketing version — kept in sync with `pubspec.yaml` (no `package_info_plus`
/// dependency), mirroring the `_appVersion` constant in the settings screen.
const String _appVersion = '1.0.7';

const int _maxScreenshotBytes = 5 * 1024 * 1024;

/// In-app feedback (bug report / ingredient request / idea). Pushed from the
/// settings list; posts to `/api/v1/feedback` with an optional screenshot and
/// auto-captured context (platform, app version, locale, current route).
///
/// Chrome-wise it is a settings sub-page like any other: [PageHeader] carries
/// the title beside the back chevron and the body never repeats it.
class FeedbackScreen extends ConsumerStatefulWidget {
  const FeedbackScreen({super.key});

  @override
  ConsumerState<FeedbackScreen> createState() => _FeedbackScreenState();
}

class _FeedbackScreenState extends ConsumerState<FeedbackScreen> {
  String _type = 'bug';
  final _message = TextEditingController();
  XFile? _image;
  final _sender = FeedbackSender();
  bool _picking = false;
  bool _busy = false;
  bool _sent = false;
  FeedbackProblem? _problem;

  @override
  void initState() {
    super.initState();
    // The character counter and the submit button's enabled state both read
    // the controller, so every keystroke has to rebuild the form.
    _message.addListener(_onMessageChanged);
  }

  @override
  void dispose() {
    _message.removeListener(_onMessageChanged);
    _message.dispose();
    super.dispose();
  }

  void _onMessageChanged() {
    if (mounted) setState(() {});
  }

  void _changeType(String type) {
    if (!_busy) setState(() => _type = type);
  }

  Future<void> _pickImage() async {
    if (_busy || _picking) return;
    setState(() => _picking = true);
    try {
      final picked = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 1600,
        imageQuality: 85,
      );
      if (picked == null || !mounted) return;
      // Enforce the 5 MB cap up front so slow uploads don't get rejected by the
      // server after the whole file has been sent.
      final length = await File(picked.path).length();
      if (!mounted) return;
      if (length > _maxScreenshotBytes) {
        setState(() {
          _image = null;
          _problem = FeedbackProblem.screenshotTooLarge;
        });
        return;
      }
      setState(() {
        _image = picked;
        _problem = null;
      });
    } on PlatformException {
      // Distinguish a permission denial from a plain cancellation.
      if (mounted) {
        setState(() => _problem = FeedbackProblem.photoPermission);
      }
    } catch (_) {
      // Cancellation / unknown — leave the form as-is.
    } finally {
      if (mounted) setState(() => _picking = false);
    }
  }

  String? _platform() {
    if (Platform.isIOS) return 'ios';
    if (Platform.isAndroid) return 'android';
    return null;
  }

  String _currentRoute() {
    try {
      return GoRouter.of(
        context,
      ).routerDelegate.currentConfiguration.uri.toString();
    } catch (_) {
      return '/settings';
    }
  }

  Future<void> _submit() async {
    final message = _message.text.trim();
    if (message.isEmpty || _busy || _picking) return;
    final report = FeedbackReport(
      type: _type,
      message: message,
      appVersion: _appVersion,
      platform: _platform(),
      locale: context.locale.languageCode,
      route: _currentRoute(),
    );
    setState(() {
      _busy = true;
      _problem = null;
    });
    final problem = await _sender.send(
      ref.read(apiClientProvider),
      report,
      image: _image,
    );
    if (!mounted) return;
    setState(() {
      _busy = false;
      _problem = problem;
      _sent = problem == null;
    });
  }

  void _reset() {
    setState(() {
      _sent = false;
      // Keep the last-selected type — a follow-up is often the same kind.
      _message.clear();
      _image = null;
      _problem = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Screen(
      bottom: false,
      child: ScrollSeparator(
        // The same header as every settings sub-page — this is one, pushed
        // from the settings list; it just lives in its own feature.
        header: SubPageHeader(
          title: tr('settings.feedback.title'),
          parentTitle: tr('settings.title'),
        ),
        child:
            _sent
                ? FeedbackSuccess(
                  onDone: () => Navigator.of(context).pop(),
                  onSendAnother: _reset,
                )
                : FeedbackForm(
                  type: _type,
                  onTypeChanged: _changeType,
                  message: _message,
                  image: _image,
                  busy: _busy,
                  picking: _picking,
                  problem: _problem,
                  onPickImage: _pickImage,
                  onRemoveImage:
                      () => setState(() {
                        _image = null;
                        _problem = null;
                      }),
                  onSubmit: _submit,
                ),
      ),
    );
  }
}
