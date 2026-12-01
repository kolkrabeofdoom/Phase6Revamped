import { describe, expect, it } from 'vitest';
import { createSequenceMatcher, KONAMI_CODE, tokenForKey, tokenForSwipe, type CheatToken } from '../src/utils/cheats';
import { activateKonami, createRun, startRun } from '../src/rules/explorationEngine';
import { resetRandomSource, setSeed } from '../src/utils/random';

const feed = (tokens: CheatToken[]) => {
  const m = createSequenceMatcher(KONAMI_CODE);
  return tokens.map((t) => m.push(t));
};

describe('Konami-Code', () => {
  it('↑ ↑ ↓ ↓ ← → ← → B A wird erkannt – genau beim A', () => {
    const r = feed(KONAMI_CODE);
    expect(r.slice(0, 9).every((x) => !x)).toBe(true);
    expect(r[9]).toBe(true);
  });

  it('Vertipper davor oder ein zusätzliches ↑ stören nicht', () => {
    expect(feed(['left', 'b', ...KONAMI_CODE]).at(-1)).toBe(true);
    expect(feed(['up', ...KONAMI_CODE]).at(-1)).toBe(true); // ↑ ↑ ↑ ↓ ↓ …
  });

  it('falsche Reihenfolge wird nicht erkannt', () => {
    expect(feed(['up', 'up', 'down', 'down', 'right', 'left', 'left', 'right', 'b', 'a']).some(Boolean)).toBe(false);
    expect(feed(['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'a', 'b']).some(Boolean)).toBe(false);
  });

  it('Fortschritt: nach 8 Richtungen kommen B und A', () => {
    const m = createSequenceMatcher(KONAMI_CODE);
    KONAMI_CODE.slice(0, 8).forEach((t) => m.push(t));
    expect(m.progress()).toBe(8);
    m.push('b');
    expect(m.progress()).toBe(9);
    expect(m.push('a')).toBe(true);
    expect(m.progress()).toBe(0);
  });

  it('Tastatur und Wischgesten', () => {
    expect(['ArrowUp', 'ArrowRight', 'B', 'a', 'x'].map(tokenForKey)).toEqual(['up', 'right', 'b', 'a', null]);
    expect(tokenForSwipe(0, -80)).toBe('up');
    expect(tokenForSwipe(60, 10)).toBe('right');
    expect(tokenForSwipe(10, 12)).toBeNull(); // zu kurz = Tippen
  });

  it('startet den Lauf unverwundbar, mit Erfolg „DOOMed“ – nur einmal', () => {
    setSeed(1);
    const s = startRun(createRun(0, 0)).state;
    const r = activateKonami(s);
    expect(r.state.player.godMode).toBe(true);
    expect(r.events).toContainEqual({ type: 'achievement', id: 'doomed' });
    expect(activateKonami(r.state).events).toEqual([]);
    expect(activateKonami(createRun(0, 0)).events).toEqual([]);
    resetRandomSource();
  });
});
