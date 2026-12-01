/**
 * Regeln für Ebenen-Aufbau, Sicht und Monsterbewegung.
 *
 * Reine Funktionen auf Basis der zentralen Zufallsquelle. Die Reihenfolge der
 * Zufallsaufrufe (Labyrinth → Monster → Tagebuch → Fallen) ist Teil des Verhaltens.
 */
import type { EnemyTemplate, JournalEntry, MazeCell } from '../types/game';
import { getEnemyPool, getJournalData } from '../data/gameData';
import { MazeGenerator } from '../systems/Maze';
import { random, randomInt, shuffle } from '../utils/random';
import { makeElite } from './combat';

export const MAZE_WIDTH = 31;
export const MAZE_HEIGHT = 21;
export const VISION_RADIUS = 4;
export const AMBIENT_EVENT_CHANCE = 0.05;
export const MONSTER_WANDER_CHANCE = 0.25;
export const SPAWN_ATTEMPTS = 200;

export type FogCell = { revealed: boolean; visible: boolean };
export type MapMonster = { x: number; y: number; data: EnemyTemplate };
export type MapJournal = JournalEntry & { x: number; y: number };
export type MapTrap = { x: number; y: number; triggered: boolean };

export interface LevelData {
  maze: MazeCell[][];
  fog: FogCell[][];
  monsters: MapMonster[];
  journals: MapJournal[];
  traps: MapTrap[];
  start: { x: number; y: number };
  exit: { x: number; y: number };
}

export const getMonsterCount = (level: number): number => 5 + Math.floor(level * 1.2);
export const getEliteChance = (level: number): number => 0.1 + level * 0.05;
export const getTrapCount = (level: number): number => level + 1;

/** Sucht eine zufällige freie Zelle (max. 200 Versuche). */
const findSpawn = (
  maze: MazeCell[][],
  accept: (x: number, y: number) => boolean
): { x: number; y: number } | null => {
  for (let attempts = 0; attempts < SPAWN_ATTEMPTS; attempts++) {
    const x = randomInt(MAZE_WIDTH - 2) + 1;
    const y = randomInt(MAZE_HEIGHT - 2) + 1;
    const cell = maze[y]?.[x];
    if (cell && !cell.isWall && accept(x, y)) return { x, y };
  }
  return null;
};

/** Sichtberechnung per Raycasting (360 Strahlen, Radius 4, Wände blockieren). */
export const calculateFogOfWar = (
  px: number,
  py: number,
  maze: MazeCell[][],
  currentFog: FogCell[][]
): FogCell[][] => {
  const h = maze.length;
  const w = maze[0].length;
  const nextFog = currentFog.map((row) => row.map((cell) => ({ revealed: cell.revealed, visible: false })));

  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 180) {
    for (let dist = 0; dist < VISION_RADIUS; dist += 0.5) {
      const checkX = Math.round(px + dist * Math.cos(angle));
      const checkY = Math.round(py + dist * Math.sin(angle));
      if (checkX < 0 || checkX >= w || checkY < 0 || checkY >= h) break;
      if (nextFog[checkY] && nextFog[checkY][checkX]) {
        nextFog[checkY][checkX].visible = true;
        nextFog[checkY][checkX].revealed = true;
      }
      if (maze[checkY]?.[checkX]?.isWall) break;
    }
  }
  return nextFog;
};

/** Baut eine komplette Ebene auf. */
export const generateLevel = (level: number): LevelData => {
  const maze = MazeGenerator.generate(MAZE_WIDTH, MAZE_HEIGHT);
  const start = { x: 1, y: 1 };
  const exit = { x: MAZE_WIDTH - 2, y: MAZE_HEIGHT - 2 };

  const emptyFog = Array.from({ length: maze.length }, () =>
    Array.from({ length: maze[0].length }, () => ({ revealed: false, visible: false }))
  );
  const fog = calculateFogOfWar(start.x, start.y, maze, emptyFog);

  // Monster
  const enemyTemplates = getEnemyPool();
  const eliteChance = getEliteChance(level);
  const monsters: MapMonster[] = [];
  for (let i = 0; i < getMonsterCount(level); i++) {
    const pos = findSpawn(maze, (x, y) => !(Math.abs(x - start.x) < 5 && Math.abs(y - start.y) < 5));
    if (pos) {
      const base = enemyTemplates[randomInt(enemyTemplates.length)];
      const data: EnemyTemplate = random() < eliteChance ? makeElite(base) : JSON.parse(JSON.stringify(base));
      monsters.push({ ...pos, data });
    }
  }

  // Tagebuchfragmente (Ebene 1: feste Einträge, danach 5 zufällige)
  // Nie auf dem Ausgang: Sonst hebt man dort zuerst die Seite auf und muss erneut auf den Ausgang treten.
  const journalPool = getJournalData();
  const entries = level > 1 ? shuffle(journalPool.higherLevels).slice(0, 5) : journalPool.level1;
  const journals: MapJournal[] = [];
  for (const entry of entries) {
    const pos = findSpawn(
      maze,
      (x, y) =>
        !(Math.abs(x - start.x) < 8 && Math.abs(y - start.y) < 8) &&
        !(x === exit.x && y === exit.y) &&
        !journals.some((j) => j.x === x && j.y === y)
    );
    if (pos) journals.push({ ...pos, ...entry });
  }

  // Fallen – nie auf Start oder Ausgang (sonst löst die Falle aus und der Ausgang muss erneut betreten werden)
  const traps: MapTrap[] = [];
  for (let i = 0; i < getTrapCount(level); i++) {
    const pos = findSpawn(
      maze,
      (x, y) =>
        !(x === start.x && y === start.y) &&
        !(x === exit.x && y === exit.y) &&
        !traps.some((t) => t.x === x && t.y === y)
    );
    if (pos) traps.push({ ...pos, triggered: false });
  }

  return { maze, fog, monsters, journals, traps, start, exit };
};

/**
 * Monster bewegen sich nach jedem Spielerschritt:
 * Sichtbare Monster gehen einen Schritt auf den Spieler zu (größere Achse zuerst),
 * unsichtbare wandern mit 25 % Chance in eine zufällige Richtung. Wände blockieren.
 */
export const moveMonsters = (
  monsters: MapMonster[],
  fog: FogCell[][],
  maze: MazeCell[][],
  px: number,
  py: number
): MapMonster[] =>
  monsters.map((monster) => {
    const isVisible = fog[monster.y]?.[monster.x]?.visible;
    let nx = monster.x;
    let ny = monster.y;
    if (isVisible) {
      const dx = px - monster.x;
      const dy = py - monster.y;
      if (Math.abs(dx) > Math.abs(dy)) nx += Math.sign(dx);
      else ny += Math.sign(dy);
      if (maze[ny]?.[nx] && !maze[ny][nx].isWall) return { ...monster, x: nx, y: ny };
    } else if (random() < MONSTER_WANDER_CHANCE) {
      const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      const [rdx, rdy] = directions[randomInt(4)];
      nx += rdx;
      ny += rdy;
      if (maze[ny]?.[nx] && !maze[ny][nx].isWall) return { ...monster, x: nx, y: ny };
    }
    return monster;
  });
