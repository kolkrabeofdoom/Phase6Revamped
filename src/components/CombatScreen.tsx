import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Player, EnemyTemplate, LogEntry } from '../types/game';
import { SynthSystem } from '../systems/Synth';
import { SoundToggle } from './SoundToggle';
import { appendCombatLog } from '../systems/storage';
import type { DieRoll } from '../rules/dice';
import { getAusweichenWert, getEffectiveProtection } from '../rules/combat';
import { formatNumber, formatPercent, getCombatPreview } from '../rules/combatPreview';
import type { AttackForecast } from '../rules/probability';
import {
  beginEnemyTurn,
  canPerform,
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

interface CombatScreenProps {
  initialPlayer: Player;
  initialEnemy: EnemyTemplate;
  monstersLeft: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenHelp: () => void;
  onOpenSettings?: () => void;
  /** IDDQD – kann während des Kampfes an- und ausgeschaltet werden. */
  godMode?: boolean;
  onCombatEnd: (result: 'win' | 'lose', finalPlayer: Player, defeatedEnemy: EnemyTemplate | null) => void;
  onUnlockAchievement: (id: string) => void;
}

interface ActionButtonProps {
  hotkey: string;
  label: string;
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}

/** Aktionsknopf mit Tastenkürzel und kleiner Vorschauzeile. */
const ActionButton: React.FC<ActionButtonProps> = ({ hotkey, label, hint, onClick, disabled, title }) => (
  <button
    onClick={onClick}
    className="action-btn flex flex-col items-center justify-center leading-tight w-full sm:w-auto"
    disabled={disabled}
    title={title}
    aria-keyshortcuts={hotkey === '␣' ? 'Space Enter' : hotkey}
  >
    <span className="flex items-center gap-2">
      <kbd className="hotkey" aria-hidden="true">{hotkey}</kbd>
      <span>{label}</span>
    </span>
    {hint && <span className="action-hint">{hint}</span>}
  </button>
);

const attackHint = (f: AttackForecast) => `Ø ${formatNumber(f.expectedDamage)} · ${formatPercent(f.damageChance)}`;

interface DamagePopup {
  id: number;
  damage: number;
  target: 'player' | 'enemy';
}

/**
 * Kampfbildschirm. Enthält KEINE Regeln: Alle Entscheidungen trifft die
 * Kampf-Engine (rules/combatEngine.ts). Diese Komponente spielt nur die
 * gelieferten Ereignisse ab (Logs, Würfel, Sounds, Animationen) und taktet
 * die automatischen Folgeschritte.
 */
export const CombatScreen: React.FC<CombatScreenProps> = ({
  initialPlayer,
  initialEnemy,
  monstersLeft,
  soundOn,
  onToggleSound,
  onOpenHelp,
  onOpenSettings,
  godMode = false,
  onCombatEnd,
  onUnlockAchievement,
}) => {
  const [initial] = useState<CombatStep>(() => createCombat(initialPlayer, initialEnemy));
  const [combat, setCombat] = useState<CombatState>(initial.state);
  const combatRef = useRef<CombatState>(initial.state);

  const [diceRolls, setDiceRolls] = useState<DieRoll[]>([]);
  const [combatLogs, setCombatLogs] = useState<LogEntry[]>([]);
  const [damagePopups, setDamagePopups] = useState<DamagePopup[]>([]);
  const [playerAnim, setPlayerAnim] = useState<'idle' | 'attack' | 'hit'>('idle');
  const [enemyAnim, setEnemyAnim] = useState<'idle' | 'attack' | 'hit'>('idle');
  const [shakeContainer, setShakeContainer] = useState(false);
  const [turnIndicator, setTurnIndicator] = useState<{ text: string; colorClass: string } | null>(null);

  const logContainerRef = useRef<HTMLDivElement | null>(null);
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

  const player = combat.player;
  const enemy = combat.enemy;
  const isReacting = combat.phase === 'reaction';

  /** Timer, der beim Verlassen des Kampfes automatisch abgeräumt wird. */
  const later = useCallback((ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  }, []);

  useEffect(() => {
    if (logContainerRef.current) logContainerRef.current.scrollTop = 0;
  }, [combatLogs]);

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

  const act = (action: PlayerAction) => runRef.current((s) => playerAction(s, action));
  const handleEndTurn = () => runRef.current(endTurn);
  const handleResolveReaction = (dodge: boolean) => runRef.current((s) => resolveReaction(s, dodge));
  const handlePlayerAttack = () => act('attack');
  const handlePlayerBrace = () => act('brace');
  const handlePlayerDisarm = () => act('disarm');
  const handlePlayerAim = () => act('aim');
  const handlePlayerMightyAttack = () => act('mighty');
  const handleUseConsumable = () => act('item');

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

  return (
    <div
      id="game-container"
      className={`w-full max-w-4xl mx-auto shadow-2xl pixel-border block relative ${
        shakeContainer ? 'critical-shake' : ''
      }`}
    >
      {turnIndicator && (
        <div id="turn-indicator" className="block">
          <h2 id="turn-indicator-text" className={turnIndicator.colorClass}>
            {turnIndicator.text}
          </h2>
        </div>
      )}

      {/* Render Popups */}
      {damagePopups.map((popup) => {
        const style = popup.target === 'player'
          ? { left: '10%', top: '30%' }
          : { right: '10%', top: '30%' };
        return (
          <div
            key={popup.id}
            className="damage-popup absolute z-50"
            style={style}
          >
            -{popup.damage}
          </div>
        );
      })}

      <header className="text-center mb-3 sm:mb-6 relative select-none grid grid-cols-[1fr_auto] items-center gap-x-2 md:block">
        <h1 className="text-left md:text-center text-2xl sm:text-3xl md:text-4xl font-bold text-cyan-400 tracking-wider font-tech">
          KAMPFMODUS
        </h1>
        <div className="col-span-2 flex justify-start md:justify-center items-center gap-4 mt-1 md:mt-2">
          <p className="text-cyan-400 text-base sm:text-lg font-tech">
            MONSTER ÜBRIG: {monstersLeft}
          </p>
        </div>
        <div className="col-start-2 row-start-1 flex justify-end gap-2 md:absolute md:top-0 md:right-0">
          <button
            onClick={onOpenHelp}
            className="sound-toggle-btn border-cyan-400"
            title="Spielanleitung"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </button>
          {onOpenSettings && (
            <button onClick={onOpenSettings} className="sound-toggle-btn border-cyan-400" title="Einstellungen (Lautstärke)" aria-label="Einstellungen">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300" aria-hidden="true">
              <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" />
              <line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" />
              <line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
              <line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
            </svg>
            </button>
          )}
          <SoundToggle soundOn={soundOn} onToggle={onToggleSound} />
        </div>
      </header>

      <main>
        <div id="combat-screen" className="block select-none">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-4">
            
            {/* Player Card */}
            <div
              id="player-card"
              className={`p-3 sm:p-4 flex gap-3 sm:gap-4 items-center sm:items-start pixel-border ${
                player.vonGrauenErfasst ? 'grauen-effect' : ''
              } ${player.blutend > 0 ? 'bleeding-pulse' : ''} ${
                player.geschockt > 0 ? 'shocked-pulse' : ''
              } ${player.godMode ? 'god-mode' : ''}`}
              style={{
                borderImage: 'none',
                borderColor: player.blutend > 0 ? '#ef4444' : player.geschockt > 0 ? '#facc15' : '#3b82f6',
                boxShadow: 'inset 0 0 0 4px #1f2937, inset 0 0 0 8px ' + (player.blutend > 0 ? '#ef4444' : player.geschockt > 0 ? '#facc15' : '#3b82f6'),
              }}
            >
              <div
                className={`character-image-container w-20 h-20 flex-shrink-0 ${
                  playerAnim === 'attack'
                    ? 'sprite-attack-player'
                    : playerAnim === 'hit'
                    ? 'hit-shake hit-flash'
                    : 'sprite-idle'
                }`}
                style={{
                  borderImage: 'none',
                  borderColor: '#3b82f6',
                }}
                dangerouslySetInnerHTML={{ __html: player.svg }}
              />
              <div className="flex-grow min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-white mb-2 font-tech truncate">
                  {player.name}
                </h2>
                <div className="space-y-2">
                  <div>
                    <span className="text-xs sm:text-sm text-gray-400 font-tech">LEBENSPUNKTE</span>
                    <div className="hp-bar-container">
                      {Array.from({ length: player.maxHp }).map((_, i) => (
                        <div
                          key={i}
                          className={`hp-block ${i < player.hp ? 'hp-block-full' : ''}`}
                        />
                      ))}
                      {player.boostHp > 0 &&
                        Array.from({ length: player.boostHp }).map((_, i) => (
                          <div key={i} className="hp-block hp-block-boost" />
                        ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs sm:text-sm text-gray-400 font-tech">STRESS</span>
                    <div className="hp-bar-container">
                      {Array.from({ length: player.maxStress }).map((_, i) => (
                        <div
                          key={i}
                          className={`stress-block ${i < player.stress ? 'stress-block-full' : ''}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-between text-xs sm:text-sm font-tech">
                    <span>
                      <span className="text-gray-400">SCHUTZ:</span>{' '}
                      <span className="text-cyan-300">
                        {player.korrodiert > 0 ? (
                          <span className="text-red-400" title="Korrodiert!">
                            {getEffectiveProtection(player)}
                          </span>
                        ) : (
                          getEffectiveProtection(player)
                        )}
                      </span>
                    </span>
                    <span>
                      <span className="text-gray-400">AKTIONEN:</span>{' '}
                      <span className="text-green-400">
                        {player.aktionen}/{player.maxAktionen}
                      </span>
                    </span>
                  </div>
                  <div className="flex justify-between text-xs sm:text-sm font-tech">
                    <span>
                      <span className="text-gray-400">AUSWEICHEN:</span>{' '}
                      <span className="text-cyan-300">{getAusweichenWert(player)}</span>
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm truncate font-tech">
                    <span className="text-gray-400">WAFFE:</span>{' '}
                    <span className="text-yellow-300">{player.waffe.name}</span>
                  </div>
                  {player.consumable && (
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-tech">
                      <span className="text-gray-400">ITEM:</span>
                      <div
                        className="w-5 h-5 flex-shrink-0"
                        dangerouslySetInnerHTML={{ __html: player.consumable.svg }}
                      />
                      <span className="text-yellow-300">{player.consumable.name}</span>
                    </div>
                  )}

                  {/* Status Badges */}
                  <div className="flex items-center gap-2 h-6">
                    {player.blutend > 0 && (
                      <div className="status-icon" title={`Blutend (${player.blutend})`}>
                        <svg viewBox="0 0 16 16">
                          <path d="M8 1C8 1 5 4 5 7C5 10 8 15 8 15C8 15 11 10 11 7C11 4 8 1 8 1Z" fill="#ef4444" />
                        </svg>
                      </div>
                    )}
                    {player.geschockt > 0 && (
                      <div className="status-icon" title={`Geschockt (${player.geschockt})`}>
                        <svg viewBox="0 0 16 16">
                          <path d="M8 0L6 7H11L8 16L10 9H5L8 0Z" fill="#facc15" />
                        </svg>
                      </div>
                    )}
                    {player.isBraced && (
                      <div className="status-icon" title="Verschanzt">
                        <svg viewBox="0 0 16 16">
                          <path d="M2 14h12v-1h-1v-2h-1v-2h-1v-2h-1v-1h-4v1h-1v2h-1v2h-1v2h-1z" fill="#94a3b8" />
                        </svg>
                      </div>
                    )}
                    {player.korrodiert > 0 && (
                      <div className="status-icon" title={`Korrodiert (${player.korrodiert})`}>
                        <svg viewBox="0 0 16 16">
                          <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 2a5 5 0 1 1 0 10A5 5 0 0 1 8 3z" fill="#a3e635" />
                          <path d="M6 6h4v1H6z M6 9h4v1H6z" fill="#4d7c0f" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {player.eigenart && (
                    <div className="mt-2 p-2 bg-gray-900/50 border-l-4 border-purple-400 font-tech">
                      <h4 className="font-bold text-purple-300 text-sm">{player.eigenart.name}</h4>
                      <p className="text-xs text-gray-300">{player.eigenart.description}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Enemy Card */}
            <div
              id="enemy-card"
              className={`p-3 sm:p-4 flex gap-3 sm:gap-4 items-center sm:items-start pixel-border ${
                enemy.isElite ? 'elite-glow' : ''
              }`}
              style={{
                borderImage: 'none',
                borderColor: '#ef4444',
                boxShadow: 'inset 0 0 0 4px #1f2937, inset 0 0 0 8px #ef4444',
              }}
            >
              <div
                className={`character-image-container w-20 h-20 flex-shrink-0 ${
                  enemyAnim === 'attack'
                    ? 'sprite-attack-enemy'
                    : enemyAnim === 'hit'
                    ? 'hit-shake hit-flash'
                    : 'sprite-idle'
                }`}
                style={{
                  borderImage: 'none',
                  borderColor: '#ef4444',
                }}
                dangerouslySetInnerHTML={{ __html: enemy.svg }}
              />
              <div className="flex-grow min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-white mb-2 font-tech truncate">
                  {enemy.name}
                </h2>
                <div className="space-y-2">
                  <div>
                    <span className="text-xs sm:text-sm text-gray-400 font-tech">BEDROHUNG</span>
                    <div className="hp-bar-container">
                      {Array.from({ length: enemy.maxHp }).map((_, i) => (
                        <div
                          key={i}
                          className="hp-block hp-block-enemy"
                          style={{
                            backgroundColor: i < enemy.hp ? '#ef4444' : 'transparent',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-between text-xs sm:text-sm font-tech">
                    <span>
                      <span className="text-gray-400">SCHUTZ:</span>{' '}
                      <span className="text-cyan-300">{enemy.schutz}</span>
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm truncate font-tech">
                    <span className="text-gray-400">WAFFE:</span>{' '}
                    <span className="text-yellow-300">{enemy.waffe.name}</span>
                  </div>

                  {/* Enemy Status Display */}
                  <div className="text-xs sm:text-sm text-yellow-400 h-6 flex items-center gap-2 font-tech font-bold">
                    {enemy.isDisarmed && <span>ENTWAFFNET </span>}
                    {enemy.isStunned && <span>BETÄUBT </span>}
                    {enemy.isChanneling && <span className="animate-pulse">KANALISIERT... </span>}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Dice display */}
          <div className="pixel-border mb-4 min-h-[70px]">
            <h3 className="text-cyan-400 mb-2 text-sm sm:text-base font-tech">WÜRFELERGEBNIS</h3>
            <div id="dice-display" className="dice-container">
              {diceRolls.map((roll, idx) => (
                <div
                  key={idx}
                  className={`dice ${roll.value >= 5 ? 'dice-success' : ''} ${
                    roll.isExploded ? 'dice-exploded' : ''
                  }`}
                >
                  {roll.value}
                </div>
              ))}
            </div>
          </div>

          {/* Actions panel */}
          <div className="pixel-border p-3 sm:p-4 mb-4 sm:mb-6 combat-actions">
            <h3 className="text-center font-bold mb-1 font-tech text-white">
              {isReacting ? 'REAGIEREN' : 'AKTIONEN WÄHLEN'}
            </h3>
            {isReacting && preview.reaction && (
              <p className="text-center text-xs sm:text-sm text-gray-400 font-tech mb-3" aria-live="polite">
                Ausweichprobe: {getAusweichenWert(player)} Würfel gegen {preview.reaction.dodgeTarget}+
              </p>
            )}
            {!isReacting && <div className="mb-2" />}

            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-4 sm:justify-center">
              {isReacting && preview.reaction ? (
                <>
                  <ActionButton
                    hotkey="A"
                    label="Ausweichen"
                    hint={player.isBraced ? 'verschanzt' : `Chance ${formatPercent(preview.reaction.dodgeChance)}`}
                    onClick={() => handleResolveReaction(true)}
                    disabled={player.isBraced}
                    title={player.isBraced ? 'Im verschanzten Zustand kein Ausweichen möglich!' : 'Gelingt die Probe, weichst du komplett aus und greifst zurück an.'}
                  />
                  <ActionButton
                    hotkey="T"
                    label="Treffer einstecken"
                    hint={preview.reaction.takeHitDamage > 0 ? `−${preview.reaction.takeHitDamage} LP` : 'Rüstung hält'}
                    onClick={() => handleResolveReaction(false)}
                    title="Sicherer Schaden nach Abzug deines Schutzes (ohne Zusatzeffekte des Gegners)."
                  />
                </>
              ) : (
                <>
                  <ActionButton
                    hotkey="1"
                    label={combat.aimBonus > 0 ? 'Gezielter Angriff (1)' : 'Angriff (1)'}
                    hint={attackHint(preview.attack)}
                    onClick={handlePlayerAttack}
                    disabled={!canPerform(combat, 'attack')}
                    title="Ø Schaden · Chance auf mindestens 1 Schaden"
                  />
                  <ActionButton
                    hotkey="2"
                    label="Verschanzen (1)"
                    hint={`Schutz ${getEffectiveProtection({ ...player, isBraced: true })}`}
                    onClick={handlePlayerBrace}
                    disabled={!canPerform(combat, 'brace')}
                    title="Verdoppelt deinen Schutz bis zum nächsten Zug – dann kein Ausweichen."
                  />
                  <ActionButton
                    hotkey="3"
                    label="Entwaffnen (1)"
                    hint={`Chance ${formatPercent(preview.disarm)}`}
                    onClick={handlePlayerDisarm}
                    disabled={!canPerform(combat, 'disarm')}
                    title="Schwächt den nächsten Angriff des Gegners."
                  />
                  <ActionButton
                    hotkey="4"
                    label="Zielen (1)"
                    hint="+2 Würfel"
                    onClick={handlePlayerAim}
                    disabled={!canPerform(combat, 'aim')}
                    title="Dein nächster Angriff oder Entwaffnen-Versuch erhält +2 Würfel."
                  />
                  <ActionButton
                    hotkey="5"
                    label="Gewaltig (2)"
                    hint={attackHint(preview.mighty)}
                    onClick={handlePlayerMightyAttack}
                    disabled={!canPerform(combat, 'mighty')}
                    title="Ø Schaden · Chance auf mindestens 1 Schaden"
                  />
                  {player.consumable && (
                    <ActionButton
                      hotkey="6"
                      label="Item (1)"
                      hint={player.consumable.name}
                      onClick={handleUseConsumable}
                      disabled={!canPerform(combat, 'item')}
                    />
                  )}
                  <ActionButton
                    hotkey="␣"
                    label="Beenden"
                    onClick={handleEndTurn}
                    disabled={!canPerform(combat, 'endTurn')}
                    title="Zug beenden (Leertaste oder Enter)"
                  />
                </>
              )}
            </div>
          </div>

          {/* Combat Log */}
          <div className="pixel-border p-3 sm:p-4 h-48 sm:h-56 overflow-y-auto">
            <h3 className="text-cyan-400 mb-2 text-sm sm:text-base font-tech">KAMPFPROTOKOLL</h3>
            <div ref={logContainerRef} className="space-y-1 font-mono text-sm max-h-[160px] overflow-y-auto" role="log" aria-live="polite" aria-relevant="additions">
              {combatLogs.map((log, idx) => (
                <div
                  key={idx}
                  className={`log-entry log-${log.type}`}
                  dangerouslySetInnerHTML={{ __html: log.message }}
                />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
