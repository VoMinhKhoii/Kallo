import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../models/profile/heatmap.dart';
import '../../../models/profile/weight.dart';
import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../../services/http/query.dart';
import '../logic/progress/day_span.dart';
import '../logic/progress/progress_history.dart';
import 'dashboard_load.dart';
import 'dashboard_providers.dart';

final progressArchiveProvider =
    FutureProvider.family<ProgressArchive, DashboardArgs>((ref, args) {
      requireSignedInAs(ref, args.userId);
      ref.watch(olderDaysProvider);
      final api = ref.watch(apiClientProvider);
      final tz = ref.watch(timezoneOffsetReaderProvider)();
      final load = DashboardLoad(ref);
      Future<Map<String, dynamic>> read(String path) => runWithRetry(() {
        load.requireCurrent();
        return api.get('$path?range=${kArchiveDays}d&tz=$tz');
      });
      return load.run(() async {
        final [heatmap, weights] = await Future.wait([
          read('/api/v1/dashboard/heatmap'),
          read('/api/v1/weight/summary'),
        ]);
        return (
          heatmap: HeatmapData.fromJson(heatmap),
          weights: WeightSummaryData.fromJson(weights),
        );
      });
    });
