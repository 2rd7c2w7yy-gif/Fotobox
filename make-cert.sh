#!/bin/bash
# Erzeugt ein selbstsigniertes HTTPS-Zertifikat (cert.pem/key.pem).
# Nötig, damit iPhone/iPad die Kamera im Browser freigeben (nur HTTPS/localhost erlaubt).
cd "$(dirname "$0")"

IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "127.0.0.1")
HOSTNAME_LOCAL=$(hostname)

openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 825 -nodes \
  -subj "/CN=Fotobox" \
  -addext "subjectAltName=DNS:localhost,DNS:${HOSTNAME_LOCAL}.local,DNS:${HOSTNAME_LOCAL},IP:127.0.0.1,IP:${IP}"

echo "✅ Zertifikat erstellt (cert.pem/key.pem) für:"
echo "   - localhost, 127.0.0.1"
echo "   - ${HOSTNAME_LOCAL}.local"
echo "   - LAN-IP ${IP}"
echo ""
echo "Nächster Schritt: cert.pem per AirDrop an das iPhone/iPad senden,"
echo "installieren und unter Einstellungen > Allgemein > VPN & Geräteverwaltung"
echo "vollständig vertrauen. Dann im Safari öffnen:  https://${IP}:8080"
