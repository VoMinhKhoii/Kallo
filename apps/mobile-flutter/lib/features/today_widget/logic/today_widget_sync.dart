import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/session_provider.dart';
import '../../dashboard/data/dashboard_providers.dart' as dash;
import '../../dashboard/data/logging_day.dart' as dash_day;
import '../../logging/data/logging_keys.dart';
import '../../logging/data/logging_models.dart';
import '../../logging/data/logging_providers.dart';
import '../../onboarding/providers/onboarding_providers.dart';
import '../data/today_widget_day.dart';
import '../data/today_widget_record_store.dart';
import '../data/today_widget_store.dart';
import 'today_widget_copy.dart';
import 'today_widget_link.dart';
import 'today_widget_snapshot.dart';
import '../../../shared/regional/regional.dart';

class TodayWidgetSync extends ConsumerStatefulWidget {
  const TodayWidgetSync({
    required this.child,
    this.now = DateTime.now,
    super.key,
  });

  final Widget child;
  final DateTime Function() now;

  @override
  ConsumerState<TodayWidgetSync> createState() => _TodayWidgetSyncState();
}

class _TodayWidgetSyncState extends ConsumerState<TodayWidgetSync>
    with WidgetsBindingObserver {
  late String _today = todayDateString(widget.now());
  bool _accountKnown = false;
  bool _restoring = false;
  bool _refreshFailed = false;
  String? _userId;
  LoggingProfile? _profile;
  TodayWidgetDay? _day;
  var _todayCopy = _newTodayCopy();
  var _logCopy = _newLogCopy();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) return;
    final today = todayDateString(widget.now());
    setState(() {
      if (today != _today) _startCopies();
      _today = today;
    });
  }

  @override
  Widget build(BuildContext context) {
    final snapshot = _snapshot(context.locale.toString());
    if (snapshot != null) {
      Future.microtask(() => ref.read(todayWidgetStoreProvider).save(snapshot));
    }
    return TodayWidgetLink(child: widget.child);
  }

  Map<String, Object?>? _snapshot(String locale) {
    if (ref.watch(sessionProvider).isLoading) return null;
    final userId = ref.watch(signedInUserIdProvider);
    if (!_accountKnown || userId != _userId) _switchTo(userId);
    if (userId == null) {
      return todayWidgetSignedOut(
        date: _today,
        locale: locale,
        regional: context.regional,
        tr: tr,
      );
    }
    _follow(userId);
    final profile = _profile;
    final day = _day;
    if (profile == null || day == null) {
      if (_restoring) return null;
      return todayWidgetWaiting(
        date: _today,
        locale: locale,
        regional: context.regional,
        tr: tr,
      );
    }
    final stale = _refreshFailed && day.date == _today;
    unawaited(
      ref
          .read(todayWidgetRecordStoreProvider)
          .save(TodayWidgetRecord(profile: profile, day: day, stale: stale)),
    );
    return todayWidgetSnapshot(
      date: day.date,
      locale: locale,
      regional: context.regional,
      profile: profile,
      meals: day.meals,
      staleSince: stale ? day.syncedAt : null,
      tr: tr,
    );
  }

  void _switchTo(String? userId) {
    final coldStart = !_accountKnown;
    _accountKnown = true;
    _userId = userId;
    _profile = null;
    _day = null;
    _startCopies();
    _restoring = coldStart && userId != null;
    final records = ref.read(todayWidgetRecordStoreProvider);
    unawaited(_restoring ? records.load().then(_restore) : records.clear());
  }

  void _restore(TodayWidgetRecord? saved) {
    if (!mounted || !_restoring) return;
    setState(() {
      _restoring = false;
      if (saved == null || saved.profile.userId != _userId) return;
      _profile ??= saved.profile;
      if (_day != null) return;
      _day = saved.day;
      if (saved.stale && saved.day.date == _today) _refreshFailed = true;
    });
  }

  void _follow(String userId) {
    final args = (userId: userId, date: _today);
    final today = _watchCopy(dash.loggingDayProvider(args), _todayCopy);
    final log = _watchCopy(
      loggingDayProvider(LoggingDayArgs(userId, _today)),
      _logCopy,
    );
    final profile = ref.watch(profileProvider);
    if (!profile.isLoading && !profile.hasError && profile.hasValue) {
      _profile = LoggingProfile.fromProfileRow(
        userId,
        profile.valueOrNull?.raw,
      );
    }

    final todayFailed = _todayCopy.takeFailure(today);
    final logFailed = _logCopy.takeFailure(log);
    if (todayFailed || logFailed) _refreshFailed = true;

    final now = widget.now();
    final todayReading = _todayCopy.take(today, now);
    final logReading = _logCopy.take(log, now);
    final newest = _newest(todayReading, logReading);
    if (newest == null) return;
    if (newest.fetched) _refreshFailed = false;
    _day = TodayWidgetDay(
      date: _today,
      meals: newest.meals,
      syncedAt: newest.syncedAt,
    );
  }

  AsyncValue<T> _watchCopy<T extends Object>(
    ProviderListenable<AsyncValue<T>> provider,
    TodayWidgetCopy<T> copy,
  ) {
    ref.listen(provider, (_, next) => copy.land(next, widget.now()));
    return ref.watch(provider);
  }

  void _startCopies() {
    _refreshFailed = false;
    _todayCopy = _newTodayCopy();
    _logCopy = _newLogCopy();
  }
}

TodayWidgetReading? _newest(
  TodayWidgetReading? today,
  TodayWidgetReading? log,
) {
  if (today == null || log == null) return log ?? today;
  return log.landedAt.isBefore(today.landedAt) ? today : log;
}

TodayWidgetCopy<dash_day.LoggingDayData> _newTodayCopy() => TodayWidgetCopy(
  mealsOf:
      (day) => [
        for (final m in day.persistedMeals)
          (
            loggedAt: m.loggedAt,
            rawInput: m.rawInput,
            kcal: m.nutrition.caloriesKcal,
            protein: m.nutrition.proteinG,
            carbs: m.nutrition.carbohydrateG,
            fat: m.nutrition.fatG,
          ),
      ],
);

TodayWidgetCopy<LoggingDayData> _newLogCopy() => TodayWidgetCopy(
  isLocalEdit:
      (before, after) =>
          identical(before.pendingConfirmations, after.pendingConfirmations),
  mealsOf:
      (day) => [
        for (final m in day.persistedMeals)
          (
            loggedAt: m.loggedAt,
            rawInput: m.rawInput,
            kcal: m.nutrition.caloriesKcal,
            protein: m.nutrition.proteinG,
            carbs: m.nutrition.carbohydrateG,
            fat: m.nutrition.fatG,
          ),
      ],
);
