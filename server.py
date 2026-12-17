#!/usr/bin/env python3
"""🎉 Fotobox-Server

- liefert die Webapp (Fotobox, Galerie, Review)
- empfängt Fotos von iPhone/iPad (POST /api/photo) und legt sie als "pending" ab
- auf Freigabe (POST /api/approve) wird das Foto per osascript in das geteilte
  Apple-Fotos-Album importiert (iCloud-Sync -> alle Gäste-Geräte)
- läuft mit HTTPS, sobald cert.pem/key.pem existieren (make-cert.sh)
"""
import datetime
import json
import os
import re
import ssl
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

BASE = os.path.dirname(os.path.abspath(__file__))
WEB = BASE  # Webapp liegt im Repo-Root (GitHub Pages deployt ebenfalls das Root)
STATIC_EXT = (".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".svg", ".ico", ".webmanifest")
INBOX = os.path.join(BASE, "inbox")
PENDING = os.path.join(INBOX, "pending")
APPROVED = os.path.join(INBOX, "approved")
LOGS = os.path.join(BASE, "logs")
for d in (PENDING, APPROVED, LOGS):
    os.makedirs(d, exist_ok=True)

CFG_PATH = os.path.join(BASE, "config.json")
if os.path.isfile(CFG_PATH):
    with open(CFG_PATH) as f:
        CFG = json.load(f)
else:
    CFG = {}
    print("Hinweis: config.json fehlt – Defaults aktiv (config.example.json kopieren)")

ALBUM = CFG.get("album", "Fotobox")
PIN = str(CFG.get("pin", ""))
IMPORT = CFG.get("import_to_photos", True)
PORT = int(CFG.get("port", 8080))
HOST = CFG.get("host", "0.0.0.0")

SAFE_NAME = re.compile(r"^[A-Za-z0-9_\-\.]+$")


def log_bridge(msg):
    line = f"[{datetime.datetime.now():%Y-%m-%d %H:%M:%S}] {msg}\n"
    with open(os.path.join(LOGS, "bridge.log"), "a") as f:
        f.write(line)


def import_to_album(path):
    """Importiert ein Foto per AppleScript in das geteilte Album der Fotos-App."""
    if not IMPORT:
        log_bridge(f"SKIP (import_to_photos=false): {os.path.basename(path)}")
        return
    esc = lambda s: s.replace("\\", "\\\\").replace('"', '\\"')
    script = (
        'tell application "Photos"\n'
        f'\timport POSIX file "{esc(path)}" into album "{esc(ALBUM)}" skip check duplicates yes\n'
        'end tell'
    )
    try:
        r = subprocess.run(["osascript", "-e", script],
                           capture_output=True, text=True, timeout=90)
        if r.returncode == 0:
            log_bridge(f"OK   {os.path.basename(path)} -> Album „{ALBUM}“")
        else:
            log_bridge(f"FAIL {os.path.basename(path)} -> {r.stderr.strip() or r.stdout.strip()}")
    except Exception as e:
        log_bridge(f"ERROR {os.path.basename(path)} -> {e}")


def list_photos(state):
    d = PENDING if state == "pending" else APPROVED
    out = []
    for f in sorted(os.listdir(d), reverse=True):
        if f.lower().endswith((".jpg", ".jpeg", ".png")):
            st = os.stat(os.path.join(d, f))
            out.append({"name": f, "url": f"/photos/{state}/{f}",
                        "ts": st.st_mtime, "size": st.st_size})
    return out


class Handler(BaseHTTPRequestHandler):
    is_ssl = False

    def log_message(self, *args):
        pass  # Konsole ruhig halten

    # ---- Helfer ----
    def _cors(self):
        # erlaubt Aufrufe von GitHub Pages (andere Origin)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Filename, X-PIN")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def _json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def _pin_ok(self):
        return not PIN or self.headers.get("X-PIN") == PIN

    def _send_file(self, fp):
        lower = fp.lower()
        ct = ("image/jpeg" if lower.endswith((".jpg", ".jpeg")) else
              "image/png" if lower.endswith(".png") else
              "text/html; charset=utf-8" if lower.endswith(".html") else
              "text/css; charset=utf-8" if lower.endswith(".css") else
              "application/javascript; charset=utf-8" if lower.endswith(".js") else
              "application/octet-stream")
        with open(fp, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ct)
        self.send_header("Content-Length", str(len(data)))
        self._cors()
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Access-Control-Allow-Max-Age", "86400")
        self.send_header("Content-Length", "0")
        self.end_headers()

    # ---- GET ----
    def do_GET(self):
        u = urlparse(self.path)
        p = u.path

        if p == "/api/health":
            return self._json({"ok": True})

        if p == "/api/config":
            scheme = "https" if self.is_ssl else "http"
            host = self.headers.get("Host", f"localhost:{PORT}")
            return self._json({
                "album": ALBUM,
                "pinRequired": bool(PIN),
                "importEnabled": IMPORT,
                "galleryUrl": f"{scheme}://{host}/gallery.html",
                "reviewUrl": f"{scheme}://{host}/review.html",
            })

        if p == "/api/photos":
            state = parse_qs(u.query).get("state", ["approved"])[0]
            if state not in ("approved", "pending"):
                state = "approved"
            if state == "pending" and not self._pin_ok():
                return self._json({"error": "PIN erforderlich"}, 403)
            return self._json(list_photos(state))

        if p.startswith("/photos/"):
            parts = p.split("/")
            if len(parts) == 4 and parts[2] in ("pending", "approved") and SAFE_NAME.match(parts[3]):
                if parts[2] == "pending" and not self._pin_ok():
                    return self._json({"error": "PIN erforderlich"}, 403)
                fp = os.path.join(INBOX, parts[2], parts[3])
                if os.path.isfile(fp):
                    return self._send_file(fp)
            return self._json({"error": "not found"}, 404)

        # statische Dateien – nur erlaubte Endungen (config.json, cert.pem, server.py etc. bleiben privat)
        if p == "/":
            p = "/index.html"
        elif p == "/gallery":
            p = "/gallery.html"
        elif p == "/review":
            p = "/review.html"
        fp = os.path.normpath(os.path.join(WEB, p.lstrip("/")))
        if (fp.startswith(WEB) and os.path.isfile(fp)
                and fp.lower().endswith(STATIC_EXT) and "/." not in p):
            return self._send_file(fp)
        self._json({"error": "not found"}, 404)

    # ---- POST ----
    def do_POST(self):
        u = urlparse(self.path)

        if u.path == "/api/photo":
            length = int(self.headers.get("Content-Length", 0))
            if length <= 0 or length > 25 * 1024 * 1024:
                return self._json({"ok": False, "error": "ungültige Dateigröße"}, 400)
            name = os.path.basename(self.headers.get("X-Filename", "foto.jpg"))
            if not SAFE_NAME.match(name):
                name = "foto.jpg"
            if not name.lower().endswith((".jpg", ".jpeg")):
                name += ".jpg"
            stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S-%f")
            name = f"{stamp}-{name}"
            fp = os.path.join(PENDING, name)
            with open(fp, "wb") as f:
                f.write(self.rfile.read(length))
            log_bridge(f"NEU  {name} (pending, {length} Bytes)")
            return self._json({"ok": True, "name": name, "state": "pending",
                               "url": f"/photos/pending/{name}"})

        if u.path in ("/api/approve", "/api/reject"):
            if not self._pin_ok():
                return self._json({"ok": False, "error": "PIN erforderlich"}, 403)
            length = int(self.headers.get("Content-Length", 0))
            try:
                data = json.loads(self.rfile.read(length) or b"{}")
            except json.JSONDecodeError:
                return self._json({"ok": False, "error": "ungültiges JSON"}, 400)
            name = os.path.basename(str(data.get("name", "")))
            if not SAFE_NAME.match(name):
                return self._json({"ok": False, "error": "ungültiger Name"}, 400)
            src = os.path.join(PENDING, name)
            if not os.path.isfile(src):
                return self._json({"ok": False, "error": "nicht gefunden"}, 404)
            if u.path == "/api/approve":
                dst = os.path.join(APPROVED, name)
                os.replace(src, dst)
                threading.Thread(target=import_to_album, args=(dst,), daemon=True).start()
                return self._json({"ok": True, "name": name, "state": "approved",
                                   "album": ALBUM, "url": f"/photos/approved/{name}"})
            os.remove(src)
            log_bridge(f"DEL  {name} (gelöscht ohne Freigabe)")
            return self._json({"ok": True, "deleted": name})

        self._json({"error": "not found"}, 404)


def main():
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    cert = os.path.join(BASE, "cert.pem")
    key = os.path.join(BASE, "key.pem")
    if os.path.isfile(cert) and os.path.isfile(key):
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(cert, key)
        httpd.socket = context.wrap_socket(httpd.socket, server_side=True)
        Handler.is_ssl = True
        scheme = "https"
    else:
        scheme = "http"
    print(f"🎉 Fotobox läuft auf {scheme}://localhost:{PORT}")
    print(f"   Album: „{ALBUM}“ | Review-PIN: {'gesetzt' if PIN else 'keiner'} | "
          f"Auto-Import: {'an' if IMPORT else 'aus'}")
    if scheme == "http":
        print("   Hinweis: Ohne cert.pem kein HTTPS – Kamera auf iPhone/iPad braucht ./make-cert.sh")
    httpd.serve_forever()


if __name__ == "__main__":
    main()
