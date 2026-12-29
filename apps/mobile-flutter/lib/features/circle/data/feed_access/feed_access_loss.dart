import '../../../../models/http/api_error.dart';

bool isFeedAccessLost(Object? error) =>
    error is ApiError && const {401, 403, 404}.contains(error.status);
