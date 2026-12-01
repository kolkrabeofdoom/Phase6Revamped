/**
 * Würfelregeln (W6, explodierende Sechsen).
 *
 * - Jeder Würfel wird so lange nachgewürfelt, wie eine 6 fällt; die Augen werden addiert.
 * - Angriffswurf: Summe ≥ 11 → kritischer Treffer, Summe ≥ 5 → normaler Treffer.
 * - Probe: Der höchste Einzelwert (inkl. Explosionen) muss den Zielwert erreichen.
 */
import { randomInt } from '../utils/random';

export interface DieRoll {
  value: number;
  isExploded: boolean;
}

export const HIT_THRESHOLD = 5;
export const CRIT_THRESHOLD = 11;

/** Würfelt einen explodierenden W6 und hängt die Einzelwürfe an `rolls` an. Gibt die Summe zurück. */
export const rollExplodingDie = (rolls: DieRoll[]): number => {
  let total = 0;
  let isFirst = true;
  let roll: number;
  do {
    roll = randomInt(6) + 1;
    total += roll;
    rolls.push({ value: roll, isExploded: !isFirst });
    isFirst = false;
  } while (roll === 6);
  return total;
};

export interface AttackRoll {
  normalHits: number;
  criticalHits: number;
  rolls: DieRoll[];
}

/** Angriffswurf mit `numDice` Würfeln (≤ 0 Würfel → kein Wurf). */
export const rollAttack = (numDice: number): AttackRoll => {
  let normalHits = 0;
  let criticalHits = 0;
  const rolls: DieRoll[] = [];
  for (let i = 0; i < numDice; i++) {
    const total = rollExplodingDie(rolls);
    if (total >= CRIT_THRESHOLD) {
      criticalHits++;
    } else if (total >= HIT_THRESHOLD) {
      normalHits++;
    }
  }
  return { normalHits, criticalHits, rolls };
};

export interface CheckRoll {
  success: boolean;
  maxRoll: number;
  rolls: DieRoll[];
}

/** Probe: höchster Würfel (inkl. Explosionen) muss ≥ `target` sein. */
export const rollCheck = (numDice: number, target: number): CheckRoll => {
  let maxRoll = 0;
  const rolls: DieRoll[] = [];
  for (let i = 0; i < numDice; i++) {
    const total = rollExplodingDie(rolls);
    if (total > maxRoll) maxRoll = total;
  }
  return { success: maxRoll >= target, maxRoll, rolls };
};
