import React from 'react';
import { getAusweichenWert, getEffectiveProtection } from '../../rules/combat';
import { formatNumber, formatPercent, type getCombatPreview } from '../../rules/combatPreview';
import type { AttackForecast } from '../../rules/probability';
import { canPerform, type CombatState, type PlayerAction } from '../../rules/combatEngine';
import { ActionButton } from './ActionButton';

interface ActionPanelProps {
  combat: CombatState;
  preview: ReturnType<typeof getCombatPreview>;
  onAct: (action: PlayerAction) => void;
  onEndTurn: () => void;
  onReact: (dodge: boolean) => void;
}

const attackHint = (f: AttackForecast) => `Ø ${formatNumber(f.expectedDamage)} · ${formatPercent(f.damageChance)}`;

/** Aktionsleiste: eigene Aktionen oder – wenn der Gegner angreift – die Reaktion. */
export const ActionPanel: React.FC<ActionPanelProps> = ({ combat, preview, onAct, onEndTurn, onReact }) => {
  const player = combat.player;
  const isReacting = combat.phase === 'reaction';

  return (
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
              onClick={() => onReact(true)}
              disabled={player.isBraced}
              title={player.isBraced ? 'Im verschanzten Zustand kein Ausweichen möglich!' : 'Gelingt die Probe, weichst du komplett aus und greifst zurück an.'}
            />
            <ActionButton
              hotkey="T"
              label="Treffer einstecken"
              hint={preview.reaction.takeHitDamage > 0 ? `−${preview.reaction.takeHitDamage} LP` : 'Rüstung hält'}
              onClick={() => onReact(false)}
              title="Sicherer Schaden nach Abzug deines Schutzes (ohne Zusatzeffekte des Gegners)."
            />
          </>
        ) : (
          <>
            <ActionButton
              hotkey="1"
              label={combat.aimBonus > 0 ? 'Gezielter Angriff (1)' : 'Angriff (1)'}
              hint={attackHint(preview.attack)}
              onClick={() => onAct('attack')}
              disabled={!canPerform(combat, 'attack')}
              title="Ø Schaden · Chance auf mindestens 1 Schaden"
            />
            <ActionButton
              hotkey="2"
              label="Verschanzen (1)"
              hint={`Schutz ${getEffectiveProtection({ ...player, isBraced: true })}`}
              onClick={() => onAct('brace')}
              disabled={!canPerform(combat, 'brace')}
              title="Verdoppelt deinen Schutz bis zum nächsten Zug – dann kein Ausweichen."
            />
            <ActionButton
              hotkey="3"
              label="Entwaffnen (1)"
              hint={`Chance ${formatPercent(preview.disarm)}`}
              onClick={() => onAct('disarm')}
              disabled={!canPerform(combat, 'disarm')}
              title="Schwächt den nächsten Angriff des Gegners."
            />
            <ActionButton
              hotkey="4"
              label="Zielen (1)"
              hint="+2 Würfel"
              onClick={() => onAct('aim')}
              disabled={!canPerform(combat, 'aim')}
              title="Dein nächster Angriff oder Entwaffnen-Versuch erhält +2 Würfel."
            />
            <ActionButton
              hotkey="5"
              label="Gewaltig (2)"
              hint={attackHint(preview.mighty)}
              onClick={() => onAct('mighty')}
              disabled={!canPerform(combat, 'mighty')}
              title="Ø Schaden · Chance auf mindestens 1 Schaden"
            />
            {player.consumable && (
              <ActionButton
                hotkey="6"
                label="Item (1)"
                hint={player.consumable.name}
                onClick={() => onAct('item')}
                disabled={!canPerform(combat, 'item')}
              />
            )}
            <ActionButton
              hotkey="␣"
              label="Beenden"
              onClick={onEndTurn}
              disabled={!canPerform(combat, 'endTurn')}
              title="Zug beenden (Leertaste oder Enter)"
            />
          </>
        )}
      </div>
    </div>
  );
};
