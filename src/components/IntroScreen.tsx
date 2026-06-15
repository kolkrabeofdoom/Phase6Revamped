import React from 'react';
import { SoundToggle } from './SoundToggle';

interface IntroScreenProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onStart: () => void;
}

export const IntroScreen: React.FC<IntroScreenProps> = ({
  soundOn,
  onToggleSound,
  onStart,
}) => {
  const logoText = "PHASE SIX";

  return (
    <div
      id="intro-screen"
      onClick={onStart}
      className="fixed inset-0 w-screen h-screen bg-[radial-gradient(circle,_#1a0f24_0%,_#000000_100%)] text-[#a39ead] flex flex-col items-center justify-center z-[1000] cursor-pointer overflow-hidden font-serif"
    >
      <div id="raster-bars"></div>
      
      <SoundToggle
        soundOn={soundOn}
        onToggle={onToggleSound}
        className="absolute top-4 right-4"
      />

      <svg id="arcane-symbol" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <path d="M50 10 L90 50 L50 90 L10 50 Z" />
        <circle cx="50" cy="50" r="25" />
        <path d="M50 25 L75 50 L50 75 L25 50 Z" />
        <path d="M50 10 L50 25 M90 50 L75 50 M50 90 L50 75 M10 50 L25 50" />
      </svg>

      <div
        id="intro-logo"
        className="text-4xl sm:text-6xl font-normal tracking-[0.5rem] z-10 flex select-none font-tech"
      >
        {logoText.split('').map((char, index) => (
          <span
            key={index}
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            {char === ' ' ? '\u00A0' : char}
          </span>
        ))}
      </div>

      <p
        id="intro-prompt"
        className="absolute bottom-[15%] text-base text-[#71698a] tracking-[0.1rem] opacity-0 z-10 font-tech"
      >
        KLICKEN UM DEN ABGRUND ZU BETRETEN
      </p>
    </div>
  );
};
