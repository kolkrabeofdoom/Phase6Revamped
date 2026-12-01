import React, { useEffect, useRef } from 'react';
import { SoundToggle } from './SoundToggle';
import { createSequenceMatcher, KONAMI_CODE, tokenForKey, tokenForSwipe } from '../utils/cheats';

interface IntroScreenProps {
  soundOn: boolean;
  onToggleSound: () => void;
  /** `konami`: Lauf mit Konami-Code starten (unverwundbar). */
  onStart: (konami?: boolean) => void;
}

const DIRECTIONS = 8; // ↑ ↑ ↓ ↓ ← → ← → – danach B und A

export const IntroScreen: React.FC<IntroScreenProps> = ({
  soundOn,
  onToggleSound,
  onStart,
}) => {
  const logoText = "PHASE SIX";
  const matcher = useRef(createSequenceMatcher(KONAMI_CODE));
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const onStartRef = useRef(onStart);
  useEffect(() => {
    onStartRef.current = onStart;
  }, [onStart]);

  // Tastatur: Enter/Leertaste starten, Pfeile + B + A ergeben den Konami-Code
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('button')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartRef.current(false);
        return;
      }
      const token = tokenForKey(e.key);
      if (!token) return;
      e.preventDefault();
      if (matcher.current.push(token)) onStartRef.current(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Zeiger (Finger/Maus): Wischen = Richtung, Tippen = Start bzw. B und A nach den 8 Richtungen
  const isOnButton = (e: React.PointerEvent) => !!(e.target as HTMLElement).closest('button');
  const onPointerDown = (e: React.PointerEvent) => {
    if (isOnButton(e)) return;
    pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const p = pointer.current;
    pointer.current = null;
    if (!p || p.id !== e.pointerId || isOnButton(e)) return;
    const swipe = tokenForSwipe(e.clientX - p.x, e.clientY - p.y);
    if (swipe) {
      matcher.current.push(swipe);
      return;
    }
    const progress = matcher.current.progress();
    if (progress >= DIRECTIONS) {
      if (matcher.current.push(progress === DIRECTIONS ? 'b' : 'a')) onStartRef.current(true);
      return;
    }
    onStartRef.current(false);
  };

  return (
    <div
      id="intro-screen"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (pointer.current = null)}
      role="button"
      aria-label="Spiel starten"
      className="touch-none fixed inset-0 w-screen h-screen bg-[radial-gradient(circle,_#1a0f24_0%,_#000000_100%)] text-[#a39ead] flex flex-col items-center justify-center z-[1000] cursor-pointer overflow-hidden font-serif"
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
        KLICKEN ODER ENTER, UM DEN ABGRUND ZU BETRETEN
      </p>
    </div>
  );
};
