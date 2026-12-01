import React from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import type { Achievement } from '../../types/game';

interface AchievementsOverlayProps {
  achievements: Record<string, Achievement>;
  onClose: () => void;
}

export const AchievementsOverlay: React.FC<AchievementsOverlayProps> = ({ achievements, onClose }) => {
  useEscapeKey(onClose);
  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-[200]">
      <div className="bg-gray-800 text-gray-200 rounded-lg shadow-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto relative border-2 border-yellow-400 overlay-content">
        <button
          onClick={onClose}
          className="absolute top-2 right-4 text-gray-400 hover:text-white text-4xl font-bold"
        >
          &times;
        </button>
        <h2 className="text-3xl font-bold text-yellow-400 font-tech mb-4 uppercase">
          ERFOLGE
        </h2>

        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
          {Object.entries(achievements).map(([id, ach]) => (
            <div
              key={id}
              className={`achievement-entry flex items-center gap-4 p-3 border-b border-gray-700 last:border-b-0 transition-colors ${
                ach.unlocked ? 'bg-yellow-400/10' : ''
              }`}
            >
              <div
                className={`achievement-icon w-12 h-12 flex-shrink-0 p-1 border-2 ${
                  ach.unlocked
                    ? 'border-yellow-400 bg-yellow-400/20'
                    : 'border-gray-600 grayscale brightness-[0.4]'
                }`}
                dangerouslySetInnerHTML={{ __html: ach.icon }}
              />
              <div className={ach.unlocked ? '' : 'opacity-60'}>
                <h4 className={`font-bold font-tech ${ach.unlocked ? 'text-yellow-300' : 'text-gray-400'}`}>
                  {ach.unlocked ? ach.name : '???'}
                </h4>
                <p className="text-xs text-gray-400 font-mono mt-0.5">
                  {ach.unlocked ? ach.desc : 'Noch nicht freigeschaltet.'}
                </p>
              </div>
            </div>
          ))}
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
