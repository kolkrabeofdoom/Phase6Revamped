/**
 * Dauerhafter Spielstand (Fortschritt über Inkarnationen hinweg).
 *
 * Ein einziges, versioniertes Objekt statt loser localStorage-Schlüssel.
 * Alte Spielstände (nexusIncarnations, nexusKillBonus, …) werden beim ersten
 * Laden automatisch übernommen. Kaputte oder manipulierte Daten werden
 * bereinigt statt das Spiel abstürzen zu lassen. Ist localStorage nicht
 * verfügbar (z. B. privater Modus), läuft das Spiel mit einem Speicher im RAM.
 */
import type { LogEntry } from '../types/game';

export const SAVE_KEY = 'phase6nexus.save';
export const SAVE_VERSION = 1;
export const MAX_COMBAT_LOG = 200;

export const LEGACY_KEYS = {
  incarnations: 'nexusIncarnations',
  killBonus: 'nexusKillBonus',
  achievements: 'nexusAchievements',
  defeatedEnemyTypes: 'nexusDefeatedEnemyTypes',
  combatLog: 'nexusCombatLog',
} as const;

export interface SaveData {
  version: typeof SAVE_VERSION;
  /** Anzahl bisheriger Tode (Inkarnationen). */
  incarnations: number;
  /** LP-Bonus für den nächsten Lauf (= Kills des letzten Laufs). */
  killBonus: number;
  /** IDs freigeschalteter Erfolge. */
  achievements: string[];
  /** IDs aller jemals besiegten Gegnertypen (für „Kammerjäger“). */
  defeatedEnemyTypes: string[];
  /** Kampfprotokoll-Archiv, neueste zuerst, max. 200 Einträge. */
  combatLog: LogEntry[];
  /** Einstellungen (Lautstärken 0…1). */
  settings: Settings;
}

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
}

export const defaultSettings = (): Settings => ({ musicVolume: 1, sfxVolume: 1 });

export const emptySave = (): SaveData => ({
  version: SAVE_VERSION,
  incarnations: 0,
  killBonus: 0,
  achievements: [],
  defeatedEnemyTypes: [],
  combatLog: [],
  settings: defaultSettings(),
});

/** Minimal-Schnittstelle von localStorage – austauschbar für Tests. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memoryStore = (): KeyValueStore => {
  const m = new Map<string, string>();
  return {
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
};

const defaultStore = (): KeyValueStore => {
  try {
    const probe = '__phase6_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return memoryStore();
  }
};

let store: KeyValueStore | null = null;
const getStore = (): KeyValueStore => (store ??= defaultStore());

/** Für Tests: eigenen Speicher setzen. */
export const setStore = (s: KeyValueStore | null): void => {
  store = s;
};

// --- Bereinigung -------------------------------------------------------------

const toCount = (v: unknown): number => {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

const toIdList = (v: unknown): string[] =>
  Array.isArray(v)
    ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length <= MAX_ID_LENGTH))].slice(0, MAX_IDS)
    : [];

const MAX_ID_LENGTH = 64;
const MAX_IDS = 500;
const MAX_LOG_MESSAGE = 500;
const MAX_TIMESTAMP = 40;

/** Die einzigen HTML-Bausteine, die das Spiel selbst in Protokollzeilen schreibt. */
const ALLOWED_LOG_TAG = /^<(?:b|\/b|br|b class="[a-z0-9 -]{1,40}")>/;

/**
 * Protokollzeilen werden als HTML angezeigt (fett gesetzte Namen und Zahlen). Was aus dem
 * Speicher kommt, ist aber nicht vertrauenswürdig – jede andere Seite unter derselben
 * Adresse kann dort hineinschreiben. Darum bleibt nur <b>, </b>, <b class="…"> und <br>
 * als Markup stehen; alles andere wird zu harmlosem Text.
 */
export const sanitizeLogHtml = (html: string): string => {
  let out = '';
  for (let i = 0; i < html.length; i++) {
    const ch = html[i];
    if (ch === '<') {
      const tag = ALLOWED_LOG_TAG.exec(html.slice(i, i + 64));
      if (tag) {
        out += tag[0];
        i += tag[0].length - 1;
      } else {
        out += '&lt;';
      }
    } else if (ch === '>') {
      out += '&gt;';
    } else {
      out += ch;
    }
  }
  return out;
};

const LOG_TYPES: LogEntry['type'][] = ['player', 'enemy', 'system', 'success', 'danger', 'loot'];
const toLog = (v: unknown): LogEntry[] =>
  Array.isArray(v)
    ? v
        .filter(
          (e): e is LogEntry =>
            !!e &&
            typeof e === 'object' &&
            typeof (e as LogEntry).message === 'string' &&
            typeof (e as LogEntry).timestamp === 'string' &&
            LOG_TYPES.includes((e as LogEntry).type)
        )
        .slice(0, MAX_COMBAT_LOG)
        .map((e) => ({
          timestamp: e.timestamp.slice(0, MAX_TIMESTAMP),
          message: sanitizeLogHtml(e.message.slice(0, MAX_LOG_MESSAGE)),
          type: e.type,
        }))
    : [];

const toVolume = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;

const toSettings = (v: unknown): Settings => {
  const r = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const d = defaultSettings();
  return { musicVolume: toVolume(r.musicVolume, d.musicVolume), sfxVolume: toVolume(r.sfxVolume, d.sfxVolume) };
};

export const sanitizeSave = (raw: unknown): SaveData => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    version: SAVE_VERSION,
    incarnations: toCount(r.incarnations),
    killBonus: toCount(r.killBonus),
    achievements: toIdList(r.achievements),
    defeatedEnemyTypes: toIdList(r.defeatedEnemyTypes),
    combatLog: toLog(r.combatLog),
    settings: toSettings(r.settings),
  };
};

const parseJson = (text: string | null): unknown => {
  if (text == null) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

// --- Laden, Migration, Speichern ---------------------------------------------

/** Übernimmt Spielstände aus der Zeit vor dem versionierten Speicher. */
const migrateLegacy = (s: KeyValueStore): SaveData | null => {
  const values = Object.fromEntries(
    Object.entries(LEGACY_KEYS).map(([field, key]) => [field, s.getItem(key)])
  ) as Record<keyof typeof LEGACY_KEYS, string | null>;
  if (Object.values(values).every((v) => v == null)) return null;
  return sanitizeSave({
    incarnations: values.incarnations,
    killBonus: values.killBonus,
    achievements: parseJson(values.achievements),
    defeatedEnemyTypes: parseJson(values.defeatedEnemyTypes),
    combatLog: parseJson(values.combatLog),
  });
};

export const loadSave = (): SaveData => {
  const s = getStore();
  const current = parseJson(s.getItem(SAVE_KEY));
  if (current !== undefined) return sanitizeSave(current);

  const migrated = migrateLegacy(s);
  if (migrated) {
    writeSave(migrated);
    Object.values(LEGACY_KEYS).forEach((k) => s.removeItem(k));
    return migrated;
  }
  return emptySave();
};

export const writeSave = (data: SaveData): void => {
  try {
    getStore().setItem(SAVE_KEY, JSON.stringify(sanitizeSave(data)));
  } catch (e) {
    console.error('[Phase Six] Spielstand konnte nicht gespeichert werden:', e);
  }
};

/** Liest, ändert und schreibt den Spielstand in einem Schritt. */
export const updateSave = (change: (s: SaveData) => SaveData): SaveData => {
  const next = sanitizeSave(change(loadSave()));
  writeSave(next);
  return next;
};

// --- Bequeme Einzeloperationen ------------------------------------------------

export const appendCombatLog = (entry: LogEntry): void =>
  void updateSave((s) => ({ ...s, combatLog: [entry, ...s.combatLog].slice(0, MAX_COMBAT_LOG) }));

export const unlockAchievementIds = (ids: string[]): void =>
  void updateSave((s) => ({ ...s, achievements: [...s.achievements, ...ids] }));

/** Merkt einen besiegten Gegnertyp und gibt die Anzahl verschiedener Typen zurück. */
export const recordDefeatedEnemyType = (id: string): number =>
  updateSave((s) => ({ ...s, defeatedEnemyTypes: [...s.defeatedEnemyTypes, id] })).defeatedEnemyTypes.length;

/** Tod: neue Inkarnation, LP-Bonus = Kills dieses Laufs (ersetzt den alten Bonus). */
export const recordDeath = (killsThisRun: number): void =>
  void updateSave((s) => ({ ...s, incarnations: s.incarnations + 1, killBonus: killsThisRun }));

export const saveSettings = (settings: Settings): void => void updateSave((s) => ({ ...s, settings }));
