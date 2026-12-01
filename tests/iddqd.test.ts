import { afterEach, describe, expect, it } from 'vitest';
import { createRun, revealTrap, startRun, toggleGodMode, type RunState } from '../src/rules/explorationEngine';
import { createCombatEnemy } from '../src/rules/combat';
import { resolveReaction, startPlayerTurn, type CombatState } from '../src/rules/combatEngine';
import { getEnemyPool } from '../src/data/gameData';
import { resetRandomSource, setSeed } from '../src/utils/random';
import { player } from './helpers';
import { playRun } from './runDriver';
import { runCombat } from './combatDriver';

afterEach(() => resetRandomSource());

const started = (): RunState => {
  setSeed(1);
  return startRun(createRun(0, 0)).state;
};

const reacting = (id: string, god: boolean, pending: CombatState['pending']): CombatState => {
  const p = player({ godMode: god });
  return {
    player: p,
    enemy: createCombatEnemy(getEnemyPool().find((e) => e.id === id)!, p),
    phase: 'reaction',
    aimBonus: 0,
    pending,
    enemyTurnSource: 'actions',
    enemyActionIndex: 0,
  };
};

describe('IDDQD', () => {
  it('schaltet an und aus wie bei Doom; beim Einschalten Erfolg „DOOMed“', () => {
    const on = toggleGodMode(started());
    expect(on.state.player.godMode).toBe(true);
    expect(on.events).toContainEqual({ type: 'achievement', id: 'doomed' });
    expect(on.events).toContainEqual({ type: 'ambientText', text: 'Degreelessness Mode ON' });
    const off = toggleGodMode(on.state);
    expect(off.state.player.godMode).toBe(false);
    expect(off.events).toContainEqual({ type: 'ambientText', text: 'Degreelessness Mode OFF' });
    expect(off.events.some((e) => e.type === 'achievement')).toBe(false);
  });

  it('wirkt nicht im Startbildschirm und nicht nach dem Tod', () => {
    expect(toggleGodMode(createRun(0, 0)).events).toEqual([]);
    expect(toggleGodMode({ ...started(), blocker: { type: 'death', kills: 0 } }).events).toEqual([]);
  });

  it('Gegnertreffer kosten keine LP – auch kein Lebensraub, keine Blutung', () => {
    const r = resolveReaction(reacting('vampir', true, { normalHits: 0, criticalHits: 3, wunden: 2 }), false);
    expect(r.state.player.hp).toBe(10);
    expect(r.state.player.blutend).toBe(0);
    expect(r.state.enemy.hp).toBe(r.state.enemy.maxHp);
    // ohne Cheat zum Vergleich
    const normal = resolveReaction(reacting('vampir', false, { normalHits: 0, criticalHits: 3, wunden: 2 }), false);
    expect(normal.state.player.hp).toBe(4);
  });

  it('Blutung läuft ab, kostet aber nichts', () => {
    const base = reacting('leiche', true, null);
    const s = startPlayerTurn({ ...base, phase: 'enemy', player: { ...base.player, hp: 1, blutend: 2 } });
    expect(s.state.player.hp).toBe(1);
    expect(s.state.player.blutend).toBe(1);
    expect(s.state.phase).toBe('player');
  });

  it('Fallen schnappen zu, verletzen aber nicht', () => {
    const s = { ...started(), blocker: { type: 'trap' as const, revealed: false, success: false, damage: 3, rolls: [] } };
    const r = revealTrap({ ...s, player: { ...s.player, godMode: true } });
    expect(r.state.player.hp).toBe(10);
    expect(r.state.blocker).toMatchObject({ type: 'trap', revealed: true, absorbed: true });
  });

  it('ganze Kämpfe: mit IDDQD verliert man nie', () => {
    for (const t of getEnemyPool()) {
      for (let seed = 1; seed <= 10; seed++) {
        setSeed(seed);
        const run = runCombat(player({ godMode: true }), t);
        expect(run.result).toBe('win');
        expect(run.state.player.hp).toBe(10);
      }
    }
  });

  it('Stress wirkt weiter – unverwundbar heißt nicht furchtlos', () => {
    setSeed(3);
    const run = runCombat(player({ godMode: true, stress: 9 }), getEnemyPool()[2]);
    expect(run.state.player.stress).toBe(10);
  });

  it('ohne Cheat bleibt alles wie eingefroren (Stichprobe kompletter Läufe)', () => {
    setSeed(7);
    expect(playRun().state.player.godMode).toBeUndefined();
  });
});
