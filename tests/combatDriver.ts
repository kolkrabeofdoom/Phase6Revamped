/**
 * Spielt Kämpfe mit der Engine headless durch (ohne Browser und ohne Pausen).
 */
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
  type CombatEvent,
  type CombatState,
  type CombatStep,
  type PlayerAction,
} from '../src/rules/combatEngine';
import type { EnemyTemplate, Player } from '../src/types/game';

export type Decision = PlayerAction | 'endTurn';

export interface Policy {
  /** Welche Aktion im Spielerzug? */
  act: (s: CombatState, k: number) => Decision;
  /** Ausweichen (true) oder Treffer einstecken (false)? */
  react: (s: CombatState, k: number) => boolean;
}

/** Deterministischer Standard-Bot – rotiert durch alle Aktionen. */
export const rotatingPolicy: Policy = {
  act: (s, k) => {
    const order: PlayerAction[] = ['aim', 'attack', 'mighty', 'disarm', 'brace', 'item', 'attack'];
    for (let i = 0; i < order.length; i++) {
      const a = order[(k + i) % order.length];
      if (canPerform(s, a)) return a;
    }
    return 'endTurn';
  },
  react: (_s, k) => k % 2 === 0,
};

export interface CombatRun {
  state: CombatState;
  result: 'win' | 'lose' | 'timeout';
  events: CombatEvent[];
  steps: string[];
}

export const runCombat = (
  player: Player,
  enemy: EnemyTemplate,
  policy: Policy = rotatingPolicy,
  maxSteps = 2000
): CombatRun => {
  const events: CombatEvent[] = [];
  const steps: string[] = [];
  let step: CombatStep = createCombat(player, enemy);
  let k = 0;
  const apply = (name: string, s: CombatStep) => {
    steps.push(name);
    events.push(...s.events);
    step = s;
  };
  apply('create', step);

  for (let i = 0; i < maxSteps; i++) {
    const { state, next } = step;
    if (next) {
      switch (next.step) {
        case 'end':
          return { state, result: next.result, events, steps };
        case 'intro':
          apply('intro', resolveIntro(state));
          continue;
        case 'enemyTurn':
          events.push({ type: 'turn', who: 'enemy' });
          apply('beginEnemyTurn', beginEnemyTurn(state));
          continue;
        case 'continueEnemyTurn':
          apply('continueEnemyTurn', continueEnemyTurn(state));
          continue;
        case 'startPlayerTurn':
          apply('startPlayerTurn', startPlayerTurn(state));
          continue;
      }
    }
    if (state.phase === 'reaction') {
      const dodge = policy.react(state, k++);
      apply(dodge ? 'dodge' : 'takeHit', resolveReaction(state, dodge));
    } else if (state.phase === 'player') {
      const d = policy.act(state, k++);
      apply(d, d === 'endTurn' ? endTurn(state) : playerAction(state, d));
    } else {
      throw new Error(`Kampf hängt in Phase ${state.phase} ohne Folgeschritt`);
    }
  }
  return { state: step.state, result: 'timeout', events, steps };
};

export const logsOf = (events: CombatEvent[]) =>
  events.filter((e): e is Extract<CombatEvent, { type: 'log' }> => e.type === 'log').map((e) => e.message);
