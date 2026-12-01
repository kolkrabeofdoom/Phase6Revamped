import React from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import type { LogEntry } from '../../types/game';

interface LogOverlayProps {
  logs: LogEntry[];
  onClose: () => void;
}

export const LogOverlay: React.FC<LogOverlayProps> = ({ logs, onClose }) => {
  useEscapeKey(onClose);
  const formatTimestamp = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleString('de-DE', {
        year: '2-digit',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-[200]">
      <div className="bg-gray-800 text-gray-200 rounded-lg shadow-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto relative border-2 border-cyan-400 overlay-content">
        <button
          onClick={onClose}
          className="absolute top-2 right-4 text-gray-400 hover:text-white text-4xl font-bold"
        >
          &times;
        </button>
        <h2 className="text-3xl font-bold text-cyan-400 font-tech mb-4 uppercase">
          KAMPFPROTOKOLL-ARCHIV
        </h2>
        
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1 font-mono text-sm">
          {logs.length === 0 ? (
            <p className="text-center text-gray-400 italic my-8">
              Das Archiv ist leer. Stürze dich in den Kampf, um es zu füllen.
            </p>
          ) : (
            logs.map((log, idx) => (
              <div
                key={idx}
                className={`log-entry log-${log.type} text-left pl-3 border-l-2 mb-2 transition-all duration-300`}
              >
                <span className="text-gray-500 mr-2">[{formatTimestamp(log.timestamp)}]</span>
                <span dangerouslySetInnerHTML={{ __html: log.message }} />
              </div>
            ))
          )}
        </div>

        <button
          onClick={onClose}
          className="action-btn w-full mt-6"
        >
          Schließen
        </button>
      </div>
    </div>
  );
};
