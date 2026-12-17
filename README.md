# 🎉 Fotobox – Party-Fotobox auf GitHub Pages

Fotobox-Webapp, die **auf GitHub Pages läuft** (automatisch HTTPS – die Kamera
funktioniert damit direkt im Safari auf iPhone/iPad, kein Mac/PC im Betrieb nötig).

Fotos landen mit **einem Tap** im **geteilten iCloud-Album** und erscheinen so auf
allen iPhones, iPads und MacBooks der eingeladenen Gäste.

## Ablauf

```
iPhone/iPad (Safari)          geteiltes iCloud-Album           Gäste-Geräte
┌──────────────┐   Teilen    ┌──────────────────┐   iCloud    ┌──────────────┐
│ Fotobox auf  │ ─────────▶  │ „Zu Album         │ ─────────▶  │  Foto ist    │
│ GitHub Pages │  1 Tap      │  hinzufügen“     │   Sync      │  sofort da   │
└──────────────┘             └──────────────────┘             └──────────────┘
```

**Wichtig ehrlich:** Vollautomatisches Schreiben in ein Apple-Fotoalbum aus dem
Browser heraus erlaubt Apple technisch nicht (keine API, kein Background-Zugriff).
Der Share-Menü-Weg mit **1 Tap pro 3er-Serie** ist ohne Server das Maximum –
und landet direkt im *geteilten* Album.

## 1. App auf GitHub Pages veröffentlichen

1. Dieses Repo **forken** (oder neu anlegen und Dateien pushen) → `main`-Branch
2. Der Workflow `.github/workflows/pages.yml` deployed automatisch nach
   jedem Push auf `main`
3. App liegt dann unter: **`https://<dein-github-name>.github.io/<repo-name>/`**
   (unter *Settings → Pages* im Repo einsehbar, erster Deploy dauert 1–3 Min.)
4. Repo muss **public** sein (gratis GitHub Pages) – enthält nur die Webapp,
   keine Geheimnisse (siehe `.gitignore`)

## 2. Getihltes Album einrichten (einmalig, auf einem iPhone/iPad/Mac)

1. Fotos-App → Seitenleiste **„Geteilt“** → **„Neues geteiltes Album“**, z. B. Name **„Fotobox“**
2. **Gäste einladen** (Apple-ID-E-Mails/Telefonnummern) – oder „Öffentliche Website“,
   dann reicht ein Link zum Anschauen/Hochladen über iCloud.com
3. **Foto-Aktion im Share-Menü einrichten (einmalig, eine der beiden Varianten):**
   - **Variante A – „Zu Album hinzufügen“ aktivieren:** Beliebiges Foto teilen → im Share-Menü
     ganz nach unten auf **„Erweiterungen bearbeiten …“** → **„Zu Album hinzufügen“** einschalten.
     Danach erscheint die Aktion direkt im Share-Menü, Alben-Auswahl inklusive.
   - **Variante B – Kurzbefehl „Fotobox“ (empfohlen, danach 1 Tap):**
     1. Kurzbefehle-App → **„+“** → oben Name **„Fotobox“** vergeben
     2. Aktion **„Fotos zu Album hinzufügen“** hinzufügen
     3. In der Aktion das Album **„Fotobox“** (das geteilte) auswählen
     4. Oben über das **(i)** → **„Im Share-Menü anzeigen“** aktivieren
     5. Fertig – im Share-Menü unter **„Kurzbefehle“ → „Fotobox“** landen alle 3 Fotos
        auf einmal im geteilten Album.

## 3. Party-Ablauf

1. Fotobox auf dem Booth-iPhone/iPad öffnen: `https://<user>.github.io/<repo>/`
2. **„Kamera aktivieren“** → Countdown wählen → **„📸 3er-Serie!“**
3. Vorschau der 3 Fotos → **„📤 Ins Album teilen“**
4. Im iOS-Share-Menü: **Kurzbefehle → „Fotobox“** (1 Tap) oder **„Zu Album hinzufügen“** → Album „Fotobox“
   *(fehlt die Aktion: siehe Schritt 3 – „Erweiterungen bearbeiten …“)*
5. Fertig – alle Gäste sehen die Fotos sofort im geteilten Album (iCloud-Sync)
6. Schlechte Fotos: einfach nicht teilen (Preview = Review) oder später im Album löschen

## Funktionen

- 📸 3er-Serie pro Auslöser (Countdown 3 s / 5 s / sofort), Front-/Rückkamera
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
gallery.html          Live-Galerie (nur mit optionalem Server)
review.html           Review/Freigabe (nur mit optionalem Server, PIN)
config.js             API-Basis für optionalen Server (leer = nur Teilen)
server.py             Optionaler Galerie-Server (jede Python-3-Maschine)
start.sh, make-cert.sh, config.example.json
.github/workflows/pages.yml   Auto-Deploy auf GitHub Pages (Root)
```

## Dateien, die nie im Repo landen (`.gitignore`)

`config.json` (PIN), `cert.pem`/`key.pem` (Schlüssel), `inbox/`, `logs/`
