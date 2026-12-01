import { describe, expect, it } from 'vitest';
import { getCombatPreview, formatPercent } from '../src/rules/combatPreview';
import { createCombatEnemy } from '../src/rules/combat';
import { probCheck } from '../src/rules/probability';
import type { CombatState } from '../src/rules/combatEngine';
import { getEnemyPool } from '../src/data/gameData';
import { player } from './helpers';

const reacting = (enemyId: string, pending: CombatState['pending'], p = player()): CombatState => ({
  player: p,
  enemy: createCombatEnemy(getEnemyPool().find((e) => e.id === enemyId)!, p),
  phase: 'reaction',
  aimBonus: 0,
  pending,
  enemyTurnSource: 'actions',
  enemyActionIndex: 0,
});

describe('Kampfvorschau', () => {
  it('Einstecken zeigt den sicheren Schaden nach Schutz', () => {
    expect(getCombatPreview(reacting('leiche', { normalHits: 5, criticalHits: 1, wunden: 1 })).reaction?.takeHitDamage).toBe(3);
  });

  it('Verschanzen verdoppelt den Schutz in der Vorschau und sperrt Ausweichen', () => {
    const r = getCombatPreview(reacting('leiche', { normalHits: 5, criticalHits: 0, wunden: 1 }, player({ isBraced: true }))).reaction!;
    expect(r.takeHitDamage).toBe(0);
    expect(r.dodgeChance).toBe(0);
  });

  it('panzerbrechend (Phasen-Kriecher): Schutz zählt nicht', () => {
    expect(getCombatPreview(reacting('kriecher', { normalHits: 2, criticalHits: 0, wunden: 1 })).reaction?.takeHitDamage).toBe(2);
  });

  it('Ausweichchance = Probe mit Ausweichen-Wert gegen 5 + Treffer', () => {
    const r = getCombatPreview(reacting('leiche', { normalHits: 2, criticalHits: 1, wunden: 1 })).reaction!;
    expect(r.dodgeTarget).toBe(8);
    expect(r.dodgeChance).toBeCloseTo(probCheck(4, 8));
  });

  it('Prozentformat', () => {
    expect(formatPercent(0.4512)).toBe('45 %');
    expect(formatPercent(0.001)).toBe('<1 %');
    expect(formatPercent(0.999)).toBe('>99 %');
    expect(formatPercent(1)).toBe('100 %');
  });
});
