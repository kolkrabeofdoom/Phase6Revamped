/**
 * Erkennung von Cheat-Codes aus einer Folge von Eingaben.
 * Bei einer falschen Eingabe beginnt die Erkennung neu – wobei die falsche Eingabe
 * selbst schon der Anfang des Codes sein kann (z. B. ↑ ↑ ↑ ↓ … zählt ab dem zweiten ↑).
 */
export type CheatToken = 'up' | 'down' | 'left' | 'right' | 'b' | 'a';

/** Konami-Code: ↑ ↑ ↓ ↓ ← → ← → B A */
export const KONAMI_CODE: CheatToken[] = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'b', 'a'];

export interface SequenceMatcher {
  /** Nimmt eine Eingabe entgegen; true, wenn der Code damit vollständig ist (danach Neubeginn). */
  push: (token: CheatToken) => boolean;
  /** Wie viele Eingaben des Codes schon stimmen. */
  progress: () => number;
  reset: () => void;
}

export const createSequenceMatcher = (code: CheatToken[]): SequenceMatcher => {
  let recent: CheatToken[] = [];
  const longestPrefixMatch = (): number => {
    // längstes Ende von `recent`, das ein Anfang des Codes ist
    for (let len = Math.min(recent.length, code.length); len > 0; len--) {
      const tail = recent.slice(recent.length - len);
      if (tail.every((t, i) => t === code[i])) return len;
    }
    return 0;
  };
  let matched = 0;
  return {
    push: (token) => {
      recent = [...recent, token].slice(-code.length);
      matched = longestPrefixMatch();
      if (matched === code.length) {
        recent = [];
        matched = 0;
        return true;
      }
      return false;
    },
    progress: () => matched,
    reset: () => {
      recent = [];
      matched = 0;
    },
  };
};

/** Tastatur → Cheat-Eingabe (Pfeiltasten, B, A), sonst null. */
export const tokenForKey = (key: string): CheatToken | null => {
  switch (key) {
    case 'ArrowUp': return 'up';
    case 'ArrowDown': return 'down';
    case 'ArrowLeft': return 'left';
    case 'ArrowRight': return 'right';
    default: {
      const k = key.toLowerCase();
      return k === 'b' || k === 'a' ? k : null;
    }
  }
};

/** Wischgeste → Richtung (Mindestweg in px), sonst null (= Tippen). */
export const tokenForSwipe = (dx: number, dy: number, minDistance = 30): CheatToken | null => {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < minDistance) return null;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
};
