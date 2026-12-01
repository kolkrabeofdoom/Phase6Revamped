/**
 * Kampf-Engine von Phase Six: NEXUS – der komplette Kampfablauf als Zustandsmaschine.
 *
 * Jeder Schritt ist eine reine Funktion `(Zustand) → { state, events, next }`:
 * - `state`  – neuer Kampfzustand (Eingabe wird nie verändert)
 * - `events` – was passiert ist (Logs, Würfel, Sounds, Animationen, Erfolge),
 *              die Oberfläche spielt sie nur noch ab
 * - `next`   – welcher Schritt als Nächstes automatisch folgt und nach welcher
 *              Pause (Timing wie im Original); fehlt `next`, wartet der Kampf
 *              auf eine Eingabe des Spielers
 *
 * Ablauf:  intro → Stresstest → Spielerzug ⇄ Gegnerzug (→ Reaktion) → Sieg/Niederlage
 *
 * Die Reihenfolge der Zufallswürfe entspricht exakt der ursprünglichen
 * Implementierung und ist durch den Golden Master abgesichert.
 */
import type { Enemy, EnemyTemplate, LogEntry, Player } from '../types/game';
import { rollAttack, rollCheck, type DieRoll } from './dice';
import {
  ADRENALINE_BOOST_HP,
  AIM_BONUS_DICE,
  addStatus,
  applyDamageToHp,
  applyStress,
  calculateDamage,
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
  parseStressValue,
  rollChannelStart,
  rollEliteLoot,
  rollOnHit,
  rollPassiveDodge,
  rollWeaponLoot,
  STRESS_TEST_TARGET,
  tickStatusAtTurnStart,
} from './combat';

// ---------------------------------------------------------------------------
// Typen
// ---------------------------------------------------------------------------

export type CombatPhase = 'intro' | 'player' | 'enemy' | 'reaction' | 'won' | 'lost';

export interface PendingAttack {
  normalHits: number;
  criticalHits: number;
  wunden: number;
}

export interface CombatState {
  player: Player;
  enemy: Enemy;
  phase: CombatPhase;
  aimBonus: number;
  /** Gegnerischer Angriff, auf den der Spieler gerade reagieren muss. */
  pending: PendingAttack | null;
  /** Ursprung des laufenden Gegnerzugs: kanalisierte Attacke oder normale Aktionen. */
  enemyTurnSource: 'channel' | 'actions';
  /** Index der aktuellen Gegneraktion innerhalb des Zugs (Vampir hat 2). */
  enemyActionIndex: number;
}

export type SoundName =
  | 'dice' | 'miss' | 'critical_hit' | 'hit_player' | 'hit_enemy' | 'status_inflict'
  | 'status_bleed' | 'status_shock' | 'use_adrenaline' | 'use_stun_grenade' | 'loot';

export type CombatEvent =
  | { type: 'log'; message: string; logType: LogEntry['type'] }
  | { type: 'sound'; name: SoundName }
  | { type: 'dice'; rolls: DieRoll[] }
  | { type: 'anim'; target: 'player' | 'enemy'; anim: 'attack' | 'hit' }
  | { type: 'popup'; target: 'player' | 'enemy'; damage: number }
  | { type: 'shake' }
  | { type: 'achievement'; id: string }
  | { type: 'turn'; who: 'player' | 'enemy' };

export type NextStep =
  | { step: 'intro'; delay: number }
  /** Gegnerzug ankündigen (nach `delay`), dann nach weiteren 1500 ms `beginEnemyTurn`. */
  | { step: 'enemyTurn'; delay: number }
  | { step: 'continueEnemyTurn'; delay: number }
  | { step: 'startPlayerTurn'; delay: number }
  | { step: 'end'; result: 'win' | 'lose'; delay: number };

/** Pause zwischen Ankündigung „Gegner am Zug“ und dem eigentlichen Gegnerzug. */
export const ENEMY_TURN_ANNOUNCE_DELAY = 1500;

export interface CombatStep {
  state: CombatState;
  events: CombatEvent[];
  next?: NextStep;
}

export type PlayerAction = 'attack' | 'mighty' | 'disarm' | 'aim' | 'brace' | 'item';

// ---------------------------------------------------------------------------
// Interner Schritt-Kontext
// ---------------------------------------------------------------------------

class Step {
  s: CombatState;
  events: CombatEvent[] = [];
  next?: NextStep;

  constructor(state: CombatState) {
    this.s = { ...state, player: { ...state.player }, enemy: { ...state.enemy } };
  }

  get p() { return this.s.player; }
  get e() { return this.s.enemy; }
  set p(v: Player) { this.s.player = v; }
  set e(v: Enemy) { this.s.enemy = v; }

  log(message: string, logType: LogEntry['type']) { this.events.push({ type: 'log', message, logType }); }
  sound(name: SoundName) { this.events.push({ type: 'sound', name }); }
  anim(target: 'player' | 'enemy', anim: 'attack' | 'hit') { this.events.push({ type: 'anim', target, anim }); }
  popup(target: 'player' | 'enemy', damage: number) { this.events.push({ type: 'popup', target, damage }); }
  achievement(id: string) { this.events.push({ type: 'achievement', id }); }

  roll(numDice: number) {
    this.sound('dice');
    const r = rollAttack(numDice);
    this.events.push({ type: 'dice', rolls: r.rolls });
    return r;
  }

  check(numDice: number, target: number): boolean {
    this.sound('dice');
    const r = rollCheck(numDice, target);
    this.events.push({ type: 'dice', rolls: r.rolls });
    this.log(
      `Probe gegen ${target}+: ${r.success ? 'Erfolgreich' : 'Gescheitert'} (Max: ${r.maxRoll})`,
      r.success ? 'success' : 'danger'
    );
    return r.success;
  }

  done(): CombatStep {
    return { state: this.s, events: this.events, next: this.next };
  }
}

const isOver = (s: CombatState) => s.phase === 'won' || s.phase === 'lost';

// ---------------------------------------------------------------------------
// Kampfende
// ---------------------------------------------------------------------------

/** Sieg: Erfolge prüfen, Beute würfeln. */
const winCombat = (c: Step) => {
  c.log(`<b>${c.e.name}</b> wurde besiegt!`, 'success');
  if (c.p.hp + c.p.boostHp >= (c.p.hpAtCombatStart || c.p.maxHp)) c.achievement('unscathed');
  if (c.e.isElite) c.achievement('elite_hunter');

  const consumable = rollEliteLoot(c.e, c.p);
  const weapon = rollWeaponLoot(c.p);
  if (consumable) {
    c.sound('loot');
    c.p = { ...c.p, consumable };
    c.log(`Das Elite-Monster hinterlässt: <b>${consumable.name}</b>!`, 'loot');
  }
  if (weapon) {
    c.sound('loot');
    c.p = { ...c.p, waffe: weapon };
    c.log(`Neue Waffe gefunden: <b>${weapon.name}</b>! (SP: ${weapon.schadenspotential}, Wunden: ${weapon.wunden})`, 'loot');
  }
  c.s.phase = 'won';
  c.s.pending = null;
  c.next = { step: 'end', result: 'win', delay: 1500 };
};

const loseCombat = (c: Step) => {
  c.log('Mission gescheitert.', 'danger');
  c.s.phase = 'lost';
  c.s.pending = null;
  c.next = { step: 'end', result: 'lose', delay: 2000 };
};

/** Prüft nach einem Schritt, ob der Kampf entschieden ist. */
const checkOutcome = (c: Step): boolean => {
  if (isOver(c.s)) return true;
  if (c.p.hp <= 0) { loseCombat(c); return true; }
  if (c.e.hp <= 0) { winCombat(c); return true; }
  return false;
};

// ---------------------------------------------------------------------------
// Kampfbeginn
// ---------------------------------------------------------------------------

export const createCombat = (player: Player, template: EnemyTemplate): CombatStep => {
  // Jeder Kampf beginnt mit vollen Aktionen – nichts aus dem vorherigen Kampf wird mitgenommen
  // (vorher startete man mit den dort übrig gebliebenen Aktionen bzw. dem Ausweich-Abzug).
  const { hasReacted: _carriedOver, ...fresh } = player;
  void _carriedOver;
  const c = new Step({
    player: { ...fresh, aktionen: player.maxAktionen, hpAtCombatStart: player.hp + player.boostHp },
    enemy: createCombatEnemy(template, player),
    phase: 'intro',
    aimBonus: 0,
    pending: null,
    enemyTurnSource: 'actions',
    enemyActionIndex: 0,
  });
  c.log(`<b>${c.e.name}</b> erscheint!`, 'danger');
  c.log(c.e.intro, 'danger');
  c.events.push({ type: 'turn', who: 'player' });
  if (c.e.stressValue) c.next = { step: 'intro', delay: 800 };
  else c.s.phase = 'player';
  return c.done();
};

/** Stresstest bei Begegnungsbeginn: Logik + Willenskraft gegen 5. */
export const resolveIntro = (state: CombatState): CombatStep => {
  const c = new Step(state);
  if (c.s.phase !== 'intro') return c.done();
  c.s.phase = 'player';
  if (c.p.vonGrauenErfasst) return c.done();

  c.log('Du blickst in den Abgrund...', 'danger');
  const { success, fail } = parseStressValue(c.e.stressValue);
  const amount = c.check(c.p.logik + c.p.willenskraft, STRESS_TEST_TARGET) ? success : fail;

  c.log(`Du erleidest <b>${amount}</b> Stress.`, 'danger');
  const result = applyStress(c.p, amount);
  if (result.brokeDown && result.eigenart) {
    c.achievement('marked_by_horror');
    c.log('<b>VON GRAUEN ERFASST!</b> Dein Verstand bricht.', 'danger');
    c.log(`Neue Eigenart: <b>${result.eigenart.name}</b>.`, 'danger');
  }
  c.p = result.player;
  return c.done();
};

// ---------------------------------------------------------------------------
// Spielerzug
// ---------------------------------------------------------------------------

/** Welche Aktionen gerade möglich sind (für Buttons und Eingabeprüfung). */
export const canPerform = (s: CombatState, action: PlayerAction | 'endTurn'): boolean => {
  if (s.phase !== 'player') return false;
  const a = s.player.aktionen;
  switch (action) {
    case 'attack':
    case 'disarm':
      return a >= 1;
    case 'mighty':
      return a >= 2 && s.aimBonus === 0;
    case 'aim':
      return a >= 1 && s.aimBonus === 0;
    case 'brace':
      return a >= 1 && !s.player.isBraced;
    case 'item':
      return a >= 1 && !!s.player.consumable;
    case 'endTurn':
      return true;
  }
};

/** Nach einer Aktion: Sieg prüfen, bei 0 Aktionen den Gegnerzug einleiten. */
const afterAction = (c: Step, actionsLeft: number) => {
  if (checkOutcome(c)) return;
  if (actionsLeft <= 0) {
    c.s.phase = 'enemy';
    c.next = { step: 'enemyTurn', delay: 500 };
  }
};

const performPlayerAttack = (c: Step, diceToRoll: number, isMighty: boolean, actionsLeft: number) => {
  c.anim('player', 'attack');
  const { normalHits, criticalHits } = c.roll(diceToRoll);

  if (rollPassiveDodge(c.e)) {
    c.log(`<b>${c.e.name}</b> löst sich auf und der Angriff geht ins Leere!`, 'system');
    c.sound('miss');
    afterAction(c, actionsLeft);
    return;
  }

  if (criticalHits > 0) {
    c.sound('critical_hit');
    c.events.push({ type: 'shake' });
  } else if (normalHits > 0) {
    c.sound('hit_player');
  } else {
    c.sound('miss');
  }
  c.log(`Würfel: ${normalHits} normal, ${criticalHits} kritisch.`, 'system');

  const damage = calculateDamage(normalHits, criticalHits, getPlayerWunden(c.p), c.e.schutz);
  if (damage > 0) {
    if (isMighty && damage > c.e.hp) c.achievement('overkill');
    c.anim('enemy', 'hit');
    c.popup('enemy', damage);
    const nextHp = Math.max(0, c.e.hp - damage);
    if (nextHp > 0 && rollOnHit(c.e) && c.e.ability?.effect === 'corrode') {
      c.log(`Ätzender Schleim spritzt auf deine Rüstung!`, 'danger');
      c.p = { ...c.p, korrodiert: Math.max(c.p.korrodiert, c.e.ability.duration || 3) };
      c.sound('status_inflict');
    }
    c.e = { ...c.e, hp: nextHp };
    c.log(`Treffer! <b>${c.e.name}</b> erleidet <b>${damage}</b> Schaden.`, 'success');
  } else {
    c.log(`Der Angriff wird abgewehrt!`, 'system');
  }
  afterAction(c, actionsLeft);
};

export const playerAction = (state: CombatState, action: PlayerAction): CombatStep => {
  const c = new Step(state);
  if (!canPerform(state, action)) return c.done();

  switch (action) {
    case 'attack': {
      const left = c.p.aktionen - 1;
      const dice = getAttackDice(c.p, c.s.aimBonus);
      c.p = { ...c.p, aktionen: left };
      c.log(`Du startest einen ${c.s.aimBonus > 0 ? 'gezielten Angriff' : 'Angriff'}.`, 'player');
      c.s.aimBonus = 0;
      performPlayerAttack(c, dice, false, left);
      break;
    }
    case 'mighty': {
      const left = c.p.aktionen - 2;
      const dice = getMightyAttackDice(c.p);
      c.p = { ...c.p, aktionen: left };
      c.log(`Du holst zu einem gewaltigen Schlag aus!`, 'player');
      performPlayerAttack(c, dice, true, left);
      break;
    }
    case 'disarm': {
      const left = c.p.aktionen - 1;
      const dice = getDisarmDice(c.p, c.s.aimBonus);
      c.p = { ...c.p, aktionen: left };
      c.log(`Du versuchst zu entwaffnen.`, 'player');
      c.s.aimBonus = 0;
      const { normalHits, criticalHits } = c.roll(dice);
      if (isDisarmSuccessful(normalHits, criticalHits, c.e.schutz)) {
        c.sound('hit_player');
        c.e = { ...c.e, isDisarmed: true };
        c.log(`Erfolg! <b>${c.e.name}</b> ist entwaffnet.`, 'success');
      } else {
        c.sound('miss');
        c.log(`Entwaffnen gescheitert!`, 'system');
      }
      afterAction(c, left);
      break;
    }
    case 'aim':
      // Zielen beendet den Zug nie automatisch – auch nicht mit der letzten Aktion.
      c.p = { ...c.p, aktionen: c.p.aktionen - 1 };
      c.s.aimBonus = AIM_BONUS_DICE;
      c.log(`Du zielst... (+2 Würfel).`, 'player');
      break;
    case 'brace': {
      const left = c.p.aktionen - 1;
      c.p = { ...c.p, aktionen: left, isBraced: true };
      c.log('Du verschanzt dich! Dein Schutz ist bis zur nächsten Runde verdoppelt.', 'player');
      afterAction(c, left);
      break;
    }
    case 'item': {
      const left = c.p.aktionen - 1;
      const item = c.p.consumable!;
      c.p = { ...c.p, aktionen: left };
      c.log(`Du benutzt <b>${item.name}</b>.`, 'player');
      if (item.id === 'adrenaline') {
        c.sound('use_adrenaline');
        c.p = { ...c.p, boostHp: c.p.boostHp + ADRENALINE_BOOST_HP, consumable: null };
        c.log('Ein Schuss Adrenalin! Du erhältst temporäre Lebenspunkte.', 'success');
      } else if (item.id === 'stun_grenade') {
        c.sound('use_stun_grenade');
        if (c.e.isChanneling) {
          c.log(`Das Ritual von <b>${c.e.name}</b> wird unterbrochen!`, 'success');
          if (c.e.id === 'kultist') c.achievement('ritual_breaker');
        }
        c.e = { ...c.e, isStunned: true, isChanneling: false };
        c.p = { ...c.p, consumable: null };
        c.log(`Ein greller Blitz! <b>${c.e.name}</b> ist für eine Runde betäubt.`, 'success');
      }
      afterAction(c, left);
      break;
    }
  }
  return c.done();
};

export const endTurn = (state: CombatState): CombatStep => {
  const c = new Step(state);
  if (!canPerform(state, 'endTurn')) return c.done();
  c.log(`Du beendest deine Runde.`, 'system');
  c.s.phase = 'enemy';
  c.next = { step: 'enemyTurn', delay: 0 };
  return c.done();
};

// ---------------------------------------------------------------------------
// Gegnerzug
// ---------------------------------------------------------------------------

const promptReaction = (c: Step, normalHits: number, criticalHits: number, wunden: number) => {
  c.s.phase = 'reaction';
  c.s.pending = { normalHits, criticalHits, wunden };
  c.log(`Gefahr! <b>${normalHits + criticalHits}</b> Treffer! Reagieren?`, 'danger');
};

/** Eine Angriffsaktion des Gegners (Index `enemyActionIndex`). */
const enemyAction = (c: Step) => {
  const total = c.e.aktionen || 1;
  const i = c.s.enemyActionIndex;
  c.log(`<b>${c.e.name}</b> Aktion ${i + 1}/${total}`, 'enemy');

  const { dice, wunden } = getEnemyAttack(c.e);
  if (c.e.isDisarmed) {
    c.e = { ...c.e, isDisarmed: false };
    c.log(`<b>${c.e.name}</b> ist entwaffnet und greift schwach an!`, 'enemy');
  }
  c.anim('enemy', 'attack');
  const { normalHits, criticalHits } = c.roll(dice);
  c.log(`<b>${c.e.name}</b> greift an! (${normalHits} normal, ${criticalHits} kritisch)`, 'enemy');

  if (normalHits + criticalHits > 0) {
    promptReaction(c, normalHits, criticalHits, wunden);
  } else {
    c.sound('miss');
    c.log(`Der Angriff verfehlt!`, 'system');
    c.next = { step: 'continueEnemyTurn', delay: 1000 };
  }
};

export const beginEnemyTurn = (state: CombatState): CombatStep => {
  const c = new Step(state);
  if (isOver(c.s) || c.e.hp <= 0 || c.p.hp <= 0) return c.done();
  c.s.phase = 'enemy';

  if (c.e.isStunned) {
    c.log(`<b>${c.e.name}</b> ist betäubt!`, 'system');
    c.e = { ...c.e, isStunned: false };
    c.next = { step: 'startPlayerTurn', delay: 1000 };
    return c.done();
  }

  if (c.e.isChanneling) {
    // Die kanalisierte Attacke verlangt immer eine Reaktion – auch bei 0 Treffern.
    c.log(`<b>${c.e.name}</b> entfesselt die kanalisierte Energie!`, 'danger');
    c.e = { ...c.e, isChanneling: false };
    const channel = getChannelAttack(c.e);
    const { normalHits, criticalHits } = c.roll(channel.dice);
    c.log(`<b>${c.e.name}</b> greift mächtig an! (${normalHits} normal, ${criticalHits} kritisch)`, 'enemy');
    c.s.enemyTurnSource = 'channel';
    promptReaction(c, normalHits, criticalHits, channel.wunden);
    return c.done();
  }

  if (rollChannelStart(c.e)) {
    c.log(`<b>${c.e.name}</b> beginnt ein finsteres Ritual...`, 'danger');
    c.e = { ...c.e, isChanneling: true };
    c.next = { step: 'startPlayerTurn', delay: 1000 };
    return c.done();
  }

  c.s.enemyTurnSource = 'actions';
  c.s.enemyActionIndex = 0;
  enemyAction(c);
  return c.done();
};

/** Weiter nach einer Reaktion oder einem Fehlschlag: nächste Aktion oder Zugende. */
export const continueEnemyTurn = (state: CombatState): CombatStep => {
  const c = new Step(state);
  if (isOver(c.s)) return c.done();
  if (c.s.enemyTurnSource === 'actions') {
    c.s.enemyActionIndex += 1;
    if (c.s.enemyActionIndex < (c.e.aktionen || 1) && c.p.hp > 0 && c.e.hp > 0) {
      enemyAction(c);
      return c.done();
    }
  }
  if (c.p.hp > 0 && c.e.hp > 0) c.next = { step: 'startPlayerTurn', delay: 1000 };
  return c.done();
};

// ---------------------------------------------------------------------------
// Reaktion auf einen gegnerischen Angriff
// ---------------------------------------------------------------------------

const takeHit = (c: Step, { normalHits, criticalHits, wunden }: PendingAttack) => {
  if (criticalHits > 0) {
    c.sound('critical_hit');
    c.events.push({ type: 'shake' });
  } else {
    c.sound('hit_enemy');
  }

  let protection = getEffectiveProtection(c.p);
  if (c.e.ability?.type === 'armor_piercing') {
    c.log(`Der Angriff des <b>${c.e.name}</b> durchdringt deine Rüstung!`, 'danger');
    protection = 0;
  }
  if (c.p.isBraced) c.log(`Deine verschanzte Position absorbiert einen Teil des Angriffs!`, 'player');

  const damage = calculateDamage(normalHits, criticalHits, wunden, protection);
  if (damage <= 0) {
    c.log(`Deine Rüstung blockt den Angriff!`, 'system');
    return;
  }
  if (c.p.godMode) {
    // IDDQD: kein Schaden, keine Zusatzeffekte, kein Lebensraub
    c.log(`<b>IDDQD</b> – der Treffer (${damage} Schaden) prallt wirkungslos an dir ab.`, 'success');
    return;
  }

  c.anim('player', 'hit');
  c.popup('player', damage);
  const { hp, boostHp } = applyDamageToHp(c.p.hp, c.p.boostHp, damage);
  let statuses = { blutend: c.p.blutend, geschockt: c.p.geschockt, korrodiert: c.p.korrodiert };

  if (hp > 0 && rollOnHit(c.e)) {
    const ability = c.e.ability;
    if (ability?.effect === 'infect') {
      c.log(`Die Berührung von <b>${c.e.name}</b> schwächt dich!`, 'danger');
      if (ability.status === 'geschockt') statuses = addStatus(statuses, 'geschockt', ability.value || 1);
      c.sound('status_inflict');
    }
  }
  const status = c.e.waffe.statusInflict;
  if (hp > 0 && status) {
    c.sound('status_inflict');
    statuses = addStatus(statuses, status.type, status.value);
    c.log(`Du bist nun <b>${status.type.toUpperCase()}!</b>`, 'danger');
  }
  c.p = { ...c.p, hp, boostHp, ...statuses };
  c.log(`Du erleidest <b>${damage}</b> Schaden.`, 'danger');

  if (c.e.ability?.type === 'lifesteal') {
    const heal = c.e.ability.amount || 1;
    c.e = { ...c.e, hp: Math.min(c.e.maxHp, c.e.hp + heal) };
    c.log(`<b>${c.e.name}</b> heilt sich um <b>${heal}</b> Leben!`, 'enemy');
  }
};

/** Spieler reagiert: ausweichen (mit Gegenangriff bei Erfolg) oder Treffer einstecken. */
export const resolveReaction = (state: CombatState, dodge: boolean): CombatStep => {
  const c = new Step(state);
  if (c.s.phase !== 'reaction' || !c.s.pending) return c.done();
  const attack = c.s.pending;
  c.s.pending = null;
  c.s.phase = 'enemy';

  let delay = 1500;
  let dodged = false;
  if (dodge && !c.p.isBraced) {
    c.log(`Du versuchst auszuweichen...`, 'player');
    c.p = { ...c.p, hasReacted: true };
    if (c.check(getAusweichenWert(c.p), getDodgeTarget(attack.normalHits, attack.criticalHits))) {
      dodged = true;
      delay = 2000;
      c.log('Erfolgreich ausgewichen!', 'success');
      if (c.e.id === 'gespenst') c.achievement('exorcist');

      c.log('Du nutzt die Gelegenheit für einen Gegenangriff!', 'player');
      const counter = c.roll(getCounterAttackDice(c.p));
      const damage = calculateDamage(counter.normalHits, counter.criticalHits, getPlayerWunden(c.p), c.e.schutz);
      if (damage > 0) {
        c.sound(counter.criticalHits > 0 ? 'critical_hit' : 'hit_player');
        c.anim('enemy', 'hit');
        c.popup('enemy', damage);
        c.e = { ...c.e, hp: Math.max(0, c.e.hp - damage) };
        c.log(`Dein Gegenangriff trifft! <b>${c.e.name}</b> erleidet <b>${damage}</b> Schaden.`, 'success');
      } else {
        c.sound('miss');
        c.log('Dein Gegenangriff wird abgewehrt.', 'system');
      }
    } else {
      c.log('Ausweichen fehlgeschlagen!', 'danger');
    }
  }
  if (!dodged) takeHit(c, attack);

  if (!checkOutcome(c)) c.next = { step: 'continueEnemyTurn', delay };
  return c.done();
};

// ---------------------------------------------------------------------------
// Zugbeginn des Spielers
// ---------------------------------------------------------------------------

export const startPlayerTurn = (state: CombatState): CombatStep => {
  const c = new Step(state);
  if (isOver(c.s)) return c.done();
  c.events.push({ type: 'turn', who: 'player' });
  c.s.aimBonus = 0;

  const tick = tickStatusAtTurnStart(c.p);
  if (tick.bled && c.p.godMode) {
    // IDDQD: Die Blutung läuft ab, kostet aber nichts
    tick.hp = c.p.hp;
    tick.boostHp = c.p.boostHp;
    c.log(`<b>IDDQD</b> – die Blutung kann dir nichts anhaben.`, 'success');
  } else if (tick.bled) {
    c.sound('status_bleed');
    c.log(`Du verlierst <b>1</b> Leben durch Blutung.`, 'danger');
    c.popup('player', 1);
    if (tick.hp <= 0) {
      // Verblutet: Zug beginnt nicht mehr, Schock/Korrosion bleiben unverändert
      c.p = { ...c.p, hp: tick.hp, boostHp: tick.boostHp, blutend: tick.blutend };
      checkOutcome(c);
      return c.done();
    }
  }
  if (tick.wasShocked) c.sound('status_shock');
  if (tick.wasCorroded) c.log(`Deine Rüstung ist korrodiert!`, 'danger');

  const actions = getActionsAtTurnStart(c.p);
  c.log(`Du bist am Zug.`, 'system');
  c.s.phase = 'player';
  c.p = {
    ...c.p,
    hp: tick.hp,
    boostHp: tick.boostHp,
    blutend: tick.blutend,
    geschockt: tick.geschockt,
    korrodiert: tick.korrodiert,
    isBraced: false,
    aktionen: actions,
    hasReacted: false,
  };
  return c.done();
};
