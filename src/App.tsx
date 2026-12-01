import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Player, EnemyTemplate, LogEntry, Achievement, GameMode } from './types/game';
import { getInitialAchievements } from './data/gameData';
import {
  closeShift,
  createRun,
  dismiss,
  endCombat,
  ENEMY_TYPE_COUNT,
  movePlayer,
  revealTrap,
  startRun,
  toggleGodMode,
  activateKonami,
  CHEAT_CODE,
  type ExplorationEvent,
  type ExplorationNext,
  type ExplorationStep,
  type RunState,
} from './rules/explorationEngine';
import { SynthSystem } from './systems/Synth';
import { loadSave, recordDeath, recordDefeatedEnemyType, unlockAchievementIds } from './systems/storage';

// Components
import { IntroScreen } from './components/IntroScreen';
import { ExplorationView } from './components/ExplorationView';
import { CombatScreen } from './components/CombatScreen';
import { MessageScreen } from './components/MessageScreen';

// Overlays
import { HelpOverlay } from './components/Overlays/HelpOverlay';
import { StatsOverlay } from './components/Overlays/StatsOverlay';
import { KillListOverlay } from './components/Overlays/KillListOverlay';
import { AchievementsOverlay } from './components/Overlays/AchievementsOverlay';
import { LogOverlay } from './components/Overlays/LogOverlay';
import { TrapOverlay } from './components/Overlays/TrapOverlay';
import { LabyrinthShiftOverlay } from './components/Overlays/LabyrinthShiftOverlay';
import { SettingsOverlay } from './components/Overlays/SettingsOverlay';
import { AchievementToast } from './components/AchievementToast';

interface AppProps {
  /** Startet eine neue Inkarnation (neuer Lauf, ohne die Seite neu zu laden). */
  onNewRun?: () => void;
}

type OverlayType = 'help' | 'stats' | 'killList' | 'achievements' | 'log' | 'settings';

/** Welcher Bildschirm gehört zum aktuellen Laufzustand? */
const modeFor = (run: RunState): GameMode => {
  if (!run.started) return 'menu';
  switch (run.blocker?.type) {
    case 'combat':
      return 'combat';
    case 'journal':
    case 'victory':
    case 'levelComplete':
    case 'death':
      return 'message';
    default:
      return 'exploration';
  }
};

/** Text der Meldungsbildschirme zum aktuellen Laufzustand. */
const messageFor = (run: RunState): { title: string; text: string; buttonText: string } | null => {
  const b = run.blocker;
  switch (b?.type) {
    case 'journal':
      return { title: `Tagebuchseite gefunden: ${b.entry.title}`, text: `"${b.entry.text}"`, buttonText: 'Weiter' };
    case 'victory':
      return b.levelCleared
        ? { title: 'Ebene gesäubert!', text: 'Alle Scheusale sind eliminiert! Ich glaube, es hat sich eine geheime Tür geöffnet!', buttonText: 'Zurück zur Erkundung' }
        : { title: 'SIEG!', text: `Du hast den Feind besiegt und <b>${b.healed}</b> Lebenspunkte wiederhergestellt.`, buttonText: 'Zurück zur Erkundung' };
    case 'levelComplete':
      return {
        title: `EBENE ${b.clearedLevel} GESÄUBERT`,
        text: 'Du hast die Präsenz auf dieser Ebene ausgelöscht. Ein flackernder Ausgang erscheint. Du stärkst dich und steigst tiefer hinab.',
        buttonText: `Weiter in die Tiefe (Ebene ${b.nextLevel})`,
      };
    case 'death':
      return {
        title: 'MISSION GESCHEITERT',
        text: `Deine Kräfte haben dich verlassen. Der Nexus fordert seinen Tribut. Dein Lauf endet hier.<br><br>Für deinen nächsten Versuch erhältst du einen Bonus von <b class="text-yellow-300">+${b.kills} maximalen Lebenspunkten</b>, basierend auf den ${b.kills} Monstern, die du in diesem Leben besiegt hast.`,
        buttonText: 'Neu starten',
      };
    default:
      return null;
  }
};

/**
 * Spielrahmen. Enthält keine Regeln: Den Lauf steuert die Erkundungs-Engine
 * (rules/explorationEngine.ts), den Kampf die Kampf-Engine. Diese Komponente
 * hält den Zustand, spielt Ereignisse ab (Sound, Texte, Erfolge, Speichern)
 * und zeigt die passenden Bildschirme.
 */
const App: React.FC<AppProps> = ({ onNewRun }) => {
  // Dauerhafter Spielstand – einmal pro Lauf gelesen
  const [save] = useState(() => loadSave());

  const [run, setRun] = useState<RunState>(() => createRun(save.incarnations, save.killBonus));
  // Immer aktueller Zustand – schnelle Eingaben rechnen nie mit veraltetem Stand
  const runRef = useRef(run);
  const mode = modeFor(run);

  const [activeOverlay, setActiveOverlay] = useState<OverlayType | null>(null);
  const [ambientText, setAmbientText] = useState<string | null>(null);
  const [ambientFade, setAmbientFade] = useState(false);
  // Ton-Zustand überlebt einen Neustart innerhalb der Sitzung
  const [soundOn, setSoundOn] = useState(() => SynthSystem.getInstance().isEnabled());
  const [logs, setLogs] = useState<LogEntry[]>(() => save.combatLog);
  const [achievements, setAchievements] = useState<Record<string, Achievement>>(() => {
    const base = getInitialAchievements();
    save.achievements.forEach((id) => {
      if (base[id]) base[id].unlocked = true;
    });
    return base;
  });
  // Warteschlange für die Erfolgseinblendung
  const [toastQueue, setToastQueue] = useState<Achievement[]>([]);
  const dropToast = useCallback(() => setToastQueue((q) => q.slice(1)), []);
  const achievementsRef = useRef(achievements);
  useEffect(() => {
    achievementsRef.current = achievements;
  }, [achievements]);

  const synth = SynthSystem.getInstance();
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const later = useCallback((ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  }, []);
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  // Gespeicherte Lautstärken anwenden
  useEffect(() => {
    synth.setVolumes({ music: save.settings.musicVolume, sfx: save.settings.sfxVolume });
  }, [save, synth]);

  // Musik: Tempo nach Ebene, läuft nur in Erkundung und Kampf
  useEffect(() => {
    synth.setMusicLevel(run.level);
  }, [run.level, synth]);

  useEffect(() => {
    synth.playMusic((mode === 'exploration' || mode === 'combat') && soundOn);
  }, [mode, soundOn, synth]);

  // Erfolg freischalten (einmalig, dauerhaft gespeichert)
  const unlockAchievement = useCallback((id: string) => {
    const current = achievementsRef.current;
    if (!current[id] || current[id].unlocked) return;
    achievementsRef.current = { ...current, [id]: { ...current[id], unlocked: true } };
    setAchievements(achievementsRef.current);
    unlockAchievementIds([id]);
    setToastQueue((q) => [...q, achievementsRef.current[id]]);
    synth.playSound('loot');
  }, [synth]);

  // --- Engine-Schritte ausführen ----------------------------------------------

  const playEvents = (events: ExplorationEvent[]) => {
    for (const ev of events) {
      switch (ev.type) {
        case 'sound':
          synth.playSound(ev.name);
          break;
        case 'ambientText':
          setAmbientText(ev.text);
          setAmbientFade(true);
          later(5000, () => {
            setAmbientFade(false);
            setAmbientText(null);
          });
          break;
        case 'achievement':
          unlockAchievement(ev.id);
          break;
        case 'defeatedEnemyType':
          if (recordDefeatedEnemyType(ev.id) >= ENEMY_TYPE_COUNT) unlockAchievement('exterminator');
          break;
        case 'death':
          recordDeath(ev.kills);
          break;
      }
    }
  };

  const schedule = (next: ExplorationNext | undefined) => {
    if (next?.step === 'revealTrap') later(next.delay, () => dispatch(revealTrap));
  };

  const dispatch = (fn: (s: RunState) => ExplorationStep) => {
    const step = fn(runRef.current);
    runRef.current = step.state;
    setRun(step.state);
    playEvents(step.events);
    schedule(step.next);
  };

  // --- Bedienung ----------------------------------------------------------------

  const handleToggleSound = () => {
    const nextState = synth.toggleSound(mode === 'exploration' || mode === 'combat');
    setSoundOn(nextState);
  };

  const handleStartGame = (konami = false) => {
    if (runRef.current.started) return;
    synth.playSound('laugh');
    dispatch(startRun);
    if (konami) dispatch(activateKonami);
  };

  const handlePlayerMove = (key: string) => {
    // Hilfe, Einstellungen usw. offen → keine Bewegung
    if (activeOverlay) return;
    dispatch((s) => movePlayer(s, key));
  };

  const handleCombatEnd = (result: 'win' | 'lose', finalPlayer: Player, defeatedEnemy: EnemyTemplate | null) =>
    dispatch((s) => endCombat(s, result, finalPlayer, defeatedEnemy));

  const syncLogs = () => setLogs(loadSave().combatLog);

  // IDDQD: die letzten getippten Buchstaben merken (jederzeit, auch im Kampf)
  const dispatchRef = useRef(dispatch);
  useEffect(() => {
    dispatchRef.current = dispatch;
  });
  useEffect(() => {
    let typed = '';
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable]')) return;
      typed = (typed + e.key.toLowerCase()).slice(-CHEAT_CODE.length);
      if (typed === CHEAT_CODE) {
        typed = '';
        dispatchRef.current(toggleGodMode);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // --- Meldungsbildschirme aus dem Laufzustand ------------------------------------

  // Bestätigen-Knopf der Meldungsbildschirme
  const handleMessageAction = () => {
    if (runRef.current.blocker?.type === 'death') {
      if (onNewRun) onNewRun();
      else window.location.reload();
    } else {
      dispatch(dismiss);
    }
  };

  const message = messageFor(run);

  const incarnationCount = run.incarnation;

  return (
    <div className="min-h-screen bg-black text-gray-200 flex flex-col justify-center items-center p-2 sm:p-4 font-tech">
      
      {/* 1. Intro Screen */}
      {mode === 'menu' && (
        <IntroScreen
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
          onStart={handleStartGame}
        />
      )}

      {/* 2. Exploration Map view */}
      {mode === 'exploration' && (
        <ExplorationView
          player={run.player}
          level={run.level}
          maze={run.maze}
          fogOfWar={run.fog}
          monsters={run.monsters}
          exit={run.exit}
          traps={run.traps}
          journalEntries={run.journals}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
          onMove={handlePlayerMove}
          incarnationCount={incarnationCount}
          onOpenOverlay={(overlayType) => {
            syncLogs();
            setActiveOverlay(overlayType);
          }}
        />
      )}

      {/* 3. Turn-based Combat screen */}
      {mode === 'combat' && run.blocker?.type === 'combat' && (
        <CombatScreen
          initialPlayer={run.player}
          initialEnemy={run.blocker.enemy}
          godMode={!!run.player.godMode}
          monstersLeft={run.monsters.length}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
          onOpenHelp={() => setActiveOverlay('help')}
          onOpenSettings={() => setActiveOverlay('settings')}
          onCombatEnd={handleCombatEnd}
          onUnlockAchievement={unlockAchievement}
        />
      )}

      {/* 4. Message Screen */}
      {mode === 'message' && message && (
        <MessageScreen
          title={message.title}
          text={message.text}
          buttonText={message.buttonText}
          onAction={handleMessageAction}
        />
      )}

      {/* Overlays */}
      {activeOverlay === 'settings' && (
        <SettingsOverlay soundOn={soundOn} onToggleSound={handleToggleSound} onClose={() => setActiveOverlay(null)} />
      )}
      {activeOverlay === 'help' && (
        <HelpOverlay onClose={() => setActiveOverlay(null)} />
      )}
      {activeOverlay === 'stats' && (
        <StatsOverlay
          player={run.player}
          level={run.level}
          onClose={() => setActiveOverlay(null)}
        />
      )}
      {activeOverlay === 'killList' && (
        <KillListOverlay
          killedEnemies={run.killedThisLevel}
          level={run.level}
          onClose={() => setActiveOverlay(null)}
        />
      )}
      {activeOverlay === 'achievements' && (
        <AchievementsOverlay
          achievements={achievements}
          onClose={() => setActiveOverlay(null)}
        />
      )}
      {activeOverlay === 'log' && (
        <LogOverlay
          logs={logs}
          onClose={() => setActiveOverlay(null)}
        />
      )}

      {/* Reality Warp story event overlay */}
      {run.shiftOverlay && <LabyrinthShiftOverlay onClose={() => dispatch(closeShift)} />}

      {/* Trap Trigger popup overlay */}
      {run.blocker?.type === 'trap' && run.blocker.revealed && (
        <TrapOverlay
          message={
            run.blocker.success
              ? 'Du bist der Falle geschickt ausgewichen! Glück gehabt.'
              : run.blocker.absorbed
                ? 'Ausweichen fehlgeschlagen! Die Falle schnappt zu – doch <b class="text-yellow-300">IDDQD</b>: Nichts kann dich verletzen.'
                : `Ausweichen fehlgeschlagen! Die Falle schnappt zu und du verlierst <b class="text-red-400">${run.blocker.damage}</b> Lebenspunkte.`
          }
          diceRolls={run.blocker.rolls}
          onContinue={() => dispatch(dismiss)}
        />
      )}

      <AchievementToast queue={toastQueue} onShown={dropToast} />

      {/* Ambient Text Overlay */}
      {ambientText && (
        <div
          id="ambient-event-overlay"
          className={`fixed bottom-1/4 left-1/2 -translate-x-1/2 w-full max-w-2xl p-4 text-center text-lg italic text-gray-400 pointer-events-none z-[250] ${
            ambientFade ? 'ambient-fade' : ''
          }`}
        >
          <p>{ambientText}</p>
        </div>
      )}
    </div>
  );
};

export default App;

