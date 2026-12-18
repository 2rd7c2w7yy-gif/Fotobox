# 🎉 Fotobox – Party-Fotobox auf GitHub Pages

Minimalistische Fotobox-Webapp auf **GitHub Pages** (automatisch HTTPS – Kamera
funktioniert direkt im Safari auf jedem iPhone/iPad, ohne Einrichtung, ohne Server).

**Ablauf:** `📸 Filmstreifen!` → 3 Fotos mit je 3 s Abstand (du siehst dich die ganze
Zeit live im Selfie-Spiegel) → ein Filmstreifen-Bild → `📤 In Fotos teilen` →
1 Tap auf `Zu „Fotos“ hinzufügen` → landet in der Fotos-App → von dort per
`Zu Album hinzufügen` ins geteilte Album (oder: gemeinsame iCloud-Mediathek, dann
synct es automatisch auf alle Geräte).

## Dateien

```
index.html    Fotobox: Live-Kamera, Countdown, 3er-Serie, Filmstreifen, Teilen
app.js        Logik (Kamera, Filmstreifen-Komposition, IndexedDB-Save, Share)
db.js         IndexedDB-Helper – lokaler Zwischenspeicher auf dem Gerät
Archiv       Streifen in der Hauptansicht (hochkant: unten, quer: links – nur ansehen/vergrößern/löschen, kein Senden)
              + Archiv-Ansicht mit „Alle in Foto-App verschieben“, Download usw. (IndexedDB, reload-sicher)
config.js     optional: albumUrl (öffentlicher Link des geteilten iCloud-Albums)
.github/workflows/pages.yml   Auto-Deploy auf GitHub Pages bei Push auf main
```

## Veröffentlichen

1. Repo auf GitHub anlegen (public) und pushen → `main`
2. Workflow deployed automatisch: **`https://<github-name>.github.io/<repo>/`**

## Optionaler Album-Link

Geteiltes Album in der Fotos-App anlegen → „Öffentliche Website“ aktivieren → Link
kopieren → in `config.js` als `albumUrl` eintragen → erscheint in der App als Button + QR.

## iOS-Hinweise (technisch bedingt)

- Aus dem Safari heraus kann eine Webseite Fotos **nur per Share-Menü** in die Fotos-App
  legen – 1 Tap auf „Zu ‚Fotos‘ hinzufügen“ ist das Minimum. Direktes Schreiben ohne
  Menü erlaubt Apple nicht.
- Die App teilt die Datei **ohne Titel**, damit iOS sie als Foto erkennt und die Aktion anbietet.
- Lokales Archiv (IndexedDB): **reload-sicher** – Filmstreifen überleben Seiten-Reloads und Neustarts
  (erst „Website-Daten löschen“ entfernt sie; im Safari-Privatmodus flüchtig). Liegt pro Gerät/Browser getrennt.
- **Kamera bleibt aktiv:** Archiv ist eine Ansicht innerhalb derselben Seite – der Stream läuft beim
  Hin- und Herwechseln weiter. Über den **📷-Schalter** in der Bedienung lässt sich die Kamera gezielt an-/abschalten.
