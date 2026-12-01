import React from 'react';
import { SoundToggle } from '../SoundToggle';
import { HelpButton, SettingsButton } from '../HudButtons';

interface CombatHeaderProps {
  monstersLeft: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenHelp: () => void;
  onOpenSettings?: () => void;
}

/** Kopfzeile des Kampfbildschirms. */
export const CombatHeader: React.FC<CombatHeaderProps> = ({ monstersLeft, soundOn, onToggleSound, onOpenHelp, onOpenSettings }) => (
  <header className="text-center mb-3 sm:mb-6 relative select-none grid grid-cols-[1fr_auto] items-center gap-x-2 md:block">
    <h1 className="text-left md:text-center text-2xl sm:text-3xl md:text-4xl font-bold text-cyan-400 tracking-wider font-tech">
      KAMPFMODUS
    </h1>
    <div className="col-span-2 flex justify-start md:justify-center items-center gap-4 mt-1 md:mt-2">
      <p className="text-cyan-400 text-base sm:text-lg font-tech">
        MONSTER ÜBRIG: {monstersLeft}
      </p>
    </div>
    <div className="col-start-2 row-start-1 flex justify-end gap-2 md:absolute md:top-0 md:right-0">
      <HelpButton onClick={onOpenHelp} />
      {onOpenSettings && <SettingsButton onClick={onOpenSettings} />}
      <SoundToggle soundOn={soundOn} onToggle={onToggleSound} />
    </div>
  </header>
);
