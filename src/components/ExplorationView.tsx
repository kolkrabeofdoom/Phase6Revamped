import React, { useEffect, useRef } from 'react';
import { useHoldToMove } from '../hooks/useHoldToMove';
import { createMapRenderer, type MapRenderer, type MapScene } from './exploration/mapRenderer';
import { DPad } from './exploration/DPad';
import { ExplorationHud } from './exploration/ExplorationHud';
import { ExplorationToolbar, type ExplorationOverlay } from './exploration/ExplorationToolbar';

interface ExplorationViewProps extends MapScene {
  level: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenOverlay: (overlay: ExplorationOverlay) => void;
  onMove: (key: string) => void;
  incarnationCount: number;
}

/** Kartenansicht: Leinwand (mapRenderer), Leisten und Steuerung. */
export const ExplorationView: React.FC<ExplorationViewProps> = ({
  player,
  level,
  maze,
  fogOfWar,
  monsters,
  exit,
  traps,
  journalEntries,
  soundOn,
  onToggleSound,
  onOpenOverlay,
  onMove,
  incarnationCount,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<MapRenderer | null>(null);

  // Die Zeichenschleife holt sich die Szene über diese Referenz – so bleibt sie aktuell,
  // ohne dass der Renderer bei jedem Schritt neu aufgebaut wird.
  const sceneRef = useRef<MapScene>({ player, maze, fogOfWar, monsters, exit, traps, journalEntries });
  useEffect(() => {
    sceneRef.current = { player, maze, fogOfWar, monsters, exit, traps, journalEntries };
    rendererRef.current?.wake();
  }, [player, maze, fogOfWar, monsters, exit, traps, journalEntries]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = createMapRenderer(canvas, () => sceneRef.current);
    rendererRef.current = renderer;
    return () => {
      rendererRef.current = null;
      renderer?.destroy();
    };
  }, []);

  // Listen to keyboard movement
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      onMove(e.key);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onMove]);

  const { startRepeat, stopRepeat, joystick } = useHoldToMove(onMove);

  return (
    <div className="relative w-screen h-screen overflow-hidden text-gray-200">
      <canvas
        ref={canvasRef}
        className="fixed top-0 left-0 w-full h-full z-1 bg-[#111827] touch-none"
        {...joystick}
      />

      <ExplorationToolbar soundOn={soundOn} onToggleSound={onToggleSound} onOpenOverlay={onOpenOverlay} />
      <DPad onPress={startRepeat} onRelease={stopRepeat} />
      <ExplorationHud player={player} level={level} incarnationCount={incarnationCount} monstersLeft={monsters.length} />
    </div>
  );
};
