import React from 'react';

interface ActionButtonProps {
  hotkey: string;
  label: string;
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}

/** Aktionsknopf mit Tastenkürzel und kleiner Vorschauzeile. */
export const ActionButton: React.FC<ActionButtonProps> = ({ hotkey, label, hint, onClick, disabled, title }) => (
  <button
    onClick={onClick}
    className="action-btn flex flex-col items-center justify-center leading-tight w-full sm:w-auto"
    disabled={disabled}
    title={title}
    aria-keyshortcuts={hotkey === '␣' ? 'Space Enter' : hotkey}
  >
    <span className="flex items-center gap-2">
      <kbd className="hotkey" aria-hidden="true">{hotkey}</kbd>
      <span>{label}</span>
    </span>
    {hint && <span className="action-hint">{hint}</span>}
  </button>
);
