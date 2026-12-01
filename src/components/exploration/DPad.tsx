import React from 'react';

interface DPadButtonProps {
  dir: string;
  label: string;
  onPress: (dir: string) => void;
  onRelease: () => void;
  children: React.ReactNode;
}

/** Steuerkreuz-Taste: reagiert sofort beim Berühren (nicht erst beim Loslassen). */
const DPadButton: React.FC<DPadButtonProps> = ({ dir, label, onPress, onRelease, children }) => (
  <button
    className="d-pad-btn"
    aria-label={label}
    onPointerDown={(e) => {
      e.preventDefault();
      (e.target as Element).setPointerCapture?.(e.pointerId);
      onPress(dir);
    }}
    onPointerUp={onRelease}
    onPointerCancel={onRelease}
    onLostPointerCapture={onRelease}
    onContextMenu={(e) => e.preventDefault()}
  >
    {children}
  </button>
);

interface DPadProps {
  onPress: (dir: string) => void;
  onRelease: () => void;
}

/** Steuerkreuz für Touch-Geräte: gedrückt halten = weiterlaufen. */
export const DPad: React.FC<DPadProps> = ({ onPress: startRepeat, onRelease: stopRepeat }) => (
  <div className="touch-only fixed left-1/2 -translate-x-1/2 z-20 grid-cols-3 gap-2 dpad" role="group" aria-label="Steuerkreuz">
    <div />
    <DPadButton dir="ArrowUp" label="Hoch" onPress={startRepeat} onRelease={stopRepeat}>▲</DPadButton>
    <div />
    <DPadButton dir="ArrowLeft" label="Links" onPress={startRepeat} onRelease={stopRepeat}>◄</DPadButton>
    <div />
    <DPadButton dir="ArrowRight" label="Rechts" onPress={startRepeat} onRelease={stopRepeat}>►</DPadButton>
    <div />
    <DPadButton dir="ArrowDown" label="Runter" onPress={startRepeat} onRelease={stopRepeat}>▼</DPadButton>
    <div />
  </div>
);
