import { useEffect } from 'react';

/** Escape schließt das Fenster. */
export const useEscapeKey = (onClose: () => void): void => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
};
