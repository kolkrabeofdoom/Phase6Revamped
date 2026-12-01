import type React from 'react';
import { useCallback, useEffect, useRef } from 'react';

const JOY_DEADZONE = 24;

/**
 * Touch-Steuerung: Gedrückt halten wiederholt den Schritt (sofort, dann nach 260 ms
 * alle 150 ms). Liefert Start/Stopp für das Steuerkreuz und die Zeiger-Handler für
 * den virtuellen Joystick (Finger auf die Karte, in eine Richtung ziehen und halten).
 */
export const useHoldToMove = (onMove: (key: string) => void) => {
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);
  const repeatRef = useRef<{ dir: string | null; timer: ReturnType<typeof setTimeout> | null }>({ dir: null, timer: null });

  const stopRepeat = useCallback(() => {
    if (repeatRef.current.timer) clearTimeout(repeatRef.current.timer);
    repeatRef.current = { dir: null, timer: null };
  }, []);

  const startRepeat = useCallback((dir: string) => {
    if (repeatRef.current.dir === dir) return;
    stopRepeat();
    const tick = (delay: number) => {
      repeatRef.current.timer = setTimeout(() => {
        onMoveRef.current(dir);
        tick(150);
      }, delay);
    };
    repeatRef.current.dir = dir;
    onMoveRef.current(dir);
    tick(260);
  }, [stopRepeat]);

  useEffect(() => stopRepeat, [stopRepeat]);

  const joyRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const onJoyDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    joyRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onJoyMove = (e: React.PointerEvent) => {
    const j = joyRef.current;
    if (!j || j.id !== e.pointerId) return;
    const dx = e.clientX - j.x;
    const dy = e.clientY - j.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < JOY_DEADZONE) {
      stopRepeat();
      return;
    }
    startRepeat(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dy > 0 ? 'ArrowDown' : 'ArrowUp');
  };
  const onJoyEnd = (e: React.PointerEvent) => {
    if (joyRef.current?.id !== e.pointerId) return;
    joyRef.current = null;
    stopRepeat();
  };

  return { startRepeat, stopRepeat, joystick: { onPointerDown: onJoyDown, onPointerMove: onJoyMove, onPointerUp: onJoyEnd, onPointerCancel: onJoyEnd } };
};
