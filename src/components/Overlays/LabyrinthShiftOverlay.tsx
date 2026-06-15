import React, { useEffect } from 'react';

interface LabyrinthShiftOverlayProps {
  onClose: () => void;
}

export const LabyrinthShiftOverlay: React.FC<LabyrinthShiftOverlayProps> = ({ onClose }) => {
  useEffect(() => {
    const handleKeyDown = () => {
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-[200] cursor-pointer"
    >
      <div
        className="pixel-border text-center p-8 max-w-lg animate-pulse"
        style={{
          borderColor: '#ef4444',
          boxShadow: 'inset 0 0 0 4px #1f2937, inset 0 0 0 8px #ef4444',
        }}
      >
        <h2 className="text-2xl font-bold text-red-400 mb-4 tracking-wider font-tech">
          REALITÄTSVERZERRUNG ENTDECKT
        </h2>
        <p className="text-lg text-gray-200 font-tech">
          "Oh mein Gott! Das Labyrinth verändert seine Form! Die Gänge leben!"
        </p>
        <p className="text-xs text-gray-500 mt-6 animate-bounce">
          Klicken oder beliebige Taste drücken zum Fortfahren
        </p>
      </div>
    </div>
  );
};
