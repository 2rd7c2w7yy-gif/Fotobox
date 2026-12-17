/* Konfiguration der Fotobox.
 *
 * Standard: serverloser Betrieb auf GitHub Pages.
 * Fotos verlassen das Gerät nur per "Teilen" (iOS-Share-Menü -> geteiltes Album).
 *
 * OPTIONAL: Wer eine Live-Galerie/Review-Seite im WLAN will, kann hier die
 * API-Basis eines laufenden server.py eintragen (z. B. Mac/PC/Raspberry Pi
 * im selben WLAN oder oeffentlich per Tunnel):
 *
 *   window.FOTOBOX = { api: "https://abc123.trycloudflare.com" };
 *
 * Leer lassen ("") = gleiche Origin (lokaler Betrieb mit ./start.sh).
 */
window.FOTOBOX = { api: "" };
