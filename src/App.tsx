import React, { useState, useEffect } from 'react';
import type {
  Player,
  MazeCell,
  EnemyTemplate,
  LogEntry,
  Achievement,
  GameMode,
} from './types/game';
import { random, randomInt } from './utils/random';
import {
  getPlayerBase,
  getInitialAchievements,
  getEnemyPool,
  getAmbientEvents,
} from './data/gameData';
import { calculateFogOfWar, generateLevel, moveMonsters, AMBIENT_EVENT_CHANCE } from './rules/level';
import { applyDamageToHp, applyVictoryRecovery, resolveTrap } from './rules/combat';
import { SynthSystem } from './systems/Synth';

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

const App: React.FC = () => {
  // Navigation & screens
  const [mode, setMode] = useState<GameMode>('menu');
  const [activeOverlay, setActiveOverlay] = useState<'help' | 'stats' | 'killList' | 'achievements' | 'log' | null>(null);
  
  // Game states
  const [level, setLevel] = useState(1);
  const [stepCounter, setStepCounter] = useState(0);
  const [killedEnemiesThisLevel, setKilledEnemiesThisLevel] = useState<EnemyTemplate[]>([]);
  const [totalKillsThisRun, setTotalKillsThisRun] = useState(0);
  const [incarnationCount] = useState<number>(() => {
    return parseInt(localStorage.getItem('nexusIncarnations') || '0', 10);
  });
  const [wallHugCounter, setWallHugCounter] = useState(0);
  const [shiftEventTriggered, setShiftEventTriggered] = useState(false);
  const [showLabyrinthShift, setShowLabyrinthShift] = useState(false);

  // Entities & grids
  const [player, setPlayer] = useState<Player>(() => {
    const base = getPlayerBase();
    const killBonus = parseInt(localStorage.getItem('nexusKillBonus') || '0', 10);
    return {
      ...base,
      maxHp: base.maxHp + killBonus,
      hp: base.maxHp + killBonus,
    };
  });
  const [maze, setMaze] = useState<MazeCell[][]>([]);
  const [fogOfWar, setFogOfWar] = useState<{ revealed: boolean; visible: boolean }[][]>([]);
  const [monsters, setMonsters] = useState<{ x: number; y: number; data: EnemyTemplate }[]>([]);
  const [exit, setExit] = useState({ x: 0, y: 0 });
  const [traps, setTraps] = useState<{ x: number; y: number; triggered: boolean }[]>([]);
  const [journalEntries, setJournalEntries] = useState<{ x: number; y: number; id: number; title: string; text: string }[]>([]);
  const [foundEntriesThisLevel, setFoundEntriesThisLevel] = useState<Set<number>>(new Set());
  const [initialJournalCount, setInitialJournalCount] = useState(0);

  // Popups & logs
  const [message, setMessage] = useState<{
    title: string;
    text: string;
    buttonText: string;
    callback: () => void;
  } | null>(null);

  const [trapEvent, setTrapEvent] = useState<{
    message: string;
    rolls: { value: number; isExploded: boolean }[];
  } | null>(null);

  // Monster, in das der Spieler gelaufen ist (wird an den Kampf übergeben)
  const [currentEnemy, setCurrentEnemy] = useState<EnemyTemplate | null>(null);
  // Sperrt die Bewegung zwischen Auslösen der Falle und Schließen des Fallen-Popups
  const [trapPending, setTrapPending] = useState(false);

  const [ambientText, setAmbientText] = useState<string | null>(null);
  const [ambientFade, setAmbientFade] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>(() => {
    try {
      const savedLogs = localStorage.getItem('nexusCombatLog');
      return savedLogs ? JSON.parse(savedLogs) : [];
    } catch {
      return [];
    }
  });
  const [achievements, setAchievements] = useState<Record<string, Achievement>>(() => {
    const base = getInitialAchievements();
    const savedAchievements = localStorage.getItem('nexusAchievements');
    if (savedAchievements) {
      try {
        const unlockedIds = JSON.parse(savedAchievements) as string[];
        unlockedIds.forEach((id) => {
          if (base[id]) {
            base[id].unlocked = true;
          }
        });
      } catch (e) {
        console.error("Failed to parse achievements:", e);
      }
    }
    return base;
  });

  const synth = SynthSystem.getInstance();

  // Sync music and audio settings
  useEffect(() => {
    synth.setMusicLevel(level);
  }, [level, synth]);

  useEffect(() => {
    if (mode === 'exploration' || mode === 'combat') {
      synth.playMusic(soundOn);
    } else {
      synth.playMusic(false);
    }
  }, [mode, soundOn, synth]);

  // Achievement unlocker
  const unlockAchievement = (id: string) => {
    if (!achievements[id] || achievements[id].unlocked) return;

    setAchievements((prev) => {
      const next = { ...prev };
      next[id] = { ...next[id], unlocked: true };
      
      // Save to localStorage
      const unlockedIds = Object.keys(next).filter((k) => next[k].unlocked);
      localStorage.setItem('nexusAchievements', JSON.stringify(unlockedIds));
      
      // Trigger achievements toast / sound
      return next;
    });

    // Visual or audio cues could be added here
    synth.playSound('loot');
  };

  // Sound toggler
  const handleToggleSound = () => {
    const shouldPlayMusic = mode === 'exploration' || mode === 'combat';
    const nextState = synth.toggleSound(shouldPlayMusic);
    setSoundOn(nextState);
  };

  // Start Level Setup
  const setupLevel = (nextLevel: number) => {
    const lvl = generateLevel(nextLevel);
    setMaze(lvl.maze);
    setFogOfWar(lvl.fog);
    setMonsters(lvl.monsters);
    setJournalEntries(lvl.journals);
    setTraps(lvl.traps);
    setExit(lvl.exit);
    setPlayer((prev) => ({ ...prev, x: lvl.start.x, y: lvl.start.y }));
    setFoundEntriesThisLevel(new Set());
    setInitialJournalCount(lvl.journals.length);
  };

  // Start exploration from Intro screen
  const handleStartGame = () => {
    synth.playSound('laugh');
    setupLevel(1);
    setMode('exploration');
  };

  // Movement input handler
  const handlePlayerMove = (key: string) => {
    if (mode !== 'exploration') return;
    // Keine Bewegung, solange ein Overlay/Popup offen ist
    if (activeOverlay || trapPending || trapEvent || showLabyrinthShift) return;

    let dx = 0;
    let dy = 0;
    const normKey = key.toLowerCase();

    if (key === 'ArrowUp' || normKey === 'k') dy = -1;
    else if (key === 'ArrowDown' || normKey === 'j') dy = 1;
    else if (key === 'ArrowLeft' || normKey === 'h') dx = -1;
    else if (key === 'ArrowRight' || normKey === 'l') dx = 1;
    else return;

    const nextX = player.x + dx;
    const nextY = player.y + dy;

    if (maze[nextY]?.[nextX]) {
      if (!maze[nextY][nextX].isWall) {
        // Successful Move
        const nextPlayer = { ...player, x: nextX, y: nextY };
        setPlayer(nextPlayer);

        const nextStep = stepCounter + 1;
        setStepCounter(nextStep);

        // Check labyrinth shift story event
        if (level === 1 && nextStep === 10 && !shiftEventTriggered) {
          setShiftEventTriggered(true);
          setShowLabyrinthShift(true);
        }

        // Random atmospheric/ambient events
        if (random() < AMBIENT_EVENT_CHANCE) {
          triggerAmbientEvent();
        }

        // Update Vision
        const nextFog = calculateFogOfWar(nextX, nextY, maze, fogOfWar);
        setFogOfWar(nextFog);

        // Monster AI moves
        const updatedMonsters = moveMonsters(monsters, nextFog, maze, nextX, nextY);
        setMonsters(updatedMonsters);

        // Resolve encounters
        checkAllEncounters(nextPlayer, updatedMonsters);
      } else {
        // Hit wall (for wall hugger achievement)
        const nextWallHug = wallHugCounter + 1;
        setWallHugCounter(nextWallHug);
        if (nextWallHug >= 50) {
          unlockAchievement('wall_hugger');
        }
      }
    }
  };

  const triggerAmbientEvent = () => {
    const events = getAmbientEvents();
    const event = events[randomInt(events.length)];

    if (event.type === 'sound') {
      synth.playSound(event.value);
    } else if (event.type === 'text') {
      setAmbientText(`"${event.value}"`);
      setAmbientFade(true);
      setTimeout(() => {
        setAmbientFade(false);
        setAmbientText(null);
      }, 5000);
    }
  };

  const checkAllEncounters = (
    currentPlayer: Player,
    currentMonsters: typeof monsters
  ) => {
    // 1. Trap Check
    const trapIdx = traps.findIndex((t) => !t.triggered && currentPlayer.x === t.x && currentPlayer.y === t.y);
    if (trapIdx !== -1) {
      setTraps(traps.map((t, i) => (i === trapIdx ? { ...t, triggered: true } : t)));
      setTrapPending(true);
      triggerTrapEvent(currentPlayer);
      return;
    }

    // 2. Monster Check
    const monsterIdx = currentMonsters.findIndex((m) => m.x === currentPlayer.x && m.y === currentPlayer.y);
    if (monsterIdx !== -1) {
      // Genau dieses Monster wird zum Kampfgegner
      setCurrentEnemy(currentMonsters[monsterIdx].data);

      // Remove from map list
      const nextMonsters = [...currentMonsters];
      nextMonsters.splice(monsterIdx, 1);
      setMonsters(nextMonsters);

      // Start Combat Mode
      setMode('combat');
      return;
    }

    // 3. Journal Check
    const journalIdx = journalEntries.findIndex((j) => j.x === currentPlayer.x && j.y === currentPlayer.y);
    if (journalIdx !== -1) {
      const entry = journalEntries[journalIdx];
      const nextJournals = [...journalEntries];
      nextJournals.splice(journalIdx, 1);
      setJournalEntries(nextJournals);

      // Record fragment found
      const nextFound = new Set(foundEntriesThisLevel);
      nextFound.add(entry.id);
      setFoundEntriesThisLevel(nextFound);

      if (nextFound.size === initialJournalCount) {
        unlockAchievement('archivist');
      }

      setMessage({
        title: `Tagebuchseite gefunden: ${entry.title}`,
        text: `"${entry.text}"`,
        buttonText: "Weiter",
        callback: () => {
          setMessage(null);
          setMode('exploration');
        },
      });
      setMode('message');
      return;
    }

    // 4. Exit Check
    if (currentPlayer.x === exit.x && currentPlayer.y === exit.y) {
      if (currentMonsters.length === 0) {
        handleLevelComplete();
      }
    }
  };

  // Triggering the Trap Probe
  const triggerTrapEvent = (currPlayer: Player) => {
    synth.playSound('trap');

    const { rolls, success, damage } = resolveTrap(currPlayer);

    setTimeout(() => {
      if (success) {
        setTrapEvent({
          message: "Du bist der Falle geschickt ausgewichen! Glück gehabt.",
          rolls,
        });
        unlockAchievement('lucky_escape');
      } else {
        setPlayer((prev) => ({ ...prev, ...applyDamageToHp(prev.hp, prev.boostHp, damage) }));

        setTrapEvent({
          message: `Ausweichen fehlgeschlagen! Die Falle schnappt zu und du verlierst <b class="text-red-400">${damage}</b> Lebenspunkte.`,
          rolls,
        });
      }
    }, 600);
  };

  // Close trap view & handle consequences
  const handleCloseTrap = () => {
    setTrapEvent(null);
    setTrapPending(false);
    if (player.hp <= 0) {
      handleCombatEnd('lose', player, null);
    } else {
      setMode('exploration');
    }
  };

  // Level transition
  const handleLevelComplete = () => {
    if (level === 1) unlockAchievement('level_2');
    if (level === 4) unlockAchievement('level_5');
    if (level === 9) unlockAchievement('level_10');

    const nextLvl = level + 1;
    setLevel(nextLvl);
    setKilledEnemiesThisLevel([]);

    setMessage({
      title: `EBENE ${level} GESÄUBERT`,
      text: `Du hast die Präsenz auf dieser Ebene ausgelöscht. Ein flackernder Ausgang erscheint. Du stärkst dich und steigst tiefer hinab.`,
      buttonText: `Weiter in die Tiefe (Ebene ${nextLvl})`,
      callback: () => {
        setMessage(null);
        setupLevel(nextLvl);
        setMode('exploration');
      },
    });
    setMode('message');
  };

  // Resolve Combat outcomes
  const handleCombatEnd = (
    result: 'win' | 'lose',
    finalPlayerState: Player,
    defeatedEnemy: EnemyTemplate | null
  ) => {
    setCurrentEnemy(null);
    if (result === 'win') {
      const nextKilled = [...killedEnemiesThisLevel];
      if (defeatedEnemy) {
        nextKilled.push(defeatedEnemy);
        setKilledEnemiesThisLevel(nextKilled);
        
        const nextKills = totalKillsThisRun + 1;
        setTotalKillsThisRun(nextKills);
        trackDefeatedEnemyType(defeatedEnemy.id);
      }

      // Restore health: half of missing HP, clean statuses
      const { player: updatedPlayer, healed: healedAmt } = applyVictoryRecovery(finalPlayerState);
      setPlayer(updatedPlayer);

      const postCombatCallback = () => {
        setMessage(null);
        setMode('exploration');
      };

      // Check if all monsters on current level are cleared
      // (monsters state was already spliced when starting combat)
      if (monsters.length === 0) {
        setMessage({
          title: "Ebene gesäubert!",
          text: "Alle Scheusale sind eliminiert! Ich glaube, es hat sich eine geheime Tür geöffnet!",
          buttonText: "Zurück zur Erkundung",
          callback: postCombatCallback,
        });
      } else {
        setMessage({
          title: "SIEG!",
          text: `Du hast den Feind besiegt und <b>${healedAmt}</b> Lebenspunkte wiederhergestellt.`,
          buttonText: "Zurück zur Erkundung",
          callback: postCombatCallback,
        });
      }
      setMode('message');
    } else {
      // Game Over: Incarnation reset
      if (incarnationCount === 0) {
        unlockAchievement('reborn');
      }

      localStorage.setItem('nexusKillBonus', totalKillsThisRun.toString());
      localStorage.setItem('nexusIncarnations', (incarnationCount + 1).toString());

      setMessage({
        title: "MISSION GESCHEITERT",
        text: `Deine Kräfte haben dich verlassen. Der Nexus fordert seinen Tribut. Dein Lauf endet hier.<br><br>Für deinen nächsten Versuch erhältst du einen Bonus von <b class="text-yellow-300">+${totalKillsThisRun} maximalen Lebenspunkten</b>, basierend auf den ${totalKillsThisRun} Monstern, die du in diesem Leben besiegt hast.`,
        buttonText: "Neu starten",
        callback: () => {
          window.location.reload();
        },
      });
      setMode('message');
    }
  };

  // Check and update killed standard enemy types (to unlock exterminator)
  const trackDefeatedEnemyType = (enemyId: string) => {
    if (!enemyId) return;
    try {
      const saved = localStorage.getItem('nexusDefeatedEnemyTypes');
      const defeatedSet = new Set<string>(saved ? JSON.parse(saved) : []);
      defeatedSet.add(enemyId);
      localStorage.setItem('nexusDefeatedEnemyTypes', JSON.stringify([...defeatedSet]));
      
      const enemyPoolLength = getEnemyPool().length;
      if (defeatedSet.size >= enemyPoolLength) {
        unlockAchievement('exterminator');
      }
    } catch (e) {
      console.error(e);
    }
  };

  // React side-effect to load logs on state updates
  const syncLogs = () => {
    try {
      const savedLogs = localStorage.getItem('nexusCombatLog');
      if (savedLogs) {
        setLogs(JSON.parse(savedLogs));
      }
    } catch (e) {
      console.error(e);
    }
  };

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
          player={player}
          level={level}
          maze={maze}
          fogOfWar={fogOfWar}
          monsters={monsters}
          exit={exit}
          traps={traps}
          journalEntries={journalEntries}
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
      {mode === 'combat' && currentEnemy && (
        <CombatScreen
          initialPlayer={player}
          initialEnemy={currentEnemy}
          monstersLeft={monsters.length}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
          onOpenHelp={() => setActiveOverlay('help')}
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
          onAction={message.callback}
        />
      )}

      {/* Overlays */}
      {activeOverlay === 'help' && (
        <HelpOverlay onClose={() => setActiveOverlay(null)} />
      )}
      {activeOverlay === 'stats' && (
        <StatsOverlay
          player={player}
          level={level}
          onClose={() => setActiveOverlay(null)}
        />
      )}
      {activeOverlay === 'killList' && (
        <KillListOverlay
          killedEnemies={killedEnemiesThisLevel}
          level={level}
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
      {showLabyrinthShift && (
        <LabyrinthShiftOverlay
          onClose={() => {
            setShowLabyrinthShift(false);
          }}
        />
      )}

      {/* Trap Trigger popup overlay */}
      {trapEvent && (
        <TrapOverlay
          message={trapEvent.message}
          diceRolls={trapEvent.rolls}
          onContinue={handleCloseTrap}
        />
      )}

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

