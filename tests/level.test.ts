import { afterEach, describe, expect, it } from 'vitest';
import {
  calculateFogOfWar,
  generateLevel,
  getEliteChance,
  getMonsterCount,
  getTrapCount,
  MAZE_HEIGHT,
  MAZE_WIDTH,
  moveMonsters,
} from '../src/rules/level';
import { getEnemyPool } from '../src/data/gameData';
import { resetRandomSource, setSeed } from '../src/utils/random';
import type { MazeCell } from '../src/types/game';

afterEach(() => resetRandomSource());

const reachable = (maze: MazeCell[][], sx: number, sy: number) => {
  const seen = new Set([`${sx},${sy}`]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (!seen.has(k) && maze[y + dy]?.[x + dx] && !maze[y + dy][x + dx].isWall) {
        seen.add(k);
        queue.push([x + dx, y + dy]);
      }
    }
  }
  return seen;
};

describe('Ebenen-Formeln', () => {
  it('Monster, Elite-Chance und Fallen skalieren mit der Ebene', () => {
    expect([1, 2, 5, 10].map(getMonsterCount)).toEqual([6, 7, 11, 17]);
    expect(getEliteChance(1)).toBeCloseTo(0.15);
    expect(getEliteChance(4)).toBeCloseTo(0.3);
    expect([1, 3].map(getTrapCount)).toEqual([2, 4]);
  });
});

describe('Ebenen-Aufbau', () => {
  for (const seed of [1, 7, 42, 1337, 2026]) {
    for (const level of [1, 2, 6]) {
      it(`Seed ${seed}, Ebene ${level}: Regeln der Platzierung werden eingehalten`, () => {
        setSeed(seed);
        const l = generateLevel(level);
        expect(l.maze.length).toBe(MAZE_HEIGHT);
        expect(l.maze[0].length).toBe(MAZE_WIDTH);
        expect(l.start).toEqual({ x: 1, y: 1 });
        expect(l.exit).toEqual({ x: 29, y: 19 });

        // Perfektes Labyrinth: jede freie Zelle ist vom Start aus erreichbar
        const free = l.maze.flatMap((row, y) => row.flatMap((c, x) => (c.isWall ? [] : [`${x},${y}`])));
        const seen = reachable(l.maze, 1, 1);
        expect(free.every((k) => seen.has(k))).toBe(true);

        const isFree = (x: number, y: number) => !l.maze[y][x].isWall;
        expect(l.monsters.length).toBe(getMonsterCount(level));
        for (const m of l.monsters) {
          expect(isFree(m.x, m.y)).toBe(true);
          expect(Math.abs(m.x - 1) < 5 && Math.abs(m.y - 1) < 5).toBe(false);
        }
        expect(l.journals.length).toBe(5);
        expect(new Set(l.journals.map((j) => `${j.x},${j.y}`)).size).toBe(5);
        for (const j of l.journals) expect(Math.abs(j.x - 1) < 8 && Math.abs(j.y - 1) < 8).toBe(false);
        for (const j of l.journals) expect(j.x === l.exit.x && j.y === l.exit.y).toBe(false);
        if (level === 1) expect(l.journals.map((j) => j.id)).toEqual([1, 2, 3, 4, 5]);
        else for (const j of l.journals) expect(j.id).toBeGreaterThanOrEqual(6);

        expect(l.traps.length).toBe(getTrapCount(level));
        for (const t of l.traps) {
          expect(isFree(t.x, t.y)).toBe(true);
          expect(t.x === 1 && t.y === 1).toBe(false);
          expect(t.x === l.exit.x && t.y === l.exit.y).toBe(false);
        }
        expect(new Set(l.traps.map((t) => `${t.x},${t.y}`)).size).toBe(l.traps.length);
        expect(l.fog[1][1]).toEqual({ revealed: true, visible: true });
      });
    }
  }
});

describe('Ausgangsfeld', () => {
  it('trägt nie einen Tagebucheintrag oder eine Falle (über 1500 Ebenen)', () => {
    for (let seed = 1; seed <= 500; seed++) {
      setSeed(seed);
      for (const level of [1, 2, 5]) {
        const l = generateLevel(level);
        expect(l.journals.some((j) => j.x === l.exit.x && j.y === l.exit.y)).toBe(false);
        expect(l.traps.some((tr) => tr.x === l.exit.x && tr.y === l.exit.y)).toBe(false);
      }
    }
  });
});

describe('Sicht & Monsterbewegung', () => {
  const open: MazeCell[][] = Array.from({ length: 9 }, (_, y) =>
    Array.from({ length: 9 }, (_, x) => ({ isWall: x === 0 || y === 0 || x === 8 || y === 8, visited: false }))
  );
  const emptyFog = open.map((r) => r.map(() => ({ revealed: false, visible: false })));
  const leiche = getEnemyPool()[0];

  it('Sicht: Strahlen bis Distanz 3,5, gerundet → auf den Achsen 4 Felder weit', () => {
    const big: MazeCell[][] = Array.from({ length: 13 }, () => Array.from({ length: 13 }, () => ({ isWall: false, visited: false })));
    const fog = calculateFogOfWar(6, 6, big, big.map((r) => r.map(() => ({ revealed: false, visible: false }))));
    expect(fog[6][10].visible).toBe(true); // 4 Felder rechts
    expect(fog[6][11].visible).toBe(false); // 5 Felder rechts
    expect(fog[10][10].visible).toBe(false); // diagonal (4,4) ist zu weit
  });

  it('Wände blockieren die Sicht', () => {
    const walled = open.map((row, y) => row.map((c, x) => ({ ...c, isWall: c.isWall || (x === 5 && y === 4) })));
    const fog = calculateFogOfWar(3, 4, walled, emptyFog);
    expect(fog[4][5].visible).toBe(true); // die Wand selbst ist sichtbar
    expect(fog[4][6].visible).toBe(false); // dahinter nicht
  });

  it('sichtbare Monster gehen auf den Spieler zu (größere Achse zuerst)', () => {
    const fog = calculateFogOfWar(2, 2, open, emptyFog);
    const [m] = moveMonsters([{ x: 5, y: 3, data: leiche }], fog, open, 2, 2);
    expect([m.x, m.y]).toEqual([4, 3]);
  });

  it('unsichtbare Monster bleiben zu 75 % stehen', () => {
    setSeed(3);
    const fog = emptyFog;
    let moved = 0;
    for (let i = 0; i < 4000; i++) {
      const [m] = moveMonsters([{ x: 4, y: 4, data: leiche }], fog, open, 1, 1);
      if (m.x !== 4 || m.y !== 4) moved++;
    }
    expect(moved / 4000).toBeGreaterThan(0.22);
    expect(moved / 4000).toBeLessThan(0.28);
  });
});
