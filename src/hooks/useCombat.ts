import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Player, EnemyTemplate, LogEntry } from '../types/game';
import { SynthSystem } from '../systems/Synth';
import { appendCombatLog } from '../systems/storage';
import type { DieRoll } from '../rules/dice';
import { getCombatPreview } from '../rules/combatPreview';
import {
  beginEnemyTurn,
  continueEnemyTurn,
  createCombat,
  endTurn,
  ENEMY_TURN_ANNOUNCE_DELAY,
  playerAction,
  resolveIntro,
  resolveReaction,
  startPlayerTurn,
  type CombatEvent,
  type CombatState,
  type CombatStep,
  type NextStep,
  type PlayerAction,
} from '../rules/combatEngine';

export type SpriteAnim = 'idle' | 'attack' | 'hit';

export interface DamagePopup {
  id: number;
  damage: number;
  target: 'player' | 'enemy';
}

interface UseCombatOptions {
  initialPlayer: Player;
  initialEnemy: EnemyTemplate;
  /** IDDQD – kann während des Kampfes an- und ausgeschaltet werden. */
  godMode: boolean;
  onCombatEnd: (result: 'win' | 'lose', finalPlayer: Player, defeatedEnemy: EnemyTemplate | null) => void;
  onUnlockAchievement: (id: string) => void;
}

/**
 * Ablaufsteuerung eines Kampfes. Enthält KEINE Regeln: Alle Entscheidungen trifft die
 * Kampf-Engine (rules/combatEngine.ts). Der Hook spielt nur die gelieferten Ereignisse
 * ab (Logs, Würfel, Sounds, Animationen), taktet die automatischen Folgeschritte und
 * nimmt Eingaben (Knöpfe, Tastatur) entgegen.
 */
export const useCombat = ({ initialPlayer, initialEnemy, godMode, onCombatEnd, onUnlockAchievement }: UseCombatOptions) => {
  const [initial] = useState<CombatStep>(() => createCombat(initialPlayer, initialEnemy));
  const [combat, setCombat] = useState<CombatState>(initial.state);
  const combatRef = useRef<CombatState>(initial.state);

  const [diceRolls, setDiceRolls] = useState<DieRoll[]>([]);
  const [combatLogs, setCombatLogs] = useState<LogEntry[]>([]);
  const [damagePopups, setDamagePopups] = useState<DamagePopup[]>([]);
  const [playerAnim, setPlayerAnim] = useState<SpriteAnim>('idle');
  const [enemyAnim, setEnemyAnim] = useState<SpriteAnim>('idle');
  const [shakeContainer, setShakeContainer] = useState(false);
  const [turnIndicator, setTurnIndicator] = useState<{ text: string; colorClass: string } | null>(null);

  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const popupIdRef = useRef(0);
  const introPlayedRef = useRef(false);
  const synth = SynthSystem.getInstance();

  // Callbacks aktuell halten, ohne Timer neu zu planen
  const callbacksRef = useRef({ onCombatEnd, onUnlockAchievement });
  useEffect(() => {
    callbacksRef.current = { onCombatEnd, onUnlockAchievement };
  }, [onCombatEnd, onUnlockAchievement]);

  // IDDQD-Schalter aus dem Spielrahmen übernehmen (wirkt ab dem nächsten Schritt)
  useEffect(() => {
    if (!!combatRef.current.player.godMode === godMode) return;
    const next = { ...combatRef.current, player: { ...combatRef.current.player, godMode } };
    combatRef.current = next;
    setCombat(next);
  }, [godMode]);
  /** Timer, der beim Verlassen des Kampfes automatisch abgeräumt wird. */
  const later = useCallback((ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  }, []);


  // --- Ereignisse abspielen --------------------------------------------------

  const addLog = useCallback((message: string, type: LogEntry['type']) => {
    const entry: LogEntry = { timestamp: new Date().toISOString(), message, type };
    setCombatLogs((prev) => [entry, ...prev]);
    appendCombatLog(entry);
  }, []);

  const showTurnIndicator = useCallback((who: 'player' | 'enemy') => {
    setTurnIndicator(who === 'player'
      ? { text: 'Dein Zug', colorClass: 'turn-player' }
      : { text: 'Gegner am Zug', colorClass: 'turn-enemy' });
    later(1450, () => setTurnIndicator(null));
  }, [later]);

  const playEvents = useCallback((events: CombatEvent[]) => {
    for (const ev of events) {
      switch (ev.type) {
        case 'log':
          addLog(ev.message, ev.logType);
          break;
        case 'sound':
          synth.playSound(ev.name);
          break;
        case 'dice':
          setDiceRolls(ev.rolls);
          break;
        case 'anim': {
          const set = ev.target === 'player' ? setPlayerAnim : setEnemyAnim;
          set(ev.anim);
          later(ev.anim === 'attack' ? 400 : 500, () => set('idle'));
          break;
        }
        case 'popup': {
          const id = ++popupIdRef.current;
          setDamagePopups((prev) => [...prev, { id, damage: ev.damage, target: ev.target }]);
          later(1000, () => setDamagePopups((prev) => prev.filter((p) => p.id !== id)));
          break;
        }
        case 'shake':
          setShakeContainer(true);
          later(400, () => setShakeContainer(false));
          break;
        case 'achievement':
          callbacksRef.current.onUnlockAchievement(ev.id);
          break;
        case 'turn':
          showTurnIndicator(ev.who);
          break;
      }
    }
  }, [addLog, later, showTurnIndicator, synth]);

  // --- Schritte ausführen und Folgeschritte takten ---------------------------

  const runRef = useRef<(fn: (s: CombatState) => CombatStep) => void>(() => {});

  const schedule = useCallback((next: NextStep | undefined) => {
    if (!next) return;
    const run = (fn: (s: CombatState) => CombatStep) => runRef.current(fn);
    switch (next.step) {
      case 'intro':
        later(next.delay, () => run(resolveIntro));
        break;
      case 'enemyTurn':
        later(next.delay, () => {
          showTurnIndicator('enemy');
          later(ENEMY_TURN_ANNOUNCE_DELAY, () => run(beginEnemyTurn));
        });
        break;
      case 'continueEnemyTurn':
        later(next.delay, () => run(continueEnemyTurn));
        break;
      case 'startPlayerTurn':
        later(next.delay, () => run(startPlayerTurn));
        break;
      case 'end':
        later(next.delay, () => {
          const s = combatRef.current;
          callbacksRef.current.onCombatEnd(next.result, s.player, next.result === 'win' ? s.enemy : null);
        });
        break;
    }
  }, [later, showTurnIndicator]);

  useEffect(() => {
    runRef.current = (fn) => {
      const step = fn(combatRef.current);
      combatRef.current = step.state;
      setCombat(step.state);
      playEvents(step.events);
      schedule(step.next);
    };
  }, [playEvents, schedule]);

  // Kampfbeginn: Einleitung abspielen (nur einmal, auch unter StrictMode), Stresstest takten
  useEffect(() => {
    const timers = timersRef.current;
    if (!introPlayedRef.current) {
      introPlayedRef.current = true;
      playEvents(initial.events);
    }
    schedule(initial.next);
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, [initial, playEvents, schedule]);


  const act = useCallback((action: PlayerAction) => runRef.current((s) => playerAction(s, action)), []);
  const endPlayerTurn = useCallback(() => runRef.current(endTurn), []);
  const react = useCallback((dodge: boolean) => runRef.current((s) => resolveReaction(s, dodge)), []);

  const preview = useMemo(() => getCombatPreview(combat), [combat]);

  // Tastatursteuerung: 1–6 Aktionen, Leertaste/Enter Zug beenden, A/T reagieren
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable]')) return;
      // Solange ein Fenster (Hilfe, Einstellungen) offen ist, keine Kampfaktionen per Taste
      if (document.querySelector('.overlay-content')) return;
      const s = combatRef.current;
      const key = e.key.toLowerCase();
      if (s.phase === 'reaction') {
        if (key === 'a' || key === 'arrowleft') {
          if (!s.player.isBraced) runRef.current((st) => resolveReaction(st, true));
        } else if (key === 't' || key === 'arrowright') {
          runRef.current((st) => resolveReaction(st, false));
        } else return;
        e.preventDefault();
        return;
      }
      const actions: Record<string, PlayerAction> = { '1': 'attack', '2': 'brace', '3': 'disarm', '4': 'aim', '5': 'mighty', '6': 'item' };
      if (actions[key]) {
        runRef.current((st) => playerAction(st, actions[key]));
      } else if (key === ' ' || key === 'enter') {
        // Enter auf einem fokussierten Button löst diesen aus (Tastatur-Navigation mit Tab);
        // die Leertaste beendet immer den Zug.
        if (key === 'enter' && (e.target as HTMLElement | null)?.tagName === 'BUTTON') return;
        runRef.current(endTurn);
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return {
    combat,
    preview,
    diceRolls,
    combatLogs,
    damagePopups,
    playerAnim,
    enemyAnim,
    shakeContainer,
    turnIndicator,
    act,
    endTurn: endPlayerTurn,
    react,
  };
};
