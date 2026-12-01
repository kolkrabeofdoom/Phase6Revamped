import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  canMove,
  closeShift,
  createRun,
  directionForKey,
  dismiss,
  endCombat,
  movePlayer,
  revealTrap,
  startRun,
  type RunState,
} from '../src/rules/explorationEngine';
import { getEnemyPool } from '../src/data/gameData';
import { resetRandomSource, setSeed } from '../src/utils/random';
import type { MazeCell } from '../src/types/game';
import { playRun } from './runDriver';

afterEach(() => resetRandomSource());

const leiche = () => getEnemyPool()[0];

/** Kleine Test-Ebene: offener Raum 7×7 mit Rand, Spieler bei (1,1). */
const room = (overrides: Partial<RunState> = {}): RunState => {
  const maze: MazeCell[][] = Array.from({ length: 7 }, (_, y) =>
    Array.from({ length: 7 }, (_, x) => ({ isWall: x === 0 || y === 0 || x === 6 || y === 6, visited: false }))
  );
  const base = createRun(0, 0);
  return {
    ...base,
    started: true,
    maze,
    fog: maze.map((r) => r.map(() => ({ revealed: false, visible: false }))),
    player: { ...base.player, x: 1, y: 1 },
    exit: { x: 5, y: 5 },
    monsters: [{ x: 5, y: 1, data: leiche() }],
    ...overrides,
  };
};

describe('Lauf & Bewegung', () => {
  it('neuer Lauf: LP-Bonus aus dem letzten Leben, erst nach Start eine Ebene', () => {
    const r = createRun(3, 4);
    expect([r.player.hp, r.player.maxHp, r.incarnation, r.started]).toEqual([14, 14, 3, false]);
    expect(canMove(r)).toBe(false);
    setSeed(1);
    const s = startRun(r).state;
    expect(s.maze.length).toBeGreaterThan(0);
    expect([s.player.x, s.player.y]).toEqual([1, 1]);
  });

  it('Pfeiltasten und Vim-Tasten h/j/k/l', () => {
    expect(directionForKey('ArrowUp')).toEqual([0, -1]);
    expect(directionForKey('K')).toEqual([0, -1]);
    expect(directionForKey('l')).toEqual([1, 0]);
    expect(directionForKey('x')).toBeNull();
  });

  it('gegen die Wand: kein Schritt, kein Zufall; nach 50 Mal Erfolg „Wand-Umarmer“', () => {
    let s = room({ wallHugCounter: 48 });
    const a = movePlayer(s, 'ArrowUp');
    expect([a.state.player.x, a.state.player.y, a.state.stepCounter]).toEqual([1, 1, 0]);
    expect(a.events).toEqual([]);
    s = a.state;
    expect(movePlayer(s, 'ArrowLeft').events).toContainEqual({ type: 'achievement', id: 'wall_hugger' });
  });

  it('Ebene 1, Schritt 10: Labyrinth-Ereignis – der Schritt läuft trotzdem vollständig', () => {
    setSeed(4);
    const s = movePlayer(room({ stepCounter: 9, monsters: [{ x: 3, y: 1, data: leiche() }] }), 'ArrowRight').state;
    expect(s.shiftOverlay).toBe(true);
    expect(s.fog[1][2].visible).toBe(true);
    // Das sichtbare Monster ist trotzdem gezogen, steht auf dem Spieler → Kampf
    expect(s.monsters).toHaveLength(0);
    expect(s.blocker?.type).toBe('combat');
    expect(canMove(closeShift(s).state)).toBe(false); // Kampf blockiert weiter
  });

  it('kein Labyrinth-Ereignis auf späteren Ebenen', () => {
    setSeed(4);
    expect(movePlayer(room({ level: 2, stepCounter: 9 }), 'ArrowDown').state.shiftOverlay).toBe(false);
  });
});

describe('Begegnungen', () => {
  it('Falle hat Vorrang – auch wenn ein Monster auf demselben Feld steht', () => {
    setSeed(9);
    const s = movePlayer(
      room({ traps: [{ x: 2, y: 1, triggered: false }], monsters: [{ x: 2, y: 1, data: leiche() }] }),
      'ArrowRight'
    );
    expect(s.state.blocker?.type).toBe('trap');
    expect(s.events).toContainEqual({ type: 'sound', name: 'trap' });
    expect(s.next).toEqual({ step: 'revealTrap', delay: 600 });
    expect(s.state.monsters).toHaveLength(1);
  });

  it('Monster während der Falle auf dein Feld gezogen → nach der Falle beginnt der Kampf', () => {
    setSeed(9);
    const s = movePlayer(
      room({ traps: [{ x: 2, y: 1, triggered: false }], monsters: [{ x: 2, y: 1, data: leiche() }] }),
      'ArrowRight'
    ).state;
    const fight = dismiss(revealTrap(s).state).state;
    expect(fight.blocker).toEqual({ type: 'combat', enemy: leiche() });
    expect(fight.monsters).toHaveLength(0);
    // Stirbt man an der Falle, gibt es keinen Kampf mehr
    const deadly = { ...s, player: { ...s.player, hp: 1 }, blocker: { type: 'trap' as const, revealed: true, success: false, damage: 3, rolls: [] } };
    expect(dismiss({ ...deadly, player: { ...deadly.player, hp: 0 } }).state.blocker?.type).toBe('death');
  });

  it('Tagebuch auf dem Kampffeld → nach dem Sieg wird es aufgehoben', () => {
    setSeed(9);
    const s = movePlayer(
      room({
        journals: [{ x: 2, y: 1, id: 4, title: 'T', text: 'X' }],
        initialJournalCount: 2,
        monsters: [{ x: 2, y: 1, data: leiche() }, { x: 5, y: 5, data: leiche() }],
      }),
      'ArrowRight'
    ).state;
    expect(s.blocker?.type).toBe('combat');
    expect(s.journals).toHaveLength(1);
    const won = endCombat(s, 'win', s.player, leiche()).state;
    expect(won.blocker?.type).toBe('victory');
    const after = dismiss(won).state;
    expect(after.blocker).toEqual({ type: 'journal', entry: { id: 4, title: 'T', text: 'X' } });
    expect(after.journals).toHaveLength(0);
    expect(after.foundJournalIds).toEqual([4]);
    expect(dismiss(after).state.blocker).toBeNull();
  });

  it('Tagebuch unter der Falle → nach der Falle wird es aufgehoben', () => {
    setSeed(9);
    const s = movePlayer(
      room({
        traps: [{ x: 2, y: 1, triggered: false }],
        journals: [{ x: 2, y: 1, id: 4, title: 'T', text: 'X' }],
        initialJournalCount: 2,
        monsters: [{ x: 5, y: 5, data: leiche() }],
      }),
      'ArrowRight'
    ).state;
    expect(s.blocker?.type).toBe('trap');
    expect(s.journals).toHaveLength(1);
    const after = dismiss(revealTrap({ ...s, player: { ...s.player, hp: 10 } }).state).state;
    expect(after.blocker).toEqual({ type: 'journal', entry: { id: 4, title: 'T', text: 'X' } });
    expect(after.journals).toHaveLength(0);
    expect(after.foundJournalIds).toEqual([4]);
  });

  it('Fallenschaden erst beim Aufdecken; bei 0 LP nach dem Bestätigen Tod', () => {
    const s: RunState = room({
      player: { ...room().player, hp: 2 },
      blocker: { type: 'trap', revealed: false, success: false, damage: 3, rolls: [] },
    });
    const revealed = revealTrap(s).state;
    expect(revealed.player.hp).toBe(0);
    const after = dismiss(revealed);
    expect(after.state.blocker).toEqual({ type: 'death', kills: 0 });
    expect(after.events).toEqual([{ type: 'achievement', id: 'reborn' }, { type: 'death', kills: 0 }]);
  });

  it('erfolgreich ausgewichen: kein Schaden, Erfolg „Glück im Unglück“', () => {
    const s = room({ blocker: { type: 'trap', revealed: false, success: true, damage: 0, rolls: [] } });
    const r = revealTrap(s);
    expect(r.events).toEqual([{ type: 'achievement', id: 'lucky_escape' }]);
    expect(dismiss(r.state).state.blocker).toBeNull();
  });

  it('Tagebuch: aufheben, alle Einträge der Ebene → „Archivar des Grauens“', () => {
    setSeed(2);
    const s = movePlayer(
      room({ journals: [{ x: 2, y: 1, id: 7, title: 'T', text: 'X' }], initialJournalCount: 1 }),
      'ArrowRight'
    );
    expect(s.state.blocker).toEqual({ type: 'journal', entry: { id: 7, title: 'T', text: 'X' } });
    expect(s.events).toContainEqual({ type: 'achievement', id: 'archivist' });
  });

  it('Ausgang nur mit gesäuberter Ebene; danach nächste Ebene erst beim Bestätigen', () => {
    setSeed(3);
    const blocked = movePlayer(room({ player: { ...room().player, x: 4, y: 5 } }), 'ArrowRight').state;
    expect(blocked.blocker).toBeNull();
    const done = movePlayer(room({ monsters: [], player: { ...room().player, x: 4, y: 5 } }), 'ArrowRight');
    expect(done.state.blocker).toEqual({ type: 'levelComplete', clearedLevel: 1, nextLevel: 2 });
    expect(done.state.level).toBe(2);
    expect(done.events).toContainEqual({ type: 'achievement', id: 'level_2' });
    const next = dismiss(done.state).state;
    expect(next.maze.length).toBe(21);
    expect([next.player.x, next.player.y]).toEqual([1, 1]);
  });

  it('Sieg: Kills zählen, halbe fehlende LP zurück, „Ebene gesäubert“ beim letzten Monster', () => {
    const s = room({ monsters: [], blocker: { type: 'combat', enemy: leiche() } });
    const r = endCombat(s, 'win', { ...s.player, hp: 4 }, leiche());
    expect(r.state.totalKills).toBe(1);
    expect(r.state.player.hp).toBe(7);
    expect(r.state.blocker).toEqual({ type: 'victory', healed: 3, levelCleared: true });
    expect(r.events).toEqual([{ type: 'defeatedEnemyType', id: 'leiche' }]);
  });

  it('letztes Monster auf dem Ausgang besiegt → nach dem Bestätigen direkt zur nächsten Ebene', () => {
    const onExit = room({ monsters: [], player: { ...room().player, x: 5, y: 5 }, blocker: { type: 'combat', enemy: leiche() } });
    const won = endCombat(onExit, 'win', onExit.player, leiche()).state;
    expect(won.blocker).toMatchObject({ type: 'victory', levelCleared: true });
    const next = dismiss(won);
    expect(next.state.blocker).toEqual({ type: 'levelComplete', clearedLevel: 1, nextLevel: 2 });
    expect(next.events).toContainEqual({ type: 'achievement', id: 'level_2' });
    // Sieg woanders: nichts passiert
    const elsewhere = room({ monsters: [], blocker: { type: 'combat', enemy: leiche() } });
    expect(dismiss(endCombat(elsewhere, 'win', elsewhere.player, leiche()).state).state.blocker).toBeNull();
  });

  it('während eines Blockers keine Bewegung (auch keine Zufallswürfe)', () => {
    const s = room({ blocker: { type: 'journal', entry: { id: 1, title: '', text: '' } } });
    expect(movePlayer(s, 'ArrowRight').state).toEqual(s);
  });
});

describe('Komplette Läufe', () => {
  it('Läufe enden ohne Hänger im Tod und erreichen tiefere Ebenen', () => {
    let deepest = 0;
    for (let seed = 1; seed <= 30; seed++) {
      setSeed(seed);
      const r = playRun();
      expect(r.state.blocker?.type).toBe('death');
      deepest = Math.max(deepest, r.state.level);
    }
    expect(deepest).toBeGreaterThan(1);
  });

  it('Golden Master: 150 komplette Läufe (Erkundung + Kampf) sind unverändert', async () => {
    const sums: Record<string, string> = {};
    for (let seed = 1; seed <= 150; seed++) {
      setSeed(seed);
      const r = playRun(seed % 3, seed % 5);
      const text = [...r.log, ...r.events.map((e) => JSON.stringify(e)), JSON.stringify(r.state.player)].join('\n');
      sums[seed] = `L${r.state.level} kills=${r.state.totalKills} steps=${r.steps} ${createHash('sha256').update(text).digest('hex').slice(0, 16)}`;
    }
    await expect(JSON.stringify(sums, null, 1)).toMatchFileSnapshot('./__golden__/runs.json');
  });
});
