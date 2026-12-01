import React, { useCallback, useEffect, useRef } from 'react';
import type { Player, MazeCell, EnemyTemplate } from '../types/game';
import { SoundToggle } from './SoundToggle';

interface ExplorationViewProps {
  player: Player;
  level: number;
  maze: MazeCell[][];
  fogOfWar: { revealed: boolean; visible: boolean }[][];
  monsters: { x: number; y: number; data: EnemyTemplate }[];
  exit: { x: number; y: number };
  traps: { x: number; y: number; triggered: boolean }[];
  journalEntries: { x: number; y: number; id: number; title: string; text: string }[];
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenOverlay: (overlay: 'help' | 'stats' | 'killList' | 'achievements' | 'log' | 'settings') => void;
  onMove: (key: string) => void;
  incarnationCount: number;
}

/** „Weniger Bewegung“ im System → kein Pulsieren auf der Karte. */
const reducedMotionQuery =
  typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const reducedMotion = (): boolean => reducedMotionQuery?.matches ?? false;

const spriteCache = new Map<string, HTMLImageElement>();

const getSprite = (data: EnemyTemplate): HTMLImageElement | null => {
  let img = spriteCache.get(data.id);
  if (!img) {
    img = new Image();
    img.src = 'data:image/svg+xml;base64,' + btoa(data.svg);
    spriteCache.set(data.id, img);
  }
  return img.complete && img.naturalWidth ? img : null;
};

const outlineCache = new Map<string, HTMLCanvasElement>();

/** Einfarbige Form des Sprites (für Kontur/Silhouette), 64×64 Pixel. */
const tinted = (img: HTMLImageElement, color: string): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, 64, 64);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, 64, 64);
  return c;
};

/** Kontur: Form in Bedrohungsfarbe (hebt auch dunkle Monster vom Boden ab), 1 Sprite-Pixel nach allen Seiten versetzt. */
const getOutline = (data: EnemyTemplate, color: string): HTMLCanvasElement | null => {
  const key = data.id + color;
  const cached = outlineCache.get(key);
  if (cached) return cached;
  const img = getSprite(data);
  if (!img) return null;
  const shape = tinted(img, color);
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4]]) g.drawImage(shape, dx, dy);
  outlineCache.set(key, c);
  return c;
};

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
  const animationFrameIdRef = useRef<number | null>(null);
  /** Weckt die Zeichenschleife, wenn sie mangels Bewegung pausiert. */
  const wakeRef = useRef<() => void>(() => {});
  const cameraRef = useRef({ x: player.x * 32, y: player.y * 32 });

  // References to keep loop variables fresh
  const playerRef = useRef(player);
  const mazeRef = useRef(maze);
  const fogOfWarRef = useRef(fogOfWar);
  const monstersRef = useRef(monsters);
  const exitRef = useRef(exit);
  const trapsRef = useRef(traps);
  const journalEntriesRef = useRef(journalEntries);

  // Images loaded once
  const playerImageRef = useRef<HTMLImageElement | null>(null);
  const journalIconRef = useRef<HTMLImageElement | null>(null);
  const trapIconRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    playerRef.current = player;
    mazeRef.current = maze;
    fogOfWarRef.current = fogOfWar;
    monstersRef.current = monsters;
    exitRef.current = exit;
    trapsRef.current = traps;
    journalEntriesRef.current = journalEntries;
    wakeRef.current();
  }, [player, maze, fogOfWar, monsters, exit, traps, journalEntries]);

  // Load images
  useEffect(() => {
    const pImg = new Image();
    pImg.src = 'data:image/svg+xml;base64,' + btoa(player.svg);
    playerImageRef.current = pImg;

    const jIcon = new Image();
    jIcon.src = 'data:image/svg+xml;base64,' + btoa(
      `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><path d="M3 1h10v14H3z" fill="#a16207"/><path d="M4 2h8v12H4z" fill="#fef08a"/><path d="M5 4h6v1H5zM5 6h6v1H5zM5 8h6v1H5zM5 10h4v1H5z" fill="#ca8a04"/></svg>`
    );
    journalIconRef.current = jIcon;

    const tIcon = new Image();
    tIcon.src = 'data:image/svg+xml;base64,' + btoa(
      `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="10" height="10" fill="#4a5568"/><rect x="4" y="4" width="8" height="8" fill="#2d3748"/><path d="M5 5l6 6m0-6l-6 6" stroke="#ef4444" stroke-width="2"/></svg>`
    );
    trapIconRef.current = tIcon;
  }, [player.svg]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tileSize = 32;
    const PIXELS_PER_TILE = 8;
    const WALL_COLORS = ['#3a4456', '#414c5e', '#343d4e'];
    const FLOOR_COLORS = ['#22222c', '#252530', '#1e1e28'];

    // Logische Größe (CSS-Pixel) und Geräte-Pixelverhältnis (HiDPI/Zoom)
    let dpr = 1;
    let viewW = 0;
    let viewH = 0;

    // Vorgerenderte Kacheln: Das Pixelmuster hängt nur von (x·7 + y·13) mod 3 ab,
    // also gibt es je 3 Varianten für Wand und Boden.
    let tiles: { wall: HTMLCanvasElement[]; floor: HTMLCanvasElement[] } = { wall: [], floor: [] };
    const buildTile = (colors: string[], variant: number) => {
      const size = Math.round(tileSize * dpr);
      const tile = document.createElement('canvas');
      tile.width = size;
      tile.height = size;
      const tctx = tile.getContext('2d')!;
      const step = size / PIXELS_PER_TILE;
      for (let py = 0; py < PIXELS_PER_TILE; py++) {
        for (let px = 0; px < PIXELS_PER_TILE; px++) {
          tctx.fillStyle = colors[(variant + px * 5 + py * 3) % colors.length];
          const x0 = Math.round(px * step);
          const y0 = Math.round(py * step);
          tctx.fillRect(x0, y0, Math.round((px + 1) * step) - x0, Math.round((py + 1) * step) - y0);
        }
      }
      return tile;
    };
    const buildTiles = () => {
      tiles = {
        wall: [0, 1, 2].map((v) => buildTile(WALL_COLORS, v)),
        floor: [0, 1, 2].map((v) => buildTile(FLOOR_COLORS, v)),
      };
    };

    const resizeCanvas = () => {
      dpr = window.devicePixelRatio || 1;
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      // Größenänderung setzt den Kontext zurück → Transformation & Glättung neu setzen
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      buildTiles();
      wake();
    };

    // Zeichnen nur bei Bedarf (schont Akku und Lüfter):
    //  - volle Bildrate, solange die Kamera fährt oder gerade etwas passiert ist,
    //  - PULSE_FPS, wenn nur noch etwas pulsiert (Monster, Ausgang, IDDQD),
    //  - gar nicht, wenn das Bild stillsteht oder der Tab im Hintergrund liegt.
    const PULSE_FPS = 20;
    const SETTLE_MS = 1000; // nach jedem Wecken so lange durchzeichnen (Bilder laden nach)
    let running = false;
    let wokenAt = 0;
    let lastDraw = 0;
    const wake = () => {
      wokenAt = performance.now();
      if (running || document.hidden) return;
      running = true;
      animationFrameIdRef.current = requestAnimationFrame(renderLoop);
    };
    wakeRef.current = wake;
    const onVisibility = () => {
      if (!document.hidden) wake();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', resizeCanvas);

    const drawPixelArtTile = (x: number, y: number, isWall: boolean, alpha: number) => {
      const variant = (x * 7 + y * 13) % 3;
      ctx.globalAlpha = alpha;
      ctx.drawImage((isWall ? tiles.wall : tiles.floor)[variant], x * tileSize, y * tileSize, tileSize, tileSize);
      ctx.globalAlpha = 1;
    };

    const renderLoop = () => {
      const frameNow = performance.now();
      const p = playerRef.current;
      const m = mazeRef.current;
      const fow = fogOfWarRef.current;
      const ms = monstersRef.current;
      const ex = exitRef.current;
      const ts = trapsRef.current;
      const js = journalEntriesRef.current;

      const targetX = p.x * tileSize;
      const targetY = p.y * tileSize;

      // Kamera steht (näher als ein Gerätepixel am Ziel) und nichts ist frisch passiert:
      // Dann pulsiert höchstens noch etwas – dafür reicht eine niedrige Bildrate.
      const cameraMoving =
        Math.abs(targetX - cameraRef.current.x) * dpr >= 0.5 || Math.abs(targetY - cameraRef.current.y) * dpr >= 0.5;
      const settled = !cameraMoving && frameNow - wokenAt > SETTLE_MS;
      if (settled && frameNow - lastDraw < 1000 / PULSE_FPS - 2) {
        animationFrameIdRef.current = requestAnimationFrame(renderLoop);
        return;
      }
      lastDraw = frameNow;
      let pulsing = false;

      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, viewW, viewH);

      // Camera interpolation
      if (cameraMoving) {
        cameraRef.current.x += (targetX - cameraRef.current.x) * 0.1;
        cameraRef.current.y += (targetY - cameraRef.current.y) * 0.1;
      } else {
        cameraRef.current.x = targetX;
        cameraRef.current.y = targetY;
      }

      // Auf ganze Gerätepixel runden → keine Haarlinien zwischen Kacheln
      const offsetX = Math.round((viewW / 2 - cameraRef.current.x) * dpr) / dpr;
      const offsetY = Math.round((viewH / 2 - cameraRef.current.y) * dpr) / dpr;

      ctx.save();
      ctx.translate(offsetX, offsetY);

      const startX = Math.floor((cameraRef.current.x - viewW / 2) / tileSize) - 1;
      const endX = Math.ceil((cameraRef.current.x + viewW / 2) / tileSize) + 1;
      const startY = Math.floor((cameraRef.current.y - viewH / 2) / tileSize) - 1;
      const endY = Math.ceil((cameraRef.current.y + viewH / 2) / tileSize) + 1;

      // Draw maze cells
      for (let y = Math.max(0, startY); y < Math.min(m.length, endY); y++) {
        for (let x = Math.max(0, startX); x < Math.min(m[y].length, endX); x++) {
          if (!fow[y] || !fow[y][x] || !fow[y][x].revealed) continue;
          const alpha = fow[y][x].visible ? 1.0 : 0.3;
          drawPixelArtTile(x, y, m[y][x].isWall, alpha);
        }
      }

      // Draw exit if visible and all monsters defeated
      if (ms.length === 0 && fow[ex.y] && fow[ex.y][ex.x] && fow[ex.y][ex.x].visible) {
        pulsing = true;
        const glow = Math.abs(Math.sin(Date.now() / 400)) * 10 + 5;
        ctx.shadowColor = '#67e8f9';
        ctx.shadowBlur = glow;
        ctx.fillStyle = 'rgba(107, 232, 249, 1)';
        ctx.fillRect(ex.x * tileSize, ex.y * tileSize, tileSize, tileSize);
        ctx.shadowBlur = 0;
      }

      // Draw traps
      ts.forEach((t) => {
        if (t.triggered && fow[t.y] && fow[t.y][t.x] && fow[t.y][t.x].visible && trapIconRef.current?.complete) {
          ctx.drawImage(trapIconRef.current, t.x * tileSize, t.y * tileSize, tileSize, tileSize);
        }
      });

      // Draw journal entries
      js.forEach((j) => {
        if (fow[j.y] && fow[j.y][j.x] && fow[j.y][j.x].visible && journalIconRef.current?.complete) {
          ctx.drawImage(journalIconRef.current, j.x * tileSize, j.y * tileSize, tileSize, tileSize);
        }
      });

      // Draw monsters
      ms.forEach((monster) => {
        if (!fow[monster.y]?.[monster.x]?.visible) return;
        const mx = monster.x * tileSize;
        const my = monster.y * tileSize;
        const elite = !!monster.data.isElite;
        if (!reducedMotion()) pulsing = true;

        // Bedrohungs-Schimmer unter dem Monster (pulsiert leicht)
        const pulse = reducedMotion() ? 0.5 : 0.35 + Math.abs(Math.sin(Date.now() / 600 + monster.x)) * 0.25;
        ctx.fillStyle = elite ? `rgba(245, 158, 11, ${pulse})` : `rgba(239, 68, 68, ${pulse * 0.8})`;
        ctx.fillRect(mx + 4, my + tileSize - 6, tileSize - 8, 3);

        const outline = getOutline(monster.data, elite ? '#f59e0b' : '#b91c1c');
        if (outline) ctx.drawImage(outline, mx + 2, my, tileSize - 4, tileSize - 4);
        const sprite = getSprite(monster.data);
        if (sprite) ctx.drawImage(sprite, mx + 2, my, tileSize - 4, tileSize - 4);

        if (elite) {
          // Elite-Kennzeichnung über FORM, nicht nur Farbe: goldene Eckwinkel + Krone
          ctx.fillStyle = '#facc15';
          const L = 8, T = 2;
          ctx.fillRect(mx, my, L, T); ctx.fillRect(mx, my, T, L);
          ctx.fillRect(mx + tileSize - L, my, L, T); ctx.fillRect(mx + tileSize - T, my, T, L);
          ctx.fillRect(mx, my + tileSize - T, L, T); ctx.fillRect(mx, my + tileSize - L, T, L);
          ctx.fillRect(mx + tileSize - L, my + tileSize - T, L, T); ctx.fillRect(mx + tileSize - T, my + tileSize - L, T, L);
          // Krone (Pixel) über dem Kopf
          const cx = mx + tileSize / 2 - 6, cy = my - 7;
          ctx.fillRect(cx, cy + 4, 12, 3);
          ctx.fillRect(cx, cy, 2, 4); ctx.fillRect(cx + 5, cy - 1, 2, 5); ctx.fillRect(cx + 10, cy, 2, 4);
        }
      });

      // Draw player (IDDQD: goldener Schimmer)
      if (playerImageRef.current?.complete) {
        if (p.godMode) {
          if (!reducedMotion()) pulsing = true;
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 10 + (reducedMotion() ? 0 : Math.abs(Math.sin(Date.now() / 300)) * 8);
        }
        ctx.drawImage(playerImageRef.current, p.x * tileSize, p.y * tileSize, tileSize, tileSize);
        ctx.shadowBlur = 0;
      }

      ctx.restore();

      // Steht alles still, endet die Schleife hier; wake() startet sie wieder.
      if ((settled && !pulsing) || document.hidden) {
        running = false;
        animationFrameIdRef.current = null;
        return;
      }
      animationFrameIdRef.current = requestAnimationFrame(renderLoop);
    };

    resizeCanvas();

    return () => {
      wakeRef.current = () => {};
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resizeCanvas);
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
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

  // --- Touch-Steuerung --------------------------------------------------------
  // Gedrückt halten wiederholt den Schritt: sofort, dann nach 260 ms alle 150 ms.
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

  // Virtueller Joystick: Finger auf die Karte, in eine Richtung ziehen und halten
  const joyRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const JOY_DEADZONE = 24;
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

  return (
    <div className="relative w-screen h-screen overflow-hidden text-gray-200">
      <canvas
        ref={canvasRef}
        className="fixed top-0 left-0 w-full h-full z-1 bg-[#111827] touch-none"
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyEnd}
        onPointerCancel={onJoyEnd}
      />

      {/* Top Bar Navigation */}
      <div className="fixed top-4 left-4 right-4 z-10 flex justify-between items-start pointer-events-none">
        {/* Fill left space to align elements */}
        <div className="hidden sm:block w-16 h-10" />

        <div className="hidden sm:flex flex-col items-center select-none">
          <svg className="w-16 h-16" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
            <path d="M50 10 L90 50 L50 90 L10 50 Z" stroke="#9575cd" strokeWidth="3" fill="none" style={{ filter: 'drop-shadow(0 0 2px #512da8)' }} />
            <circle cx="50" cy="50" r="25" stroke="#9575cd" strokeWidth="3" fill="none" />
            <path d="M50 25 L75 50 L50 75 L25 50 Z" stroke="#9575cd" strokeWidth="3" fill="none" />
            <path d="M50 10 L50 25 M90 50 L75 50 M50 90 L50 75 M10 50 L25 50" stroke="#9575cd" strokeWidth="3" fill="none" />
          </svg>
          <div className="font-tech text-cyan-400 text-sm tracking-widest -mt-2" style={{ textShadow: '0 0 5px #7e57c2' }}>
            PHASE SIX
          </div>
        </div>

        <div className="flex gap-2 pointer-events-auto ml-auto sm:ml-0">
          <button
            onClick={() => onOpenOverlay('achievements')}
            className="sound-toggle-btn border-[#facc15]"
            title="Erfolge"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-yellow-300">
              <path d="M12 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-2" />
              <path d="M12 12h10l-4-4 4-4h-10V2h10v20h-10z" />
            </svg>
          </button>
          <button
            onClick={() => onOpenOverlay('killList')}
            className="sound-toggle-btn border-cyan-400"
            title="Besiegte Monster"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
              <path d="M10 21H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h10c.22 0 .44.02.65.05.28.03.55.08.82.14l.2.05.2.06.18.06.2.07.18.08.2.09.16.09c.27.15.53.34.77.56l.24.24c.48.48.87 1.03 1.12 1.62l.16.37c.07.2.14.4.19.6.05.2.09.4.12.61.03.21.05.43.05.65v3a2 2 0 0 1-2 2h-1.5m-5-2v-4m-4 4v-4m8 4v-4m-4 4h4m6-12v4m-4-4v4m8-4v4m-4-4h4" />
              <path d="M4 7V5a2 2 0 0 1 2-2h2" />
              <path d="M20 15V9a2 2 0 0 0-2-2h-2" />
            </svg>
          </button>
          <button
            onClick={() => onOpenOverlay('stats')}
            className="sound-toggle-btn border-cyan-400"
            title="Charakterwerte"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </button>
          <button
            onClick={() => onOpenOverlay('log')}
            className="sound-toggle-btn border-cyan-400"
            title="Kampfprotokoll-Archiv"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </button>
          <button
            onClick={() => onOpenOverlay('help')}
            className="sound-toggle-btn border-cyan-400"
            title="Spielanleitung"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </button>
          <button
            onClick={() => onOpenOverlay('settings')}
            className="sound-toggle-btn border-cyan-400"
            title="Einstellungen (Lautstärke)"
            aria-label="Einstellungen"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300" aria-hidden="true">
              <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" />
              <line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" />
              <line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
              <line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
            </svg>
          </button>
          <SoundToggle soundOn={soundOn} onToggle={onToggleSound} />
        </div>
      </div>

      {/* Steuerkreuz für Touch-Geräte: gedrückt halten = weiterlaufen */}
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

      {/* Bottom HUD bar */}
      <div
        id="exploration-ui"
        className="fixed top-[4.25rem] md:top-auto md:bottom-5 left-1/2 -translate-x-1/2 z-10 bg-gray-900/90 text-gray-300 px-3 py-2 md:px-6 md:py-4 border-4 border-cyan-700 select-none max-w-[95vw] w-full md:w-auto"
        style={{
          boxShadow: 'inset 0 0 0 4px #1f2937, inset 0 0 0 8px #22d3ee',
        }}
      >
        <div className="flex flex-wrap justify-center items-center gap-x-4 md:gap-x-6 gap-y-1 md:gap-y-2 text-xs sm:text-sm font-tech">
          <div>
            <span className="text-gray-400">EBENE: </span>
            <span className="text-base md:text-lg text-cyan-400 font-bold">{level}</span>
          </div>
          <div>
            <span className="text-gray-400">LEBEN: </span>
            <span className="text-base md:text-lg text-blue-400 font-bold">
              {player.hp}/{player.maxHp}
              {player.boostHp > 0 && (
                <span className="text-green-400"> (+{player.boostHp})</span>
              )}
            </span>
          </div>
          <div>
            <span className="text-gray-400">STRESS: </span>
            <span className="text-base md:text-lg text-purple-400 font-bold">
              {player.stress}/{player.maxStress}
            </span>
          </div>
          <div>
            <span className="text-gray-400">WAFFE: </span>
            <span className="text-base md:text-lg text-yellow-400 font-bold">{player.waffe.name}</span>
          </div>
          <div>
            <span className="text-gray-400">ITEM: </span>
            <span className="text-base md:text-lg text-yellow-400 font-bold">
              {player.consumable ? player.consumable.name : '---'}
            </span>
          </div>
          {player.godMode && (
            <div className="god-badge" title="IDDQD – unverwundbar">IDDQD</div>
          )}
          <div>
            <span className="text-gray-400">INKARNATION: </span>
            <span className="text-base md:text-lg text-purple-300 font-bold">{incarnationCount}</span>
          </div>
          <div>
            <span className="text-gray-400 text-red-400 font-bold">
              MONSTER ÜBRIG: {monsters.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
