import json
import os
import re
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

UDID = os.environ.get("UDID", "")
APP = os.environ.get("APP", "")
OUT = os.environ.get("OUT", "out")
BUNDLE = "com.khoivo.nham"
LOCALE = os.environ.get("PROBE_LOCALE", "en")
config = {"locale": LOCALE, "route": "/dashboard", "signedIn": True}
lines = []
began = {"at": ""}
lock = threading.Lock()
WORDS = json.load(open(os.path.join(os.path.dirname(__file__), "pushes.json"), encoding="utf-8"))


def simctl(*args, **kwargs):
    done = subprocess.run(["xcrun", "simctl", *args], capture_output=True, text=True, timeout=120, **kwargs)
    return f"{done.returncode} {done.stdout[-400:]} {done.stderr[-400:]}"


def data_dir():
    return subprocess.run(["xcrun", "simctl", "get_app_container", UDID, BUNDLE, "data"],
                          capture_output=True, text=True).stdout.strip()


def act(path):
    parts = path.strip("/").split("/")
    if parts[0] == "reset":
        config.update({"route": "/dashboard", "signedIn": True, "link": None})
        with lock:
            lines.clear()
        simctl("terminate", UDID, BUNDLE)
        done = simctl("uninstall", UDID, BUNDLE) + simctl("install", UDID, APP)
        time.sleep(5)
        began["at"] = time.strftime("%Y-%m-%d %H:%M:%S")
        return done
    if parts[0] == "clear":
        config.update({"route": "/dashboard", "signedIn": True, "link": None})
        with lock:
            lines.clear()
        return "ok"
    if parts[0] == "forget-offer":
        marker = os.path.join(data_dir(), "Library/Application Support/push_offered")
        found = os.path.exists(marker)
        if found:
            os.remove(marker)
        return str(found)
    if parts[0] == "push":
        push = WORDS[parts[1]]
        payload = {"Simulator Target Bundle": BUNDLE,
                   "aps": {"alert": {"title": "Kallo", "body": push["body"][LOCALE]}, "sound": "default",
                           "category": push["category"]},
                   "type": push["type"], "date": push_day(parts[1]), "actionToken": "probe-token"}
        return simctl("push", UDID, BUNDLE, "-", input=json.dumps(payload))
    if parts[0] == "asked-apple":
        seen = subprocess.run(["xcrun", "simctl", "spawn", UDID, "log", "show", "--start", began["at"], "--style", "compact", "--info", "--debug",
                               "--predicate", f'eventMessage CONTAINS "{BUNDLE}" OR process == "Runner"'],
                              capture_output=True, text=True, timeout=110).stdout.splitlines()
        hits = [l for l in seen if re.search(r"Request per-app token|request from .* to generate token for info .*Topic com\.khoivo\.nham ", l)]
        with open(os.path.join(OUT, "apple.log"), "a", encoding="utf-8") as f:
            f.write("\n".join(hits[-60:]) + "\n----\n")
        return ("ASKED " if hits else "NOTHING ") + str(len(hits))
    if parts[0] == "tap-log":
        seen = subprocess.run(["xcrun", "simctl", "spawn", UDID, "log", "show", "--start", began["tap"], "--style", "compact", "--info", "--debug",
                               "--predicate", f'process == "Runner" OR eventMessage CONTAINS "{BUNDLE}"'],
                              capture_output=True, text=True, timeout=140).stdout
        name = f"tap-{began['tap'].replace(':', '').replace(' ', '-')}-{parts[1]}.log"
        with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
            f.write(seen)
        return name
    if parts[0] == "tapping":
        began["tap"] = time.strftime("%Y-%m-%d %H:%M:%S")
        return "ok"
    if parts[0] == "crashes":
        home = os.path.expanduser("~/Library/Logs/DiagnosticReports")
        return " ".join(sorted(f for f in os.listdir(home) if f.startswith("Preferences"))) if os.path.isdir(home) else "none"
    if parts[0] == "shot":
        return simctl("io", UDID, "screenshot", os.path.join(OUT, parts[1] + ".png"))
    return None


def push_day(name):
    import datetime
    back = 1 if name == "yesterday" else 0
    return (datetime.date.today() - datetime.timedelta(days=back)).isoformat()


class Host(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, value, code=200):
        body = value.encode() if isinstance(value, str) else json.dumps(value).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/config":
            return self.reply(config)
        if self.path == "/log":
            with lock:
                return self.reply("\n".join(lines))
        return self.reply({})

    def do_POST(self):
        raw = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        body = json.loads(raw) if raw else {}
        if self.path == "/config":
            config.update(body)
            return self.reply(config)
        if self.path == "/note":
            line = body["line"]
        elif self.path.startswith("/api/"):
            line = f"native POST {self.path} {json.dumps(body)}"
        else:
            result = act(self.path)
            line = f"host {self.path} {result}"
        with lock:
            lines.append(line)
        with open(os.path.join(OUT, "host.log"), "a", encoding="utf-8") as log:
            log.write(time.strftime('%H:%M:%S ') + line + "\n")
        return self.reply({"line": line})


os.makedirs(OUT, exist_ok=True)
print("probe host on 8765", flush=True)
ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8765), Host).serve_forever()
