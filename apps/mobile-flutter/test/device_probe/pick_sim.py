import json
import subprocess
import sys

major, name = sys.argv[1], sys.argv[2]
state = json.load(sys.stdin)
runtimes = [r for r in state["runtimes"] if r.get("isAvailable") and r["name"].startswith(f"iOS {major}")]
runtimes.sort(key=lambda r: [int(n) for n in r["version"].split(".")])
for runtime in reversed(runtimes):
    for device in state["devices"].get(runtime["identifier"], []):
        if device["name"] == name and device.get("isAvailable"):
            print(device["udid"])
            sys.exit()
kind = next(d["identifier"] for d in state["devicetypes"] if d["name"] == name)
for runtime in reversed(runtimes):
    made = subprocess.run(["xcrun", "simctl", "create", "Probe", kind, runtime["identifier"]], capture_output=True, text=True)
    if made.returncode == 0:
        print(made.stdout.strip())
        sys.exit()
sys.exit(f"no {name} on iOS {major}")
