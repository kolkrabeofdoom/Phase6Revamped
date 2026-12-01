import React, { useEffect, useRef } from 'react';
import type { LogEntry } from '../../types/game';

/** Kampfprotokoll, neueste Meldung oben. */
export const CombatLog: React.FC<{ logs: LogEntry[] }> = ({ logs: combatLogs }) => {
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (logContainerRef.current) logContainerRef.current.scrollTop = 0;
  }, [combatLogs]);

  return (
    <div className="pixel-border p-3 sm:p-4 h-48 sm:h-56 overflow-y-auto">
      <h3 className="text-cyan-400 mb-2 text-sm sm:text-base font-tech">KAMPFPROTOKOLL</h3>
      <div ref={logContainerRef} className="space-y-1 font-mono text-sm max-h-[160px] overflow-y-auto" role="log" aria-live="polite" aria-relevant="additions">
        {combatLogs.map((log, idx) => (
          <div
            key={idx}
            className={`log-entry log-${log.type}`}
            dangerouslySetInnerHTML={{ __html: log.message }}
          />
        ))}
      </div>
    </div>
  );
};
