# Phase Six: NEXUS — Labyrinth (Revamped)

> Modernisierung von [Phase6-Nexus](https://github.com/kolkrabeofdoom/Phase6-Nexus). **Das Regelwerk bleibt unverändert** – geändert werden nur Technik, Darstellung und Fehler, bei denen der Code vom Regelwerk abwich.

Eine moderne, modulare Adaption des Sci-Fi-Rundenstrategiespiels **Phase Six: NEXUS — Labyrinth** auf Basis von **React, TypeScript und Tailwind CSS**.

Dieses Projekt migriert das ursprüngliche Single-File-HTML5-Spiel in eine saubere, komponentenbasierte Web-App mit modernem State-Management und verbesserter Code-Hygiene.

---

## 🌌 Features

- **Procedural Audio Synthesizer**: Vollständig synthetisierte Musik und Soundeffekte direkt über die Web Audio API (keine externen Mediendateien benötigt). Die Musik beschleunigt sich dynamisch auf tieferen Ebenen des Labyrinths.
- **Prozedurale Labyrinth-Generierung**: Zufällig generierte Labyrinths mit Fallen, verschlossenen Türen, versteckten Tagebuchfragmenten und Wächterpatrouillen.
- **Sichtfeld-Berechnung (Fog of War)**: Sichtlinien-Raycasting zur realistischen Fog-of-War-Berechnung auf einem performanten HTML5 Canvas.
- **Taktisches Rundenkampf-System**: 
  - Initiative- und Stresstests beim Kampfbeginn.
  - Aktionspunkte-Management (Angreifen, Zielen, Verschanzen).
  - Reaktionsbasierte Mechaniken bei gegnerischen Angriffen (Ausweichen, Parieren, Gegenangriff).
  - Statusveränderungen (Blutend, Geschockt, Korrodiert).
  - Drop-System für Waffen und Verbrauchsgüter (Adrenalin, Blendgranaten).
- **Permanenter Fortschritt**: Lokale Speicherung von Freischaltungen, Statistiken und Errungenschaften. Stirbt der Charakter, erhält er beim nächsten Durchlauf einen permanenten Lebenspunkte-Bonus basierend auf seinen Kills.

---

## 🎮 Steuerung

### Erkundungsmodus:
- **Bewegung**: `Pfeiltasten` oder VIM-Keys (`H` / `J` / `K` / `L`)
- **Tagebuch / Status / Hilfe**: Klicke auf die Schaltflächen im HUD, um die Overlays zu öffnen.

### Kampfmodus:
- Wähle Aktionen im HUD:
  - **Angreifen**: Kostet 1 Aktion. Würfelt Schadenswürfel.
  - **Zielen**: Kostet 1 Aktion. Erhöht den nächsten Trefferwert.
  - **Verschanzen**: Kostet 1 Aktion. Verdoppelt deinen Rüstungsschutz bis zum nächsten Zug.
  - **Item nutzen**: Nutze gefundene Adrenalinspritzen oder Blendgranaten.
- Reagiere auf Angriffe:
  - **Ausweichen**: Chance, dem gesamten Schaden zu entgehen und einen Gegenangriff auszuführen.
  - **Parieren / Blocken**: Nutzt deine Rüstung, um Schaden abzufedern.

---

## 🛠️ Technologie-Stack

- **Framework**: [React 19](https://react.dev/) + [Vite](https://vite.dev/)
- **Sprache**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Schnittstellen**: Web Audio API (Synthesizer), Canvas API (Dungeon-Erkundung), Web Storage API (Persistence)

---

## 🚀 Schnellstart

### 1. Abhängigkeiten installieren
```bash
npm install
```

### 2. Entwicklungsserver starten
```bash
npm run dev
```
Der Server läuft standardmäßig unter [http://localhost:5173/](http://localhost:5173/).

### 3. Produktions-Build erstellen
```bash
npm run build
```

---

## 🧠 Spielmechanik & Werte

- **Stress**: Begegnungen mit Monstern verursachen Stresstests. Erreicht der Stress das Maximum, verfällt der Charakter in Panik (**VON GRAUEN ERFASST**) und erhält eine permanente psychologische **Eigenart** (z. B. *Paranoia*, *Jähzorn*, *Rastlosigkeit*), die Vor- und Nachteile mit sich bringt.
- **Waffen**: Die gefundenen Waffen unterscheiden sich in ihrem Schadenspotenzial und ihrer Blutungs-Gefahr.
- **Rüstungsschutz**: Reduziert erlittenen Schaden, kann jedoch durch Korrosion geschwächt werden.

---

## 🩹 Änderungsprotokoll

### Bugfixes (Code wich vom Regelwerk ab)
- **Falscher Kampfgegner:** Man kämpfte nicht gegen das Monster, in das man gelaufen war, sondern gegen das erste der verbleibenden Liste (beim letzten Monster immer gegen einen „Verseuchten Leichnam“). Jetzt wird genau das getroffene Monster zum Gegner.
- **Rastlosigkeit:** Die Eigenart zog effektiv bis zu 4 statt 2 Lebenspunkte ab. Jetzt wie beschrieben −2 LP.
- **Doppelte Abläufe:** Intro und Stresstest liefen im Entwicklungsmodus doppelt, der Gegnerzug wurde pro Runde zweimal eingeplant. Ursache waren Seiteneffekte (Zufallswürfe, Logs, Timer) in React-State-Updatern. Diese laufen jetzt außerhalb, der Gegnerzug wird garantiert nur einmal eingeplant.
- **Bewegung hinter Popups:** Während Fallen-, Hilfe- oder Labyrinth-Overlay offen war, konnte man weiterlaufen und neue Begegnungen auslösen. Die Bewegung ist jetzt gesperrt, solange ein Overlay offen ist.
