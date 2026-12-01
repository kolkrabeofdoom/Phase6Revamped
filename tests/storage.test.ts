import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  appendCombatLog,
  LEGACY_KEYS,
  loadSave,
  MAX_COMBAT_LOG,
  recordDeath,
  recordDefeatedEnemyType,
  SAVE_KEY,
  setStore,
  unlockAchievementIds,
  saveSettings,
  sanitizeLogHtml,
  type KeyValueStore,
} from '../src/systems/storage';

let data: Map<string, string>;
const store: KeyValueStore = {
  getItem: (k) => (data.has(k) ? data.get(k)! : null),
  setItem: (k, v) => void data.set(k, v),
  removeItem: (k) => void data.delete(k),
};

beforeEach(() => {
  data = new Map();
  setStore(store);
});
afterEach(() => setStore(null));

const entry = (i: number) => ({ timestamp: `2026-12-01T00:00:${String(i).padStart(2, '0')}Z`, message: `m${i}`, type: 'system' as const });

describe('Spielstand', () => {
  it('ohne Daten: leerer Spielstand', () => {
    expect(loadSave()).toMatchObject({ version: 1, incarnations: 0, killBonus: 0, achievements: [], combatLog: [] });
  });

  it('übernimmt alte Spielstände und entfernt die alten Schlüssel', () => {
    data.set(LEGACY_KEYS.incarnations, '4');
    data.set(LEGACY_KEYS.killBonus, '7');
    data.set(LEGACY_KEYS.achievements, JSON.stringify(['reborn', 'level_2']));
    data.set(LEGACY_KEYS.defeatedEnemyTypes, JSON.stringify(['leiche', 'vampir']));
    data.set(LEGACY_KEYS.combatLog, JSON.stringify([entry(1)]));
    const s = loadSave();
    expect(s).toMatchObject({ incarnations: 4, killBonus: 7, achievements: ['reborn', 'level_2'], defeatedEnemyTypes: ['leiche', 'vampir'] });
    expect(s.combatLog).toHaveLength(1);
    for (const k of Object.values(LEGACY_KEYS)) expect(data.has(k)).toBe(false);
    expect(JSON.parse(data.get(SAVE_KEY)!).incarnations).toBe(4);
  });

  it('kaputte Daten führen nicht zum Absturz', () => {
    data.set(LEGACY_KEYS.incarnations, 'abc');
    data.set(LEGACY_KEYS.achievements, '{kaputt');
    expect(loadSave()).toMatchObject({ incarnations: 0, achievements: [] });
    data.set(SAVE_KEY, JSON.stringify({ incarnations: -3, killBonus: '5', achievements: ['a', 1, 'a'], combatLog: [{ foo: 1 }] }));
    expect(loadSave()).toMatchObject({ incarnations: 0, killBonus: 5, achievements: ['a'], combatLog: [] });
  });

  it('Tod: Inkarnation +1, LP-Bonus = Kills dieses Laufs (ersetzt den alten)', () => {
    recordDeath(5);
    recordDeath(2);
    expect(loadSave()).toMatchObject({ incarnations: 2, killBonus: 2 });
  });

  it('Gegnertypen und Erfolge werden ohne Doppelte gezählt', () => {
    expect(recordDefeatedEnemyType('leiche')).toBe(1);
    expect(recordDefeatedEnemyType('leiche')).toBe(1);
    expect(recordDefeatedEnemyType('vampir')).toBe(2);
    unlockAchievementIds(['reborn']);
    unlockAchievementIds(['reborn', 'overkill']);
    expect(loadSave().achievements).toEqual(['reborn', 'overkill']);
  });

  it('Kampfprotokoll: neueste zuerst, höchstens 200 Einträge', () => {
    for (let i = 0; i < MAX_COMBAT_LOG + 5; i++) appendCombatLog(entry(i % 60));
    const log = loadSave().combatLog;
    expect(log).toHaveLength(MAX_COMBAT_LOG);
    expect(log[0].message).toBe(`m${(MAX_COMBAT_LOG + 4) % 60}`);
  });

  it('Protokoll aus dem Speicher: nur das eigene Markup bleibt HTML', () => {
    // was das Spiel selbst schreibt, bleibt unverändert
    for (const ok of ['<b>Ghul</b> erscheint!', 'Du erleidest <b>3</b> Schaden.', 'A<br><br>B <b class="text-yellow-300">+2</b>']) {
      expect(sanitizeLogHtml(ok)).toBe(ok);
    }
    // alles andere wird zu Text
    expect(sanitizeLogHtml('<img src=x onerror=alert(1)>')).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(sanitizeLogHtml('<b onclick="x()">a</b>')).toBe('&lt;b onclick="x()"&gt;a</b>');
    expect(sanitizeLogHtml('<b class="x" style="y">')).toBe('&lt;b class="x" style="y"&gt;');
    expect(sanitizeLogHtml('<script>1</script>')).toBe('&lt;script&gt;1&lt;/script&gt;');
    expect(sanitizeLogHtml('<B>x</B><b >')).not.toContain('<');
    // zweimal bereinigen ändert nichts mehr
    const once = sanitizeLogHtml('<i>x</i> <b>y</b>');
    expect(sanitizeLogHtml(once)).toBe(once);

    data.set(SAVE_KEY, JSON.stringify({ combatLog: [{ timestamp: 't', type: 'system', message: '<svg onload=alert(1)><b>ok</b>' }] }));
    expect(loadSave().combatLog[0].message).toBe('&lt;svg onload=alert(1)&gt;<b>ok</b>');
  });

  it('übergroße Einträge werden gekappt', () => {
    data.set(SAVE_KEY, JSON.stringify({
      achievements: ['ok', 'x'.repeat(65)],
      combatLog: [{ timestamp: 'z'.repeat(100), type: 'system', message: 'a'.repeat(2000) }],
    }));
    const s = loadSave();
    expect(s.achievements).toEqual(['ok']);
    expect(s.combatLog[0].message).toHaveLength(500);
    expect(s.combatLog[0].timestamp).toHaveLength(40);
  });

  it('Einstellungen: Standard 100 %, werden gespeichert und auf 0…1 begrenzt', () => {
    expect(loadSave().settings).toEqual({ musicVolume: 1, sfxVolume: 1 });
    saveSettings({ musicVolume: 0.7, sfxVolume: 0.25 });
    expect(loadSave().settings).toEqual({ musicVolume: 0.7, sfxVolume: 0.25 });
    data.set(SAVE_KEY, JSON.stringify({ settings: { musicVolume: 7, sfxVolume: 'laut' } }));
    expect(loadSave().settings).toEqual({ musicVolume: 1, sfxVolume: 1 });
  });
});
