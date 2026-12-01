import React, { useState, useEffect } from 'react';
import type {
  Player,
  MazeCell,
  EnemyTemplate,
  LogEntry,
  Achievement,
  GameMode,
} from './types/game';
import { random, randomInt, shuffle } from './utils/random';
import {
  getPlayerBase,
  getInitialAchievements,
  getEnemyPool,
  getJournalData,
  getAmbientEvents,
} from './data/gameData';
import { MazeGenerator } from './systems/Maze';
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
    const mazeWidth = 31;
    const mazeHeight = 21;
    const generatedMaze = MazeGenerator.generate(mazeWidth, mazeHeight);

    const px = 1;
    const py = 1;

    const ex = mazeWidth - 2;
    const ey = mazeHeight - 2;

    // Vision setup
    const initialFog = Array.from({ length: generatedMaze.length }, () =>
      Array.from({ length: generatedMaze[0].length }, () => ({ revealed: false, visible: false }))
    );
    const fog = calculateFogOfWar(px, py, generatedMaze, initialFog);

    // Spawn Monsters
    const monsterCount = 5 + Math.floor(nextLevel * 1.2);
    const enemyTemplates = getEnemyPool();
    const spawnedMonsters = [];
    const eliteChance = 0.10 + (nextLevel * 0.05);

    for (let i = 0; i < monsterCount; i++) {
      let x = 0, y = 0;
      let posOk = false;
      let attempts = 0;
      while (!posOk && attempts < 200) {
        x = randomInt(mazeWidth - 2) + 1;
        y = randomInt(mazeHeight - 2) + 1;
        const cell = generatedMaze[y]?.[x];
        const isNearPlayer = Math.abs(x - px) < 5 && Math.abs(y - py) < 5;
        if (cell && !cell.isWall && !isNearPlayer) {
          posOk = true;
        }
        attempts++;
      }
      if (posOk) {
        const baseEnemy = enemyTemplates[randomInt(enemyTemplates.length)];
        const monsterData = JSON.parse(JSON.stringify(baseEnemy));
        if (random() < eliteChance) {
          monsterData.name = `Elite ${monsterData.name}`;
          monsterData.hp = Math.ceil(monsterData.hp * 1.5);
          monsterData.maxHp = Math.ceil(monsterData.maxHp * 1.5);
          monsterData.skill += 1;
          monsterData.waffe.wunden += 1;
          monsterData.isElite = true;
          const [s, f] = monsterData.stressValue.split('/').map(Number);
          monsterData.stressValue = `${s + 1}/${f + 1}`;
        }
        spawnedMonsters.push({ x, y, data: monsterData });
      }
    }

    // Spawn Journal Fragments
    const journalPool = getJournalData();
    const entriesToSpawn = nextLevel > 1
      ? shuffle(journalPool.higherLevels).slice(0, 5)
      : journalPool.level1;

    const spawnedJournals: { x: number; y: number; id: number; title: string; text: string }[] = [];
    for (const entry of entriesToSpawn) {
      let x = 0, y = 0;
      let posOk = false;
      let attempts = 0;
      while (!posOk && attempts < 200) {
        x = randomInt(mazeWidth - 2) + 1;
        y = randomInt(mazeHeight - 2) + 1;
        const cell = generatedMaze[y]?.[x];
        const isNearPlayer = Math.abs(x - px) < 8 && Math.abs(y - py) < 8;
        const isExistingJournal = spawnedJournals.some((j) => j.x === x && j.y === y);
        if (cell && !cell.isWall && !isNearPlayer && !isExistingJournal) {
          posOk = true;
        }
        attempts++;
      }
      if (posOk) {
        spawnedJournals.push({ x, y, ...entry });
      }
    }

    // Spawn Traps
    const trapCount = nextLevel + 1;
    const spawnedTraps: { x: number; y: number; triggered: boolean }[] = [];
    for (let i = 0; i < trapCount; i++) {
      let x = 0, y = 0;
      let posOk = false;
      let attempts = 0;
      while (!posOk && attempts < 200) {
        x = randomInt(mazeWidth - 2) + 1;
        y = randomInt(mazeHeight - 2) + 1;
        const cell = generatedMaze[y]?.[x];
        const isPlayerStart = x === px && y === py;
        const isExistingTrap = spawnedTraps.some((t) => t.x === x && t.y === y);
        if (cell && !cell.isWall && !isPlayerStart && !isExistingTrap) {
          posOk = true;
        }
        attempts++;
      }
      if (posOk) {
        spawnedTraps.push({ x, y, triggered: false });
      }
    }

    setMaze(generatedMaze);
    setFogOfWar(fog);
    setMonsters(spawnedMonsters);
    setJournalEntries(spawnedJournals);
    setTraps(spawnedTraps);
    setExit({ x: ex, y: ey });
    setPlayer((prev) => ({ ...prev, x: px, y: py }));
    setFoundEntriesThisLevel(new Set());
    setInitialJournalCount(spawnedJournals.length);
  };

  // Vision Raycasting Helper
  const calculateFogOfWar = (
    px: number,
    py: number,
    currentMaze: MazeCell[][],
    currentFog: { revealed: boolean; visible: boolean }[][]
  ) => {
    const visionRadius = 4;
    const h = currentMaze.length;
    const w = currentMaze[0].length;

    // Reset visibility, preserve revealed
    const nextFog = currentFog.map((row) =>
      row.map((cell) => ({ revealed: cell.revealed, visible: false }))
    );

    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 180) {
      for (let dist = 0; dist < visionRadius; dist += 0.5) {
        const checkX = Math.round(px + dist * Math.cos(angle));
        const checkY = Math.round(py + dist * Math.sin(angle));
        if (checkX < 0 || checkX >= w || checkY < 0 || checkY >= h) break;
        if (nextFog[checkY] && nextFog[checkY][checkX]) {
          nextFog[checkY][checkX].visible = true;
          nextFog[checkY][checkX].revealed = true;
        }
        if (currentMaze[checkY]?.[checkX]?.isWall) break;
      }
    }
    return nextFog;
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
        if (random() < 0.05) {
          triggerAmbientEvent();
        }

        // Update Vision
        const nextFog = calculateFogOfWar(nextX, nextY, maze, fogOfWar);
        setFogOfWar(nextFog);

        // Monster AI moves
        const updatedMonsters = monsters.map((monster) => {
          const isMonsterVisible = nextFog[monster.y]?.[monster.x]?.visible;
          let mNextX = monster.x;
          let mNextY = monster.y;

          if (isMonsterVisible) {
            const mDx = nextX - monster.x;
            const mDy = nextY - monster.y;
            if (Math.abs(mDx) > Math.abs(mDy)) {
              mNextX += Math.sign(mDx);
            } else {
              mNextY += Math.sign(mDy);
            }
            if (maze[mNextY]?.[mNextX] && !maze[mNextY][mNextX].isWall) {
              return { ...monster, x: mNextX, y: mNextY };
            }
          } else if (random() < 0.25) {
            const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
            const [rndDx, rndDy] = directions[randomInt(4)];
            mNextX += rndDx;
            mNextY += rndDy;
            if (maze[mNextY]?.[mNextX] && !maze[mNextY][mNextX].isWall) {
              return { ...monster, x: mNextX, y: mNextY };
            }
          }
          return monster;
        });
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

    const dodgeTarget = 10;
    const dodgeVal = Math.ceil((currPlayer.schnelligkeit + currPlayer.geschick) / 2);

    // Roll dice manually for the trap overlay
    const rolls: { value: number; isExploded: boolean }[] = [];
    let maxRoll = 0;

    for (let i = 0; i < dodgeVal; i++) {
      let rollVal = 0;
      let isFirst = true;
      let roll;
      do {
        roll = randomInt(6) + 1;
        rollVal += roll;
        rolls.push({ value: roll, isExploded: !isFirst });
        isFirst = false;
      } while (roll === 6);
      if (rollVal > maxRoll) {
        maxRoll = rollVal;
      }
    }

    const success = maxRoll >= dodgeTarget;

    setTimeout(() => {
      if (success) {
        setTrapEvent({
          message: "Du bist der Falle geschickt ausgewichen! Glück gehabt.",
          rolls,
        });
        unlockAchievement('lucky_escape');
      } else {
        const damage = Math.ceil(currPlayer.maxHp / 4);
        setPlayer((prev) => {
          let hp = prev.hp;
          let boostHp = prev.boostHp;
          let remaining = damage;

          if (boostHp > 0) {
            const toBoost = Math.min(remaining, boostHp);
            boostHp -= toBoost;
            remaining -= toBoost;
          }
          hp = Math.max(0, hp - remaining);
          return { ...prev, hp, boostHp };
        });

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

      // Restore health: half of missing HP
      const updatedPlayer = { ...finalPlayerState };
      const missingHp = updatedPlayer.maxHp - updatedPlayer.hp;
      const healedAmt = Math.ceil(missingHp / 2);
      updatedPlayer.hp = Math.min(updatedPlayer.maxHp, updatedPlayer.hp + healedAmt);

      // Clean statuses
      updatedPlayer.boostHp = 0;
      updatedPlayer.blutend = 0;
      updatedPlayer.geschockt = 0;
      updatedPlayer.korrodiert = 0;
      updatedPlayer.isBraced = false;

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

