import React from 'react';

interface TrapOverlayProps {
  message: string;
  diceRolls: { value: number; isExploded: boolean }[];
  onContinue: () => void;
}

export const TrapOverlay: React.FC<TrapOverlayProps> = ({
  message,
  diceRolls,
  onContinue,
}) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center p-4 z-[200]">
      <div
        className="pixel-border text-center p-8 max-w-lg"
        style={{
          borderImage: 'none',
          borderColor: '#f97316',
          boxShadow: 'inset 0 0 0 4px #1f2937, inset 0 0 0 8px #f97316',
        }}
      >
        <h2 className="text-2xl font-bold text-orange-400 mb-4 tracking-wider">FALLE AUSGELÖST!</h2>
        
        <div id="trap-animation-container" className="mx-auto mb-4 w-20 h-20">
          <svg viewBox="0 0 16 16" style={{ animation: 'trap-snap 0.5s steps(2, end) forwards' }}>
            <rect x="2" y="7" width="12" height="2" fill="#71717a" />
            <rect x="2" y="2" width="1" height="12" fill="#71717a" />
            <rect x="13" y="2" width="1" height="12" fill="#71717a" />
            <g style={{ transformOrigin: 'center', animation: 'spikes-out 0.5s steps(2, end) forwards' }}>
              <rect x="4" y="7" width="1" height="2" fill="#ef4444" />
              <rect x="6" y="7" width="1" height="2" fill="#ef4444" />
              <rect x="8" y="7" width="1" height="2" fill="#ef4444" />
              <rect x="10" y="7" width="1" height="2" fill="#ef4444" />
            </g>
          </svg>
        </div>

        <p className="text-lg text-gray-200 mb-6 font-tech" dangerouslySetInnerHTML={{ __html: message }} />

        <div className="min-h-[30px] mb-4">
          <h3 className="text-cyan-400 mb-2 text-sm sm:text-base font-tech">AUSWEICHPROBE</h3>
          <div className="dice-container justify-center">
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

        <button
          onClick={onContinue}
          className="action-btn bg-orange-600 hover:bg-orange-500 text-white font-bold py-2 px-6 rounded-md shadow-lg mt-6"
        >
          Weiter
        </button>
      </div>
    </div>
  );
};
