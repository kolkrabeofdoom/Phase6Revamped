import { afterEach, describe, expect, it } from 'vitest';
import {
  applyDamageToHp,
  applyStress,
  applyVictoryRecovery,
  calculateDamage,
  CONSUMABLE_POOL,
  createCombatEnemy,
  getActionsAtTurnStart,
  getAttackDice,
  getAusweichenWert,
  getChannelAttack,
  getCounterAttackDice,
  getDisarmDice,
  getDodgeTarget,
  getEffectiveProtection,
  getEnemyAttack,
  getMightyAttackDice,
  getPlayerWunden,
  isDisarmSuccessful,
  makeElite,
  resolveTrap,
  rollEliteLoot,
  rollWeaponLoot,
  tickStatusAtTurnStart,
} from '../src/rules/combat';
import { getEnemyPool } from '../src/data/gameData';
import { resetRandomSource } from '../src/utils/random';
import { player, queueRandom } from './helpers';

afterEach(() => resetRandomSource());

const enemy = (id: string) => createCombatEnemy(getEnemyPool().find((e) => e.id === id)!, player());

describe('Abgeleitete Werte', () => {
  it('Ausweichen = (Schnelligkeit + Geschick) / 2, aufgerundet', () => {
    expect(getAusweichenWert({ schnelligkeit: 4, geschick: 4 })).toBe(4);
    expect(getAusweichenWert({ schnelligkeit: 4, geschick: 5 })).toBe(5);
  });

  it('Schutz: Korrosion −1, Verschanzen verdoppelt (nach Korrosion)', () => {
    expect(getEffectiveProtection(player({ schutz: 3 }))).toBe(3);
    expect(getEffectiveProtection(player({ schutz: 3, korrodiert: 2 }))).toBe(2);
    expect(getEffectiveProtection(player({ schutz: 3, isBraced: true }))).toBe(6);
    expect(getEffectiveProtection(player({ schutz: 3, korrodiert: 1, isBraced: true }))).toBe(4);
    expect(getEffectiveProtection(enemy('kultist'))).toBe(2);
  });

  it('Angriffswürfel: Skill + Schadenspotential + Zielen − Schock', () => {
    const p = player(); // Skill 5, Kampfmesser SP 2
    expect(getAttackDice(p, 0)).toBe(7);
    expect(getAttackDice(p, 2)).toBe(9);
    expect(getAttackDice(player({ geschockt: 2 }), 2)).toBe(7);
    expect(getMightyAttackDice(p)).toBe(10);
    expect(getDisarmDice(p, 0)).toBe(5);
    expect(getCounterAttackDice(p)).toBe(5); // ceil(5/2) + 2
  });

  it('Wunden pro Treffer: Waffe + Bonus', () => {
    expect(getPlayerWunden(player({ bonusWunden: 1 }))).toBe(2);
  });
});

describe('Schaden', () => {
  it('kritische Treffer ignorieren Schutz, normale werden reduziert', () => {
    expect(calculateDamage(3, 0, 1, 2)).toBe(1);
    expect(calculateDamage(1, 2, 1, 3)).toBe(2);
    expect(calculateDamage(4, 1, 2, 1)).toBe(8);
  });

  it('Boost-LP werden zuerst verbraucht, LP fallen nicht unter 0', () => {
    expect(applyDamageToHp(10, 5, 3)).toEqual({ hp: 10, boostHp: 2 });
    expect(applyDamageToHp(10, 5, 7)).toEqual({ hp: 8, boostHp: 0 });
    expect(applyDamageToHp(2, 0, 9)).toEqual({ hp: 0, boostHp: 0 });
  });

  it('Ausweichziel = 5 + Treffer; Entwaffnen braucht mehr Treffer als Schutz', () => {
    expect(getDodgeTarget(2, 1)).toBe(8);
    expect(isDisarmSuccessful(1, 1, 2)).toBe(false);
    expect(isDisarmSuccessful(2, 1, 2)).toBe(true);
  });
});

describe('Gegner', () => {
  it('Vampir-Adel hat die maximalen LP des Spielers', () => {
    const v = createCombatEnemy(getEnemyPool().find((e) => e.id === 'vampir')!, player({ maxHp: 17 }));
    expect([v.hp, v.maxHp]).toEqual([17, 17]);
  });

  it('entwaffnete Gegner würfeln nur ihren Skill und machen 1 Wunde', () => {
    const k = enemy('kultist');
    expect(getEnemyAttack(k)).toEqual({ dice: 5, wunden: 1 });
    expect(getEnemyAttack({ ...k, isDisarmed: true })).toEqual({ dice: 4, wunden: 1 });
  });

  it('kanalisierte Attacke: 6 Würfel, Waffenwunden + 1', () => {
    expect(getChannelAttack(enemy('kultist'))).toEqual({ dice: 6, wunden: 2 });
  });

  it('Elite: LP ×1,5 aufgerundet, +1 Skill, +1 Wunde, Stress +1/+1', () => {
    const base = getEnemyPool().find((e) => e.id === 'kriecher')!;
    const e = makeElite(base);
    expect(e).toMatchObject({ name: 'Elite Phasen-Kriecher', hp: 9, maxHp: 9, skill: 6, isElite: true, stressValue: '2/4' });
    expect(e.waffe.wunden).toBe(2);
    expect(base.waffe.wunden).toBe(1); // Vorlage bleibt unverändert
  });
});

describe('Stress & Eigenarten', () => {
  it('Stress wird auf das Maximum gedeckelt', () => {
    queueRandom(0.5);
    const r = applyStress(player({ stress: 8 }), 5);
    expect(r.player.stress).toBe(10);
    expect(r.brokeDown).toBe(true);
  });

  it('unter dem Maximum: keine Eigenart', () => {
    queueRandom();
    const r = applyStress(player({ stress: 2 }), 3);
    expect(r).toMatchObject({ brokeDown: false, eigenart: null });
    expect(r.player.stress).toBe(5);
  });

  it('Paranoia: +2 Ausweichen (über Schnelligkeit/Geschick), −1 Nahkampf', () => {
    queueRandom(0.0);
    const p = applyStress(player({ stress: 9 }), 1).player;
    expect(p.eigenart?.name).toBe('Paranoia');
    expect(getAusweichenWert(p)).toBe(6);
    expect(p.nahkampfSkill).toBe(4);
  });

  it('Jähzorn: +1 Wunde, −1 Schutz', () => {
    queueRandom(0.4);
    const p = applyStress(player({ stress: 9 }), 1).player;
    expect(p.eigenart?.name).toBe('Jähzorn');
    expect([p.bonusWunden, p.schutz]).toEqual([1, 2]);
  });

  it('Rastlosigkeit: +1 max. Aktion und genau −2 LP (Regressionstest)', () => {
    queueRandom(0.9);
    const p = applyStress(player({ stress: 9, hp: 10, maxHp: 10 }), 1).player;
    expect(p.eigenart?.name).toBe('Rastlosigkeit');
    expect([p.maxAktionen, p.maxHp, p.hp]).toEqual([4, 8, 8]);
    queueRandom(0.9);
    const hurt = applyStress(player({ stress: 9, hp: 5, maxHp: 10 }), 1).player;
    expect([hurt.maxHp, hurt.hp]).toEqual([8, 5]);
  });

  it('wer schon von Grauen erfasst ist, bekommt keinen Stress mehr', () => {
    queueRandom();
    const p = player({ stress: 10, vonGrauenErfasst: true });
    expect(applyStress(p, 3).player).toBe(p);
  });
});

describe('Statuseffekte & Zugbeginn', () => {
  it('Blutung kostet 1 LP (zuerst Boost), Schock und Korrosion laufen ab', () => {
    expect(tickStatusAtTurnStart(player({ hp: 8, blutend: 2, geschockt: 1, korrodiert: 3 }))).toMatchObject({
      hp: 7, boostHp: 0, blutend: 1, geschockt: 0, korrodiert: 2, bled: true,
    });
    expect(tickStatusAtTurnStart(player({ hp: 8, boostHp: 2, blutend: 1 }))).toMatchObject({ hp: 8, boostHp: 1 });
  });

  it('wer im Gegnerzug ausgewichen ist, hat eine Aktion weniger', () => {
    expect(getActionsAtTurnStart(player())).toBe(3);
    expect(getActionsAtTurnStart(player({ hasReacted: true }))).toBe(2);
  });
});

describe('Kampfende & Beute', () => {
  it('Sieg heilt die Hälfte der fehlenden LP (aufgerundet) und entfernt Status', () => {
    const r = applyVictoryRecovery(player({ hp: 3, maxHp: 10, blutend: 2, boostHp: 4, isBraced: true }));
    expect(r.healed).toBe(4);
    expect(r.player).toMatchObject({ hp: 7, boostHp: 0, blutend: 0, geschockt: 0, korrodiert: 0, isBraced: false });
  });

  it('Elite-Beute nur bei Elite-Gegnern und freiem Item-Platz (75 %)', () => {
    const elite = { ...enemy('leiche'), isElite: true };
    queueRandom();
    expect(rollEliteLoot(enemy('leiche'), player())).toBeNull();
    expect(rollEliteLoot(elite, player({ consumable: CONSUMABLE_POOL[0] }))).toBeNull();
    queueRandom(0.74, 0.6);
    expect(rollEliteLoot(elite, player())?.id).toBe('stun_grenade');
    queueRandom(0.75);
    expect(rollEliteLoot(elite, player())).toBeNull();
  });

  it('Waffenbeute (25 %) ist nie die bereits getragene Waffe', () => {
    queueRandom(0.24, 0.0, 0.0, 0.3);
    expect(rollWeaponLoot(player({ waffe: { name: 'Machete', schadenspotential: 3, wunden: 1 } }))?.name).toBe('Feuerwehraxt');
    queueRandom(0.25);
    expect(rollWeaponLoot(player())).toBeNull();
  });
});

describe('Fallen', () => {
  it('Ausweichen-Probe gegen 10, sonst ¼ der max. LP (aufgerundet) Schaden', () => {
    queueRandom(6, 4, 1, 1, 1); // Ausweichen = 4 Würfel: 6+4, 1, 1, 1
    expect(resolveTrap(player())).toMatchObject({ success: true, damage: 0 });
    queueRandom(5, 5, 5, 5);
    expect(resolveTrap(player({ maxHp: 13 }))).toMatchObject({ success: false, damage: 4 });
  });
});
