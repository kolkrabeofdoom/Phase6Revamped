/**
 * Golden Master: friert das komplette Regelverhalten ein.
 *
 * Für viele Seeds wird ein fester Ablauf aus Ebenen-Aufbau, Monsterbewegung,
 * Würfen, Proben, Schaden, Stress, Beute und Fallen durchgespielt. Das Ergebnis
 * wird als Prüfsumme pro Seed gespeichert (plus Klartext für einige Seeds).
 *
 * Schlägt dieser Test fehl, hat sich eine Regel oder die Reihenfolge der
 * Zufallswürfe verändert. Das ist nur dann okay, wenn es ausdrücklich gewollt
 * ist – dann mit `npm run test:update-golden` neu einfrieren und im Commit begründen.
 */
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { rollAttack, rollCheck } from '../src/rules/dice';
import {
  applyDamageToHp,
  applyStress,
  applyVictoryRecovery,
  calculateDamage,
  createCombatEnemy,
  getAttackDice,
  getEffectiveProtection,
  getEnemyAttack,
  makeElite,
  resolveTrap,
  rollChannelStart,
  rollEliteLoot,
  rollOnHit,
  rollPassiveDodge,
  rollWeaponLoot,
  tickStatusAtTurnStart,
} from '../src/rules/combat';
import { calculateFogOfWar, generateLevel, moveMonsters } from '../src/rules/level';
import { getEnemyPool, getPlayerBase } from '../src/data/gameData';
import { resetRandomSource, setSeed } from '../src/utils/random';
import type { Player } from '../src/types/game';

afterEach(() => resetRandomSource());

const SEEDS = 500;

/** Spielt einen festen Ablauf durch und gibt ein lesbares Protokoll zurück. */
const simulate = (seed: number): string[] => {
  setSeed(seed);
  const out: string[] = [];

  // 1) Ebenen
  for (const level of [1, 2, 5]) {
    const l = generateLevel(level);
    const mazeBits = l.maze.map((r) => r.map((c) => (c.isWall ? '#' : '.')).join('')).join('/');
    out.push(`L${level} maze=${createHash('sha1').update(mazeBits).digest('hex').slice(0, 12)}`);
    out.push(`L${level} monsters=${l.monsters.map((m) => `${m.data.id}${m.data.isElite ? '*' : ''}@${m.x},${m.y}`).join(' ')}`);
    out.push(`L${level} journals=${l.journals.map((j) => `${j.id}@${j.x},${j.y}`).join(' ')}`);
    out.push(`L${level} traps=${l.traps.map((t) => `${t.x},${t.y}`).join(' ')}`);

    // 2) Ein paar Schritte Monsterbewegung (Spieler läuft am Startgang entlang)
    let fog = l.fog;
    let monsters = l.monsters;
    let px = 1;
    for (let step = 0; step < 12; step++) {
      if (!l.maze[1][px + 1]?.isWall) px++;
      fog = calculateFogOfWar(px, 1, l.maze, fog);
      monsters = moveMonsters(monsters, fog, l.maze, px, 1);
    }
    out.push(`L${level} moved=${monsters.map((m) => `${m.x},${m.y}`).join(' ')}`);
  }

  // 3) Kampfabläufe gegen jeden Gegnertyp (normal + Elite)
  let p: Player = { ...getPlayerBase(), stress: 6 };
  for (const template of getEnemyPool()) {
    for (const elite of [false, true]) {
      const e = createCombatEnemy(elite ? makeElite(template) : template, p);
      const stress = rollCheck(p.logik + p.willenskraft, 5);
      const s = applyStress(p, stress.success ? 1 : 2);
      p = s.player;
      const dodge = rollPassiveDodge(e);
      const atk = rollAttack(getAttackDice(p, elite ? 2 : 0));
      const dmg = calculateDamage(atk.normalHits, atk.criticalHits, p.waffe.wunden + p.bonusWunden, e.schutz);
      const onHit = rollOnHit(e);
      const channel = rollChannelStart(e);
      const ea = getEnemyAttack(e);
      const eatk = rollAttack(ea.dice);
      const taken = calculateDamage(eatk.normalHits, eatk.criticalHits, ea.wunden, getEffectiveProtection(p));
      p = { ...p, ...applyDamageToHp(p.hp, p.boostHp, taken), blutend: p.blutend + (e.waffe.statusInflict ? 1 : 0) };
      const tick = tickStatusAtTurnStart(p);
      p = { ...p, hp: tick.hp, boostHp: tick.boostHp, blutend: tick.blutend };
      const loot = rollEliteLoot(e, p);
      const weapon = rollWeaponLoot(p);
      if (loot) p = { ...p, consumable: loot };
      if (weapon) p = { ...p, waffe: weapon };
      p = applyVictoryRecovery(p).player;
      out.push(
        `F ${e.id}${elite ? '*' : ''} hp=${e.hp} stress=${stress.maxRoll}/${s.player.stress}${s.eigenart ? `:${s.eigenart.name}` : ''}` +
          ` dodge=${dodge} atk=${atk.normalHits}/${atk.criticalHits}->${dmg} onHit=${onHit} channel=${channel}` +
          ` eatk=${eatk.normalHits}/${eatk.criticalHits}->${taken} loot=${loot?.id ?? '-'} weapon=${weapon?.name ?? '-'}` +
          ` player=${p.hp}/${p.maxHp}`
      );
    }
  }

  // 4) Fallen
  const traps = Array.from({ length: 5 }, () => resolveTrap(p));
  out.push(`T ${traps.map((t) => `${t.maxRoll}${t.success ? '+' : '-'}${t.damage}`).join(' ')}`);
  return out;
};

describe('Golden Master (Regelverhalten eingefroren)', () => {
  it(`Prüfsummen für ${SEEDS} Seeds sind unverändert`, async () => {
    const sums: Record<string, string> = {};
    for (let seed = 1; seed <= SEEDS; seed++) {
      sums[seed] = createHash('sha256').update(simulate(seed).join('\n')).digest('hex').slice(0, 16);
    }
    await expect(JSON.stringify(sums, null, 1)).toMatchFileSnapshot('./__golden__/checksums.json');
  });

  it('Klartext-Protokolle für Seeds 1–3 sind unverändert', async () => {
    const text = [1, 2, 3].map((s) => `=== Seed ${s} ===\n${simulate(s).join('\n')}`).join('\n\n');
    await expect(text + '\n').toMatchFileSnapshot('./__golden__/seeds-1-3.txt');
  });

  it('gleicher Seed → identischer Ablauf', () => {
    expect(simulate(99)).toEqual(simulate(99));
    expect(simulate(99)).not.toEqual(simulate(100));
  });
});
