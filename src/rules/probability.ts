/**
 * Exakte Wahrscheinlichkeiten zu den Würfelregeln (explodierende W6).
 *
 * Nur zur Anzeige – hier wird nichts gewürfelt und keine Regel verändert.
 * Die Formeln werden in tests/probability.test.ts per Simulation gegen die
 * echten Würfelfunktionen geprüft.
 */
import { CRIT_THRESHOLD, HIT_THRESHOLD } from './dice';

/**
 * P(Summe eines explodierenden W6 ≥ t).
 * Mit t = 6k + r (r = 1…6): P = (7 − r) / 6^(k+1).
 */
export const probDieAtLeast = (t: number): number => {
  if (t <= 1) return 1;
  const k = Math.floor((t - 1) / 6);
  const r = t - 6 * k;
  return (7 - r) / 6 ** (k + 1);
};

/** Probe: P(höchster von n Würfeln ≥ Ziel). */
export const probCheck = (numDice: number, target: number): number =>
  numDice <= 0 ? 0 : 1 - (1 - probDieAtLeast(target)) ** numDice;

const P_HIT = probDieAtLeast(HIT_THRESHOLD); // 1/3
const P_CRIT = probDieAtLeast(CRIT_THRESHOLD); // 1/18
const P_NORMAL = P_HIT - P_CRIT; // 5/18
const P_MISS = 1 - P_HIT; // 2/3

const binom = (n: number, k: number): number => {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};

export interface AttackForecast {
  /** Erwarteter Schaden. */
  expectedDamage: number;
  /** Wahrscheinlichkeit, überhaupt Schaden zu machen. */
  damageChance: number;
}

/**
 * Prognose für einen Angriffswurf: kritische Treffer ignorieren Schutz,
 * normale Treffer werden um den Schutz reduziert, jeder Treffer macht `wunden` Schaden.
 * `evadeChance` = Chance, dass der Gegner komplett ausweicht (Gespenst).
 */
export const forecastAttack = (
  numDice: number,
  wunden: number,
  protection: number,
  evadeChance = 0
): AttackForecast => {
  const n = Math.max(0, numDice);
  // Erwartung: E[krit] + E[max(0, normal − Schutz)], normal ~ Binomial(n, P_NORMAL)
  let expectedExcessNormal = 0;
  for (let k = 0; k <= n; k++) {
    expectedExcessNormal += Math.max(0, k - protection) * binom(n, k) * P_NORMAL ** k * (1 - P_NORMAL) ** (n - k);
  }
  const expected = (n * P_CRIT + expectedExcessNormal) * wunden;
  // Kein Schaden ⇔ keine kritischen Treffer und höchstens `protection` normale
  let noDamage = 0;
  for (let k = 0; k <= Math.min(n, Math.max(0, protection)); k++) {
    noDamage += binom(n, k) * P_NORMAL ** k * P_MISS ** (n - k);
  }
  const hitFactor = 1 - evadeChance;
  return {
    expectedDamage: wunden > 0 ? expected * hitFactor : 0,
    damageChance: wunden > 0 ? (1 - noDamage) * hitFactor : 0,
  };
};

/** P(normale + kritische Treffer > Schwelle), z. B. fürs Entwaffnen. */
export const probHitsAbove = (numDice: number, threshold: number): number => {
  const n = Math.max(0, numDice);
  let p = 0;
  for (let k = Math.max(0, threshold + 1); k <= n; k++) p += binom(n, k) * P_HIT ** k * P_MISS ** (n - k);
  return p;
};
