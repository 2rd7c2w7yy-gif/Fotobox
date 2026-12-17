#!/bin/bash
# Startet die Fotobox (Webapp + Server + Album-Bridge auf diesem Mac).
cd "$(dirname "$0")"
if [ ! -f cert.pem ] || [ ! -f key.pem ]; then
  echo "ℹ️  Kein HTTPS-Zertifikat gefunden."
  echo "   Für iPhone/iPad als Fotobox einmal ausführen:  ./make-cert.sh"
  echo "   (startet trotzdem – Kamera geht dann nur über http://localhost:8080)"
  echo ""
fi
python3 server.py
