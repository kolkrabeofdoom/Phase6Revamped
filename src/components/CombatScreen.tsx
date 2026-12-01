import React from 'react';
import type { Player, EnemyTemplate } from '../types/game';
import { useCombat } from '../hooks/useCombat';
import { CombatHeader } from './combat/CombatHeader';
import { PlayerCard } from './combat/PlayerCard';
import { EnemyCard } from './combat/EnemyCard';
import { DiceDisplay } from './combat/DiceDisplay';
import { ActionPanel } from './combat/ActionPanel';
import { CombatLog } from './combat/CombatLog';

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

/**
 * Kampfbildschirm: reine Anzeige. Den Ablauf steuert useCombat, die Regeln
 * liegen in rules/combatEngine.ts.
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
  const { combat, preview, diceRolls, combatLogs, damagePopups, playerAnim, enemyAnim, shakeContainer, turnIndicator, act, endTurn, react } =
    useCombat({ initialPlayer, initialEnemy, godMode, onCombatEnd, onUnlockAchievement });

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


      <CombatHeader
        monstersLeft={monstersLeft}
        soundOn={soundOn}
        onToggleSound={onToggleSound}
        onOpenHelp={onOpenHelp}
        onOpenSettings={onOpenSettings}
      />

      <main>
        <div id="combat-screen" className="block select-none">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-4">
            <PlayerCard player={combat.player} anim={playerAnim} />
            <EnemyCard enemy={combat.enemy} anim={enemyAnim} />
          </div>

          <DiceDisplay rolls={diceRolls} />
          <ActionPanel combat={combat} preview={preview} onAct={act} onEndTurn={endTurn} onReact={react} />
          <CombatLog logs={combatLogs} />
        </div>
      </main>
    </div>
  );
};
