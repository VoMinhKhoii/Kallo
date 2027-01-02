import json
import os
import re
import subprocess
import time
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

APK = os.environ["APK"]
ARTIFACT = Path(os.environ["APK"]).parent
OUT = Path(os.environ["OUT"])
MODE = os.environ["PROBE_MODE"]
KALLO = "fit.kallo.app"
FIXTURE = "fit.kallo.healthfixture"
BRIDGE = f"{KALLO}/.probe.HealthProbeActivity"
PERMISSION = "android.permission.health."

def adb(*args, timeout=75):
    result = subprocess.run(["adb", *args], capture_output=True, timeout=timeout, check=True)
    return result.stdout.decode("utf-8", "replace")

def sh(*args):
    return adb("shell", *args)

def log():
    return adb("logcat", "-b", "main", "-d", "-v", "brief", "-s", "flutter", "HealthFixture", "HealthProbe",
               "AndroidRuntime")

def wait_for(predicate, label, seconds=75):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        found = predicate()
        if found:
            return found
        time.sleep(1)
    raise AssertionError(f"timed out waiting for {label}")

def screen():
    try:
        sh("uiautomator", "dump", "/data/local/tmp/health-probe.xml")
        raw = sh("cat", "/data/local/tmp/health-probe.xml")
        nodes = [e.attrib for e in ET.fromstring(raw).iter("node")]
    except (subprocess.SubprocessError, ET.ParseError):
        return []
    for node in nodes:
        if node["text"] in ("System UI isn't responding", "System UI keeps stopping",
                            "Pixel Launcher isn't responding", "Pixel Launcher keeps stopping"):
            close = next((n for n in nodes if n["text"] == "Close app"), None)
            if close:
                tap(close)
            return []
    return nodes

def words(node):
    return " ".join((node.get("text", ""), node.get("content-desc", ""))).strip()

def tap(node):
    a, b, c, d = map(int, re.findall(r"\d+", node["bounds"]))
    sh("input", "tap", str((a + c) // 2), str((b + d) // 2))

def find(label, seconds=75):
    return wait_for(lambda: next((n for n in screen() if label in words(n)), None), label, seconds)

def press(label):
    tap(find(label))

def start(component, *args):
    result = sh("am", "start", "-W", "-n", component, *args)
    assert "Error" not in result, "activity launch failed"

def shot(label):
    result = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True,
                            check=True, timeout=45)
    assert result.stdout.startswith(b"\x89PNG"), "screenshot unavailable"
    (OUT / f"{label}.png").write_bytes(result.stdout)

def grant(package, *permissions):
    for name in permissions:
        sh("pm", "grant", package, PERMISSION + name)

def fixture_access(package):
    for _ in range(3):
        prior = log()

        def result():
            current = log()
            if current.count("PASS grant") > prior.count("PASS grant"):
                return "granted"
            if current.count("FAIL grant") > prior.count("FAIL grant"):
                return "refused"
            return None

        sh("am", "force-stop", package)
        start(f"{package}/{FIXTURE}.FixtureActivity", "--es", "check", "grant")

        def result_or_prompt():
            return result() or health_prompt()

        state = wait_for(result_or_prompt, "fixture permission request", 40)
        if isinstance(state, list):
            answer(True, initial=state)
            state = wait_for(result, "fixture permission result", 25)
        if state == "granted":
            return
    raise AssertionError("fixture reported a refusal after three permission requests")

def fixture(role, action, install=False):
    package = FIXTURE if role == "first" else FIXTURE + ".second"
    if install:
        adb("install", "-r", str(ARTIFACT / f"fixture-{role}.apk"), timeout=180)
        fixture_access(package)
    marker = f"PASS {action}"
    prior = log().count(marker)
    sh("am", "force-stop", package)
    start(f"{package}/{FIXTURE}.FixtureActivity", "--es", "check", action)
    wait_for(lambda: marker if log().count(marker) > prior else failure(f"FAIL {action}"),
             f"fixture {action}")
    print(f"PASS {package} {action}", flush=True)

def failure(prefix):
    matches = [line.split(prefix, 1)[1].strip() for line in log().splitlines() if prefix in line]
    if matches:
        raise AssertionError("; ".join(dict.fromkeys(matches[-3:])))
    return None

def bridge_begin(label):
    done = f"HEALTH DONE {label}"
    fails = f"HEALTH FAIL {label}"
    previous = log()
    button = wait_for(lambda: next((n for n in screen()
        if label in (n.get("text"), n.get("content-desc"))), None), label)
    tap(button)
    return done, fails, previous.count(done), previous.count(fails)

def bridge_end(pending):
    done, fails, before_done, before_fails = pending

    def finished():
        current = log()
        if current.count(fails) > before_fails:
            return failure(fails)
        return current.count(done) > before_done

    wait_for(finished, done)
    assert log().count(done) == before_done + 1, "repeated method completion"
    for line in log().splitlines():
        if "HEALTH PASS " in line:
            label = line.split("HEALTH PASS ", 1)[1]
            if label not in printed:
                print(f"PASS {label}", flush=True)
                printed.add(label)

printed = set()

def bridge(label):
    bridge_end(bridge_begin(label))

def permission_button(nodes, positive):
    for n in nodes:
        label = words(n).lower().replace("’", "'")
        key = n.get("resource-id", "").split("/")[-1]
        if positive:
            if label in ("allow", "allow selected", "allow access") or key in (
                    "permission_allow_button", "allow_button", "grant_button"):
                return n
        elif label in ("don't allow", "do not allow", "cancel", "deny", "not now") or key in (
                "permission_deny_button", "permission_deny_and_dont_ask_again_button", "cancel_button"):
            return n
    return None

def permission_screen(nodes):
    deny_button = permission_button(nodes, False)
    if deny_button and (permission_button(nodes, True) or any(
            "health connect" in words(node).lower() for node in nodes)):
        return deny_button
    return None

def health_prompt():
    nodes = screen()
    if permission_screen(nodes):
        return nodes
    if any("get started with health connect" in " ".join(words(n).lower().split()) for n in nodes):
        button = next((n for n in nodes if words(n).lower() == "get started"), None)
        if button:
            tap(button)
    return None

def answer(positive, capture=False, initial=None):
    nodes = initial or wait_for(health_prompt, "system health permission sheet", 35)
    if capture:
        shot("03-permission-sheet")
    if not positive:
        tap(permission_screen(nodes))
        return

    for _ in range(6):
        toggles = [n for n in nodes if n.get("checkable") == "true"
                   and n.get("checked") == "false" and n.get("enabled") == "true"]
        if not toggles:
            break
        toggle = next((n for n in toggles if "allow all" in words(n).lower()), toggles[0])
        tap(toggle)
        nodes = screen()

    button = wait_for(
        lambda: permission_button(screen(), True), "allow health access", 30)
    tap(button)

def host(path, payload=None):
    body = None if payload is None else json.dumps(payload).encode("utf-8")
    with urllib.request.urlopen(
        urllib.request.Request("http://127.0.0.1:8765" + path, data=body),
        timeout=10
    ) as response:
        return json.load(response)

def install():
    OUT.mkdir(parents=True, exist_ok=True)
    adb("install", "-r", APK, timeout=240)
    adb("reverse", "tcp:8765", "tcp:8765")
    sh("input", "keyevent", "KEYCODE_WAKEUP")
    sh("wm", "dismiss-keyguard")
