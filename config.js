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
window.FOTOBOX = {
  // Optional: Galerie-Server (siehe README). Leer = nur Teilen.
  api: "",
  // Optional: Oeffentlicher Link des geteilten iCloud-Albums
  // (Fotos-App -> Album -> "Oeffentliche Website" aktivieren -> Link kopieren), z. B.:
  // albumUrl: "https://www.icloud.com/sharedalbum/#B0J5nh4t1234abcd"
  albumUrl: ""
};
