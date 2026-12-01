/**
 * Kampf- und Charakterregeln von Phase Six: NEXUS.
 *
 * Reine Funktionen: Sie verändern keine Eingaben und erzeugen keine
 * Seiteneffekte außer Aufrufen der zentralen Zufallsquelle. Die Reihenfolge
 * dieser Aufrufe ist Teil des Verhaltens und darf nicht verändert werden.
 */
import type { Consumable, Eigenart, Enemy, EnemyTemplate, Player, Weapon } from '../types/game';
import { random, randomInt } from '../utils/random';
import { rollCheck, type CheckRoll } from './dice';

// ---------------------------------------------------------------------------
// Konstanten
// ---------------------------------------------------------------------------

export const AIM_BONUS_DICE = 2;
export const MIGHTY_BONUS_DICE = 3;
export const DISARM_DICE_MALUS = 2;
export const DODGE_BASE_TARGET = 5;
export const STRESS_TEST_TARGET = 5;
export const CHANNEL_START_CHANCE = 0.4;
export const CHANNEL_DEFAULT_DICE = 6;
export const DISARMED_ENEMY_WUNDEN = 1;
export const ADRENALINE_BOOST_HP = 5;
export const ELITE_LOOT_CHANCE = 0.75;
export const WEAPON_LOOT_CHANCE = 0.25;
export const TRAP_DODGE_TARGET = 10;

// ---------------------------------------------------------------------------
// Abgeleitete Werte
// ---------------------------------------------------------------------------

/** Ausweichen = (Schnelligkeit + Geschick) / 2, aufgerundet. */
export const getAusweichenWert = (p: Pick<Player, 'schnelligkeit' | 'geschick'>): number =>
  Math.ceil((p.schnelligkeit + p.geschick) / 2);

/** Effektiver Schutz: Korrosion −1 (nur Spieler), Verschanzen verdoppelt. */
export const getEffectiveProtection = (c: Player | Enemy): number => {
  const isPlayer = 'korrodiert' in c;
  const armorDebuff = isPlayer && (c as Player).korrodiert > 0 ? 1 : 0;
  const baseProtection = c.schutz - armorDebuff;
  return 'isBraced' in c && (c as Player).isBraced ? baseProtection * 2 : baseProtection;
};

const shockMalus = (p: Player): number => (p.geschockt > 0 ? p.geschockt : 0);

/** Würfel für Angriff (inkl. Zielen-Bonus). */
export const getAttackDice = (p: Player, aimBonus: number): number =>
  p.nahkampfSkill + p.waffe.schadenspotential + aimBonus - shockMalus(p);

/** Würfel für „Gewaltig“ (Zielen-Bonus nicht kombinierbar). */
export const getMightyAttackDice = (p: Player): number =>
  p.nahkampfSkill + p.waffe.schadenspotential + MIGHTY_BONUS_DICE - shockMalus(p);

/** Würfel für Entwaffnen. */
export const getDisarmDice = (p: Player, aimBonus: number): number =>
  p.nahkampfSkill - DISARM_DICE_MALUS + p.waffe.schadenspotential + aimBonus - shockMalus(p);

/** Würfel für den Gegenangriff nach erfolgreichem Ausweichen. */
export const getCounterAttackDice = (p: Player): number =>
  Math.ceil(p.nahkampfSkill / 2) + p.waffe.schadenspotential;

/** Wunden pro Treffer des Spielers (Waffe + Bonus, z. B. Jähzorn). */
export const getPlayerWunden = (p: Player): number => p.waffe.wunden + p.bonusWunden;

/** Zielwert fürs Ausweichen: 5 + Anzahl gegnerischer Treffer. */
export const getDodgeTarget = (normalHits: number, criticalHits: number): number =>
  DODGE_BASE_TARGET + (normalHits + criticalHits);

/** Entwaffnen gelingt, wenn die Treffer den Schutz des Gegners übersteigen. */
export const isDisarmSuccessful = (normalHits: number, criticalHits: number, enemySchutz: number): boolean =>
  normalHits + criticalHits > enemySchutz;

/**
 * Schaden: Kritische Treffer ignorieren Schutz, normale Treffer werden
 * um den Schutz reduziert. Jeder Treffer verursacht `wunden` Schaden.
 */
export const calculateDamage = (
  normalHits: number,
  criticalHits: number,
  wunden: number,
  protection: number
): number => {
  let total = criticalHits * wunden;
  total += Math.max(0, normalHits - protection) * wunden;
  return total;
};

/** Schaden trifft zuerst temporäre (Boost-)Lebenspunkte, dann echte LP (min. 0). */
export const applyDamageToHp = (
  hp: number,
  boostHp: number,
  damage: number
): { hp: number; boostHp: number } => {
  let remaining = damage;
  let boost = boostHp;
  if (boost > 0) {
    const toBoost = Math.min(remaining, boost);
    boost -= toBoost;
    remaining -= toBoost;
  }
  return { hp: Math.max(0, hp - remaining), boostHp: boost };
};

// ---------------------------------------------------------------------------
// Gegner
// ---------------------------------------------------------------------------

/** Kampfwerte eines Gegners zu Kampfbeginn (Vampir-Adel: LP = max. LP des Spielers). */
export const createCombatEnemy = (template: EnemyTemplate, player: Player): Enemy => {
  let hp = template.hp;
  let maxHp = template.maxHp;
  if (template.name === 'Vampir-Adel') {
    hp = player.maxHp;
    maxHp = player.maxHp;
  }
  return {
    ...template,
    hp,
    maxHp,
    isElite: template.isElite || false,
    isDisarmed: false,
    isStunned: false,
    isChanneling: false,
  };
};

/** Angriff eines Gegners: Würfel und Wunden (entwaffnet → nur Skill, 1 Wunde). */
export const getEnemyAttack = (e: Enemy): { dice: number; wunden: number } =>
  e.isDisarmed
    ? { dice: e.skill, wunden: DISARMED_ENEMY_WUNDEN }
    : { dice: e.skill + e.waffe.schadenspotential, wunden: e.waffe.wunden };

/** Kanalisierte Attacke: eigene Würfelzahl, +1 Wunde. */
export const getChannelAttack = (e: Enemy): { dice: number; wunden: number } => ({
  dice: e.ability?.power_attack_dice || CHANNEL_DEFAULT_DICE,
  wunden: e.waffe.wunden + 1,
});

/** Würfelt, ob ein Kultist ein Ritual beginnt (nur wenn er kanalisieren kann). */
export const rollChannelStart = (e: Enemy): boolean =>
  e.ability?.type === 'channel' && !e.isChanneling && random() < CHANNEL_START_CHANCE;

/** Würfelt das passive Ausweichen (Gespenst). */
export const rollPassiveDodge = (e: Enemy): boolean =>
  e.ability?.type === 'passive_dodge' && random() < (e.ability.chance || 0);

/** Würfelt, ob eine On-Hit-Fähigkeit auslöst (setzt voraus, dass das Ziel noch lebt). */
export const rollOnHit = (e: Enemy | EnemyTemplate): boolean =>
  e.ability?.type === 'on_hit' && random() < (e.ability.chance || 0);

/** Elite-Variante: ×1,5 LP (aufgerundet), +1 Skill, +1 Wunde, Stress +1/+1. */
export const makeElite = (template: EnemyTemplate): EnemyTemplate => {
  const monster: EnemyTemplate = JSON.parse(JSON.stringify(template));
  monster.name = `Elite ${monster.name}`;
  monster.hp = Math.ceil(monster.hp * 1.5);
  monster.maxHp = Math.ceil(monster.maxHp * 1.5);
  monster.skill += 1;
  monster.waffe.wunden += 1;
  monster.isElite = true;
  const [s, f] = monster.stressValue.split('/').map(Number);
  monster.stressValue = `${s + 1}/${f + 1}`;
  return monster;
};

// ---------------------------------------------------------------------------
// Stress & Eigenarten
// ---------------------------------------------------------------------------

export const EIGENARTEN: Eigenart[] = [
  { name: 'Paranoia', description: 'Du bist übervorsichtig. (+2 Ausweichen, -1 Nahkampfskill)' },
  { name: 'Jähzorn', description: 'Dein Zorn macht dich stark, aber unvorsichtig. (+1 Wunde bei allen Angriffen, -1 Schutz)' },
  { name: 'Rastlosigkeit', description: 'Du kannst nicht stillhalten. (+1 Max. Aktion, -2 Lebenspunkte)' },
];

/** Stresswert „Erfolg/Misserfolg“, z. B. "1/3". */
export const parseStressValue = (stressValue: string): { success: number; fail: number } => {
  const [success, fail] = stressValue.split('/').map(Number);
  return { success, fail };
};

/** Stresstest: Logik + Willenskraft Würfel gegen 5. */
export const rollStressTest = (p: Player): CheckRoll =>
  rollCheck(p.logik + p.willenskraft, STRESS_TEST_TARGET);

/** Wendet eine Eigenart auf die Werte an. */
export const applyEigenart = (p: Player, eigenart: Eigenart): Player => {
  const next = { ...p, eigenart };
  if (eigenart.name === 'Paranoia') {
    next.schnelligkeit += 2;
    next.geschick += 2;
    next.nahkampfSkill -= 1;
  } else if (eigenart.name === 'Jähzorn') {
    next.bonusWunden = 1;
    next.schutz -= 1;
  } else if (eigenart.name === 'Rastlosigkeit') {
    next.maxAktionen += 1;
    next.maxHp -= 2;
    next.hp = Math.min(next.hp, next.maxHp);
  }
  return next;
};

/**
 * Fügt Stress hinzu (gedeckelt). Erreicht der Stress das Maximum, wird der
 * Charakter „von Grauen erfasst“ und erhält eine zufällige Eigenart.
 * Ist er bereits erfasst, passiert nichts.
 */
export const applyStress = (
  p: Player,
  amount: number
): { player: Player; brokeDown: boolean; eigenart: Eigenart | null } => {
  if (p.vonGrauenErfasst) return { player: p, brokeDown: false, eigenart: null };
  let next: Player = { ...p, stress: Math.min(p.maxStress, p.stress + amount) };
  if (next.stress >= p.maxStress) {
    const eigenart = EIGENARTEN[randomInt(EIGENARTEN.length)];
    next = applyEigenart({ ...next, vonGrauenErfasst: true }, eigenart);
    return { player: next, brokeDown: true, eigenart };
  }
  return { player: next, brokeDown: false, eigenart: null };
};

// ---------------------------------------------------------------------------
// Statuseffekte
// ---------------------------------------------------------------------------

export type StatusType = 'blutend' | 'geschockt' | 'korrodiert';

/** Addiert einen Statuswert (Waffen-Status stapelt sich). */
export const addStatus = (
  s: { blutend: number; geschockt: number; korrodiert: number },
  type: StatusType,
  value: number
) => ({ ...s, [type]: s[type] + value });

/** Zugbeginn: Blutung kostet 1 LP (zuerst Boost), Schock/Korrosion laufen 1 Runde ab. */
export const tickStatusAtTurnStart = (p: Player) => {
  let { hp, boostHp, blutend, geschockt, korrodiert } = p;
  const bled = blutend > 0;
  if (bled) {
    if (boostHp > 0) boostHp -= 1;
    else hp = Math.max(0, hp - 1);
    blutend--;
  }
  const wasShocked = geschockt > 0;
  if (wasShocked) geschockt--;
  const wasCorroded = korrodiert > 0;
  if (wasCorroded) korrodiert--;
  return { hp, boostHp, blutend, geschockt, korrodiert, bled, wasShocked, wasCorroded };
};

/** Aktionen zu Zugbeginn: Maximum, −1 falls im Gegnerzug reagiert (ausgewichen) wurde. */
export const getActionsAtTurnStart = (p: Player): number => p.maxAktionen - (p.hasReacted ? 1 : 0);

// ---------------------------------------------------------------------------
// Beute & Kampfende
// ---------------------------------------------------------------------------

export const CONSUMABLE_POOL: Consumable[] = [
  {
    id: 'adrenaline',
    name: 'Adrenalinspritze',
    svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><g fill="#a78bfa"><rect x="6" y="10" width="4" height="5"/><rect x="5" y="8" width="6" height="2"/><rect x="7" y="7" width="2" height="1"/></g><rect x="7" y="1" width="2" height="6" fill="#7c3aed"/><rect x="6" y="2" width="1" height="1" fill="#c4b5fd"/><rect x="9" y="4" width="1" height="1" fill="#c4b5fd"/></svg>`,
  },
  {
    id: 'stun_grenade',
    name: 'Blendgranate',
    svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><rect x="5" y="4" width="6" height="9" fill="#facc15"/><rect x="6" y="2" width="4" height="2" fill="#a1a1aa"/><rect x="7" y="1" width="2" height="1" fill="#71717a"/><rect x="4" y="5" width="8" height="1" fill="#eab308"/><rect x="4" y="7" width="8" height="1" fill="#eab308"/><rect x="4" y="9" width="8" height="1" fill="#eab308"/><rect x="4" y="11" width="8" height="1" fill="#eab308"/></svg>`,
  },
];

export const WEAPON_LOOT_POOL: Weapon[] = [
  { name: 'Machete', schadenspotential: 3, wunden: 1 },
  { name: 'Feuerwehraxt', schadenspotential: 3, wunden: 1 },
  { name: 'Streitkolben', schadenspotential: 3, wunden: 1 },
  { name: 'Brechstange', schadenspotential: 1, wunden: 1 },
];

/** Elite-Gegner lassen (falls der Spieler nichts trägt) zu 75 % ein Item fallen. */
export const rollEliteLoot = (enemy: Enemy, p: Player): Consumable | null => {
  if (!enemy.isElite || p.consumable) return null;
  if (random() < ELITE_LOOT_CHANCE) {
    return CONSUMABLE_POOL[randomInt(CONSUMABLE_POOL.length)];
  }
  return null;
};

/** 25 % Chance auf eine neue Waffe (nie dieselbe, die man schon trägt). */
export const rollWeaponLoot = (p: Player): Weapon | null => {
  if (random() < WEAPON_LOOT_CHANCE) {
    let weapon: Weapon;
    do {
      weapon = WEAPON_LOOT_POOL[randomInt(WEAPON_LOOT_POOL.length)];
    } while (weapon.name === p.waffe.name);
    return weapon;
  }
  return null;
};

/** Nach einem Sieg: Hälfte der fehlenden LP (aufgerundet) zurück, Kampfstatus zurückgesetzt. */
export const applyVictoryRecovery = (p: Player): { player: Player; healed: number } => {
  const missingHp = p.maxHp - p.hp;
  const healed = Math.ceil(missingHp / 2);
  return {
    healed,
    player: {
      ...p,
      hp: Math.min(p.maxHp, p.hp + healed),
      boostHp: 0,
      blutend: 0,
      geschockt: 0,
      korrodiert: 0,
      isBraced: false,
    },
  };
};

// ---------------------------------------------------------------------------
// Fallen
// ---------------------------------------------------------------------------

/** Falle: Ausweichen-Probe gegen 10. Misslingt sie, kostet das ¼ der max. LP (aufgerundet). */
export const resolveTrap = (p: Player): CheckRoll & { damage: number } => {
  const check = rollCheck(getAusweichenWert(p), TRAP_DODGE_TARGET);
  return { ...check, damage: check.success ? 0 : Math.ceil(p.maxHp / 4) };
};
