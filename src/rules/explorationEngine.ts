/**
 * Erkundungs-Engine von Phase Six: NEXUS – ein kompletter Lauf als Zustandsmaschine.
 *
 * Wie die Kampf-Engine: Jeder Schritt ist eine reine Funktion
 * `(Zustand) → { state, events, next }`. Die Oberfläche spielt die Ereignisse ab
 * (Sounds, Texte, Erfolge, Speichern) und taktet `next`.
 *
 * Ablauf eines Schritts (Reihenfolge ist Teil der Regeln):
 *   Wand? → Zähler „Wand-Umarmer“ · sonst: Bewegung → Schrittzähler (Ebene 1, Schritt 10:
 *   Labyrinth-Ereignis) → Ambient-Ereignis (5 %) → Sicht → Monster ziehen → Falle (hat Vorrang,
 *   beendet die Prüfung) → Monster (Kampf) → Tagebuch → Ausgang (nur wenn alle Monster besiegt).
 *
 * Die Reihenfolge der Zufallswürfe entspricht der ursprünglichen Implementierung
 * und ist durch Golden Master und Differenztest abgesichert.
 */
import type { EnemyTemplate, JournalEntry, MazeCell, Player } from '../types/game';
import { getAmbientEvents, getEnemyPool, getPlayerBase } from '../data/gameData';
import { random, randomInt } from '../utils/random';
import type { DieRoll } from './dice';
import { applyDamageToHp, applyVictoryRecovery, resolveTrap } from './combat';
import {
  AMBIENT_EVENT_CHANCE,
  calculateFogOfWar,
  generateLevel,
  moveMonsters,
  type FogCell,
  type MapJournal,
  type MapMonster,
  type MapTrap,
} from './level';

// ---------------------------------------------------------------------------
// Typen
// ---------------------------------------------------------------------------

/** Was die Erkundung gerade unterbricht (Bewegung ist dann gesperrt). */
export type Blocker =
  | { type: 'trap'; revealed: boolean; success: boolean; damage: number; rolls: DieRoll[]; absorbed?: boolean }
  | { type: 'combat'; enemy: EnemyTemplate }
  | { type: 'journal'; entry: JournalEntry }
  | { type: 'victory'; healed: number; levelCleared: boolean }
  | { type: 'levelComplete'; clearedLevel: number; nextLevel: number }
  | { type: 'death'; kills: number };

export interface RunState {
  started: boolean;
  level: number;
  player: Player;
  maze: MazeCell[][];
  fog: FogCell[][];
  monsters: MapMonster[];
  exit: { x: number; y: number };
  traps: MapTrap[];
  journals: MapJournal[];
  foundJournalIds: number[];
  initialJournalCount: number;
  /** Schritte im ganzen Lauf (wird bei Ebenenwechsel nicht zurückgesetzt). */
  stepCounter: number;
  wallHugCounter: number;
  shiftEventTriggered: boolean;
  /** Labyrinth-Ereignis (Ebene 1, Schritt 10) wird angezeigt – blockiert Bewegung. */
  shiftOverlay: boolean;
  killedThisLevel: EnemyTemplate[];
  totalKills: number;
  /** Bisherige Inkarnationen (aus dem Spielstand). */
  incarnation: number;
  blocker: Blocker | null;
}

export type ExplorationEvent =
  | { type: 'sound'; name: string }
  | { type: 'ambientText'; text: string }
  | { type: 'achievement'; id: string }
  /** Besiegten Gegnertyp dauerhaft merken (für „Kammerjäger“). */
  | { type: 'defeatedEnemyType'; id: string }
  /** Tod dauerhaft speichern (Inkarnation +1, LP-Bonus = Kills). */
  | { type: 'death'; kills: number };

export type ExplorationNext = { step: 'revealTrap'; delay: number };

export interface ExplorationStep {
  state: RunState;
  events: ExplorationEvent[];
  next?: ExplorationNext;
}

export const WALL_HUG_ACHIEVEMENT_AT = 50;
export const SHIFT_EVENT_STEP = 10;
export const TRAP_REVEAL_DELAY = 600;

const DIRECTIONS: Record<string, [number, number]> = {
  arrowup: [0, -1], k: [0, -1],
  arrowdown: [0, 1], j: [0, 1],
  arrowleft: [-1, 0], h: [-1, 0],
  arrowright: [1, 0], l: [1, 0],
};

/** Taste → Richtung (Pfeiltasten und Vim-Tasten h/j/k/l), sonst null. */
export const directionForKey = (key: string): [number, number] | null => DIRECTIONS[key.toLowerCase()] ?? null;

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------

class Step {
  s: RunState;
  events: ExplorationEvent[] = [];
  next?: ExplorationNext;
  constructor(state: RunState) {
    this.s = { ...state };
  }
  emit(e: ExplorationEvent) {
    this.events.push(e);
  }
  done(): ExplorationStep {
    return { state: this.s, events: this.events, next: this.next };
  }
}

/** Bewegung möglich? (Kein Blocker, kein Labyrinth-Ereignis.) */
export const canMove = (s: RunState): boolean => s.started && !s.blocker && !s.shiftOverlay;

const enterLevel = (c: Step, level: number) => {
  const lvl = generateLevel(level);
  c.s.maze = lvl.maze;
  c.s.fog = lvl.fog;
  c.s.monsters = lvl.monsters;
  c.s.journals = lvl.journals;
  c.s.traps = lvl.traps;
  c.s.exit = lvl.exit;
  c.s.player = { ...c.s.player, x: lvl.start.x, y: lvl.start.y };
  c.s.foundJournalIds = [];
  c.s.initialJournalCount = lvl.journals.length;
};

/** Ebene geschafft: Erfolge, nächste Ebene ankündigen (erzeugt wird sie beim Bestätigen). */
const completeLevel = (c: Step) => {
  const cleared = c.s.level;
  if (cleared === 1) c.emit({ type: 'achievement', id: 'level_2' });
  if (cleared === 4) c.emit({ type: 'achievement', id: 'level_5' });
  if (cleared === 9) c.emit({ type: 'achievement', id: 'level_10' });
  c.s.level = cleared + 1;
  c.s.killedThisLevel = [];
  c.s.blocker = { type: 'levelComplete', clearedLevel: cleared, nextLevel: cleared + 1 };
};

/** Tagebucheintrag auf dem Feld aufheben (falls vorhanden). */
const pickUpJournal = (c: Step, x: number, y: number): boolean => {
  const journalIdx = c.s.journals.findIndex((j) => j.x === x && j.y === y);
  if (journalIdx === -1) return false;
  const { x: _x, y: _y, ...entry } = c.s.journals[journalIdx];
  void _x;
  void _y;
  c.s.journals = c.s.journals.filter((_, i) => i !== journalIdx);
  c.s.foundJournalIds = [...new Set([...c.s.foundJournalIds, entry.id])];
  if (c.s.foundJournalIds.length === c.s.initialJournalCount) c.emit({ type: 'achievement', id: 'archivist' });
  c.s.blocker = { type: 'journal', entry };
  return true;
};

const die = (c: Step) => {
  if (c.s.incarnation === 0) c.emit({ type: 'achievement', id: 'reborn' });
  c.emit({ type: 'death', kills: c.s.totalKills });
  c.s.blocker = { type: 'death', kills: c.s.totalKills };
};

// ---------------------------------------------------------------------------
// Lauf
// ---------------------------------------------------------------------------

/** Neuer Lauf: Basiswerte + LP-Bonus aus dem letzten Leben. Noch keine Ebene erzeugt. */
export const createRun = (incarnation: number, killBonus: number): RunState => {
  const base = getPlayerBase();
  return {
    started: false,
    level: 1,
    player: { ...base, maxHp: base.maxHp + killBonus, hp: base.maxHp + killBonus },
    maze: [],
    fog: [],
    monsters: [],
    exit: { x: 0, y: 0 },
    traps: [],
    journals: [],
    foundJournalIds: [],
    initialJournalCount: 0,
    stepCounter: 0,
    wallHugCounter: 0,
    shiftEventTriggered: false,
    shiftOverlay: false,
    killedThisLevel: [],
    totalKills: 0,
    incarnation,
    blocker: null,
  };
};

/** Spielstart: Ebene 1 erzeugen. */
export const startRun = (state: RunState): ExplorationStep => {
  const c = new Step(state);
  if (c.s.started) return c.done();
  c.s.started = true;
  enterLevel(c, c.s.level);
  return c.done();
};

/** Ein Schritt per Taste (Pfeile oder h/j/k/l). */
export const movePlayer = (state: RunState, key: string): ExplorationStep => {
  const c = new Step(state);
  const dir = directionForKey(key);
  if (!dir || !canMove(state)) return c.done();

  const nx = c.s.player.x + dir[0];
  const ny = c.s.player.y + dir[1];
  const cell = c.s.maze[ny]?.[nx];
  if (!cell) return c.done();

  if (cell.isWall) {
    c.s.wallHugCounter += 1;
    if (c.s.wallHugCounter >= WALL_HUG_ACHIEVEMENT_AT) c.emit({ type: 'achievement', id: 'wall_hugger' });
    return c.done();
  }

  // Bewegung
  c.s.player = { ...c.s.player, x: nx, y: ny };
  c.s.stepCounter += 1;
  if (c.s.level === 1 && c.s.stepCounter === SHIFT_EVENT_STEP && !c.s.shiftEventTriggered) {
    c.s.shiftEventTriggered = true;
    c.s.shiftOverlay = true;
  }

  // Ambient-Ereignis
  if (random() < AMBIENT_EVENT_CHANCE) {
    const events = getAmbientEvents();
    const ev = events[randomInt(events.length)];
    if (ev.type === 'sound') c.emit({ type: 'sound', name: ev.value });
    else c.emit({ type: 'ambientText', text: `"${ev.value}"` });
  }

  // Sicht und Monster
  c.s.fog = calculateFogOfWar(nx, ny, c.s.maze, c.s.fog);
  c.s.monsters = moveMonsters(c.s.monsters, c.s.fog, c.s.maze, nx, ny);

  // 1. Falle (hat Vorrang und beendet die Prüfung)
  const trapIdx = c.s.traps.findIndex((t) => !t.triggered && t.x === nx && t.y === ny);
  if (trapIdx !== -1) {
    c.s.traps = c.s.traps.map((t, i) => (i === trapIdx ? { ...t, triggered: true } : t));
    c.emit({ type: 'sound', name: 'trap' });
    const r = resolveTrap(c.s.player);
    c.s.blocker = { type: 'trap', revealed: false, success: r.success, damage: r.damage, rolls: r.rolls };
    c.next = { step: 'revealTrap', delay: TRAP_REVEAL_DELAY };
    return c.done();
  }

  // 2. Monster → Kampf gegen genau dieses Monster
  const monsterIdx = c.s.monsters.findIndex((m) => m.x === nx && m.y === ny);
  if (monsterIdx !== -1) {
    const enemy = c.s.monsters[monsterIdx].data;
    c.s.monsters = c.s.monsters.filter((_, i) => i !== monsterIdx);
    c.s.blocker = { type: 'combat', enemy };
    return c.done();
  }

  // 3. Tagebuch
  if (pickUpJournal(c, nx, ny)) return c.done();

  // 4. Ausgang (nur wenn die Ebene gesäubert ist)
  if (nx === c.s.exit.x && ny === c.s.exit.y && c.s.monsters.length === 0) completeLevel(c);
  return c.done();
};

/** Falle aufdecken (nach kurzer Pause): Schaden anwenden bzw. Erfolg „Glück im Unglück“. */
export const revealTrap = (state: RunState): ExplorationStep => {
  const c = new Step(state);
  const b = c.s.blocker;
  if (b?.type !== 'trap' || b.revealed) return c.done();
  if (b.success) {
    c.emit({ type: 'achievement', id: 'lucky_escape' });
  } else if (c.s.player.godMode) {
    // IDDQD: Die Falle schnappt zu, verletzt aber nicht
    c.s.blocker = { ...b, revealed: true, absorbed: true };
    return c.done();
  } else {
    c.s.player = { ...c.s.player, ...applyDamageToHp(c.s.player.hp, c.s.player.boostHp, b.damage) };
  }
  c.s.blocker = { ...b, revealed: true };
  return c.done();
};

/** Labyrinth-Ereignis schließen. */
export const closeShift = (state: RunState): ExplorationStep => {
  const c = new Step(state);
  c.s.shiftOverlay = false;
  return c.done();
};

/** Aktuelle Meldung bestätigen (Falle, Tagebuch, Sieg, Ebenenwechsel). */
export const dismiss = (state: RunState): ExplorationStep => {
  const c = new Step(state);
  const b = c.s.blocker;
  if (!b) return c.done();
  switch (b.type) {
    case 'trap': {
      if (!b.revealed) return c.done();
      c.s.blocker = null;
      if (c.s.player.hp <= 0) {
        die(c);
        break;
      }
      // Die Falle hatte Vorrang – ist im selben Schritt ein Monster auf dein Feld gezogen,
      // beginnt der Kampf jetzt (vorher stand es einfach auf dir, bis sich jemand bewegte).
      const { x, y } = c.s.player;
      const monsterIdx = c.s.monsters.findIndex((m) => m.x === x && m.y === y);
      if (monsterIdx !== -1) {
        const enemy = c.s.monsters[monsterIdx].data;
        c.s.monsters = c.s.monsters.filter((_, i) => i !== monsterIdx);
        c.s.blocker = { type: 'combat', enemy };
        break;
      }
      // Sonst: Liegt unter der Falle ein Tagebucheintrag, wird er jetzt aufgehoben
      // (vorher blieb er liegen, bis man das Feld erneut betrat).
      pickUpJournal(c, x, y);
      break;
    }
    case 'journal':
      c.s.blocker = null;
      break;
    case 'victory':
      c.s.blocker = null;
      // Lag auf dem Kampffeld ein Tagebucheintrag, wird er nach dem Sieg aufgehoben
      // (vorher blieb er liegen, bis man das Feld erneut betrat). Auf dem Ausgang liegt nie einer.
      if (pickUpJournal(c, c.s.player.x, c.s.player.y)) break;
      // Letztes Monster direkt auf dem Ausgang besiegt → Ebene ist geschafft, als wäre man gerade
      // auf den Ausgang getreten (vorher musste man herunter- und wieder hinauftreten).
      if (c.s.player.x === c.s.exit.x && c.s.player.y === c.s.exit.y && c.s.monsters.length === 0) {
        completeLevel(c);
      }
      break;
    case 'levelComplete':
      c.s.blocker = null;
      enterLevel(c, b.nextLevel);
      break;
    case 'combat':
    case 'death':
      // Kampf endet über endCombat, Tod über einen neuen Lauf
      break;
  }
  return c.done();
};

/** Kampfende übernehmen. */
export const endCombat = (
  state: RunState,
  result: 'win' | 'lose',
  finalPlayer: Player,
  defeatedEnemy: EnemyTemplate | null
): ExplorationStep => {
  const c = new Step(state);
  if (c.s.blocker?.type !== 'combat') return c.done();

  if (result === 'lose') {
    c.s.player = finalPlayer;
    die(c);
    return c.done();
  }

  if (defeatedEnemy) {
    c.s.killedThisLevel = [...c.s.killedThisLevel, defeatedEnemy];
    c.s.totalKills += 1;
    if (defeatedEnemy.id) c.emit({ type: 'defeatedEnemyType', id: defeatedEnemy.id });
  }
  const { player, healed } = applyVictoryRecovery(finalPlayer);
  c.s.player = player;
  c.s.blocker = { type: 'victory', healed, levelCleared: c.s.monsters.length === 0 };
  return c.done();
};

export const CHEAT_CODE = 'iddqd';

/**
 * IDDQD (Doom): schaltet Unverwundbarkeit an oder aus. Beim ersten Einschalten Erfolg „DOOMed“.
 * Wirkt jederzeit im laufenden Spiel (auch im Kampf), nicht im Startbildschirm oder nach dem Tod.
 */
export const toggleGodMode = (state: RunState): ExplorationStep => {
  const c = new Step(state);
  if (!c.s.started || c.s.blocker?.type === 'death') return c.done();
  const on = !c.s.player.godMode;
  c.s.player = { ...c.s.player, godMode: on };
  if (on) c.emit({ type: 'achievement', id: 'doomed' });
  c.emit({ type: 'sound', name: on ? 'laugh' : 'miss' });
  c.emit({ type: 'ambientText', text: on ? 'Degreelessness Mode ON' : 'Degreelessness Mode OFF' });
  return c.done();
};

/**
 * Konami-Code auf dem Titelbildschirm (auch ohne Tastatur nutzbar): Der Lauf beginnt unverwundbar.
 * Gleiche Wirkung und gleicher Erfolg wie IDDQD; IDDQD schaltet es später wieder aus.
 */
export const activateKonami = (state: RunState): ExplorationStep => {
  const c = new Step(state);
  if (!c.s.started || c.s.blocker?.type === 'death' || c.s.player.godMode) return c.done();
  c.s.player = { ...c.s.player, godMode: true };
  c.emit({ type: 'achievement', id: 'doomed' });
  c.emit({ type: 'sound', name: 'laugh' });
  c.emit({ type: 'ambientText', text: '↑ ↑ ↓ ↓ ← → ← → B A – unverwundbar' });
  return c.done();
};

/** Anzahl der Standard-Gegnertypen (für „Kammerjäger“). */
export const ENEMY_TYPE_COUNT = getEnemyPool().length;
