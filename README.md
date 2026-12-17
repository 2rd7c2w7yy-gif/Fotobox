# 🎉 Fotobox – Party-Fotobox auf GitHub Pages

Fotobox-Webapp, die **auf GitHub Pages läuft** (automatisch HTTPS – die Kamera
funktioniert damit direkt im Safari auf iPhone/iPad, kein Mac/PC im Betrieb nötig).

Fotos landen mit **einem Tap** in der **Fotos-App** des Booth-Geräts – und von dort
automatisch auf allen iPhones, iPads und MacBooks (gemeinsame iCloud-Mediathek oder
geteiltes Album). Läuft auf **jedem Gerät ohne Kurzbefehl oder sonstige Einrichtung**.

## Ablauf

```
iPhone/iPad (Safari)                    Fotos-App            alle Geräte
┌──────────────┐   Teilen  1 Tap        ┌──────────┐   Sync   ┌──────────────┐
│ Fotobox auf  │ ─────────▶ "Zu ‚Fotos‘  │  Foto    │ ───────▶ │  Foto ist    │
│ GitHub Pages │   hinzufügen"           │  landet  │         │  überall da  │
└──────────────┘                        └──────────┘         └──────────────┘
```

**Wichtig ehrlich:** Vollautomatisches Schreiben in ein Apple-Fotoalbum direkt aus dem
Browser heraus erlaubt Apple technisch nicht. Der Share-Menü-Weg mit **1 Tap pro
3er-Serie** („Zu ‚Fotos‘ hinzufügen“, Standard auf jedem iOS-Gerät) ist ohne Server und
ohne Kurzbefehl das Maximum – danach übernimmt iCloud (gemeinsame Mediathek / geteiltes Album).

## 1. App auf GitHub Pages veröffentlichen

1. Dieses Repo **forken** (oder neu anlegen und Dateien pushen) → `main`-Branch
2. Der Workflow `.github/workflows/pages.yml` deployed automatisch nach
   jedem Push auf `main`
3. App liegt dann unter: **`https://<dein-github-name>.github.io/<repo-name>/`**
   (unter *Settings → Pages* im Repo einsehbar, erster Deploy dauert 1–3 Min.)
4. Repo muss **public** sein (gratis GitHub Pages) – enthält nur die Webapp,
   keine Geheimnisse (siehe `.gitignore`)

## 2. Alben/Sync einrichten (einmalig, auf EINEM Gerät des Gastgebers – danach läuft alles ohne Kurzbefehl)

**Variante A – gemeinsame iCloud-Fotomediathek (vollautomatisch auf alle Geräte):**
Einstellungen → [dein Name] → Familienfreigabe → **„Gemeinsame Mediathek“** aktivieren.
Dann synct jedes Foto, das auf einem Gerät der Familie in „Fotos“ landet, automatisch
auf iPhone/iPad/Mac aller Mitglieder. Kein Album, kein Kurzbefehl nötig.

**Variante B – geteiltes Album „Fotobox“:**
1. Fotos-App → Seitenleiste **„Geteilt“** → **„Neues geteiltes Album“** → Name **„Fotobox“**
2. Gäste einladen (Apple-IDs) und/oder **„Öffentliche Website“** aktivieren → Link kopieren
3. Den Link in `config.js` als `albumUrl` eintragen (wird in der App als Button/QR angezeigt)

## 3. Party-Ablauf (auf jedem iPhone/iPad, ohne Kurzbefehl)

1. Fotobox auf dem Booth-iPhone/iPad öffnen: `https://<user>.github.io/<repo>/`
2. **„Kamera aktivieren“** → Countdown wählen → **„📸 3er-Serie!“**
   (Live-Selfview: Du siehst dich während Countdown & Aufnahme gespiegelt auf dem Bildschirm)
3. Vorschau des **Filmstreifens** (ein Bild mit allen 3 Fotos) → **„📤 Filmstreifen teilen“**
4. Im iOS-Share-Menü: **„Zu ‚Fotos‘ hinzufügen“** (1 Tap, Standard-Aktion – die App teilt die
   Datei ohne Titel, damit iOS sie als Foto erkennt und die Aktion anbietet)
   → der Filmstreifen landet in der Fotos-App des Booth-Geräts
5. Von dort automatisch weiter: gemeinsame Mediathek (Variante A) oder
   Fotos-App → Foto → **„Zu Album hinzufügen“** → „Fotobox“ (Variante B).
   Hinweis: „Zu Album hinzufügen“ gibt es im Share-Menü nur innerhalb der Fotos-App,
   nicht beim Teilen aus dem Safari – dafür ist Variante A (gemeinsame Mediathek) oder
   der öffentliche Album-Link (QR in der App) der Weg ohne Extra-Schritte.
6. Schlechte Fotos: einfach nicht teilen (Preview = Review) oder später im Album löschen

## Funktionen

- 📸 3er-Serie pro Auslöser (Countdown 3 s / 5 s / sofort) – wird als **ein Filmstreifen-Bild** gespeichert (3 Felder + Lochstreifen); du siehst dich während der Aufnahme live im Selfie-Spiegel
- 💾 **Lokaler Zwischenspeicher (IndexedDB):** Jeder Filmstreifen landet automatisch auf dem Gerät –
  außerhalb der Fotos-App. Blättern, teilen, löschen, Download in der Seite **„Archiv“** (`archiv.html`)
- Später ins Album verschieben: Fotos-App → Bild öffnen → Teilen → **„Zu Album hinzufügen“** → Album „Fotobox“
- 🎨 7 Filter (Normal, S/W, Sepia, Vintage, Cool, Warm, Kontrast) – reine Pixel-Berechnung, läuft in jedem Browser
- 🖼️ 4 Rahmen (Party, Gold, Retro, Rosa) + wählbare Emoji-Sticker
- 🔊 Countdown- & Auslöser-Töne (WebAudio), Blitz-Effekt
- 📤 Teilen-Button (Web Share API) + Download-Fallback
- 📱 Optimiert für iPhone/iPad (viewport-fit, Touch)

## Optional: Live-Galerie & Review im WLAN (server.py, kein Mac nötig)

Wer zusätzlich eine gemeinsame Live-Galerie auf einem Beamer o. Ä. will, kann
`server.py` auf **jedem** Gerät mit Python 3 im selben WLAN laufen lassen
(Windows, Raspberry Pi, Mac – egal):

```bash
cp config.example.json config.json   # PIN anpassen
./start.sh                           # http://<gerät-ip>:8080
```

Dann in `config.js` die API eintragen, z. B. `window.FOTOBOX = { api: "http://192.168.1.50:8080" };`
und neu deployen. `review.html` (PIN-geschützt) und `gallery.html` greifen dann auf
diesen Server zu (CORS ist serverseitig freigeschaltet). Fotos landen dann zur
Prüfung auf dem Server; von dort aus manuell per Teilen ins Album.
`make-cert.sh` erzeugt ein HTTPS-Zertifikat, falls der Server selbst per iOS-Kamera
dienen soll. Der automatische Import in ein lokales Fotos-Album
(`import_to_photos`, osascript) funktioniert nur, wenn server.py auf einem Mac läuft.

## Repo-Struktur

```
index.html            Fotobox (Kamera, 3er-Serie, Filter, Teilen) – liegt im Repo-Root,
app.js, style.css     damit GitHub Pages die App direkt unter https://<user>.github.io/<repo>/ ausliefert
archiv.html           lokales Archiv der Filmstreifen (IndexedDB auf dem Gerät)
db.js                 IndexedDB-Helper (lokaler Zwischenspeicher)
gallery.html          Live-Galerie (nur mit optionalem Server)
review.html           Review/Freigabe (nur mit optionalem Server, PIN)
config.js             API-Basis für optionalen Server + albumUrl (leer = nur Teilen)
server.py             Optionaler Galerie-Server (jede Python-3-Maschine)
start.sh, make-cert.sh, config.example.json
.github/workflows/pages.yml   Auto-Deploy auf GitHub Pages (Root)
```

## Dateien, die nie im Repo landen (`.gitignore`)

`config.json` (PIN), `cert.pem`/`key.pem` (Schlüssel), `inbox/`, `logs/`
