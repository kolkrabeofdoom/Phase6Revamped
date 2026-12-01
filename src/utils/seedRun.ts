import { seedFromString, setSeed } from './random';

/**
 * Jeder Lauf hat einen Seed: aus ?seed=… (Zahl oder Text) oder zufällig erzeugt.
 * So ist die Spiel-Zufallsquelle immer von Math.random (z. B. Audio-Rauschen) getrennt
 * und jeder Lauf lässt sich über den Seed in der Charakterübersicht nachspielen.
 * Wie früher beim Neuladen der Seite gilt: Ein Seed aus der URL bleibt für jede neue
 * Inkarnation gleich, ohne URL-Seed wird jedes Mal neu gewürfelt.
 */
export const seedNewRun = (): void => {
  const seedParam = new URLSearchParams(window.location.search).get('seed');
  const seed = seedParam ? seedFromString(seedParam) : crypto.getRandomValues(new Uint32Array(1))[0];
  setSeed(seed);
  console.info(`[Phase Six] Seed: ${seed}`);
};
