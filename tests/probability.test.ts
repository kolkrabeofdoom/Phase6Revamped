import { afterEach, describe, expect, it } from 'vitest';
import { forecastAttack, probCheck, probDieAtLeast, probHitsAbove } from '../src/rules/probability';
import { rollAttack, rollCheck } from '../src/rules/dice';
import { calculateDamage } from '../src/rules/combat';
import { resetRandomSource, setSeed } from '../src/utils/random';

afterEach(() => resetRandomSource());

const N = 200_000;

describe('Exakte Wahrscheinlichkeiten (explodierender W6)', () => {
  it('Einzelwürfel', () => {
    expect(probDieAtLeast(1)).toBe(1);
    expect(probDieAtLeast(5)).toBeCloseTo(2 / 6);
    expect(probDieAtLeast(6)).toBeCloseTo(1 / 6);
    expect(probDieAtLeast(7)).toBeCloseTo(1 / 6); // jede 6 explodiert auf mindestens 7
    expect(probDieAtLeast(11)).toBeCloseTo(2 / 36);
    expect(probDieAtLeast(12)).toBeCloseTo(1 / 36);
  });

  it('stimmen mit den echten Würfelfunktionen überein (Simulation)', () => {
    setSeed(2026);
    for (const [dice, target] of [[4, 5], [4, 8], [7, 5], [3, 10], [5, 12]]) {
      let ok = 0;
      for (let i = 0; i < N / 10; i++) if (rollCheck(dice, target).success) ok++;
      expect(ok / (N / 10)).toBeCloseTo(probCheck(dice, target), 2);
    }
  });

  it('Angriffsprognose (Ø-Schaden, Schadenschance) stimmt mit Simulation überein', () => {
    setSeed(7);
    for (const [dice, wunden, prot] of [[7, 1, 1], [9, 2, 2], [10, 1, 0], [5, 1, 3]]) {
      let sum = 0;
      let any = 0;
      for (let i = 0; i < N / 10; i++) {
        const r = rollAttack(dice);
        const d = calculateDamage(r.normalHits, r.criticalHits, wunden, prot);
        sum += d;
        if (d > 0) any++;
      }
      const f = forecastAttack(dice, wunden, prot);
      expect(sum / (N / 10)).toBeCloseTo(f.expectedDamage, 1);
      expect(any / (N / 10)).toBeCloseTo(f.damageChance, 2);
    }
  });

  it('Entwaffnen-Chance stimmt mit Simulation überein', () => {
    setSeed(11);
    let ok = 0;
    for (let i = 0; i < N / 10; i++) {
      const r = rollAttack(5);
      if (r.normalHits + r.criticalHits > 2) ok++;
    }
    expect(ok / (N / 10)).toBeCloseTo(probHitsAbove(5, 2), 2);
  });

  it('Gespenst: Ausweichchance senkt die Prognose', () => {
    expect(forecastAttack(7, 1, 0, 0.25).expectedDamage).toBeCloseTo(forecastAttack(7, 1, 0).expectedDamage * 0.75);
  });
});
