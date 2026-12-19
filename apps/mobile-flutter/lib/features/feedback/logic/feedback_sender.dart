import 'package:image_picker/image_picker.dart';
import 'package:uuid/uuid.dart';

import '../../../models/http/api_error.dart';
import '../../../services/http/api_client.dart';
import 'feedback_problem.dart';

class FeedbackReport {
  const FeedbackReport({
    required this.type,
    required this.message,
    required this.appVersion,
    required this.platform,
    required this.locale,
    required this.route,
  });

  final String type;
  final String message;
  final String appVersion;
  final String? platform;
  final String locale;
  final String route;
}

class _Attempt {
  _Attempt(this.report, this.screenshotPath);

  final String reportId = const Uuid().v4();
  final FeedbackReport report;
  final String? screenshotPath;

  bool carries(FeedbackReport other, String? otherPath) =>
      report.type == other.type &&
      report.message == other.message &&
      screenshotPath == otherPath;
}

class FeedbackSender {
  XFile? _uploadedImage;
  String? _uploadedPath;
  _Attempt? _attempt;

  Future<FeedbackProblem?> send(
    ApiClient api,
    FeedbackReport report, {
    XFile? image,
  }) async {
    String? screenshotPath;
    if (image != null) {
      try {
        screenshotPath = await _pathFor(api, image);
      } catch (_) {
        return FeedbackProblem.uploadFailed;
      }
    }
    final last = _attempt;
    final attempt =
        last != null && last.carries(report, screenshotPath)
            ? last
            : _Attempt(report, screenshotPath);
    _attempt = attempt;
    try {
      await _submit(api, attempt);
    } on ApiError catch (e) {
      if (e.status == 408 || e.status >= 500) {
        return FeedbackProblem.unconfirmed;
      }
      return e.code == 'RATE_LIMITED'
          ? FeedbackProblem.hourlyLimit
          : FeedbackProblem.refused;
    } catch (_) {
      return FeedbackProblem.unconfirmed;
    }
    _attempt = null;
    _uploadedImage = null;
    _uploadedPath = null;
    return null;
  }

  Future<String> _submit(ApiClient api, _Attempt attempt) {
    final report = attempt.report;
    return api.submitFeedback(
      reportId: attempt.reportId,
      type: report.type,
      message: report.message,
      screenshotPath: attempt.screenshotPath,
      appVersion: report.appVersion,
      platform: report.platform,
      locale: report.locale,
      route: report.route,
    );
  }

  Future<String> _pathFor(ApiClient api, XFile image) async {
    final known = _uploadedPath;
    if (known != null && identical(_uploadedImage, image)) return known;
    final path = await api.uploadFeedbackScreenshot(
      bytes: await image.readAsBytes(),
      filename: image.name,
      contentType: _contentTypeFor(image),
    );
    _uploadedImage = image;
    _uploadedPath = path;
    return path;
  }

  String _contentTypeFor(XFile file) {
    final mime = file.mimeType;
    if (mime != null && mime.isNotEmpty) return mime;
    final name = file.name.toLowerCase();
    if (name.endsWith('.png')) return 'image/png';
    if (name.endsWith('.webp')) return 'image/webp';
    return 'image/jpeg';
  }
}
