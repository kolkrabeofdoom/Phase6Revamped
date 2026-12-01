import React from 'react';
import type { Player } from '../../types/game';

interface ExplorationHudProps {
  player: Player;
  level: number;
  incarnationCount: number;
  monstersLeft: number;
}

/** Statusleiste der Karte: Ebene, Leben, Stress, Ausrüstung. */
export const ExplorationHud: React.FC<ExplorationHudProps> = ({ player, level, incarnationCount, monstersLeft }) => (
  <div
    id="exploration-ui"
    className="fixed top-[4.25rem] md:top-auto md:bottom-5 left-1/2 -translate-x-1/2 z-10 bg-gray-900/90 text-gray-300 px-3 py-2 md:px-6 md:py-4 border-4 border-cyan-700 select-none max-w-[95vw] w-full md:w-auto"
    style={{
      boxShadow: 'inset 0 0 0 4px #1f2937, inset 0 0 0 8px #22d3ee',
    }}
  >
    <div className="flex flex-wrap justify-center items-center gap-x-4 md:gap-x-6 gap-y-1 md:gap-y-2 text-xs sm:text-sm font-tech">
      <div>
        <span className="text-gray-400">EBENE: </span>
        <span className="text-base md:text-lg text-cyan-400 font-bold">{level}</span>
      </div>
      <div>
        <span className="text-gray-400">LEBEN: </span>
        <span className="text-base md:text-lg text-blue-400 font-bold">
          {player.hp}/{player.maxHp}
          {player.boostHp > 0 && (
            <span className="text-green-400"> (+{player.boostHp})</span>
          )}
        </span>
      </div>
      <div>
        <span className="text-gray-400">STRESS: </span>
        <span className="text-base md:text-lg text-purple-400 font-bold">
          {player.stress}/{player.maxStress}
        </span>
      </div>
      <div>
        <span className="text-gray-400">WAFFE: </span>
        <span className="text-base md:text-lg text-yellow-400 font-bold">{player.waffe.name}</span>
      </div>
      <div>
        <span className="text-gray-400">ITEM: </span>
        <span className="text-base md:text-lg text-yellow-400 font-bold">
          {player.consumable ? player.consumable.name : '---'}
        </span>
      </div>
      {player.godMode && (
        <div className="god-badge" title="IDDQD – unverwundbar">IDDQD</div>
      )}
      <div>
        <span className="text-gray-400">INKARNATION: </span>
        <span className="text-base md:text-lg text-purple-300 font-bold">{incarnationCount}</span>
      </div>
      <div>
        <span className="text-gray-400 text-red-400 font-bold">
          MONSTER ÜBRIG: {monstersLeft}
        </span>
      </div>
    </div>
  </div>
);
