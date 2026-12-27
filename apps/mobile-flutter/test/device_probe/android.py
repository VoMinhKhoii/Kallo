import json
import os
import re
import shlex
import subprocess
import sys
import time
import traceback
import urllib.request
import xml.etree.ElementTree as ET

APK = os.environ["APK"]
OUT = os.environ.get("OUT", "out")
VI = os.environ.get("PROBE_LOCALE", "en") == "vi"
PKG = "fit.kallo.app"
HERE = os.path.dirname(os.path.abspath(__file__))
PUSHES = json.load(open(os.path.join(HERE, "pushes.json"), encoding="utf-8"))


def word(en, vi):
    return vi if VI else en


TITLE = word("Turn on notifications?", "Bật thông báo nhé?")
TURN_ON = word("Turn on", "Bật")
NOT_NOW = word("Not now", "Để sau")
REMINDERS = word("Meal reminders", "Nhắc ghi bữa ăn")
LOG_AGAIN = word("Log again", "Ghi lại")
ADD = word("Add to yesterday", "Nhập hôm qua")
ALL = word("That was all", "Đã nhập đủ")
LOG_MEAL = word("Log a meal", "Ghi món")
LOG_MORE = word("Log more", "Ghi thêm")


def adb(*args, timeout=90):
    done = subprocess.run(["adb", *args], capture_output=True, timeout=timeout)
    return (done.stdout + done.stderr).decode("utf-8", "replace")


def sh(command, timeout=90):
    return adb("shell", command, timeout=timeout)


SDK = int(sh("getprop ro.build.version.sdk").strip())


def host(path, body=None, get=False):
    data = None if get else json.dumps(body or {}).encode()
    with urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8765" + path, data=data), timeout=30) as r:
        return r.read().decode()


def log():
    return host("/log", get=True)


def wait_log(text, times=1, seconds=25):
    end = time.time() + seconds
    while time.time() < end:
        if log().count(text) >= times:
            return True
        time.sleep(0.5)
    return False


class Node:
    def __init__(self, element):
        self.at = element.attrib
        self.text = self.at.get("text") or ""
        self.desc = self.at.get("content-desc") or ""
        self.id = self.at.get("resource-id") or ""
        self.pkg = self.at.get("package") or ""
        self.box = [int(n) for n in re.findall(r"-?\d+", self.at.get("bounds", "[0,0][0,0]"))]

    @property
    def mid(self):
        a, b, c, d = self.box
        return (a + c) // 2, (b + d) // 2

    def says(self, words):
        return words in (self.text.strip(), self.desc.strip()) or words.upper() == self.text.strip()

    def has(self, words):
        return words in self.text or words in self.desc


def screen():
    for _ in range(4):
        try:
            sh("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml", timeout=40)
        except subprocess.TimeoutExpired:
            sh("pkill uiautomator")
            continue
        raw = sh("cat /sdcard/ui.xml")
        start = raw.find("<?xml")
        if start >= 0:
            try:
                return [Node(e) for e in ET.fromstring(raw[start:].strip()).iter("node")]
            except ET.ParseError:
                pass
        time.sleep(1)
    return []


def dismiss_anr(nodes):
    if any("isn't responding" in n.text or "keeps stopping" in n.text for n in nodes):
        for n in nodes:
            if n.text in ("Wait", "Close app"):
                tap(n)
                return


def look(match, seconds=20):
    end = time.time() + seconds
    while True:
        nodes = screen()
        dismiss_anr(nodes)
        for n in nodes:
            if match(n):
                return n
        if time.time() > end:
            return None
        time.sleep(0.6)


def need(match, what, seconds=20):
    node = look(match, seconds)
    assert node, f"missing {what}: " + " | ".join((n.text or n.desc)[:60] for n in screen() if n.text or n.desc)
    return node


def tap(node):
    x, y = node.mid
    sh(f"input tap {x} {y}")
    time.sleep(0.8)


def shot(name):
    with open(os.path.join(OUT, f"api{SDK}-{name}.png"), "wb") as f:
        f.write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=60).stdout)


def prompt(node):
    return node.id.endswith("permission_allow_button")


def deny(node):
    return node.id.endswith(("permission_deny_button", "permission_deny_and_dont_ask_again_button"))


def fresh():
    sh(f"am force-stop com.android.settings; am force-stop {PKG}; cmd statusbar collapse; input keyevent HOME")
    adb("uninstall", PKG)
    result = adb("install", "-r", APK, timeout=300)
    assert "Success" in result, result
    host("/clear")


def open_app(route="/dashboard", signed_in=True):
    host("/config", {"route": route, "signedIn": signed_in})
    before = log().count(f"launch {route}")
    sh(f"am force-stop {PKG}")
    sh(f"am start -W -n {PKG}/.MainActivity")
    assert wait_log(f"launch {route}", before + 1, 90), "the app never started"


def offer(seconds=45):
    return need(lambda n: n.has(TITLE), "the offer", seconds)


def no_offer(seconds=14):
    seen = look(lambda n: n.has(TITLE) or prompt(n), seconds)
    assert not seen, f"asked when it should not: {seen.text or seen.desc or seen.id}"


def press(words, seconds=20):
    tap(need(lambda n: n.says(words), words, seconds))


def answer(allow):
    tap(need(prompt if allow else deny, "the phone's prompt"))


def registered(times=1):
    if wait_log("log [push] registration error", times, 25) or wait_log("api POST /api/v1/notifications/push-tokens", times, 5):
        return
    raise AssertionError("never tried to register: " + log())


def the_switch():
    need(lambda n: n.pkg == PKG and n.has(word("Settings", "Cài đặt")), "settings", 45)
    width, height = [int(n) for n in re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1]]
    for _ in range(7):
        node = look(lambda n: n.has(REMINDERS) and n.at.get("checkable") == "true", 1)
        if node and node.box[3] < height * 0.93:
            return node
        sh(f"input swipe {width // 2} {int(height * .7)} {width // 2} {int(height * .4)} 500")
        time.sleep(0.8)
    raise AssertionError("no switch")


def flip(node):
    left, top, right, bottom = node.box
    density = int(re.findall(r"(\d+)", sh("wm density"))[-1]) / 160
    x = right - int(28 * density) if right - left > 120 * density else (left + right) // 2
    print("    switch box", node.box, "tap", x, (top + bottom) // 2, flush=True)
    sh(f"input tap {x} {(top + bottom) // 2}")
    time.sleep(0.8)


def phone_switch(blocked):
    uid = re.search(r"userId=(\d+)|uid=(\d+)", sh(f"dumpsys package {PKG}"))
    uid = uid.group(1) or uid.group(2)
    sh("am force-stop com.android.settings")
    sh(f"am start -a android.settings.APP_NOTIFICATION_SETTINGS --es android.provider.extra.APP_PACKAGE {PKG} --es app_package {PKG} --ei app_uid {uid}")
    toggle = need(lambda n: n.pkg == "com.android.settings" and n.at.get("checkable") == "true", "the phone's switch", 20)
    checked_means_blocked = SDK < 26
    if (toggle.at.get("checked") == "true") != (blocked == checked_means_blocked):
        tap(toggle)
    time.sleep(1)


def reads(on, seconds=15):
    end = time.time() + seconds
    while time.time() < end:
        node = look(lambda n: n.has(REMINDERS) and n.at.get("checkable") == "true", 2)
        if node and (node.at.get("checked") == "true") == on:
            return
    raise AssertionError(f"the switch does not read {on}")


def push(name, alone=True):
    if alone:
        sh(f"cmd statusbar collapse; am force-stop {PKG}")
    p = PUSHES[name]
    import datetime
    day = datetime.date.today() - datetime.timedelta(days=1 if name == "yesterday" else 0)
    extras = {"type": p["type"], "date": day.isoformat(), "actionToken": "probe-token", "n_title": "Kallo",
              "n_body": p["body"]["vi" if VI else "en"], "n_category": p["category"], "n_tag": "probe-" + name,
              "google.message_id": f"probe{time.time()}"}
    flags = " ".join(f"--es {k} {shlex.quote(v)}" for k, v in extras.items())
    time.sleep(1)
    return sh(f"am broadcast -f 0x10000020 -a com.google.android.c2dm.intent.RECEIVE -n {PKG}/com.google.firebase.iid.FirebaseInstanceIdReceiver {flags}")


def shade_button(words, other=None):
    sh("cmd statusbar expand-notifications" if SDK >= 24 else "service call statusbar 1")
    time.sleep(2)
    node = look(lambda n: n.says(words) and n.pkg == "com.android.systemui", 8)
    if node:
        return node
    row = look(lambda n: n.pkg == "com.android.systemui" and (n.has("Expand") or n.id.endswith("expand_button")), 3)
    if row:
        tap(row)
    return need(lambda n: n.says(words) and n.pkg == "com.android.systemui", words, 10)


def front():
    return sh("dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity|ResumedActivity' | head -2")


ASKS = SDK >= 33


def turn_on_allow():
    open_app()
    if not ASKS:
        no_offer()
        registered()
        open_app("/settings")
        the_switch()
        reads(True)
        return
    offer()
    shot("01-offer")
    press(TURN_ON)
    need(prompt, "the phone's prompt")
    host("/note", {"line": "prompt up at " + sh("date +%H:%M:%S.%N").strip()})
    shot("02-prompt")
    answer(True)
    registered()
    open_app()
    no_offer()
    open_app("/settings")
    the_switch()
    reads(True)
    shot("03-switch-on")


def not_now_then_saved_meal_asks():
    if ASKS:
        open_app()
        offer()
        press(NOT_NOW)
        assert not look(prompt, 5), "Not now must not prompt"
        open_app()
        no_offer()
    open_app("/logging")
    tap(need(lambda n: n.says(LOG_AGAIN), LOG_AGAIN, 45))
    assert wait_log("/duplicate"), "the meal was not saved"
    if not ASKS:
        assert not look(prompt, 5)
        return
    need(prompt, "the prompt after a saved meal")
    shot("04-prompt-after-save")
    answer(True)
    registered()


def deny_then_switch_opens_settings():
    open_app()
    if ASKS:
        offer()
        press(TURN_ON)
        answer(False)
    else:
        no_offer(6)
        phone_switch(blocked=True)
        shot("05-phone-blocked-by-hand")
    open_app("/settings")
    node = the_switch()
    reads(False)
    shot("05-switch-off")
    flip(node)
    need(lambda n: n.pkg == "com.android.settings", "the phone's settings", 25)
    time.sleep(2)
    shot("06-phone-settings")
    if SDK >= 26:
        toggle = need(lambda n: n.pkg == "com.android.settings" and n.at.get("checkable") == "true", "the switch", 10)
        if toggle.at.get("checked") != "true":
            tap(toggle)
    else:
        phone_switch(blocked=False)
    time.sleep(1)
    shot("07-phone-settings-allowed")
    sh("input keyevent BACK" if SDK >= 26 else f"am start -n {PKG}/.MainActivity")
    need(lambda n: n.pkg == PKG, "Kallo again", 20)
    the_switch()
    reads(True)
    registered()
    shot("08-switch-back-on")


def offer_waits_behind_log():
    if not ASKS:
        return "skipped: no prompt on this Android version"
    open_app("/logging")
    need(lambda n: n.says(LOG_AGAIN), "Log", 45)
    no_offer(8)
    sh("input keyevent BACK")
    offer(20)
    shot("09-offer-after-log")


def switch_asks_when_never_asked():
    if not ASKS:
        return "skipped: no prompt on this Android version"
    open_app()
    offer()
    press(NOT_NOW)
    open_app("/settings")
    node = the_switch()
    reads(False)
    flip(node)
    answer(True)
    reads(True)
    registered()


def leave_and_return_while_open():
    if not ASKS:
        return "skipped: no prompt on this Android version"
    open_app()
    offer()
    sh("input keyevent HOME")
    time.sleep(2)
    sh(f"am start -n {PKG}/.MainActivity")
    offer(10)
    sh("input keyevent BACK")
    time.sleep(2)
    assert not look(lambda n: n.has(TITLE), 3), "a second offer was underneath"


def signed_out():
    open_app(signed_in=False)
    no_offer()


def channel_blocked():
    if SDK < 26:
        return "skipped: no channels on this Android version"
    allow_everything()
    push("log")
    time.sleep(4)
    uid = re.search(r"userId=(\d+)|uid=(\d+)", sh(f"dumpsys package {PKG}"))
    uid = uid.group(1) or uid.group(2)
    sh(f"am start -a android.settings.CHANNEL_NOTIFICATION_SETTINGS --es android.provider.extra.APP_PACKAGE {PKG} --es android.provider.extra.CHANNEL_ID reminders --ei app_uid {uid}")
    toggle = need(lambda n: n.pkg == "com.android.settings" and n.at.get("checkable") == "true", "the channel switch", 15)
    tap(toggle)
    shot("10-channel-blocked")
    open_app("/settings")
    the_switch()
    reads(False)


def allow_everything():
    open_app()
    if ASKS:
        offer()
        press(TURN_ON)
        answer(True)
    else:
        no_offer(5)
    time.sleep(2)


def reminder_buttons():
    allow_everything()
    sh("input keyevent HOME")
    host("/note", {"line": "host push " + push("yesterday", alone=False).strip()[-160:]})
    add = shade_button(ADD)
    shot("11-yesterday-buttons")
    print("    button boxes", add.says(ADD), add.box)
    if SDK >= 29:
        tap(need(lambda n: n.says(ALL), ALL, 5))
        assert wait_log("native POST /api/v1/reminders/close-day"), "the day was not closed: " + log()
        time.sleep(2)
        assert PKG not in front(), "closing must not open the app"
        sh("cmd statusbar collapse")
        push("yesterday")
    tap(shade_button(ADD))
    need(lambda n: n.pkg == PKG, "Kallo", 20)
    time.sleep(3)
    shot("12-add-opened-yesterday")
    sh("input keyevent HOME")
    for name, words, tagged in (("log", LOG_MEAL, "13-log"), ("evening", LOG_MORE, "14-evening")):
        push(name)
        shade_button(words)
        shot(tagged)
        sh("cmd statusbar collapse")


def buttons_after_kill():
    allow_everything()
    sh("input keyevent HOME")
    time.sleep(2)
    sh(f"am kill {PKG}")
    time.sleep(1)
    push("yesterday", alone=False)
    if SDK >= 29:
        shade_button(ADD)
        tap(need(lambda n: n.says(ALL), ALL, 5))
        assert wait_log("native POST /api/v1/reminders/close-day"), "the day was not closed: " + log()
        sh(f"cmd statusbar collapse; am kill {PKG}")
        push("yesterday")
    tap(shade_button(ADD))
    need(lambda n: n.pkg == PKG and n.has(LOG_AGAIN) or n.pkg == PKG and n.has(ADD[:3]), "Log on yesterday", 60)
    shot("15-cold-opened-yesterday")


def small_phone_buttons():
    size, density = sh("wm size"), sh("wm density")
    sh(f"wm size 1080x2340; wm density 480")
    try:
        allow_everything()
        for scale in ("1.0", "1.15", "1.3"):
            sh(f"settings put system font_scale {scale}")
            time.sleep(3)
            sh("input keyevent HOME")
            push("yesterday")
            shade_button(ADD)
            shot(f"16-360dp-text-{scale}")
            sh("cmd statusbar collapse")
            push("evening")
            shade_button(LOG_MORE)
            shot(f"17-360dp-evening-{scale}")
            sh("cmd statusbar collapse")
    finally:
        sh("settings put system font_scale 1.0; wm size reset; wm density reset")
    host("/note", {"line": f"host was {size} {density}"})


ALL_CHECKS = [turn_on_allow, not_now_then_saved_meal_asks, deny_then_switch_opens_settings, offer_waits_behind_log,
              switch_asks_when_never_asked, leave_and_return_while_open, signed_out, channel_blocked,
              reminder_buttons, buttons_after_kill, small_phone_buttons]


def main():
    os.makedirs(OUT, exist_ok=True)
    print(f"Android API {SDK}, {'vi' if VI else 'en'}", flush=True)
    print(adb("root").strip())
    adb("wait-for-device")
    time.sleep(3)
    adb("reverse", "tcp:8765", "tcp:8765")
    sh("settings put global window_animation_scale 0; settings put global transition_animation_scale 0")
    wanted = sys.argv[1:]
    failed = 0
    for check in ALL_CHECKS:
        if wanted and check.__name__ not in wanted:
            continue
        for attempt in (1, 2):
            try:
                fresh()
                sh("logcat -c")
                note = check() or "pass"
                print(f"{'PASS' if note == 'pass' else 'SKIP'} {check.__name__} (try {attempt}) {note}", flush=True)
                break
            except Exception as error:
                print(f"FAIL {check.__name__} (try {attempt}) {error}", flush=True)
                traceback.print_exc()
                shot(f"FAIL-{check.__name__}-{attempt}")
                with open(os.path.join(OUT, f"api{SDK}-FAIL-{check.__name__}-{attempt}.txt"), "w") as f:
                    f.write(log() + "\n" + sh("logcat -d -b all | grep -E 'GrantPermission|PermissionController|permissioncontroller|wm_|am_|fit.kallo|flutter|KalloPush|onfiguration' | tail -n 900"))
                if attempt == 2:
                    failed += 1
    sys.exit(1 if failed else 0)


main()
