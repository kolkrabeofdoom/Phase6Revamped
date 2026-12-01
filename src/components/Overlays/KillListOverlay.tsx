import React from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import type { EnemyTemplate } from '../../types/game';

interface KillListOverlayProps {
  killedEnemies: EnemyTemplate[];
  level: number;
  onClose: () => void;
}

export const KillListOverlay: React.FC<KillListOverlayProps> = ({ killedEnemies, level, onClose }) => {
  useEscapeKey(onClose);
  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-[200]">
      <div className="bg-gray-800 text-gray-200 rounded-lg shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto relative border-2 border-cyan-400 overlay-content">
        <button
          onClick={onClose}
          className="absolute top-2 right-4 text-gray-400 hover:text-white text-4xl font-bold"
        >
          &times;
        </button>
        <h2 className="text-3xl font-bold text-cyan-400 font-tech mb-4 uppercase">
          NEUTRALISIERTE ZIELE (EBENE {level})
        </h2>
        
        <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
          {killedEnemies.length === 0 ? (
            <p className="text-center text-gray-400 font-mono italic my-8">
              Noch keine Ziele auf dieser Ebene ausgeschaltet.
            </p>
          ) : (
            killedEnemies.map((enemy, idx) => (
              <div
                key={idx}
                className="kill-list-entry flex items-center gap-4 p-2 border-b border-gray-700 last:border-b-0"
              >
                <div
                  className="kill-list-img w-10 h-10 flex-shrink-0 bg-gray-900 p-1 border-2 border-cyan-600/80"
                  dangerouslySetInnerHTML={{ __html: enemy.svg }}
                />
                <div>
                  <h4 className="font-bold text-white font-tech">{enemy.name}</h4>
                  <p className="text-xs text-gray-400 italic font-mono">"{enemy.kill_desc}"</p>
                </div>
              </div>
            ))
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
