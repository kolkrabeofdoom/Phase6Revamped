import type { Player, MazeCell, EnemyTemplate } from '../../types/game';

/** Alles, was die Karte zum Zeichnen braucht. */
export interface MapScene {
  player: Player;
  maze: MazeCell[][];
  fogOfWar: { revealed: boolean; visible: boolean }[][];
  monsters: { x: number; y: number; data: EnemyTemplate }[];
  exit: { x: number; y: number };
  traps: { x: number; y: number; triggered: boolean }[];
  journalEntries: { x: number; y: number; id: number; title: string; text: string }[];
}

export interface MapRenderer {
  /** Zeichenschleife wecken (nach jeder Änderung der Szene). */
  wake: () => void;
  destroy: () => void;
}

/** „Weniger Bewegung“ im System → kein Pulsieren auf der Karte. */
const reducedMotionQuery =
  typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const reducedMotion = (): boolean => reducedMotionQuery?.matches ?? false;

/** Laufende Renderer, die neu zeichnen sollen, sobald ein Bild fertig geladen ist. */
const imageListeners = new Set<() => void>();
const notifyImageLoaded = () => imageListeners.forEach((wake) => wake());

const spriteCache = new Map<string, HTMLImageElement>();

const getSprite = (data: EnemyTemplate): HTMLImageElement | null => {
  let img = spriteCache.get(data.id);
  if (!img) {
    img = new Image();
    img.addEventListener('load', notifyImageLoaded);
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

const svgImageCache = new Map<string, HTMLImageElement>();

/** Bild aus SVG-Quelltext, je Quelltext nur einmal erzeugt. */
const svgImage = (svg: string): HTMLImageElement => {
  let img = svgImageCache.get(svg);
  if (!img) {
    img = new Image();
    img.addEventListener('load', notifyImageLoaded);
    img.src = 'data:image/svg+xml;base64,' + btoa(svg);
    svgImageCache.set(svg, img);
  }
  return img;
};

const JOURNAL_ICON =
  `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><path d="M3 1h10v14H3z" fill="#a16207"/><path d="M4 2h8v12H4z" fill="#fef08a"/><path d="M5 4h6v1H5zM5 6h6v1H5zM5 8h6v1H5zM5 10h4v1H5z" fill="#ca8a04"/></svg>`;
const TRAP_ICON =
  `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="10" height="10" fill="#4a5568"/><rect x="4" y="4" width="8" height="8" fill="#2d3748"/><path d="M5 5l6 6m0-6l-6 6" stroke="#ef4444" stroke-width="2"/></svg>`;

/**
 * Zeichnet die Karte auf die Leinwand. Kennt kein React: Die Szene wird bei jedem
 * Bild über getScene() abgeholt.
 */
export const createMapRenderer = (canvas: HTMLCanvasElement, getScene: () => MapScene): MapRenderer | null => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const journalIcon = svgImage(JOURNAL_ICON);
  const trapIcon = svgImage(TRAP_ICON);
  const start = getScene().player;
  const camera = { x: start.x * 32, y: start.y * 32 };
  let frameId: number | null = null;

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
    frameId = requestAnimationFrame(renderLoop);
  };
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
    const { player: p, maze: m, fogOfWar: fow, monsters: ms, exit: ex, traps: ts, journalEntries: js } = getScene();
    const playerImage = svgImage(p.svg);

    const targetX = p.x * tileSize;
    const targetY = p.y * tileSize;

    // Kamera steht (näher als ein Gerätepixel am Ziel) und nichts ist frisch passiert:
    // Dann pulsiert höchstens noch etwas – dafür reicht eine niedrige Bildrate.
    const cameraMoving =
      Math.abs(targetX - camera.x) * dpr >= 0.5 || Math.abs(targetY - camera.y) * dpr >= 0.5;
    const settled = !cameraMoving && frameNow - wokenAt > SETTLE_MS;
    if (settled && frameNow - lastDraw < 1000 / PULSE_FPS - 2) {
      frameId = requestAnimationFrame(renderLoop);
      return;
    }
    lastDraw = frameNow;
    let pulsing = false;

    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, viewW, viewH);

    // Camera interpolation
    if (cameraMoving) {
      camera.x += (targetX - camera.x) * 0.1;
      camera.y += (targetY - camera.y) * 0.1;
    } else {
      camera.x = targetX;
      camera.y = targetY;
    }

    // Auf ganze Gerätepixel runden → keine Haarlinien zwischen Kacheln
    const offsetX = Math.round((viewW / 2 - camera.x) * dpr) / dpr;
    const offsetY = Math.round((viewH / 2 - camera.y) * dpr) / dpr;

    ctx.save();
    ctx.translate(offsetX, offsetY);

    const startX = Math.floor((camera.x - viewW / 2) / tileSize) - 1;
    const endX = Math.ceil((camera.x + viewW / 2) / tileSize) + 1;
    const startY = Math.floor((camera.y - viewH / 2) / tileSize) - 1;
    const endY = Math.ceil((camera.y + viewH / 2) / tileSize) + 1;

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
      if (t.triggered && fow[t.y] && fow[t.y][t.x] && fow[t.y][t.x].visible && trapIcon.complete) {
        ctx.drawImage(trapIcon, t.x * tileSize, t.y * tileSize, tileSize, tileSize);
      }
    });

    // Draw journal entries
    js.forEach((j) => {
      if (fow[j.y] && fow[j.y][j.x] && fow[j.y][j.x].visible && journalIcon.complete) {
        ctx.drawImage(journalIcon, j.x * tileSize, j.y * tileSize, tileSize, tileSize);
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
    if (playerImage.complete) {
      if (p.godMode) {
        if (!reducedMotion()) pulsing = true;
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 10 + (reducedMotion() ? 0 : Math.abs(Math.sin(Date.now() / 300)) * 8);
      }
      ctx.drawImage(playerImage, p.x * tileSize, p.y * tileSize, tileSize, tileSize);
      ctx.shadowBlur = 0;
    }

    ctx.restore();

    // Steht alles still, endet die Schleife hier; wake() startet sie wieder.
    if ((settled && !pulsing) || document.hidden) {
      running = false;
      frameId = null;
      return;
    }
    frameId = requestAnimationFrame(renderLoop);
  };

  imageListeners.add(wake);
  resizeCanvas();

  return {
    wake,
    destroy: () => {
      imageListeners.delete(wake);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resizeCanvas);
      if (frameId) cancelAnimationFrame(frameId);
    },
  };
};
