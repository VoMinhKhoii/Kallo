set -euo pipefail
python3 "$PROBE/host.py" > "$OUT/host.txt" 2>&1 &
host_pid=$!
trap 'kill "$host_pid" 2>/dev/null || true' EXIT
curl --fail --retry 12 --retry-connrefused --silent http://127.0.0.1:8765/config
printf '\n'
python3 -u "$PROBE/android.py" 2>&1 | tee "$OUT/result.txt"
