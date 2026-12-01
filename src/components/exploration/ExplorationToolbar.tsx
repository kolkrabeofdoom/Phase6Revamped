import React from 'react';
import { SoundToggle } from '../SoundToggle';
import { HelpButton, SettingsButton } from '../HudButtons';

export type ExplorationOverlay = 'help' | 'stats' | 'killList' | 'achievements' | 'log' | 'settings';

interface ExplorationToolbarProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenOverlay: (overlay: ExplorationOverlay) => void;
}

/** Obere Leiste der Karte: Logo und die Knöpfe für Erfolge, Werte, Hilfe usw. */
export const ExplorationToolbar: React.FC<ExplorationToolbarProps> = ({ soundOn, onToggleSound, onOpenOverlay }) => (
  <div className="fixed top-4 left-4 right-4 z-10 flex justify-between items-start pointer-events-none">
    {/* Fill left space to align elements */}
    <div className="hidden sm:block w-16 h-10" />

    <div className="hidden sm:flex flex-col items-center select-none">
      <svg className="w-16 h-16" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <path d="M50 10 L90 50 L50 90 L10 50 Z" stroke="#9575cd" strokeWidth="3" fill="none" style={{ filter: 'drop-shadow(0 0 2px #512da8)' }} />
        <circle cx="50" cy="50" r="25" stroke="#9575cd" strokeWidth="3" fill="none" />
        <path d="M50 25 L75 50 L50 75 L25 50 Z" stroke="#9575cd" strokeWidth="3" fill="none" />
        <path d="M50 10 L50 25 M90 50 L75 50 M50 90 L50 75 M10 50 L25 50" stroke="#9575cd" strokeWidth="3" fill="none" />
      </svg>
      <div className="font-tech text-cyan-400 text-sm tracking-widest -mt-2" style={{ textShadow: '0 0 5px #7e57c2' }}>
        PHASE SIX
      </div>
    </div>

    <div className="flex gap-2 pointer-events-auto ml-auto sm:ml-0">
      <button
        onClick={() => onOpenOverlay('achievements')}
        className="sound-toggle-btn border-[#facc15]"
        title="Erfolge"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-yellow-300">
          <path d="M12 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-2" />
          <path d="M12 12h10l-4-4 4-4h-10V2h10v20h-10z" />
        </svg>
      </button>
      <button
        onClick={() => onOpenOverlay('killList')}
        className="sound-toggle-btn border-cyan-400"
        title="Besiegte Monster"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
          <path d="M10 21H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h10c.22 0 .44.02.65.05.28.03.55.08.82.14l.2.05.2.06.18.06.2.07.18.08.2.09.16.09c.27.15.53.34.77.56l.24.24c.48.48.87 1.03 1.12 1.62l.16.37c.07.2.14.4.19.6.05.2.09.4.12.61.03.21.05.43.05.65v3a2 2 0 0 1-2 2h-1.5m-5-2v-4m-4 4v-4m8 4v-4m-4 4h4m6-12v4m-4-4v4m8-4v4m-4-4h4" />
          <path d="M4 7V5a2 2 0 0 1 2-2h2" />
          <path d="M20 15V9a2 2 0 0 0-2-2h-2" />
        </svg>
      </button>
      <button
        onClick={() => onOpenOverlay('stats')}
        className="sound-toggle-btn border-cyan-400"
        title="Charakterwerte"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      </button>
      <button
        onClick={() => onOpenOverlay('log')}
        className="sound-toggle-btn border-cyan-400"
        title="Kampfprotokoll-Archiv"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
      </button>
      <HelpButton onClick={() => onOpenOverlay('help')} />
      <SettingsButton onClick={() => onOpenOverlay('settings')} />
      <SoundToggle soundOn={soundOn} onToggle={onToggleSound} />
    </div>
  </div>
);
