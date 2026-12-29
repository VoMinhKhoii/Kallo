import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';
import 'package:kallo_mobile/features/feedback/logic/feedback_problem.dart';
import 'package:kallo_mobile/features/feedback/logic/feedback_sender.dart';

import 'feedback_server.dart';

FeedbackReport _report({
  String type = 'bug',
  String message = 'The yearly price is missing.',
  String locale = 'en',
}) => FeedbackReport(
  type: type,
  message: message,
  appVersion: '1.0.6',
  platform: 'ios',
  locale: locale,
  route: '/settings/feedback',
);

XFile _image() => XFile.fromData(
  Uint8List.fromList([1, 2, 3]),
  name: 'plan.png',
  mimeType: 'image/png',
);

void main() {
  late FeedbackServer server;
  late FeedbackSender sender;

  setUp(() {
    server = FeedbackServer();
    sender = FeedbackSender();
  });

  for (final (why, answer) in [
    ('the service is down', refuses(503, 'STORAGE_PAUSED')),
    ('the connection drops', drops),
    ('uploads are limited', refuses(429, 'RATE_LIMITED')),
  ]) {
    test('blames the upload when $why and sends no report', () async {
      server.uploads.add(answer);

      final problem = await sender.send(server.api, _report(), image: _image());

      expect(problem, FeedbackProblem.uploadFailed);
      expect(server.sent, isEmpty);
    });
  }

  for (final (why, answer, problem) in [
    ('the connection drops', drops, FeedbackProblem.unconfirmed),
    ('the server fails', refuses(500, 'INTERNAL'), FeedbackProblem.unconfirmed),
    (
      'the hourly limit is reached',
      refuses(429, 'RATE_LIMITED'),
      FeedbackProblem.hourlyLimit,
    ),
    (
      'the server refuses it',
      refuses(400, 'VALIDATION_FAILED'),
      FeedbackProblem.refused,
    ),
  ]) {
    test('reports ${problem.name} when $why', () async {
      server.reports.add(answer);

      expect(await sender.send(server.api, _report()), problem);
    });
  }

  test('a retry repeats the same report and the same upload', () async {
    server.reports.add(drops);
    final image = _image();

    await sender.send(server.api, _report(), image: image);
    final problem = await sender.send(
      server.api,
      _report(locale: 'vi'),
      image: image,
    );

    expect(problem, isNull);
    expect(server.uploaded, 1);
    expect(server.sent, hasLength(2));
    expect(server.sent.first['reportId'], matches(RegExp(r'^[0-9a-f-]{36}$')));
    expect(server.sent.last, server.sent.first);
  });

  for (final (what, report, image) in [
    ('message', _report(message: 'Another message'), null),
    ('topic', _report(type: 'idea'), null),
    ('screenshot', _report(), _image()),
  ]) {
    test('a changed $what takes a new id', () async {
      server.reports.add(drops);

      await sender.send(server.api, _report());
      await sender.send(server.api, report, image: image);

      expect(server.sent, hasLength(2));
      expect(
        server.sent.last['reportId'],
        isNot(server.sent.first['reportId']),
      );
    });
  }

  test('the same words after a success are a new report', () async {
    await sender.send(server.api, _report());
    await sender.send(server.api, _report());

    expect(server.sent.last['reportId'], isNot(server.sent.first['reportId']));
  });
}
