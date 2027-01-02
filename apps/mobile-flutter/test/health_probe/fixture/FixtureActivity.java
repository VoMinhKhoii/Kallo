package fit.kallo.healthfixture;

import android.app.Activity;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.AggregateRecordsResponse;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.InsertRecordsResponse;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.RecordIdFilter;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.Metadata;
import android.health.connect.datatypes.NutritionRecord;
import android.health.connect.datatypes.Record;
import android.health.connect.datatypes.StepsRecord;
import android.health.connect.datatypes.WeightRecord;
import android.health.connect.datatypes.units.Energy;
import android.health.connect.datatypes.units.Mass;
import android.os.Bundle;
import android.os.OutcomeReceiver;
import android.util.Log;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;

public final class FixtureActivity extends Activity {
    private HealthConnectManager manager;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        manager = getSystemService(HealthConnectManager.class);
        var action = getIntent().getStringExtra("check");
        if (action == null) return;
        getWindow().getDecorView().postDelayed(() -> {
            try {
                run(action);
            } catch (RuntimeException error) {
                fail(action, error.getClass().getSimpleName());
            }
        }, 700);
    }

    private void run(String action) {
        switch (action) {
            case "seed" -> seed();
            case "seed-ui" -> insert(action, List.of(weight("ui-weight", -1), steps("ui-steps", 0, 800)));
            case "add-old" -> insert(action, List.of(weight("external-old", -7)));
            case "delete-weight" -> manager.deleteRecords(
                List.of(RecordIdFilter.fromClientRecordId(WeightRecord.class, "external-weight")),
                getMainExecutor(), outcome(action, result -> true));
            case "audit-update" -> nutrition(action, rows -> rows.size() == 1
                && rows.get(0).getEnergy().getInCalories() == 400000.0
                && rows.get(0).getIron() == null);
            case "audit-delete" -> nutrition(action, List::isEmpty);
            case "audit-ui" -> nutrition(action, rows -> {
                var hasMeals = rows.stream().anyMatch(record ->
                    "Probe meal A".equals(record.getMealName()))
                    && rows.stream().anyMatch(record -> "Probe meal B".equals(record.getMealName()));
                if (hasMeals) auditUiWeight();
                return hasMeals;
            });
            case "aggregate" -> aggregate();
            default -> fail(action, "unknown fixture check");
        }
    }

    private void seed() {
        boolean second = getPackageName().endsWith(".second");
        var records = new ArrayList<Record>();
        records.add(steps("external-steps", -4, second ? 400 : 900));
        if (!second) {
            records.add(weight("external-weight", -4));
            var at = at(-2);
            records.add(new NutritionRecord.Builder(metadata("foreign-meal"), at, at.plusMillis(1))
                .setMealName("Foreign synthetic meal").build());
        }
        insert("seed", records);
    }

    private void aggregate() {
        var filter = new TimeInstantRangeFilter.Builder()
            .setStartTime(at(-5)).setEndTime(at(-3)).build();
        var request = new AggregateRecordsRequest.Builder<Long>(filter)
            .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
        manager.aggregate(request, getMainExecutor(), outcome("aggregate", response -> {
            Long count = response.get(StepsRecord.STEPS_COUNT_TOTAL);
            if (count == null || (count != 400 && count != 900)) return false;
            try (var file = openFileOutput("aggregate", MODE_PRIVATE)) {
                file.write(count.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
            } catch (IOException error) {
                return false;
            }
            return true;
        }));
    }

    private void nutrition(String action, Predicate<List<NutritionRecord>> verify) {
        var request = new ReadRecordsRequestUsingFilters.Builder<>(NutritionRecord.class)
            .setTimeRangeFilter(range()).build();
        manager.readRecords(request, getMainExecutor(), outcome(action, response ->
            verify.test(response.getRecords().stream().filter(record ->
                record.getMetadata().getDataOrigin().getPackageName().equals("fit.kallo.app")
            ).collect(java.util.stream.Collectors.toList()))));
    }

    private void auditUiWeight() {
        var request = new ReadRecordsRequestUsingFilters.Builder<>(WeightRecord.class)
            .setTimeRangeFilter(range()).build();
        manager.readRecords(request, getMainExecutor(), outcome("audit-ui-weight", response ->
            response.getRecords().stream().anyMatch(record ->
                record.getMetadata().getDataOrigin().getPackageName().equals("fit.kallo.app")
                    && record.getWeight().getInGrams() == 69000)));
    }

    private TimeInstantRangeFilter range() {
        return new TimeInstantRangeFilter.Builder()
            .setStartTime(at(-9)).setEndTime(Instant.now()).build();
    }

    private void insert(String action, List<Record> rows) {
        manager.insertRecords(rows, getMainExecutor(), outcome(action, result ->
            result.getRecords().size() == rows.size()));
    }

    private WeightRecord weight(String id, int days) {
        return new WeightRecord.Builder(metadata(id), at(days), Mass.fromGrams(71000)).build();
    }

    private StepsRecord steps(String id, int days, long count) {
        var start = days == 0 ? Instant.now().minusSeconds(1) : at(days);
        return new StepsRecord.Builder(metadata(id), start, start.plusMillis(days == 0 ? 500 : 60000), count).build();
    }

    private Instant at(int days) {
        return LocalDate.now().plusDays(days).atStartOfDay(ZoneId.systemDefault()).toInstant();
    }

    private Metadata metadata(String id) {
        return new Metadata.Builder().setClientRecordId(id).setClientRecordVersion(1)
            .setRecordingMethod(Metadata.RECORDING_METHOD_MANUAL_ENTRY).build();
    }

    private <T> OutcomeReceiver<T, HealthConnectException> outcome(String action, Predicate<T> check) {
        return new OutcomeReceiver<T, HealthConnectException>() {
            @Override public void onResult(T result) {
                if (check.test(result)) Log.i("HealthFixture", "PASS " + action);
                else fail(action, "unexpected fixture result");
            }

            @Override public void onError(HealthConnectException error) {
                fail(action, "platform code " + error.getErrorCode());
            }
        };
    }

    private void fail(String action, String reason) {
        Log.e("HealthFixture", "FAIL " + action + " " + reason);
    }
}
