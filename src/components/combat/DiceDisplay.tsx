import React from 'react';
import type { DieRoll } from '../../rules/dice';

/** Zuletzt geworfene Würfel. */
export const DiceDisplay: React.FC<{ rolls: DieRoll[] }> = ({ rolls: diceRolls }) => (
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
);
