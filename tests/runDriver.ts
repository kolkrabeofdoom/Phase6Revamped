/**
 * Spielt komplette Läufe headless: Erkundung (Bot läuft per Breitensuche zum nächsten
 * Monster, danach zum Ausgang) und Kämpfe (Kampf-Engine mit rotierendem Bot) – bis zum Tod.
 */
import {
  closeShift,
  createRun,
  dismiss,
  endCombat,
  movePlayer,
  revealTrap,
  startRun,
  type ExplorationEvent,
  type ExplorationStep,
  type RunState,
} from '../src/rules/explorationEngine';
import { rotatingPolicy, runCombat } from './combatDriver';

const DIRS: [string, number, number][] = [
  ['ArrowUp', 0, -1],
  ['ArrowDown', 0, 1],
  ['ArrowLeft', -1, 0],
  ['ArrowRight', 1, 0],
];

/** Erster Schritt eines kürzesten Wegs zu einem der Ziele (oder null). */
export const nextKeyTowards = (s: RunState, targets: { x: number; y: number }[]): string | null => {
  const goal = new Set(targets.map((t) => `${t.x},${t.y}`));
  const start = `${s.player.x},${s.player.y}`;
  const prev = new Map<string, [string, string] | null>([[start, null]]);
  const queue: [number, number][] = [[s.player.x, s.player.y]];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [key, dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      const id = `${nx},${ny}`;
      if (prev.has(id) || s.maze[ny]?.[nx]?.isWall !== false) continue;
      prev.set(id, [`${x},${y}`, key]);
      if (goal.has(id)) {
        let cur = id;
        let first = key;
        while (prev.get(cur)) {
          const [p, k] = prev.get(cur)!;
          if (p === start) first = k;
          cur = p;
        }
        return first;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
};

export interface RunResult {
  state: RunState;
  log: string[];
  events: ExplorationEvent[];
  steps: number;
  fights: { enemy: string; result: string }[];
}

export const playRun = (incarnation = 0, killBonus = 0, maxActions = 4000): RunResult => {
  let s = createRun(incarnation, killBonus);
  const log: string[] = [];
  const events: ExplorationEvent[] = [];
  const fights: RunResult['fights'] = [];
  let steps = 0;
  const apply = (name: string, step: ExplorationStep) => {
    s = step.state;
    events.push(...step.events);
    log.push(`${name} L${s.level} @${s.player.x},${s.player.y} hp=${s.player.hp}/${s.player.maxHp} m=${s.monsters.length} b=${s.blocker?.type ?? '-'}`);
  };
  apply('start', startRun(s));

  for (let i = 0; i < maxActions; i++) {
    const b = s.blocker;
    if (b?.type === 'death') break;
    if (s.shiftOverlay) {
      apply('closeShift', closeShift(s));
    } else if (b?.type === 'trap') {
      apply(b.revealed ? 'dismissTrap' : 'revealTrap', b.revealed ? dismiss(s) : revealTrap(s));
    } else if (b?.type === 'combat') {
      const fight = runCombat(s.player, b.enemy, rotatingPolicy);
      const result = fight.result === 'win' ? 'win' : 'lose';
      fights.push({ enemy: b.enemy.name, result });
      log.push(`fight ${b.enemy.name} → ${result} (${fight.steps.length} Schritte)`);
      apply('endCombat', endCombat(s, result, fight.state.player, result === 'win' ? fight.state.enemy : null));
    } else if (b) {
      apply('dismiss', dismiss(s));
    } else {
      const targets = s.monsters.length ? s.monsters : [s.exit];
      let key = nextKeyTowards(s, targets);
      // Letztes Monster auf dem Ausgang besiegt: Wie ein Mensch kurz herunter- und wieder hinauftreten
      const onExit = s.player.x === s.exit.x && s.player.y === s.exit.y;
      if (!key && onExit && s.monsters.length === 0) {
        key = DIRS.find(([, dx, dy]) => s.maze[s.player.y + dy]?.[s.player.x + dx]?.isWall === false)?.[0] ?? null;
      }
      if (!key) break;
      steps++;
      apply(key, movePlayer(s, key));
    }
  }
  return { state: s, log, events, steps, fights };
};
