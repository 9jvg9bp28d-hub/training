# Krafttraining (Trainingsprotokoll-App)

PWA für das Krafttraining-Protokoll (iPhone-Home-Bildschirm).

- Die Trainingsdaten liegen im eigenen **Synology Daten-Hub** (`https://hub.ruecker-cloud.de`, Pfad `/api/v1/training/...`). Dieses Repository enthält nur den App-Code und die Übungsbilder, keine Trainingsdaten.
- Zugriff über einen Bearer-Token (`hub_…`), der nur im Browser (localStorage) dieses Geräts liegt. Kein Schlüssel, kein QR-Code, kein GitHub-Token.
- Offline-first: „Protokoll absenden“ speichert lokal, legt das Protokoll in eine Warteschlange (mit Idempotency-Key) und sendet es an den Hub, sobald er erreichbar ist. Statusanzeige oben rechts, „Verbindung testen“ und „Jetzt synchronisieren“ in den Einstellungen.
- Der Weg über den Kurzbefehl „Protokoll an Fitness-Coach“ bleibt unverändert zusätzlich möglich.
