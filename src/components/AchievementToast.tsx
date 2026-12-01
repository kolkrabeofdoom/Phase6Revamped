import React, { useEffect, useState } from 'react';
import type { Achievement } from '../types/game';

interface AchievementToastProps {
  /** Warteschlange freigeschalteter Erfolge (älteste zuerst). */
  queue: Achievement[];
  /** Der vorderste Erfolg wurde gezeigt und kann entfernt werden. */
  onShown: () => void;
}

export const TOAST_DURATION = 3800;

/** Einblendung „Erfolg freigeschaltet“ – zeigt mehrere Erfolge nacheinander. */
export const AchievementToast: React.FC<AchievementToastProps> = ({ queue, onShown }) => {
  const current = queue[0];
  // Ausblenden gilt nur für den Erfolg, für den es gesetzt wurde
  const [leavingFor, setLeavingFor] = useState<Achievement | null>(null);
  const leaving = !!current && leavingFor === current;

  useEffect(() => {
    if (!current) return;
    const out = setTimeout(() => setLeavingFor(current), TOAST_DURATION - 400);
    const done = setTimeout(onShown, TOAST_DURATION);
    return () => {
      clearTimeout(out);
      clearTimeout(done);
    };
  }, [current, onShown]);

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[300] w-[min(92vw,26rem)] pointer-events-none" role="status" aria-live="polite">
      {current && (
        <div className={`achievement-toast ${leaving ? 'achievement-toast-out' : ''}`} key={current.name} onClick={onShown}>
          <div className="achievement-toast-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: current.icon }} />
          <div className="min-w-0">
            <div className="achievement-toast-label">Erfolg freigeschaltet</div>
            <div className="achievement-toast-name">{current.name}</div>
            <div className="achievement-toast-desc">{current.desc}</div>
          </div>
        </div>
      )}
    </div>
  );
};
