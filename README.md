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
- **Offline spielbar & installierbar (PWA)**: Nach dem ersten Besuch läuft das Spiel ohne Netz und lässt sich auf Desktop und Handy wie eine App installieren. Keine externen Server – auch die Schrift wird selbst ausgeliefert.

---

## 🎮 Steuerung

### Erkundungsmodus:
- **Bewegung**: `Pfeiltasten` oder VIM-Keys (`H` / `J` / `K` / `L`)
- **Handy/Tablet**: Steuerkreuz unten (gedrückt halten = weiterlaufen) oder Finger auf die Karte legen und in eine
  Richtung ziehen (virtueller Joystick)
- **Lautstärke**: Regler-Symbol neben dem Lautsprecher – Musik und Effekte getrennt, wird gespeichert
- **Tagebuch / Status / Hilfe**: Klicke auf die Schaltflächen im HUD, um die Overlays zu öffnen.

### Kampfmodus:
- **Tastatur:** `1` Angriff · `2` Verschanzen · `3` Entwaffnen · `4` Zielen · `5` Gewaltig · `6` Item ·
  `Leertaste` Zug beenden · bei Angriffen `A` Ausweichen / `T` Treffer einstecken
- Unter jedem Knopf steht eine Vorschau: Ø-Schaden und Chance auf Schaden, Entwaffnen-Chance, Ausweichchance und
  der sichere Schaden beim Einstecken – exakt aus den Würfelregeln berechnet (`src/rules/probability.ts`).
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
- **Schnittstellen**: Web Audio API (Synthesizer), Canvas API (Dungeon-Erkundung), Web Storage API (Spielstand)
- **Offline**: [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) (Service Worker, Manifest), Schrift über [Fontsource](https://fontsource.org/)
- **Tests**: [Vitest](https://vitest.dev/)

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

### 4. Tests
```bash
npm test                    # Regeltests + Golden Master
npm run test:watch          # Tests im Watch-Modus
```

### Reproduzierbare Läufe (Seed)
Jeder Lauf hat einen Seed, er steht in der Charakterübersicht. Mit `?seed=…` in der URL lässt sich ein Lauf
nachspielen, z. B. `http://localhost:5173/?seed=1337` oder `?seed=kolkrabe`. Gleicher Seed + gleiche Eingaben =
gleicher Lauf. Ohne Parameter wird ein zufälliger Seed gewählt.

---

## 🐳 Selbst hosten mit Docker (optional)

Das Spiel läuft weiterhin einfach im Browser. Wer es auf dem eigenen Server, NAS oder Raspberry Pi bereitstellen
möchte, kann das Docker-Image nutzen: Ein schlanker nginx (ohne Root-Rechte) liefert das fertige Spiel aus – ohne
Node, ohne externe Server. Nach dem ersten Aufruf ist es auch dort offline spielbar und installierbar.

**Selbst bauen:**
```bash
docker compose up -d          # → http://localhost:8080
```

**Fertiges Image** (wird bei jedem Push auf `main` für amd64 und arm64 gebaut, getestet und veröffentlicht):
```bash
docker login ghcr.io          # Repo ist privat → GitHub-Token mit read:packages
docker run -d --name phase6 -p 8080:8080 \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true \
  ghcr.io/kolkrabeofdoom/phase6revamped:latest
```

- **Gehärtet:** schreibgeschütztes Dateisystem, keine Linux-Capabilities, kein Root, Healthcheck unter `/healthz`.
- **Sicherheits-Header:** strenge Content-Security-Policy (nur eigene Quellen), `nosniff`, kein Referrer,
  keine Kamera/Mikrofon/Standort.
- **Caching:** gehashte Dateien ein Jahr, Service Worker/Manifest/Startseite immer frisch – Updates kommen sofort an.
- **HTTPS:** Für Installation als App und Service Worker braucht es HTTPS (außer auf `localhost`). Hinter einem
  vorhandenen Reverse Proxy (Caddy, Traefik, nginx Proxy Manager …) einfach auf Port 8080 weiterleiten.
- Konfiguration: `Dockerfile`, `docker/nginx.conf`, `docker/security-headers.inc`, `docker-compose.yml`.

---

## 🖥️ Als Desktop-App installieren (optional)

Dasselbe Spiel in einem eigenen Fenster, ohne Browser, Server oder Docker – gebaut mit [Tauri](https://tauri.app).
Das Fenster nutzt die Web-Ansicht des Betriebssystems, deshalb ist der Installer nur wenige Megabyte groß.

- **Fertige Installer** hängen an jedem Release (ab 1.1.0): `…-setup.exe` für Windows, `.deb` und `.AppImage`
  für Linux. Gebaut werden sie vom Workflow „Desktop-App“.
- **Windows-Hinweis:** Der Installer ist nicht signiert. Windows SmartScreen warnt deshalb beim ersten Start
  („Weitere Informationen“ → „Trotzdem ausführen“). Installiert wird nur für den eigenen Benutzer, ohne Adminrechte.
- **Selbst bauen:** Rust und die [Tauri-Voraussetzungen](https://tauri.app/start/prerequisites/) installieren,
  dann `npm run desktop:build` (Entwicklung: `npm run desktop:dev`). Das Ergebnis liegt in
  `src-tauri/target/release/bundle/`.
- Die Hülle ist bewusst leer: keine Tauri-Befehle, keine Plugins, das Fenster hat keinerlei Zugriffsrechte.
  Der Spielstand liegt im Datenordner der App und ist von dem im Browser getrennt.

## 🧠 Spielmechanik & Werte

- **Stress**: Begegnungen mit Monstern verursachen Stresstests. Erreicht der Stress das Maximum, verfällt der Charakter in Panik (**VON GRAUEN ERFASST**) und erhält eine permanente psychologische **Eigenart** (z. B. *Paranoia*, *Jähzorn*, *Rastlosigkeit*), die Vor- und Nachteile mit sich bringt.
- **Waffen**: Die gefundenen Waffen unterscheiden sich in ihrem Schadenspotenzial und ihrer Blutungs-Gefahr.
- **Rüstungsschutz**: Reduziert erlittenen Schaden, kann jedoch durch Korrosion geschwächt werden.

---

## 🔒 Regelwerk-Schutz

Das Regelwerk ist fest. Damit das nicht nur ein Vorsatz bleibt, ist es technisch abgesichert:

- **`src/rules/`** enthält alle Regelberechnungen als reine Funktionen (Würfel, Proben, Schaden, Stress & Eigenarten,
  Statuseffekte, Beute, Fallen, Ebenen-Aufbau, Sicht, Monsterbewegung). Die UI ruft nur noch diese Funktionen auf.
- **`src/rules/combatEngine.ts`** ist der komplette Kampfablauf als Zustandsmaschine
  (Einleitung → Stresstest → Spielerzug ⇄ Gegnerzug → Reaktion → Sieg/Niederlage). Jeder Schritt liefert den neuen
  Zustand, eine Liste von Ereignissen (Logs, Würfel, Sounds, Animationen, Erfolge) und den automatischen Folgeschritt
  samt Pause. `CombatScreen.tsx` spielt diese Ereignisse nur noch ab und enthält keine Regeln mehr.
- **`src/rules/explorationEngine.ts`** ist der komplette Lauf außerhalb des Kampfes als Zustandsmaschine
  (Bewegung, Ambient-Ereignisse, Sicht, Monsterzüge, Fallen, Tagebuch, Ausgang, Ebenenwechsel, Kampfende, Tod).
  `App.tsx` hält nur noch den Zustand, spielt Ereignisse ab und zeigt die passenden Bildschirme.
- **`src/utils/random.ts`** ist die einzige Zufallsquelle des Spiels (Standard `Math.random`, mit Seed mulberry32).
  Das Audio-Rauschen des Synthesizers nutzt bewusst eine eigene Quelle.
- **Regeltests** (`tests/*.test.ts`) beschreiben jede Regel ausdrücklich, z. B. „6+5 = 11 ist kritisch“ oder
  „Rastlosigkeit kostet genau 2 LP“.
- **Golden Master** (`tests/golden-master.test.ts`, `tests/combatEngine.test.ts`, `tests/explorationEngine.test.ts`)
  spielt für 500 Seeds einen festen Ablauf, 600 komplette Kämpfe (alle Gegner, normal und Elite) und 150 komplette
  Läufe vom ersten Schritt bis zum Tod durch und vergleicht das Ergebnis mit eingefrorenen
  Prüfsummen in `tests/__golden__/`. Jede Änderung an einer Regel – oder an der Reihenfolge der Zufallswürfe – lässt
  diese Tests scheitern.
- **CI** (GitHub Actions) führt Lint, Tests und Build bei jedem Push aus.

> ⚠️ `npm run test:update-golden` friert das Verhalten neu ein. Nur benutzen, wenn eine Änderung am Verhalten
> ausdrücklich gewollt ist, und im Commit begründen.

---

## 🩹 Änderungsprotokoll

### Bugfixes (Code wich vom Regelwerk ab)
- **Falscher Kampfgegner:** Man kämpfte nicht gegen das Monster, in das man gelaufen war, sondern gegen das erste der verbleibenden Liste (beim letzten Monster immer gegen einen „Verseuchten Leichnam“). Jetzt wird genau das getroffene Monster zum Gegner.
- **Rastlosigkeit:** Die Eigenart zog effektiv bis zu 4 statt 2 Lebenspunkte ab. Jetzt wie beschrieben −2 LP.
- **Doppelte Abläufe:** Intro und Stresstest liefen im Entwicklungsmodus doppelt, der Gegnerzug wurde pro Runde zweimal eingeplant. Ursache waren Seiteneffekte (Zufallswürfe, Logs, Timer) in React-State-Updatern. Diese laufen jetzt außerhalb, der Gegnerzug wird garantiert nur einmal eingeplant.
- **Bewegung hinter Popups:** Während Fallen-, Hilfe- oder Labyrinth-Overlay offen war, konnte man weiterlaufen und neue Begegnungen auslösen. Die Bewegung ist jetzt gesperrt, solange ein Overlay offen ist.

### Regelkern & Absicherung
- Regelberechnungen aus `App.tsx` und `CombatScreen.tsx` nach `src/rules/` verschoben – Zeile für Zeile, ohne
  Regeländerung. Nachgewiesen per Differenztest: Alte und neue Version liefen im Browser mit identischem
  Zufallsstrom und lieferten identische Kampfprotokolle, Endzustände und Erkundungsverläufe.
- Seedbarer Zufallsgenerator, `?seed=` URL-Parameter.
- Vitest mit Regeltests und Golden Master, CI-Workflow.

### Kampf-Engine
- Kampfablauf aus `CombatScreen.tsx` in `src/rules/combatEngine.ts` verlegt (Zustandsmaschine statt
  `setTimeout`-/Promise-Ketten). Alle Pausen sind unverändert.
- Nachgewiesen per Differenztest: 36 Kämpfe (jeder Gegner 3× normal, 3× Elite) und 4 Erkundungsläufe gegen die
  Vorversion mit identischem Zufallsstrom – 40/40 identisch, 4918 verglichene Einträge.
- Zwei Lücken der Oberfläche geschlossen: Aktionen sind erst nach dem Stresstest der Begegnung möglich, und nach
  Sieg oder Niederlage nimmt der Kampf keine Eingaben mehr an (vorher konnte man noch 1,5 s lang gegen einen
  besiegten Gegner würfeln).
- Schadens-Popups verbrauchen keine Spiel-Zufallswerte mehr. Ohne `?seed=` wird ein zufälliger Seed gewählt, sodass
  die Spiel-Zufallsquelle immer vom Audio-Rauschen getrennt ist.
- Engine-Tests: Ablaufregeln einzeln (z. B. Kanalisieren verlangt immer eine Reaktion, Zielen beendet den Zug nie,
  verschanzt kein Ausweichen, Ausweichen kostet im nächsten Zug eine Aktion) + Golden Master über 600 Kämpfe.

### Oberfläche
- Kampf: Tastatursteuerung, Tastenhinweise auf den Knöpfen, Vorschau mit exakten Wahrscheinlichkeiten
  (per Simulation gegen die echten Würfelfunktionen getestet), Kampfprotokoll für Screenreader (`aria-live`),
  `prefers-reduced-motion` wird respektiert.
- Labyrinth-Canvas: Kacheln werden einmal vorgerendert statt in jedem Bild aus 64 Einzelrechtecken gezeichnet,
  `devicePixelRatio` wird berücksichtigt, Bildglättung bleibt auch nach Größenänderungen aus. Gemessen bei
  6-fach gedrosselter CPU: Skriptzeit pro 4 s von ~1.000–1.300 ms auf ~70–350 ms, Darstellung pixelgleich.

### Monster auf der Karte
- Statt roter/oranger Kreise zeigt die Karte die Monster-Sprites aus dem Kampf, mit roter Kontur und Bedrohungs-
  Schimmer, damit auch dunkle Gegner auf dem Boden sichtbar sind.
- Elite-Gegner sind über die **Form** erkennbar (goldene Eckwinkel + Pixel-Krone), nicht nur über die Farbe – auch
  in Graustufen eindeutig.
- Spielerisch bewusst entschieden: Der Gegnertyp ist damit schon vor dem Kampf sichtbar (vorher nur „Monster“ bzw.
  „Elite“). Die Regeln selbst sind unverändert.

### Fundament
- **Spielstand:** ein versioniertes Objekt (`phase6nexus.save`) statt fünf loser `localStorage`-Schlüssel
  (`src/systems/storage.ts`). Alte Spielstände werden beim ersten Start automatisch übernommen, kaputte Daten
  bereinigt; ohne verfügbaren Speicher (privater Modus) läuft das Spiel im RAM weiter.
- **Neustart ohne Reload:** Nach dem Tod startet die neue Inkarnation direkt, ohne die Seite neu zu laden
  (Seed-Verhalten wie zuvor: URL-Seed bleibt, sonst neuer Seed).
- **Ton-Fehler behoben:** Die Anzeige startete mit „stumm“, der erste Sound schaltete das Audio aber ein – der
  erste Klick auf den Lautsprecher schaltete dann *aus*. Jetzt bleibt es still, bis man den Ton einschaltet.
- **Datenschutz/Offline:** Google Fonts durch selbst ausgelieferte Schrift ersetzt (keine IP-Übermittlung an
  Dritte); ungenutzte Schrift „Roboto Condensed“ entfernt.
- **PWA:** Manifest, Service Worker, App-Icons aus dem Spielsymbol.
- **Aufgeräumt:** Reste aus dem Vite-Template entfernt (Vite-/React-Logos, `hero.png`, `App.css`, `icons.svg`),
  Favicon zeigt jetzt das Spielsymbol.

### Regeländerung: Tagebucheinträge nie auf dem Ausgang
- **Bewusste Änderung am Regelwerk (Ebenen-Aufbau).** Bisher konnte ein Tagebucheintrag auf dem Ausgangsfeld liegen
  (ca. jede 70. Ebene). Wer dort draufging, hob zuerst die Seite auf und musste den Ausgang ein zweites Mal betreten.
  Jetzt wird das Ausgangsfeld für Tagebucheinträge ausgeschlossen.
- Golden Master neu eingefroren. Nachgewiesen: Geändert haben sich exakt die 31 von 500 Seeds, in denen vorher ein
  Eintrag auf dem Ausgang lag; alle anderen Seeds und alle 600 eingefrorenen Kämpfe sind unverändert.

### Regeländerung: Fallen nie auf dem Ausgang
- **Bewusste Änderung am Regelwerk (Ebenen-Aufbau).** Eine Falle auf dem Ausgangsfeld (ca. jede 75. Ebene) löste
  aus, der Ausgang reagierte aber nicht – man musste ihn erneut betreten. Fallen meiden jetzt Start- und Ausgangsfeld.
- Golden Master neu eingefroren. Nachgewiesen: Geändert haben sich exakt die 19 von 500 Seeds mit einer Falle auf
  dem Ausgang; alle anderen Seeds und alle 600 eingefrorenen Kämpfe sind unverändert.

### Lautstärke & Handy-Bedienung
- **Getrennte Lautstärke** für Musik und Effekte (eigene Audio-Kanäle im Synthesizer, hörgerechte Kennlinie,
  sanfte Übergänge ohne Knacken). Einstellungsfenster in Erkundung und Kampf; Werte werden im Spielstand gespeichert.
- **Handy-Layout:** Statusleiste oben statt unter dem Steuerkreuz, Logo auf schmalen Bildschirmen ausgeblendet,
  Symbolknöpfe 44 px.
- **Steuerkreuz:** 64-px-Tasten unten mittig, reagieren sofort beim Berühren, gedrückt halten läuft weiter
  (nach 260 ms alle 150 ms); berücksichtigt Gestenleiste/Home-Indikator. Sichtbar auf allen Touch-Geräten, auch
  auf Tablets im Querformat.
- **Virtueller Joystick:** Finger auf die Karte, ziehen und halten (Totzone 24 px); die Seite scrollt dabei nicht.
- **Kampf am Handy:** Kopfzeile kompakt, Aktionen im Zwei-Spalten-Raster, Tastenhinweise auf Touch-Geräten
  ausgeblendet; auf ausreichend hohen Bildschirmen bleibt der Aktionsbereich beim Scrollen unten erreichbar.
- Kampftasten 1–6 lösen nicht mehr aus, während Hilfe oder Einstellungen geöffnet sind.

### Docker
- Optionales Docker-Image (mehrstufig: Node baut, nginx-unprivileged liefert aus), `docker-compose.yml` mit
  Härtung, GitHub-Workflow baut für amd64/arm64, prüft den Container per Rauchtest und veröffentlicht nach ghcr.io.
- nginx-Konfiguration lokal mit echtem nginx geprüft: Spiel inkl. Kampf, Service Worker und Offline-Start laufen
  unter der strengen Content-Security-Policy ohne eine einzige Verletzung.

### Erkundungs-Engine
- Erkundungsablauf aus `App.tsx` in `src/rules/explorationEngine.ts` verlegt (App: 577 → 366 Zeilen). Am Regelwerk
  ändert sich nichts.
- Schnelle Eingaben rechnen nicht mehr mit veraltetem Zustand: Jeder Schritt baut auf dem jeweils aktuellen Stand
  auf, statt auf dem letzten gerenderten.
- Nachgewiesen per Browser-Differenztest gegen die Vorversion: 6 gezielte Läufe (Monsterjagd, 59 Kämpfe,
  Ebenenwechsel bis Ebene 3, Tod) und 7 Zufallsläufe – alle identisch; Ebene und Tod stimmen zudem mit der
  Vorhersage der Engine überein.
- Neue Tests: Ablaufregeln einzeln (Falle hat Vorrang vor Monster, Labyrinth-Ereignis unterbricht den Schritt
  nicht, Ausgang nur mit gesäuberter Ebene, Fallentod …) und Golden Master über 150 komplette Läufe.

### IDDQD
- **Bewusste Ergänzung am Regelwerk (Cheat, auf Wunsch).** Der Erfolg „DOOMed – Benutze den IDDQD-Cheat-Code“ war
  in der Erfolgsliste, aber nicht erreichbar. Jetzt: `IDDQD` im laufenden Spiel tippen (auch im Kampf) schaltet wie
  bei Doom die Unverwundbarkeit an – erneut tippen schaltet sie wieder aus. Beim ersten Einschalten gibt es den Erfolg.
- Wirkung: Gegnertreffer, Blutung und Fallen kosten keine Lebenspunkte; Treffer lösen dann auch keine Zusatzeffekte
  und keinen Lebensraub aus. **Stress wirkt weiter** – unverwundbar heißt nicht furchtlos.
- Anzeige: „Degreelessness Mode ON/OFF“, goldenes IDDQD-Abzeichen in der Statusleiste, goldener Schimmer um den
  Agenten auf der Karte und im Kampf. Gilt für den laufenden Lauf, nicht gespeichert.
- Ohne Cheat ändert sich nichts: Alle Golden-Master-Dateien sind unverändert.

### Regeländerungen: volle Aktionen zu Kampfbeginn, Ausgang nach dem letzten Kampf
- **Bewusste Änderungen am Regelwerk, auf Wunsch.**
- **Jeder Kampf beginnt mit vollen Aktionen.** Bisher startete ein Kampf mit den Aktionen, die im vorherigen
  übrig geblieben waren – da ein Kampf fast immer mitten im eigenen Zug endet, betraf das praktisch jeden Kampf
  nach dem ersten (in den Testläufen 843 von rund 870). Wer mit der letzten Aktion gewann, konnte in der ersten
  Runde des nächsten Kampfes nur „Beenden“. Auch der Ausweich-Abzug wird nicht mehr mitgenommen. Das entspricht jetzt
  der Spielanleitung („3 Aktionen pro Runde“).
- **Letztes Monster auf dem Ausgang besiegt:** Nach dem Bestätigen des Siegs geht es direkt zur nächsten Ebene –
  vorher musste man vom Ausgang herunter- und wieder hinauftreten.
- Golden Master der kompletten Läufe neu eingefroren. Nachgewiesen: Geändert haben sich exakt die 140 von 150
  Läufen, in denen einer der beiden Fälle vorkam; die übrigen 10 Läufe, alle 600 eingefrorenen Einzelkämpfe und die
  500 Regel-Seeds sind unverändert.

### Erfolgseinblendung & Konami-Code
- **Erfolgseinblendung:** Freigeschaltete Erfolge erscheinen oben als Karte mit Symbol, Name und Beschreibung
  (knapp 4 Sekunden, Antippen schließt sofort). Mehrere Erfolge kurz nacheinander werden nacheinander gezeigt;
  Screenreader lesen sie vor. Vorher gab es nur einen Ton.
- **Konami-Code** (↑ ↑ ↓ ↓ ← → ← → B A) auf dem Titelbildschirm – die Cheat-Variante ohne Tastatur:
  am Handy acht Mal wischen, dann zwei Mal tippen; mit Tastatur Pfeiltasten, B, A. Der Lauf beginnt unverwundbar
  (gleiche Wirkung wie IDDQD), es gibt denselben Erfolg „DOOMed“ (Beschreibung angepasst). IDDQD schaltet es
  später wieder aus.
- Titelbildschirm startet jetzt auch per **Enter/Leertaste**; der Ton-Knopf startet das Spiel nicht mehr mit.
- Ohne Cheat ändert sich nichts: Alle Golden-Master-Dateien sind unverändert.

### Regeländerung: Kampf direkt nach der Falle
- **Bewusste Änderung am Regelwerk, auf Wunsch.** Die Falle hat beim Betreten eines Feldes Vorrang. Zog im selben
  Schritt ein Monster auf dein Feld, stand es danach einfach auf dir, bis sich jemand bewegte. Jetzt beginnt der
  Kampf direkt nach dem Bestätigen der Falle (stirbt man an der Falle, gibt es keinen Kampf mehr).
- Golden Master der kompletten Läufe neu eingefroren. Nachgewiesen: Geändert haben sich exakt die 8 von 150 Läufen,
  in denen der Fall vorkam; alles andere ist unverändert.

### Regeländerung: Tagebuch unter einer Falle
- **Bewusste Änderung am Regelwerk, auf Wunsch.** Lag eine Falle auf einem Tagebucheintrag (ca. jede 17. Ebene),
  löste nur die Falle aus; das Tagebuch blieb liegen, bis man das Feld erneut betrat. Jetzt wird nach der Falle auf
  demselben Feld weitergeprüft: zuerst ein Monster (Kampf), sonst wird das Tagebuch aufgehoben. Die Ebenen selbst
  bleiben unverändert.
- Golden Master neu eingefroren. Nachgewiesen: Geändert haben sich exakt die 5 von 150 Läufen mit diesem Fall.

### Regeländerung: Tagebuch auf dem Kampffeld
- **Bewusste Änderung am Regelwerk, auf Wunsch.** Stand ein Monster auf einem Tagebucheintrag, blieb der Eintrag
  nach dem Sieg liegen, bis man das Feld erneut betrat. Jetzt wird er direkt nach dem Bestätigen des Siegs
  aufgehoben. Ebenenaufbau, Kampf und Erholung bleiben unverändert.
- Golden Master neu eingefroren. Nachgewiesen: Geändert haben sich exakt die 14 von 150 Läufen mit diesem Fall.

### Akku & Leerlauf (keine Regeländerung)
- **Karte zeichnet nur bei Bedarf.** Vorher lief die Zeichenschleife immer mit voller Bildrate, auch wenn nichts
  passierte. Jetzt: volle Rate, solange die Kamera fährt; 20 Bilder/s, wenn nur etwas pulsiert (Monster, Ausgang,
  IDDQD-Schimmer); im Stillstand und im Hintergrund-Tab gar nicht. Gemessen im Stillstand: 60 → 0 Bilder/s,
  Hauptthread ca. 15 % → 0 %. Das stehende Bild ist pixelgleich mit einem frisch gezeichneten.
- **Audio-Engine schläft, wenn man sie nicht hört.** Bei stummem Ton und im Hintergrund-Tab wird der AudioContext
  angehalten (vorher lief er stumm weiter); die Musik setzt danach an derselben Stelle fort.

### Aufgeräumt: Kampf- und Kartenansicht zerlegt (keine Regeländerung)
- `CombatScreen` (705 → 98 Zeilen): Ablauf im Hook `hooks/useCombat.ts`, Anzeige in `components/combat/`
  (Kopfzeile, Spieler- und Gegnerkarte, Würfel, Aktionsleiste, Protokoll).
- `ExplorationView` (630 → 81 Zeilen): Zeichnen in `components/exploration/mapRenderer.ts` (ohne React),
  Leisten und Steuerkreuz als eigene Komponenten, Touch-Steuerung im Hook `hooks/useHoldToMove.ts`.
- Nachgewiesen im Browser, alt gegen neu mit denselben Eingaben über 11 Seeds mit je 350 Schritten: gleiches HTML,
  gleiche Kartenbilder, gleiche Kampfprotokolle; Touch-Steuerung ebenfalls gleich.

### Abschluss-Review vor 1.0.0 (keine Regeländerung)
- **Sicherheit:** Das Kampfprotokoll-Archiv zeigt gespeicherte Zeilen als HTML. Was aus dem Browser-Speicher kommt,
  wird jetzt bereinigt: Nur das Markup, das das Spiel selbst schreibt (`<b>`, `<br>`), bleibt stehen, alles andere
  wird zu Text. Übergroße Einträge werden gekappt. Ein Test prüft, dass alle echten Protokollzeilen aus 600 Kämpfen
  unverändert durchkommen.
- **Sicherheit:** Die Content-Security-Policy steckt zusätzlich im gebauten `index.html` und greift damit bei jedem
  Hoster, nicht nur hinter dem mitgelieferten nginx.
- **Abhängigkeiten:** Bekannte Lücken in Build-Werkzeugen behoben (u. a. vite, vitest 5, postcss). Die
  ausgelieferte App hatte und hat keine; CI prüft das jetzt bei jedem Lauf. Offen bleiben 4 mittlere Meldungen in
  `workbox-build` (läuft nur beim Bauen, verarbeitet nur eigene Dateimuster).
- **Fehler:** Lautstärke ging verloren, wenn man die Einstellungen innerhalb von 0,3 s nach dem Verstellen schloss.
- **Fehler:** Escape schloss nur die Einstellungen, jetzt jedes Fenster.
- **Robuster:** Karte zeichnet neu, sobald ein Bild fertig geladen ist; Audio startet auch nach einer
  Unterbrechung auf iOS wieder; CI mit Minimalrechten und Zeitlimit.

### Desktop-App (ab 1.1.0, keine Regeländerung)
- Tauri-Hülle in `src-tauri/`, Workflow „Desktop-App“ baut Windows-Installer sowie Linux-Pakete und hängt sie an
  Releases. Im Desktop-Build entfallen Service Worker und Manifest (die Dateien stecken im Programm).
- Unter Linux gebaut und im Fenster geprüft: Start, Bewegung, IDDQD samt Erfolgseinblendung, Spielstand bleibt
  nach einem Neustart erhalten.
