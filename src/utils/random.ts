/**
 * Zentrale Zufallsquelle des Spiels.
 *
 * Alle spielrelevanten Zufallswürfe laufen hierüber. Standardmäßig wird
 * `Math.random` verwendet; mit `setSeed()` wird auf einen deterministischen
 * Generator (mulberry32) umgeschaltet. Beide liefern gleichverteilte Werte
 * in [0, 1) – die Spielregeln ändern sich dadurch nicht, Läufe werden aber
 * reproduzierbar (Tests, Fehlersuche, geteilte Seeds).
 *
 * Audio-Rauschen (Synth) nutzt bewusst NICHT diese Quelle.
 */

export type RandomSource = () => number;

/** mulberry32: kleiner, schneller 32-Bit-PRNG mit guter Gleichverteilung. */
export const mulberry32 = (seed: number): RandomSource => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

let source: RandomSource = () => Math.random();
let currentSeed: number | null = null;

/** Schaltet auf einen deterministischen Generator mit diesem Seed um. */
export const setSeed = (seed: number): void => {
  currentSeed = seed >>> 0;
  source = mulberry32(currentSeed);
};

/** Setzt eine beliebige Zufallsquelle (z. B. für Tests mit festen Würfen). */
export const setRandomSource = (next: RandomSource): void => {
  currentSeed = null;
  source = next;
};

/** Zurück zu `Math.random`. */
export const resetRandomSource = (): void => {
  currentSeed = null;
  source = () => Math.random();
};

/** Aktueller Seed oder `null`, falls nicht deterministisch. */
export const getSeed = (): number | null => currentSeed;

/** Wandelt einen Text-Seed (z. B. aus der URL) in eine 32-Bit-Zahl um. */
export const seedFromString = (text: string): number => {
  if (/^\d+$/.test(text)) return Number(text) >>> 0;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export const random = (): number => source();

export const randomInt = (max: number): number => Math.floor(random() * max);

export const randomRange = (min: number, max: number): number => Math.floor(random() * (max - min)) + min;

export const shuffle = <T>(array: T[]): T[] => {
  const next = [...array];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
};
