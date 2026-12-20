import 'api_error.dart';

bool isAccessLoss(Object? error) =>
    error is ApiError && (error.status == 401 || error.status == 403);
