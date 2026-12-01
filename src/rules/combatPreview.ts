/**
 * Vorschau-Werte für die Kampfoberfläche. Nutzt ausschließlich dieselben
 * Regelfunktionen wie die Engine – es wird nichts gewürfelt.
 */
import {
  calculateDamage,
  getAttackDice,
  getAusweichenWert,
  getDisarmDice,
  getDodgeTarget,
  getEffectiveProtection,
  getMightyAttackDice,
  getPlayerWunden,
} from './combat';
import type { CombatState } from './combatEngine';
import { forecastAttack, probCheck, probHitsAbove, type AttackForecast } from './probability';

const evadeChance = (s: CombatState) =>
  s.enemy.ability?.type === 'passive_dodge' ? s.enemy.ability.chance || 0 : 0;

export interface CombatPreview {
  attack: AttackForecast;
  mighty: AttackForecast;
  /** Erfolgschance fürs Entwaffnen. */
  disarm: number;
  /** Nur während einer Reaktion: Ausweichchance und sicherer Schaden beim Einstecken. */
  reaction: { dodgeChance: number; dodgeTarget: number; takeHitDamage: number } | null;
}

export const getCombatPreview = (s: CombatState): CombatPreview => {
  const p = s.player;
  const wunden = getPlayerWunden(p);
  const evade = evadeChance(s);

  let reaction: CombatPreview['reaction'] = null;
  if (s.pending) {
    const { normalHits, criticalHits } = s.pending;
    const protection = s.enemy.ability?.type === 'armor_piercing' ? 0 : getEffectiveProtection(p);
    const dodgeTarget = getDodgeTarget(normalHits, criticalHits);
    reaction = {
      dodgeTarget,
      dodgeChance: p.isBraced ? 0 : probCheck(getAusweichenWert(p), dodgeTarget),
      takeHitDamage: calculateDamage(normalHits, criticalHits, s.pending.wunden, protection),
    };
  }

  return {
    attack: forecastAttack(getAttackDice(p, s.aimBonus), wunden, s.enemy.schutz, evade),
    mighty: forecastAttack(getMightyAttackDice(p), wunden, s.enemy.schutz, evade),
    disarm: probHitsAbove(getDisarmDice(p, s.aimBonus), s.enemy.schutz),
    reaction,
  };
};

/** „38 %“ – deutsch formatiert, ohne Scheingenauigkeit. */
export const formatPercent = (p: number): string => {
  const v = Math.round(p * 100);
  if (p > 0 && v === 0) return '<1 %';
  if (p < 1 && v === 100) return '>99 %';
  return `${v} %`;
};

/** „1,4“ */
export const formatNumber = (x: number): string => x.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
