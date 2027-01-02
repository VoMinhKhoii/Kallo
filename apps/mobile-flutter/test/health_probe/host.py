import json
import os
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

events = []
expected_steps = None
prefix = "/api/v1/health-sync/"
nutrients = {
    "caloriesKcal": 200, "proteinG": 12, "carbohydrateG": 27, "fatG": 5,
    "fiberG": 4, "sodiumMg": 170, "calciumMg": 80, "ironMg": 2, "magnesiumMg": 20,
    "phosphorusMg": 80, "potassiumMg": 120, "zincMg": 2, "manganeseMg": 1,
    "vitaminEMg": 2, "vitaminCMg": 8, "vitaminB1Mg": 0.4, "vitaminB2Mg": 0.3,
    "vitaminPpMg": 1.5, "vitaminB5Mg": 1, "vitaminB6Mg": 0.5, "copperMcg": 75,
    "vitaminAMcg": 90, "vitaminDMcg": 4, "vitaminKMcg": 12, "vitaminB9Mcg": 50,
    "vitaminB12Mcg": 1, "vitaminHMcg": 6,
}


class Host(BaseHTTPRequestHandler):
    def reply(self, body, status=200):
        message = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(message)))
        self.end_headers()
        self.wfile.write(message)

    def do_GET(self):
        path = urlsplit(self.path).path
        now = datetime.now(timezone.utc)
        yesterday = now - timedelta(days=1)
        if path == "/config":
            self.reply({"locale": "en", "mode": os.environ["PROBE_MODE"], "api": int(os.environ["PROBE_API"])})
        elif path == "/aggregate":
            self.reply(expected_steps)
        elif path == "/log":
            self.reply(events)
        elif path == prefix + "meals":
            self.reply({"meals": [
                {"id": f"probe-kallo-{tag}", "version": 1, "name": f"Probe meal {tag}",
                 "loggedAt": (now - timedelta(minutes=index + 3)).isoformat(), "nutrients": nutrients}
                for index, tag in enumerate(("A", "B"))
            ]})
        elif path == prefix + "weights":
            self.reply({"weights": [{"loggedDate": yesterday.date().isoformat(), "weightKg": 69.0}]})
        else:
            self.reply({}, 404)

    def do_POST(self):
        global expected_steps
        path = urlsplit(self.path).path
        payload = json.loads(self.rfile.read(int(self.headers.get("Content-Length", "0"))))
        if path == "/aggregate":
            expected_steps = payload
            self.reply({})
            return
        key = {prefix + "weights": "readings", prefix + "steps": "days"}.get(path)
        entries = payload.get(key, []) if key else []
        if not entries:
            self.reply({}, 400)
            return
        event = f"POST {path} received {len(entries)} entries"
        events.append(event)
        print(event, flush=True)
        self.reply({"changed": len(entries)})

    def do_DELETE(self):
        self.reply({"changed": 0})


ThreadingHTTPServer(("127.0.0.1", 8765), Host).serve_forever()
