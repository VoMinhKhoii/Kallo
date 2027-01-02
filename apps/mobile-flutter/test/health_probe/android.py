import os
import re
import sys

from device import (
    BRIDGE, KALLO, OUT, PERMISSION, FIXTURE, MODE, adb, answer, bridge,
    bridge_begin, bridge_end, find, fixture, grant, host, install, log,
    health_prompt, permission_screen, screen, sh, shot, start, tap, wait_for, words,
)

def request():
    for _ in range(2):
        pending = bridge_begin("Request")
        answer(False)
        bridge_end(pending)

    pending = bridge_begin("Request")

    def outcome():
        if log().count(pending[0]) > pending[2]:
            return "returned"
        nodes = health_prompt()
        if nodes:
            deny = permission_screen(nodes)
            tap(deny)
            return "prompted"
        return None

    result = wait_for(outcome, "return after two refusals", 40)
    bridge_end(pending)
    print(f"PASS request after two refusals ({result})", flush=True)

def recreate():
    flags = ("user-set", "user-fixed")
    sh("pm", "clear-permission-flags", KALLO, PERMISSION + "WRITE_NUTRITION", *flags)
    before = log().count("activity created")
    pending = bridge_begin("Request")
    wait_for(health_prompt, "sheet before activity recreation")
    try:
        sh("am", "broadcast", "-a", "fit.kallo.app.probe.RECREATE", "-p", KALLO)
        wait_for(lambda: log().count("activity created") > before, "activity recreation", 30)
        answer(False)
        bridge_end(pending)
        assert "Reply already submitted" not in log(), "duplicate Flutter reply"
        print("PASS one response after activity recreation", flush=True)
    finally:
        deny = permission_screen(screen())
        if deny:
            tap(deny)
        sh("am", "force-stop", KALLO)
        start(BRIDGE)

def own():
    fixture("first", "seed", install=True)
    grant(KALLO, "WRITE_NUTRITION", "WRITE_WEIGHT")
    start(BRIDGE)
    bridge("Own records")
    try:
        fixture("first", "audit-original")
        start(BRIDGE)
        bridge("Replace meal")
        fixture("first", "audit-update")
    finally:
        start(BRIDGE)
        bridge("Delete meals")
        fixture("first", "audit-delete")

def weights():
    grant(KALLO, "READ_WEIGHT")
    start(BRIDGE)
    bridge("Full weights")
    fixture("first", "add-old")
    fixture("first", "delete-weight")
    start(BRIDGE)
    bridge("Changes")

def steps():
    fixture("second", "seed", install=True)
    fixture("first", "aggregate")
    total = int(sh("run-as", FIXTURE, "cat", "files/aggregate").strip())
    host("/aggregate", total)
    grant(KALLO, "READ_STEPS")
    start(BRIDGE)
    bridge("Steps")

def settings():
    fixture("first", "seed-ui", install=True)
    start(f"{KALLO}/.MainActivity")
    find("Settings")
    width, height = map(int, re.findall(r"(\d+)x(\d+)", sh("wm", "size"))[-1])
    for _ in range(8):
        node = next((n for n in screen() if "Health Connect" in words(n)), None)
        if node:
            break
        sh("input", "swipe", str(width // 2), str(int(height * 0.75)),
           str(width // 2), str(int(height * 0.35)), "450")
    else:
        raise AssertionError("missing Health Connect row in Settings")
    shot("01-settings-row")
    tap(node)
    labels = ("Send meals", "Sync weight both ways", "Save daily steps")
    for label in labels:
        find(label)
    shot("02-page-off")
    for index, label in enumerate(labels):
        node = wait_for(lambda: next((n for n in screen() if label in words(n)
                                      and n.get("checkable") == "true"), None),
                        f"switch {label}")
        tap(node)
        answer(True, capture=index == 0)
    find("Steps today")
    wait_for(lambda: any(n.get("package") == KALLO and "800" in words(n) for n in screen()),
             "today's step total")
    shot("04-page-on")
    wait_for(lambda: all(any(path in event for event in host("/log")) for path in (
        "POST /api/v1/health-sync/weights", "POST /api/v1/health-sync/steps")),
        "host weights and steps posts")
    print("PASS Settings row, page off, consent sheet, page on and host posts", flush=True)
    fixture("first", "audit-ui")
    wait_for(lambda: "PASS audit-ui-weight" in log(), "Kallo weight in Health Connect")
    print("PASS Kallo meals and weight in Health Connect", flush=True)

def availability():
    start(BRIDGE)
    bridge("Availability")

def run():
    install()
    if MODE == "ui":
        checks = [("settings and sync", settings)]
    elif int(os.environ["PROBE_API"]) < 34:
        checks = [("availability", availability)]
    else:
        checks = [
            ("availability", availability),
            ("denied", lambda: bridge("Denied")),
            ("refusals", request),
            ("activity recreation", recreate),
            ("own records, replacement and deletion", own),
            ("weight changes", weights),
            ("step deduplication", steps),
        ]

    errors = []
    for name, check in checks:
        try:
            check()
        except Exception as exc:
            errors.append(name)
            print(f"FAIL {name}: {exc}", flush=True)
            try:
                shot(f"failure-{len(errors)}")
            except Exception:
                pass
    if errors:
        (OUT / "diagnostics.txt").write_text(log())
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(run())
