import { afterEach, describe, expect, it } from 'vitest';
import { rollAttack, rollCheck } from '../src/rules/dice';
import { resetRandomSource } from '../src/utils/random';
import { queueRandom } from './helpers';

afterEach(() => resetRandomSource());

describe('Angriffswurf (explodierende W6)', () => {
  it('1–4 ist kein Treffer, 5 ist ein normaler Treffer', () => {
    queueRandom(4, 5, 1);
    expect(rollAttack(3)).toMatchObject({ normalHits: 1, criticalHits: 0 });
  });

  it('eine 6 explodiert: 6+4 = 10 ist normal, 6+5 = 11 ist kritisch', () => {
    queueRandom(6, 4, 6, 5);
    const r = rollAttack(2);
    expect(r).toMatchObject({ normalHits: 1, criticalHits: 1 });
    expect(r.rolls.map((d) => [d.value, d.isExploded])).toEqual([
      [6, false], [4, true], [6, false], [5, true],
    ]);
  });

  it('Explosionen ketten: 6+6+1 = 13 ist ein einziger kritischer Treffer', () => {
    queueRandom(6, 6, 1);
    expect(rollAttack(1)).toMatchObject({ normalHits: 0, criticalHits: 1 });
  });

  it('0 oder negative Würfel: kein Wurf', () => {
    queueRandom();
    expect(rollAttack(0).rolls).toEqual([]);
    expect(rollAttack(-2).rolls).toEqual([]);
  });
});

describe('Probe', () => {
  it('der höchste Einzelwert zählt', () => {
    queueRandom(2, 4, 3);
    expect(rollCheck(3, 4)).toMatchObject({ success: true, maxRoll: 4 });
    queueRandom(2, 3);
    expect(rollCheck(2, 4)).toMatchObject({ success: false, maxRoll: 3 });
  });

  it('Explosionen zählen für den Höchstwert (6+5 = 11 schafft Ziel 10)', () => {
    queueRandom(6, 5, 1);
    expect(rollCheck(2, 10)).toMatchObject({ success: true, maxRoll: 11 });
  });
});
