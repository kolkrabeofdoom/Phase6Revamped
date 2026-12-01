import React from 'react';

interface HudButtonProps {
  onClick: () => void;
}

/** Knopf „Spielanleitung“ (Karte und Kampf). */
export const HelpButton: React.FC<HudButtonProps> = ({ onClick }) => (
  <button
    onClick={onClick}
    className="sound-toggle-btn border-cyan-400"
    title="Spielanleitung"
  >
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  </button>
);

/** Knopf „Einstellungen“ (Karte und Kampf). */
export const SettingsButton: React.FC<HudButtonProps> = ({ onClick }) => (
  <button
    onClick={onClick}
    className="sound-toggle-btn border-cyan-400"
    title="Einstellungen (Lautstärke)"
    aria-label="Einstellungen"
  >
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300" aria-hidden="true">
      <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  </button>
);
