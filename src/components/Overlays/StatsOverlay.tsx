import React from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { getSeed } from '../../utils/random';
import type { Player } from '../../types/game';

interface StatsOverlayProps {
  player: Player;
  level: number;
  onClose: () => void;
}

export const StatsOverlay: React.FC<StatsOverlayProps> = ({ player, level, onClose }) => {
  useEscapeKey(onClose);
  const ausweichen = Math.ceil((player.schnelligkeit + player.geschick) / 2);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-[200]">
      <div className="bg-gray-800 text-gray-200 rounded-lg shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto relative border-2 border-cyan-400 overlay-content">
        <button
          onClick={onClose}
          className="absolute top-2 right-4 text-gray-400 hover:text-white text-4xl font-bold"
        >
          &times;
        </button>
        <h2 className="text-3xl font-bold text-cyan-400 font-tech mb-4">CHARAKTERWERTE</h2>
        
        <div className="grid grid-cols-2 gap-2 text-sm font-mono mb-4">
          <div className="bg-black/35 p-2"><span className="text-gray-400">NAME:</span> <span className="text-white font-bold">{player.name}</span></div>
          <div className="bg-black/35 p-2"><span className="text-gray-400">EBENE:</span> <span className="text-white font-bold">{level}</span></div>
          {getSeed() !== null && (
            <div className="bg-black/35 p-2 col-span-2"><span className="text-gray-400">SEED:</span> <span className="text-white font-bold">{getSeed()}</span></div>
          )}
          <div className="bg-black/35 p-2">
            <span className="text-gray-400">LEBENSPUNKTE:</span>{' '}
            <span className="text-blue-400 font-bold">
              {player.hp}/{player.maxHp}
              {player.boostHp > 0 && ` (+${player.boostHp} Boost)`}
            </span>
          </div>
          <div className="bg-black/35 p-2"><span className="text-gray-400">STRESS:</span> <span className="text-purple-400 font-bold">{player.stress}/{player.maxStress}</span></div>
          <div className="bg-black/35 p-2"><span className="text-gray-400">AKTIONEN:</span> <span className="text-green-400 font-bold">{player.aktionen}/{player.maxAktionen}</span></div>
          <div className="bg-black/35 p-2">
            <span className="text-gray-400">SCHUTZ:</span>{' '}
            <span className={player.korrodiert > 0 ? 'text-red-400 font-bold' : 'text-cyan-300 font-bold'}>
              {player.schutz - (player.korrodiert > 0 ? 1 : 0)}
              {player.korrodiert > 0 && ' (Korrodiert)'}
            </span>
          </div>
          <div className="bg-black/35 p-2"><span className="text-gray-400">NAHKAMPF-SKILL:</span> <span className="text-white font-bold">{player.nahkampfSkill}</span></div>
          <div className="bg-black/35 p-2"><span className="text-gray-400">AUSWEICHWERT:</span> <span className="text-cyan-300 font-bold">{ausweichen}</span></div>
          <div className="bg-black/35 p-2"><span className="text-gray-400">SCHNELLIGKEIT:</span> <span className="text-white">{player.schnelligkeit}</span></div>
          <div className="bg-black/35 p-2"><span className="text-gray-400">GESCHICK:</span> <span className="text-white">{player.geschick}</span></div>
          <div className="bg-black/35 p-2"><span className="text-gray-400">LOGIK:</span> <span className="text-white">{player.logik}</span></div>
          <div className="bg-black/35 p-2"><span className="text-gray-400">WILLENSKRAFT:</span> <span className="text-white">{player.willenskraft}</span></div>
        </div>

        <h3 className="text-cyan-300 font-bold border-b border-gray-700 pb-1 mt-4 mb-2">Ausrüstung</h3>
        <div className="text-sm font-mono space-y-1 mb-4">
          <div>
            <span className="text-gray-400">WAFFE:</span>{' '}
            <span className="text-yellow-400 font-bold">
              {player.waffe.name} (SP: {player.waffe.schadenspotential}, Wunden: {player.waffe.wunden})
            </span>
          </div>
          <div>
            <span className="text-gray-400">ITEM:</span>{' '}
            <span className="text-yellow-400 font-bold">
              {player.consumable ? player.consumable.name : '---'}
            </span>
          </div>
        </div>

        <h3 className="text-cyan-300 font-bold border-b border-gray-700 pb-1 mt-4 mb-2">Zustand</h3>
        <div className="text-sm font-mono space-y-1">
          {player.eigenart ? (
            <div>
              <span className="text-gray-400 font-bold">EIGENART:</span>{' '}
              <span className="text-purple-300 font-bold">{player.eigenart.name}</span>
              <p className="text-xs text-gray-400 mt-1 italic">{player.eigenart.description}</p>
            </div>
          ) : (
            <div className="text-gray-500 italic">Keine Verhaltensauffälligkeiten (Noch stabil).</div>
          )}
        </div>

        <button
          onClick={onClose}
          className="action-btn w-full mt-6"
        >
          Schließen
        </button>
      </div>
    </div>
  );
};
