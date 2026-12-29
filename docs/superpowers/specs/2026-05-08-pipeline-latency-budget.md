# Pipeline latency budget

## Grounded analyzer

The streaming route and offline page captures use `lib/ai/pipeline/precise-analysis.ts`. The grounded run starts at `lib/ai/pipeline/grounded/orchestrator.ts`. Compare end-to-end wall time separately from stage durations. Candidate retrieval begins during decomposition, the plain read runs concurrently, and the final hold happens after assembly.

| Stage | Default time limit | Override |
| --- | ---: | --- |
| Decomposition | 20 s | `PIPELINE_DECOMPOSITION_TIMEOUT_MS` |
| Matching | 10 s | `PIPELINE_MATCHING_TIMEOUT_MS` |
| Nutrition | 30 s | `PIPELINE_NUTRITION_TIMEOUT_MS` |

See `lib/ai/pipeline/config/stage-timeouts.ts`. A matching deadline stops waiting even if a database read is still settling. The limits are per stage. They do not predict end-to-end latency.

## Verification

For live evaluation, run the smoke or core tier of the pipeline eval ("AI evals" on the team's Google Drive) with configured credentials. These runs can incur provider charges. Compare the same fixtures and model profile across revisions. Its report shows p50, p90 and fixture budget violations. For production, correlate the request and stage traces described in `docs/GOOGLE_CLOUD_RUN.md` with provider attempts. Separate first attempts from retries and fallback.

## Historical calibration

The May 2026 baseline used a retired pipeline, a different matching cascade and a decomposition cache. Its measurements below are historical and cannot establish a regression or improvement for grounded analysis.

| Stage | p50 ≤ | p95 ≤ | Phase B observed (2026-05-08) |
| --- | --- | --- | --- |
| `decomposeMs` (cold) | 8000 | 12000 | p50 7911 / p95 10707 (n=2) |
| `decomposeMs` (L4 HIT) | 50 | 200 | p50 1 / p95 5 (n=8) |
| `matchMs` | 1100 | 2200 | p50 1029 / p95 2163 (n=10) |
| `nutritionMs` (warm) | 12000 | 20000 | p50 10676 / p95 19112 (n=8) |
| `nutritionMs` (cold) | 18000 | 25000 | p50 22926 / p95 24377 (n=2) |
| `assemblyMs` | 200 | 500 | not measured directly (≤ 5 ms in metrics line) |
| **`totalMs` (cold)** | **30000** | **38000** | p50 34370 / p95 34455 (n=2) |
| **`totalMs` (L4 HIT)** | **13000** | **22000** | p50 11708 / p95 19775 (n=8) |
