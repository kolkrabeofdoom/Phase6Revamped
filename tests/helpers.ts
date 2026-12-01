import { setRandomSource } from '../src/utils/random';
import { getPlayerBase } from '../src/data/gameData';
import type { Player } from '../src/types/game';

/**
 * Legt fest, welche Würfelaugen (1–6) bzw. Zufallswerte als Nächstes fallen.
 * Zahlen 1–6 werden als W6-Ergebnis interpretiert, Werte in [0, 1) direkt
 * als Zufallswert (z. B. für Chancen wie 0.25).
 */
export const queueRandom = (...values: number[]): void => {
  const queue = [...values];
  setRandomSource(() => {
    if (queue.length === 0) throw new Error('Zufallswarteschlange leer – Test würfelt öfter als erwartet');
    const v = queue.shift()!;
    return Number.isInteger(v) && v >= 1 && v <= 6 ? (v - 1) / 6 + 0.01 : v;
  });
};

export const player = (overrides: Partial<Player> = {}): Player => ({ ...getPlayerBase(), ...overrides });
