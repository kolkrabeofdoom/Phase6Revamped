import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  beginEnemyTurn,
  canPerform,
  continueEnemyTurn,
  createCombat,
  endTurn,
  playerAction,
  resolveIntro,
  resolveReaction,
  startPlayerTurn,
  type CombatState,
} from '../src/rules/combatEngine';
import { createCombatEnemy, makeElite } from '../src/rules/combat';
import { getEnemyPool } from '../src/data/gameData';
import { resetRandomSource, setSeed } from '../src/utils/random';
import { player, queueRandom } from './helpers';
import { logsOf, rotatingPolicy, runCombat } from './combatDriver';
import { sanitizeLogHtml } from '../src/systems/storage';

afterEach(() => resetRandomSource());

const template = (id: string) => getEnemyPool().find((e) => e.id === id)!;

/** Kampfzustand direkt im Spielerzug (ohne Stresstest). */
const inPlayerTurn = (id: string, overrides: Partial<CombatState> = {}): CombatState => {
  const p = player();
  return {
    player: { ...p, hpAtCombatStart: p.hp },
    enemy: createCombatEnemy(template(id), p),
    phase: 'player',
    aimBonus: 0,
    pending: null,
    enemyTurnSource: 'actions',
    enemyActionIndex: 0,
    ...overrides,
  };
};

describe('Kampfbeginn', () => {
  it('Begegnung startet mit Einleitung, nach 800 ms folgt der Stresstest', () => {
    const step = createCombat(player(), template('leiche'));
    expect(step.state.phase).toBe('intro');
    expect(step.next).toEqual({ step: 'intro', delay: 800 });
    expect(logsOf(step.events)[0]).toContain('erscheint!');
    expect(canPerform(step.state, 'attack')).toBe(false);
  });

  it('jeder Kampf beginnt mit vollen Aktionen – auch nach einem Kampf, der mit 0 Aktionen endete', () => {
    const s = createCombat(player({ aktionen: 0, hasReacted: true }), template('leiche')).state;
    expect(s.player.aktionen).toBe(3);
    expect(s.player.hasReacted).toBeUndefined();
    expect(createCombat(player({ aktionen: 1, maxAktionen: 4 }), template('leiche')).state.player.aktionen).toBe(4);
  });

  it('Stresstest: Logik + Willenskraft (7 Würfel) gegen 5', () => {
    queueRandom(1, 1, 1, 1, 1, 1, 4); // alle gescheitert → Misserfolgs-Stress (Leichnam 1/2)
    const s = resolveIntro(createCombat(player(), template('leiche')).state);
    expect(s.state.phase).toBe('player');
    expect(s.state.player.stress).toBe(2);
    queueRandom(5, 1, 1, 1, 1, 1, 1);
    expect(resolveIntro(createCombat(player(), template('leiche')).state).state.player.stress).toBe(1);
  });

  it('wer von Grauen erfasst ist, macht keinen Stresstest mehr', () => {
    queueRandom();
    const s = resolveIntro(createCombat(player({ vonGrauenErfasst: true, stress: 10 }), template('leiche')).state);
    expect(s.events).toEqual([]);
  });
});

describe('Spielerzug', () => {
  it('Zielen gibt +2 Würfel für den nächsten Angriff und beendet den Zug nie automatisch', () => {
    let s = inPlayerTurn('leiche', { player: { ...player(), aktionen: 1 } });
    const aimed = playerAction(s, 'aim');
    expect(aimed.state.aimBonus).toBe(2);
    expect(aimed.state.player.aktionen).toBe(0);
    expect(aimed.next).toBeUndefined();
    expect(aimed.state.phase).toBe('player');
    expect(canPerform(aimed.state, 'endTurn')).toBe(true);
    s = inPlayerTurn('leiche');
    expect(canPerform(playerAction(s, 'aim').state, 'mighty')).toBe(false);
  });

  it('mit der letzten Aktion beginnt nach 500 ms der Gegnerzug', () => {
    queueRandom(1, 1, 1, 1, 1, 1, 1);
    const s = playerAction(inPlayerTurn('leiche', { player: { ...player(), aktionen: 1 } }), 'attack');
    expect(s.state.phase).toBe('enemy');
    expect(s.next).toEqual({ step: 'enemyTurn', delay: 500 });
  });

  it('Overkill-Erfolg nur bei „Gewaltig“ mit mehr Schaden als Rest-LP', () => {
    queueRandom(6, 6, 1, 6, 6, 1, 6, 6, 1, 6, 6, 1, 6, 6, 1, 6, 6, 1, 6, 6, 1, 6, 6, 1, 6, 6, 1, 6, 6, 1, 0.9, 0.9);
    const s = playerAction(inPlayerTurn('kriecher'), 'mighty');
    expect(s.events).toContainEqual({ type: 'achievement', id: 'overkill' });
    expect(s.state.phase).toBe('won');
  });

  it('Blendgranate unterbricht ein Ritual und betäubt; der Gegner setzt eine Runde aus', () => {
    const base = inPlayerTurn('kultist');
    const s = playerAction(
      { ...base, enemy: { ...base.enemy, isChanneling: true }, player: { ...base.player, consumable: { id: 'stun_grenade', name: 'Blendgranate', svg: '' } } },
      'item'
    );
    expect(s.events).toContainEqual({ type: 'achievement', id: 'ritual_breaker' });
    expect(s.state.enemy).toMatchObject({ isStunned: true, isChanneling: false });
    queueRandom();
    const enemyTurn = beginEnemyTurn({ ...s.state, phase: 'enemy' });
    expect(logsOf(enemyTurn.events)).toEqual(['<b>Kultisten-Zelot</b> ist betäubt!']);
    expect(enemyTurn.next).toEqual({ step: 'startPlayerTurn', delay: 1000 });
  });

  it('Entwaffnen schwächt nur den nächsten gegnerischen Angriff', () => {
    const base = inPlayerTurn('vampir');
    const s: CombatState = { ...base, phase: 'enemy', enemy: { ...base.enemy, isDisarmed: true } };
    queueRandom(1, 1, 1, 1); // Aktion 1: nur Skill (4 Würfel), alles daneben
    const a1 = beginEnemyTurn(s);
    expect(a1.state.enemy.isDisarmed).toBe(false);
    queueRandom(1, 1, 1, 1, 1); // Aktion 2: Skill + Waffe (5 Würfel)
    const a2 = continueEnemyTurn(a1.state);
    expect(logsOf(a2.events)[0]).toBe('<b>Vampir-Adel</b> Aktion 2/2');
  });
});

describe('Gegnerzug & Reaktion', () => {
  it('Kultist: kanalisierte Attacke verlangt eine Reaktion – auch bei 0 Treffern', () => {
    const base = inPlayerTurn('kultist');
    queueRandom(1, 1, 1, 1, 1, 1);
    const s = beginEnemyTurn({ ...base, phase: 'enemy', enemy: { ...base.enemy, isChanneling: true } });
    expect(s.state.phase).toBe('reaction');
    expect(s.state.pending).toEqual({ normalHits: 0, criticalHits: 0, wunden: 2 });
  });

  it('verschanzt kann man nicht ausweichen – der Treffer wird eingesteckt', () => {
    const base = inPlayerTurn('leiche');
    queueRandom();
    const s = resolveReaction(
      { ...base, phase: 'reaction', player: { ...base.player, isBraced: true }, pending: { normalHits: 3, criticalHits: 0, wunden: 1 } },
      true
    );
    expect(s.state.player.hasReacted).toBeFalsy();
    expect(s.state.player.hp).toBe(10); // 3 Treffer − Schutz 6 (verdoppelt)
  });

  it('Ausweichen kostet im nächsten Zug eine Aktion – auch wenn es misslingt', () => {
    const base = inPlayerTurn('leiche');
    queueRandom(1, 1, 1, 1, 0.99);
    const s = resolveReaction({ ...base, phase: 'reaction', pending: { normalHits: 4, criticalHits: 0, wunden: 1 } }, true);
    expect(logsOf(s.events)).toContain('Ausweichen fehlgeschlagen!');
    expect(s.state.player.hp).toBe(9);
    const turn = startPlayerTurn(continueEnemyTurn(s.state).state);
    expect(turn.state.player.aktionen).toBe(2);
  });

  it('erfolgreiches Ausweichen löst einen Gegenangriff aus', () => {
    const base = inPlayerTurn('gespenst');
    queueRandom(6, 1, 1, 1, 1, /* Gegenangriff: 5 Würfel */ 6, 6, 1, 1, 1, 1, 1);
    const s = resolveReaction({ ...base, phase: 'reaction', pending: { normalHits: 1, criticalHits: 0, wunden: 1 } }, true);
    expect(s.events).toContainEqual({ type: 'achievement', id: 'exorcist' });
    expect(s.state.enemy.hp).toBe(9);
    expect(s.next).toEqual({ step: 'continueEnemyTurn', delay: 2000 });
  });

  it('Vampir-Adel heilt sich bei Schaden; Phasen-Kriecher ignoriert Rüstung und lässt bluten', () => {
    const v = inPlayerTurn('vampir');
    queueRandom();
    const sv = resolveReaction({ ...v, phase: 'reaction', enemy: { ...v.enemy, hp: 5 }, pending: { normalHits: 0, criticalHits: 1, wunden: 1 } }, false);
    expect(sv.state.enemy.hp).toBe(6);
    expect(sv.state.player.blutend).toBe(1);

    const k = inPlayerTurn('kriecher');
    queueRandom();
    const sk = resolveReaction({ ...k, phase: 'reaction', pending: { normalHits: 2, criticalHits: 0, wunden: 1 } }, false);
    expect(sk.state.player.hp).toBe(8);
    expect(sk.state.player.blutend).toBe(2);
  });

  it('Verbluten zu Zugbeginn beendet den Kampf', () => {
    const base = inPlayerTurn('leiche');
    const s = startPlayerTurn({ ...base, phase: 'enemy', player: { ...base.player, hp: 1, blutend: 1, geschockt: 2 } });
    expect(s.state.phase).toBe('lost');
    expect(s.state.player.geschockt).toBe(2);
    expect(s.next).toEqual({ step: 'end', result: 'lose', delay: 2000 });
  });

  it('nach Kampfende nimmt die Engine keine Eingaben mehr an', () => {
    const base = inPlayerTurn('leiche', { phase: 'won' });
    expect(playerAction(base, 'attack').events).toEqual([]);
    expect(endTurn(base).events).toEqual([]);
    expect(startPlayerTurn(base).events).toEqual([]);
  });
});

describe('Komplette Kämpfe', () => {
  it('jeder Gegnertyp (normal + Elite) wird ohne Hänger zu Ende gespielt', () => {
    for (const t of getEnemyPool()) {
      for (const elite of [false, true]) {
        for (let seed = 1; seed <= 40; seed++) {
          setSeed(seed);
          const run = runCombat(player({ consumable: null }), elite ? makeElite(t) : t);
          expect(run.result).not.toBe('timeout');
          expect(run.state.phase).toBe(run.result === 'win' ? 'won' : 'lost');
        }
      }
    }
  });

  it('Golden Master: 600 komplette Kämpfe sind unverändert', async () => {
    const pool = getEnemyPool();
    const sums: Record<string, string> = {};
    for (let seed = 1; seed <= 600; seed++) {
      setSeed(seed);
      const t = pool[(seed - 1) % pool.length];
      const enemy = Math.floor((seed - 1) / 6) % 2 === 1 ? makeElite(t) : t;
      const p = player({
        stress: seed % 4 === 1 ? 8 : 0,
        consumable: seed % 2 ? null : seed % 4 === 0
          ? { id: 'stun_grenade', name: 'Blendgranate', svg: '' }
          : { id: 'adrenaline', name: 'Adrenalinspritze', svg: '' },
      });
      const run = runCombat(p, enemy, rotatingPolicy);
      // Jede Protokollzeile übersteht die Speicher-Bereinigung unverändert (Archiv = Anzeige im Kampf)
      for (const line of logsOf(run.events)) expect(sanitizeLogHtml(line)).toBe(line);
      const text = [run.result, ...run.steps, ...run.events.map((e) => JSON.stringify(e)), JSON.stringify(run.state)].join('\n');
      sums[seed] = `${run.result} ${createHash('sha256').update(text).digest('hex').slice(0, 16)}`;
    }
    await expect(JSON.stringify(sums, null, 1)).toMatchFileSnapshot('./__golden__/combats.json');
  });
});
