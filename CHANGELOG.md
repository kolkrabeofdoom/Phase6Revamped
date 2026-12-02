# Änderungen

## 1.1.0 – noch nicht veröffentlicht

- Installierbare Desktop-App (Tauri): Windows-Installer, `.deb` und `.AppImage`, ohne Browser, Server oder Docker.
  Spiel und Regelwerk sind unverändert.

## 1.0.0 – 2026-12-01

Erste Version von „Phase Six: NEXUS – Labyrinth (Revamped)“, der Modernisierung von
[Phase6-Nexus](https://github.com/kolkrabeofdoom/Phase6-Nexus). Die ausführliche Fassung mit allen
Nachweisen steht im [README](README.md) unter „Änderungsprotokoll“.

### Regelwerk
Das Regelwerk ist durch Golden-Master-Tests eingefroren (500 Ebenen, 600 Kämpfe, 150 komplette Läufe).
Bewusst geändert wurde nur, was ausdrücklich gewünscht war:

- Auf dem Ausgang liegen weder Tagebucheinträge noch Fallen.
- Jeder Kampf beginnt mit vollen Aktionen.
- Wer das letzte Monster auf dem Ausgang besiegt, hat die Ebene geschafft.
- Nach einer Falle geht es auf demselben Feld weiter: erst ein Monster (Kampf), sonst der Tagebucheintrag.
- Ein Tagebucheintrag auf dem Kampffeld wird nach dem Sieg aufgehoben.
- Cheats: IDDQD (unverwundbar, mit Erfolg) und der Konami-Code auf dem Startbildschirm.

### Neu
- Wahrscheinlichkeiten und Schadensvorschau an den Kampfaktionen, Tastatursteuerung im Kampf.
- Touch-Bedienung mit Steuerkreuz und Joystick, Layout fürs Handy.
- Getrennte Lautstärke für Musik und Effekte.
- Erfolgseinblendung.
- Offline spielbar und installierbar (PWA), Schrift lokal statt von fremden Servern.
- Reproduzierbare Läufe über `?seed=…`.
- Docker-Image für amd64 und arm64 (nginx ohne Root-Rechte, strenge Sicherheits-Header).

### Unter der Haube
- Regeln als reine, getestete Schicht (`src/rules/`), getrennt von der Oberfläche.
- Versionierter Spielstand mit Übernahme alter Spielstände; Neustart ohne Neuladen der Seite.
- Scharfe Darstellung auf HiDPI-Bildschirmen; die Karte zeichnet nur, wenn sich etwas bewegt.
- Audio ruht, wenn der Ton aus ist oder der Tab im Hintergrund liegt.
- Gespeicherte Protokollzeilen werden vor der Anzeige bereinigt.
