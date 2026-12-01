export interface MazeCell {
  isWall: boolean;
  visited: boolean;
}

export interface Weapon {
  name: string;
  schadenspotential: number;
  wunden: number;
  statusInflict?: {
    type: 'blutend' | 'geschockt' | 'korrodiert';
    value: number;
  };
}

export interface Consumable {
  id: 'adrenaline' | 'stun_grenade';
  name: string;
  svg: string;
}

export interface Eigenart {
  name: string;
  description: string;
}

export interface EnemyTemplate {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  schutz: number;
  skill: number;
  waffe: Weapon;
  aktionen: number;
  svg: string;
  intro: string;
  stressValue: string;
  kill_desc: string;
  ability?: {
    type: 'on_hit' | 'channel' | 'passive_dodge' | 'armor_piercing' | 'lifesteal';
    effect?: 'infect' | 'corrode';
    chance?: number;
    status?: 'blutend' | 'geschockt' | 'korrodiert';
    value?: number;
    duration?: number;
    turns?: number;
    power_attack_dice?: number;
    amount?: number;
  };
  isElite?: boolean;
}

export interface Enemy extends EnemyTemplate {
  isDisarmed: boolean;
  isStunned: boolean;
  isChanneling: boolean;
}

export interface Player {
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  schutz: number;
  aktionen: number;
  maxAktionen: number;
  nahkampfSkill: number;
  schnelligkeit: number;
  geschick: number;
  wahrnehmung: number;
  logik: number;
  willenskraft: number;
  stress: number;
  maxStress: number;
  waffe: Weapon;
  svg: string;
  eigenart: Eigenart | null;
  vonGrauenErfasst: boolean;
  bonusWunden: number;
  blutend: number;
  geschockt: number;
  korrodiert: number;
  consumable: Consumable | null;
  boostHp: number;
  isBraced: boolean;
  hasReacted?: boolean;
  hpAtCombatStart?: number;
  /** IDDQD: Unverwundbarkeit (Cheat) – Treffer, Blutung und Fallen kosten keine LP. */
  godMode?: boolean;
}

export interface Achievement {
  name: string;
  desc: string;
  unlocked: boolean;
  icon: string;
}

export interface JournalEntry {
  id: number;
  title: string;
  text: string;
}

export interface LogEntry {
  timestamp: string;
  message: string;
  type: 'player' | 'enemy' | 'system' | 'success' | 'danger' | 'loot';
}

export type GameMode = 'exploration' | 'combat' | 'menu' | 'message';
