import {
  CABINET_LEFT_X,
  CABINET_RIGHT_X,
  PLUNGER_REST_Y,
  SHOOTER_DIVIDER_X,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  getCabinetSegments,
} from '../physics/engine';
import { getWallKnots, sampleWallSpline } from '../utils/spline';
import {
  DecalMaskShape,
  FlipperElement,
  GameRuntime,
  PlayfieldDecal,
  RolloverShape,
  SurfaceTheme,
  TableConfig,
  TableElement,
  TriggerComponent,
} from '../types/pinball';

export interface RenderEditorState {
  mode: 'edit' | 'play';
  selectedId: string | null;
  selectedDecalId?: string | null;
  selectedTrigger?: TriggerComponent | null;
  hoveredId: string | null;
  gridSnap: boolean;
  gridSize: number;
  ghostElement: TableElement | null;
  plungerDragHint?: boolean;
}

const decalImageCache = new Map<string, HTMLImageElement>();

function getCachedDecalImage(src: string): HTMLImageElement | null {
  let img = decalImageCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    decalImageCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

const tintedDecalCache = new Map<string, HTMLCanvasElement>();

function getTintedDecalCanvas(
  img: HTMLImageElement,
  src: string,
  tintColor: string,
  tintMode: 'tint' | 'solid'
): HTMLCanvasElement {
  const key = `${src}|${tintColor}|${tintMode}`;
  const existing = tintedDecalCache.get(key);
  if (existing) return existing;

  const natW = img.naturalWidth || 256;
  const natH = img.naturalHeight || 256;
  const maxDim = 640;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(16, Math.round(natW * scale));
  const h = Math.max(16, Math.round(natH * scale));

  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const octx = offscreen.getContext('2d');
  if (octx) {
    octx.drawImage(img, 0, 0, w, h);
    if (tintMode === 'solid') {
      octx.globalCompositeOperation = 'source-in';
      octx.fillStyle = tintColor;
      octx.fillRect(0, 0, w, h);
    } else {
      octx.globalCompositeOperation = 'color';
      octx.fillStyle = tintColor;
      octx.fillRect(0, 0, w, h);
      octx.globalCompositeOperation = 'source-atop';
      octx.globalAlpha = 0.35;
      octx.fillStyle = tintColor;
      octx.fillRect(0, 0, w, h);
      octx.globalAlpha = 1;
      octx.globalCompositeOperation = 'destination-in';
      octx.drawImage(img, 0, 0, w, h);
    }
  }

  if (tintedDecalCache.size >= 80) {
    const oldestKey = tintedDecalCache.keys().next().value;
    if (oldestKey) tintedDecalCache.delete(oldestKey);
  }
  tintedDecalCache.set(key, offscreen);
  return offscreen;
}

const THEME_PALETTES: Record<
  SurfaceTheme,
  {
    bgTop: string;
    bgBottom: string;
    laneBg: string;
    grid: string;
    rail: string;
    accentLine: string;
  }
> = {
  slate: {
    bgTop: '#111622',
    bgBottom: '#0B0F17',
    laneBg: '#090C12',
    grid: 'rgba(148, 163, 184, 0.08)',
    rail: '#64748B',
    accentLine: 'rgba(245, 158, 11, 0.14)',
  },
  mahogany: {
    bgTop: '#241410',
    bgBottom: '#160B08',
    laneBg: '#120906',
    grid: 'rgba(245, 208, 169, 0.08)',
    rail: '#A8896C',
    accentLine: 'rgba(245, 158, 11, 0.18)',
  },
  steel: {
    bgTop: '#1B222C',
    bgBottom: '#12171F',
    laneBg: '#0D1117',
    grid: 'rgba(203, 213, 225, 0.09)',
    rail: '#94A3B8',
    accentLine: 'rgba(56, 189, 248, 0.16)',
  },
  emerald: {
    bgTop: '#0B241B',
    bgBottom: '#061610',
    laneBg: '#05120D',
    grid: 'rgba(167, 243, 208, 0.08)',
    rail: '#94A3B8',
    accentLine: 'rgba(16, 185, 129, 0.16)',
  },
};

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function renderPlayfield(
  ctx: CanvasRenderingContext2D,
  table: TableConfig,
  runtime: GameRuntime | null,
  editor: RenderEditorState
): void {
  const palette = THEME_PALETTES[table.theme] || THEME_PALETTES.slate;
  const nowSec = performance.now() * 0.001;

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Nudge shake in play mode
  if (editor.mode === 'play' && runtime) {
    ctx.translate(runtime.nudgeOffset.x, runtime.nudgeOffset.y);
  }

  // 1. Cabinet Playfield Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bgGrad.addColorStop(0, palette.bgTop);
  bgGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Subtle recessed shooter lane track
  ctx.fillStyle = palette.laneBg;
  ctx.fillRect(SHOOTER_DIVIDER_X, 185, CABINET_RIGHT_X - SHOOTER_DIVIDER_X, 655);

  // Decorative playfield inlay lines (subtle arcade geometry)
  ctx.save();
  ctx.strokeStyle = palette.accentLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(243, 380, 145, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(243, 380, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const drawCabinetDecalLayer = (layer: 'under' | 'over') => {
    const matching = (table.decals ?? []).filter(
      (d) => (d.layer ?? 'under') === layer
    );
    if (matching.length === 0) return;
    ctx.save();
    // Clip decals neatly inside cabinet playfield arch and bottom drain deflectors
    ctx.beginPath();
    ctx.moveTo(CABINET_LEFT_X, 225);
    ctx.ellipse(260, 225, 242, 203, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(CABINET_RIGHT_X, 836);
    ctx.lineTo(380, WORLD_HEIGHT);
    ctx.lineTo(140, WORLD_HEIGHT);
    ctx.lineTo(CABINET_LEFT_X, 836);
    ctx.closePath();
    ctx.clip();

    for (const decal of matching) {
      drawDecal(ctx, decal);
    }
    ctx.restore();
  };

  // 1b. Playfield Floor Decals (underneath grid/rails/bumpers)
  drawCabinetDecalLayer('under');

  // Editor Snap Grid
  if (editor.mode === 'edit') {
    const step = editor.gridSnap ? editor.gridSize : 20;
    ctx.save();
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < WORLD_WIDTH; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
    }
    for (let y = step; y < WORLD_HEIGHT; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  const drawWithElementOpacity = (el: TableElement, drawFn: () => void) => {
    const rawAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
    const isHighlighted =
      editor.mode === 'edit' &&
      (editor.selectedId === el.id || editor.hoveredId === el.id);
    const alpha = rawAlpha <= 0.001 ? (isHighlighted ? 0.25 : 0) : rawAlpha;
    if (alpha <= 0.001) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    drawFn();
    ctx.restore();
  };

  // 2. Rollovers & Boosters (flush with playfield floor, rendered underneath balls)
  for (const el of table.elements) {
    if (el.type === 'rollover') {
      drawWithElementOpacity(el, () => drawRollover(ctx, el, runtime, editor));
    } else if (el.type === 'booster') {
      drawWithElementOpacity(el, () =>
        drawBooster(ctx, el, runtime, editor, nowSec)
      );
    }
  }

  // 3. Saucers (recessed floor holes)
  for (const el of table.elements) {
    if (el.type === 'saucer') {
      drawWithElementOpacity(el, () =>
        drawSaucer(ctx, el, runtime, editor, nowSec)
      );
    }
  }

  // 4. Built-in Cabinet Outer Arch & Shooter Lane
  drawCabinetStructure(ctx, palette.rail, runtime);

  // 5. All Physical Playfield Elements
  for (const el of table.elements) {
    if (el.type === 'wall')
      drawWithElementOpacity(el, () => drawWall(ctx, el, runtime, editor));
    else if (el.type === 'post')
      drawWithElementOpacity(el, () => drawPost(ctx, el, runtime, editor));
    else if (el.type === 'slingshot')
      drawWithElementOpacity(el, () => drawSlingshot(ctx, el, runtime, editor));
    else if (el.type === 'bumper')
      drawWithElementOpacity(el, () => drawBumper(ctx, el, runtime, editor));
    else if (el.type === 'target')
      drawWithElementOpacity(el, () => drawTarget(ctx, el, runtime, editor));
    else if (el.type === 'spinner')
      drawWithElementOpacity(el, () => drawSpinner(ctx, el, runtime, editor));
    else if (el.type === 'flipper')
      drawWithElementOpacity(el, () => drawFlipper(ctx, el, runtime, editor));
  }

  // 5b. Upper Overlay Decals (layered above components, below steel balls & selection handles)
  drawCabinetDecalLayer('over');

  // 6. Placement Ghost Preview in Editor
  if (editor.mode === 'edit' && editor.ghostElement) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    drawElementByType(ctx, editor.ghostElement, null, {
      ...editor,
      selectedId: null,
      hoveredId: null,
    }, nowSec);
    ctx.restore();
  }

  // 7. Editor Selection Handles & Outline
  if (editor.mode === 'edit') {
    if (editor.selectedId) {
      const selected = table.elements.find((e) => e.id === editor.selectedId);
      if (selected) {
        drawSelectionOverlay(ctx, selected);
      }
    } else if (editor.selectedDecalId && table.decals) {
      const selectedDecal = table.decals.find((d) => d.id === editor.selectedDecalId);
      if (selectedDecal) {
        drawDecalSelectionOverlay(ctx, selectedDecal);
      }
    } else if (editor.selectedTrigger) {
      drawTriggerSpawnMarkers(ctx, editor.selectedTrigger, nowSec);
    }
  }

  // 8. Plunger Assembly
  const pull = runtime ? runtime.plungerPull : 0;
  drawPlunger(ctx, pull, editor.mode === 'play');

  // 9. Balls (with shadow, trail, chrome specular gradient)
  if (runtime) {
    for (const ball of runtime.balls) {
      // Motion trail
      if (ball.trail.length > 1) {
        const speed = Math.hypot(ball.vx, ball.vy);
        if (speed > 260) {
          for (let i = 0; i < ball.trail.length - 1; i++) {
            const pt = ball.trail[i];
            const ratio = (i + 1) / ball.trail.length;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, ball.radius * ratio * 0.72, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(226, 232, 240, ${ratio * 0.16})`;
            ctx.fill();
          }
        }
      }

      // Drop shadow
      ctx.beginPath();
      ctx.arc(ball.x + 2.5, ball.y + 3.5, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fill();

      // Metallic steel sphere
      const ballGrad = ctx.createRadialGradient(
        ball.x - ball.radius * 0.35,
        ball.y - ball.radius * 0.35,
        ball.radius * 0.12,
        ball.x,
        ball.y,
        ball.radius
      );
      ballGrad.addColorStop(0, '#FFFFFF');
      ballGrad.addColorStop(0.35, '#E2E8F0');
      ballGrad.addColorStop(0.75, '#64748B');
      ballGrad.addColorStop(1, '#1E293B');

      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;
      ctx.fill();
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.stroke();
    }

    // 10. Particles
    for (const pt of runtime.particles) {
      const alpha = Math.max(0, 1 - pt.age / pt.maxAge);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 11. Floating Score Popups
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 13px "IBM Plex Mono", monospace';
    for (const p of runtime.popups) {
      const alpha = Math.max(0, 1 - p.age / p.maxAge);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#090D14';
      ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();

    // 11b. Trigger Flash Fading Messages
    if (runtime.flashMessages.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const fm of runtime.flashMessages) {
        const progress = Math.min(1, fm.age / Math.max(0.1, fm.maxAge));
        const fadeOut =
          progress < 0.12
            ? progress / 0.12
            : Math.max(0, 1 - Math.pow((progress - 0.12) / 0.88, 1.35));
        const popScale =
          progress < 0.12 ? 1.24 - 0.24 * (progress / 0.12) : 1;
        const pulse = progress < 0.35 && Math.floor(fm.age * 18) % 2 === 0;

        ctx.save();
        ctx.translate(fm.x, fm.y - progress * 14);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = fadeOut;
        ctx.font = '800 22px "Outfit", sans-serif';

        // Crisp dark outline & glow
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(11, 14, 20, 0.92)';
        ctx.strokeText(fm.text, 0, 0);

        ctx.shadowColor = fm.color;
        ctx.shadowBlur = pulse ? 16 : 8;
        ctx.fillStyle = pulse ? '#FFFFFF' : fm.color;
        ctx.fillText(fm.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    // Score Multiplier Active Banner
    if (runtime && runtime.scoreMultiplierTimer > 0) {
      ctx.save();
      ctx.font = '800 15px "Outfit", sans-serif';
      const text = `${runtime.scoreMultiplierValue}X MULTIPLIER (${Math.ceil(runtime.scoreMultiplierTimer)}s)`;
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
      ctx.beginPath();
      ctx.roundRect(243 - tw / 2 - 14, 45, tw + 28, 28, 14);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#10B981';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 243, 59);
      ctx.restore();
    }

    // 12. TILT Warning Banner inside Playfield
    if (runtime.tilted) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(90, 390, 300, 62);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(90, 390, 300, 62);
      ctx.fillStyle = '#EF4444';
      ctx.font = '700 24px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TILT', 240, 420);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Flippers locked until ball drains', 240, 440);
      ctx.restore();
    }
  }

  // Bottom drain zone subtle apron label
  ctx.save();
  ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.font = '600 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DRAIN', 243, 850);
  ctx.restore();

  ctx.restore();
}

function drawElementByType(
  ctx: CanvasRenderingContext2D,
  el: TableElement,
  runtime: GameRuntime | null,
  editor: RenderEditorState,
  nowSec: number
) {
  switch (el.type) {
    case 'rollover':
      drawRollover(ctx, el, runtime, editor);
      break;
    case 'booster':
      drawBooster(ctx, el, runtime, editor, nowSec);
      break;
    case 'saucer':
      drawSaucer(ctx, el, runtime, editor, nowSec);
      break;
    case 'wall':
      drawWall(ctx, el, runtime, editor);
      break;
    case 'post':
      drawPost(ctx, el, runtime, editor);
      break;
    case 'slingshot':
      drawSlingshot(ctx, el, runtime, editor);
      break;
    case 'bumper':
      drawBumper(ctx, el, runtime, editor);
      break;
    case 'target':
      drawTarget(ctx, el, runtime, editor);
      break;
    case 'spinner':
      drawSpinner(ctx, el, runtime, editor);
      break;
    case 'flipper':
      drawFlipper(ctx, el, runtime, editor);
      break;
  }
}

function drawCabinetStructure(
  ctx: CanvasRenderingContext2D,
  railColor: string,
  runtime: GameRuntime | null
) {
  const segs = getCabinetSegments();
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of segs) {
    if (s.oneWay) {
      // One-way gate wire
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = railColor;
      ctx.lineWidth = s.thickness;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();

      // Specular metallic highlight edge
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }

  // Shooter lane floor cap
  ctx.fillStyle = '#334155';
  ctx.fillRect(SHOOTER_DIVIDER_X + 2, 834, CABINET_RIGHT_X - SHOOTER_DIVIDER_X - 4, 8);

  // Subtle Shooter indicator if ball is waiting in shooter
  const hasBallInLane =
    runtime?.balls.some(
      (b) => b.x > SHOOTER_DIVIDER_X && b.y > PLUNGER_REST_Y - 40
    ) ?? false;
  if (hasBallInLane) {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.font = '600 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LAUNCH', 485, 742);
  }

  ctx.restore();
}

function drawPlunger(
  ctx: CanvasRenderingContext2D,
  pull: number,
  isPlayMode: boolean
) {
  const cx = 485;
  const topY = PLUNGER_REST_Y + pull * 55;
  const bottomY = 834;

  ctx.save();
  // Coiled spring
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const coils = 7;
  const span = Math.max(8, bottomY - (topY + 10));
  for (let i = 0; i <= coils; i++) {
    const y = topY + 10 + (span * i) / coils;
    const x = cx + (i % 2 === 0 ? -7 : 7);
    if (i === 0) ctx.moveTo(cx, topY + 10);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Plunger rod
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, topY + 4);
  ctx.lineTo(cx, bottomY);
  ctx.stroke();

  // Rubber plunger tip
  ctx.fillStyle = isPlayMode && pull > 0.02 ? '#F59E0B' : '#E11D48';
  ctx.beginPath();
  ctx.roundRect(cx - 10, topY, 20, 9, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawWall(
  ctx: CanvasRenderingContext2D,
  el: Extract<TableElement, { type: 'wall' }>,
  runtime: GameRuntime | null,
  editor: RenderEditorState
) {
  const flash = runtime?.flashes[el.id] ?? 0;
  const isHovered = editor.mode === 'edit' && editor.hoveredId === el.id;
  const pts = sampleWallSpline(el, 14);

  const traceWallPath = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = flash > 0.1 ? '#FDE68A' : el.color;
  ctx.lineWidth = el.thickness;
  if (el.oneWay) ctx.setLineDash([5, 4]);
  traceWallPath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Metallic core highlight (keep dashed or hover-only on one-way wire gates)
  if (!el.oneWay || isHovered) {
    ctx.strokeStyle = isHovered ? '#FFFFFF' : 'rgba(255,255,255,0.32)';
    ctx.lineWidth = Math.max(1.5, el.thickness * 0.28);
    if (el.oneWay) ctx.setLineDash([5, 4]);
    traceWallPath();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // One-way pass-through direction arrow indicator
  if (el.oneWay && pts.length >= 2) {
    const midIdx = Math.floor((pts.length - 1) / 2);
    const a = pts[midIdx];
    const b = pts[midIdx + 1];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Free pass direction:
    // - oneWaySide === 'left' (default): blocks balls on (-dy, dx), so free travel is toward (-dy, dx)
    // - oneWaySide === 'right': blocks balls on (dy, -dx), so free travel is toward (dy, -dx)
    const blockSide = el.oneWaySide ?? 'left';
    const nx = blockSide === 'left' ? -dy / len : dy / len;
    const ny = blockSide === 'left' ? dx / len : -dx / len;
    const tipX = mx + nx * 11;
    const tipY = my + ny * 11;
    const tx = -ny;
    const ty = nx;
    ctx.strokeStyle = el.color === '#F59E0B' ? '#FBBF24' : '#F59E0B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx - nx * 7, my - ny * 7);
    ctx.lineTo(tipX, tipY);
    ctx.moveTo(tipX - nx * 4.5 + tx * 4, tipY - ny * 4.5 + ty * 4);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX - nx * 4.5 - tx * 4, tipY - ny * 4.5 - ty * 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPost(
  ctx: CanvasRenderingContext2D,
  el: Extract<TableElement, { type: 'post' }>,
  runtime: GameRuntime | null,
  editor: RenderEditorState
) {
  const flash = runtime?.flashes[el.id] ?? 0;
  const isHovered = editor.mode === 'edit' && editor.hoveredId === el.id;

  ctx.save();
  // Outer rubber sleeve
  ctx.beginPath();
  ctx.arc(el.x, el.y, el.radius, 0, Math.PI * 2);
  ctx.fillStyle = flash > 0.1 ? '#FDE68A' : el.color;
  ctx.fill();
  ctx.lineWidth = isHovered ? 2 : 1.2;
  ctx.strokeStyle = isHovered ? '#FFFFFF' : 'rgba(255,255,255,0.35)';
  ctx.stroke();

  // Steel cap screw
  ctx.beginPath();
  ctx.arc(el.x, el.y, el.radius * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.restore();
}

function drawBumper(
  ctx: CanvasRenderingContext2D,
  el: Extract<TableElement, { type: 'bumper' }>,
  runtime: GameRuntime | null,
  editor: RenderEditorState
) {
  const flash = runtime?.flashes[el.id] ?? 0;
  const scale = 1 + flash * 0.18;
  const isHovered = editor.mode === 'edit' && editor.hoveredId === el.id;

  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.scale(scale, scale);

  // Outer glow on hit
  if (flash > 0.05) {
    ctx.beginPath();
    ctx.arc(0, 0, el.radius + 9 * flash, 0, Math.PI * 2);
    ctx.fillStyle = `${el.color}44`;
    ctx.fill();
  }

  // Bumper skirt
  ctx.beginPath();
  ctx.arc(0, 0, el.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = flash > 0.1 ? '#FFFFFF' : el.color;
  ctx.stroke();

  // Inner cap
  ctx.beginPath();
  ctx.arc(0, 0, el.radius * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = flash > 0.1 ? '#FEF08A' : el.color;
  ctx.fill();

  // Center jewel / score ring
  ctx.beginPath();
  ctx.arc(0, 0, el.radius * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  if (isHovered) {
    ctx.beginPath();
    ctx.arc(0, 0, el.radius + 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 9px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(el.points), 0, 0.5);

  ctx.restore();
}

function drawSlingshot(
  ctx: CanvasRenderingContext2D,
  el: Extract<TableElement, { type: 'slingshot' }>,
  runtime: GameRuntime | null,
  editor: RenderEditorState
) {
  const flash = runtime?.flashes[el.id] ?? 0;
  const isHovered = editor.mode === 'edit' && editor.hoveredId === el.id;

  ctx.save();
  // Triangle body
  ctx.beginPath();
  ctx.moveTo(el.x1, el.y1);
  ctx.lineTo(el.x2, el.y2);
  ctx.lineTo(el.x3, el.y3);
  ctx.closePath();

  ctx.fillStyle = flash > 0.1 ? `${el.color}55` : '#1E293B';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = isHovered ? '#FFFFFF' : '#64748B';
  ctx.stroke();

  // Active kicking rubber face (p1 -> p2)
  ctx.beginPath();
  ctx.moveTo(el.x1, el.y1);
  ctx.lineTo(el.x2, el.y2);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = flash > 0.1 ? '#FEF08A' : el.color;
  ctx.stroke();

  // Corner posts
  [
    [el.x1, el.y1],
    [el.x2, el.y2],
    [el.x3, el.y3],
  ].forEach(([px, py]) => {
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();
  });
  ctx.restore();
}

function drawFlipper(
  ctx: CanvasRenderingContext2D,
  el: FlipperElement,
  runtime: GameRuntime | null,
  editor: RenderEditorState
) {
  const rt = runtime?.flippers[el.id];
  const angleRad = rt ? rt.angle : degToRad(el.restAngle);
  const isHovered = editor.mode === 'edit' && editor.hoveredId === el.id;

  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.rotate(angleRad);

  const rPivot = 9;
  const rTip = 5;
  const L = el.length;

  // Tapered capsule path
  ctx.beginPath();
  ctx.arc(0, 0, rPivot, Math.PI * 0.5, Math.PI * 1.5);
  ctx.lineTo(L, -rTip);
  ctx.arc(L, 0, rTip, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();

  ctx.fillStyle = el.color;
  ctx.fill();
  ctx.lineWidth = isHovered ? 2.5 : 1.5;
  ctx.strokeStyle = isHovered ? '#FFFFFF' : '#E2E8F0';
  ctx.stroke();

  // Inner metallic bat spine
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(L - 2, 0);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Pivot screw
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.restore();
}

function drawTarget(
  ctx: CanvasRenderingContext2D,
  el: Extract<TableElement, { type: 'target' }>,
  runtime: GameRuntime | null,
  editor: RenderEditorState
) {
  const rt = runtime?.targets[el.id];
  const dropped = editor.mode === 'play' && rt?.dropped;
  const flash = runtime?.flashes[el.id] ?? 0;

  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.rotate(degToRad(el.angle));

  if (dropped) {
    // Recessed slot outline when dropped
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-el.width / 2, -4, el.width, 8);
  } else {
    ctx.fillStyle = flash > 0.1 ? '#FFFFFF' : el.color;
    ctx.beginPath();
    ctx.roundRect(-el.width / 2, -4.5, el.width, 9, 3);
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpinner(
  ctx: CanvasRenderingContext2D,
  el: Extract<TableElement, { type: 'spinner' }>,
  runtime: GameRuntime | null,
  editor: RenderEditorState
) {
  const rt = runtime?.spinners[el.id];
  const spinPhase = rt ? Math.cos(rt.spinAngle) : 1;

  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.rotate(degToRad(el.angle));

  // Gate posts
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.arc(-el.width / 2, 0, 3.5, 0, Math.PI * 2);
  ctx.arc(el.width / 2, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Axle wire
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-el.width / 2, 0);
  ctx.lineTo(el.width / 2, 0);
  ctx.stroke();

  // Spinning plate
  const plateHeight = Math.max(2.5, Math.abs(spinPhase) * 10);
  ctx.fillStyle = el.color;
  ctx.fillRect(-el.width * 0.36, -plateHeight / 2, el.width * 0.72, plateHeight);
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 1;
  ctx.strokeRect(-el.width * 0.36, -plateHeight / 2, el.width * 0.72, plateHeight);

  if (editor.mode === 'edit' && editor.hoveredId === el.id) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeRect(-el.width / 2 - 4, -8, el.width + 8, 16);
  }
  ctx.restore();
}

function traceRolloverShapePath(
  ctx: CanvasRenderingContext2D,
  shape: RolloverShape | undefined,
  r: number
) {
  ctx.beginPath();
  switch (shape) {
    case 'square':
      ctx.roundRect(-r, -r, r * 2, r * 2, 3);
      break;
    case 'triangle':
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r, r * 0.85);
      ctx.lineTo(-r, r * 0.85);
      ctx.closePath();
      break;
    case 'diamond':
      ctx.moveTo(0, -r * 1.12);
      ctx.lineTo(r * 1.12, 0);
      ctx.lineTo(0, r * 1.12);
      ctx.lineTo(-r * 1.12, 0);
      ctx.closePath();
      break;
    case 'circle':
    default:
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      break;
  }
}

function isBrightColor(hex: string | undefined): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  let clean = hex.slice(1);
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (clean.length < 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return false;
  }
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
}

function drawRollover(
  ctx: CanvasRenderingContext2D,
  el: Extract<TableElement, { type: 'rollover' }>,
  runtime: GameRuntime | null,
  editor: RenderEditorState
) {
  const rt = runtime?.rollovers[el.id];
  const lit = rt?.lit ?? false;
  const flash = runtime?.flashes[el.id] ?? 0;
  const shape = el.shape ?? 'circle';
  const angleRad = degToRad(el.angle ?? 0);

  const startFill =
    el.startColor === 'none'
      ? 'transparent'
      : el.startColor || 'rgba(15, 23, 42, 0.85)';
  const fillColor = lit ? el.color : startFill;

  ctx.save();
  ctx.translate(el.x, el.y);

  ctx.save();
  ctx.rotate(angleRad);
  traceRolloverShapePath(ctx, shape, el.radius);
  if (fillColor !== 'transparent') {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  if (el.borderColor !== 'none') {
    ctx.lineWidth = 2;
    ctx.strokeStyle = el.borderColor
      ? el.borderColor
      : lit
      ? '#FFFFFF'
      : el.color;
    ctx.stroke();
  }

  if (flash > 0.15) {
    traceRolloverShapePath(ctx, shape, el.radius + 3 * flash);
    ctx.strokeStyle = `rgba(255, 255, 255, ${(flash * 0.55).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  if (editor.mode === 'edit' && editor.hoveredId === el.id) {
    traceRolloverShapePath(ctx, shape, el.radius + 4);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  if (el.letter) {
    ctx.fillStyle =
      fillColor !== 'transparent' && isBrightColor(fillColor)
        ? '#0B0E14'
        : '#E2E8F0';
    ctx.font = '700 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.letter, 0, shape === 'triangle' ? 2 : 0.5);
  }

  if (editor.mode === 'edit' && el.group?.trim()) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.font = '600 8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`[${el.group.trim()}]`, 0, el.radius + 5);
  }
  ctx.restore();
}

function drawSaucer(
  ctx: CanvasRenderingContext2D,
  el: Extract<TableElement, { type: 'saucer' }>,
  runtime: GameRuntime | null,
  editor: RenderEditorState,
  nowSec: number
) {
  const flash = runtime?.flashes[el.id] ?? 0;
  const saucerRuntime = runtime?.saucers[el.id];
  const spinOffset = saucerRuntime ? saucerRuntime.angle : 0;
  const effectiveAngle = el.ejectAngle + spinOffset;
  const rad = degToRad(effectiveAngle);

  ctx.save();
  // Outer bevel
  ctx.beginPath();
  ctx.arc(el.x, el.y, el.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#070A0F';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = flash > 0.1 ? '#FFFFFF' : el.color;
  ctx.stroke();

  // Inner spinning ring
  ctx.beginPath();
  ctx.arc(el.x, el.y, el.radius * 0.62, nowSec * 2, nowSec * 2 + Math.PI * 1.3);
  ctx.strokeStyle = el.color;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Eject direction arrow
  ctx.strokeStyle = editor.mode === 'edit' ? '#F59E0B' : 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 1.8;
  const startR = el.radius + 2;
  const endR = el.radius + (editor.mode === 'edit' ? 20 : 12);
  ctx.beginPath();
  ctx.moveTo(el.x + Math.cos(rad) * startR, el.y + Math.sin(rad) * startR);
  ctx.lineTo(el.x + Math.cos(rad) * endR, el.y + Math.sin(rad) * endR);
  ctx.stroke();
  ctx.restore();
}

function drawBooster(
  ctx: CanvasRenderingContext2D,
  el: Extract<TableElement, { type: 'booster' }>,
  runtime: GameRuntime | null,
  editor: RenderEditorState,
  nowSec: number
) {
  const flash = runtime?.flashes[el.id] ?? 0;
  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.rotate(degToRad(el.angle));

  ctx.fillStyle = flash > 0.1 ? `${el.color}55` : `${el.color}22`;
  ctx.strokeStyle = el.color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-el.width / 2, -el.height / 2, el.width, el.height, 6);
  ctx.fill();
  ctx.stroke();

  // Animated chevrons pointing right (+X local)
  const phase = (nowSec * 3) % 1;
  ctx.strokeStyle = flash > 0.1 ? '#FFFFFF' : el.color;
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    const cx = i * 10 + (phase - 0.5) * 6;
    ctx.beginPath();
    ctx.moveTo(cx - 4, -6);
    ctx.lineTo(cx + 3, 0);
    ctx.lineTo(cx - 4, 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSelectionOverlay(ctx: CanvasRenderingContext2D, el: TableElement) {
  ctx.save();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1.5;

  const drawHandle = (x: number, y: number, color = '#38BDF8') => {
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#0B0E14';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
  };

  if (el.type === 'wall') {
    const knots = getWallKnots(el);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(knots[0].x, knots[0].y);
    for (let i = 1; i < knots.length; i++) {
      ctx.lineTo(knots[i].x, knots[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    drawHandle(el.x1, el.y1, '#F59E0B');
    drawHandle(el.x2, el.y2, '#F59E0B');
    if (el.controlPoints) {
      for (const pt of el.controlPoints) {
        drawHandle(pt.x, pt.y, '#38BDF8');
      }
    }
  } else if (el.type === 'slingshot') {
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(el.x1, el.y1);
    ctx.lineTo(el.x2, el.y2);
    ctx.lineTo(el.x3, el.y3);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    drawHandle(el.x1, el.y1, '#F59E0B');
    drawHandle(el.x2, el.y2, '#F59E0B');
    drawHandle(el.x3, el.y3, '#38BDF8');
  } else if (el.type === 'rollover') {
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate(degToRad(el.angle ?? 0));
    ctx.setLineDash([4, 3]);
    traceRolloverShapePath(ctx, el.shape ?? 'circle', el.radius + 7);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (el.type === 'bumper' || el.type === 'post' || el.type === 'saucer') {
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(el.x, el.y, el.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (el.type === 'saucer') {
      const rad = degToRad(el.ejectAngle);
      drawHandle(
        el.x + Math.cos(rad) * (el.radius + 22),
        el.y + Math.sin(rad) * (el.radius + 22),
        '#F59E0B'
      );
    }
  } else if (el.type === 'spinner' || el.type === 'target') {
    const rad = degToRad(el.angle);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(el.x, el.y, el.width * 0.5 + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawHandle(
      el.x + Math.cos(rad) * (el.width * 0.5 + 18),
      el.y + Math.sin(rad) * (el.width * 0.5 + 18),
      '#F59E0B'
    );
  } else if (el.type === 'booster') {
    const rad = degToRad(el.angle);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(el.x, el.y, Math.max(el.width, el.height) * 0.65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawHandle(
      el.x + Math.cos(rad) * (el.width * 0.5 + 20),
      el.y + Math.sin(rad) * (el.width * 0.5 + 20),
      '#F59E0B'
    );
  } else if (el.type === 'flipper') {
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(el.x, el.y, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawHandle(el.x, el.y, '#38BDF8');
  }
  ctx.restore();
}

function drawTriggerSpawnMarkers(
  ctx: CanvasRenderingContext2D,
  trigger: TriggerComponent,
  nowSec: number
) {
  const ballActions = trigger.actions.filter(
    (a): a is Extract<TriggerComponent['actions'][number], { type: 'add_ball' }> =>
      a.type === 'add_ball'
  );
  if (ballActions.length === 0) return;

  ctx.save();
  const pulse = 1 + Math.sin(nowSec * 4) * 0.1;
  for (let i = 0; i < ballActions.length; i++) {
    const act = ballActions[i];
    ctx.save();
    ctx.translate(act.x, act.y);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 14 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 18);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.stroke();

    ctx.fillStyle = '#E0F2FE';
    ctx.font = '700 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`BALL SPAWN${ballActions.length > 1 ? ` #${i + 1}` : ''}`, 0, -20);
    ctx.restore();
  }
  ctx.restore();
}

function traceDecalMaskPath(
  ctx: CanvasRenderingContext2D,
  shape: DecalMaskShape | undefined,
  w: number,
  h: number,
  skipBeginPath = false
) {
  const hw = w / 2;
  const hh = h / 2;
  if (!skipBeginPath) {
    ctx.beginPath();
  }

  switch (shape) {
    case 'rounded': {
      const r = Math.min(w, h) * 0.2;
      ctx.roundRect(-hw, -hh, w, h, r);
      break;
    }
    case 'circle': {
      ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      break;
    }
    case 'diamond': {
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, 0);
      ctx.lineTo(0, hh);
      ctx.lineTo(-hw, 0);
      ctx.closePath();
      break;
    }
    case 'triangle': {
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, hh);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
      break;
    }
    case 'hexagon': {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = Math.cos(a) * hw;
        const py = Math.sin(a) * hh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'star': {
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const factor = i % 2 === 0 ? 1 : 0.46;
        const px = Math.cos(a) * hw * factor;
        const py = Math.sin(a) * hh * factor;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'capsule': {
      const r = Math.min(hw, hh);
      ctx.roundRect(-hw, -hh, w, h, r);
      break;
    }
    case 'table': {
      // Exact pinball table cabinet silhouette (arch + side rails + angled drain apron)
      const leftX = (CABINET_LEFT_X / WORLD_WIDTH - 0.5) * w;
      const rightX = (CABINET_RIGHT_X / WORLD_WIDTH - 0.5) * w;
      const archCy = (225 / WORLD_HEIGHT - 0.5) * h;
      const rx = (242 / WORLD_WIDTH) * w;
      const ry = (203 / WORLD_HEIGHT) * h;
      const drainSideY = (836 / WORLD_HEIGHT - 0.5) * h;
      const drainRightX = (380 / WORLD_WIDTH - 0.5) * w;
      const drainLeftX = (140 / WORLD_WIDTH - 0.5) * w;

      ctx.moveTo(leftX, archCy);
      ctx.ellipse(0, archCy, rx, ry, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(rightX, drainSideY);
      ctx.lineTo(drainRightX, hh);
      ctx.lineTo(drainLeftX, hh);
      ctx.lineTo(leftX, drainSideY);
      ctx.closePath();
      break;
    }
    case 'none':
    default: {
      ctx.rect(-hw, -hh, w, h);
      break;
    }
  }
}

function drawDecal(ctx: CanvasRenderingContext2D, decal: PlayfieldDecal) {
  const img = getCachedDecalImage(decal.src);
  ctx.save();
  ctx.translate(decal.x, decal.y);
  ctx.rotate(degToRad(decal.rotation));
  ctx.globalAlpha = Math.max(0.05, Math.min(1, decal.opacity));

  if (decal.maskShape && decal.maskShape !== 'none') {
    if (decal.maskInverted) {
      ctx.beginPath();
      ctx.rect(-decal.width / 2, -decal.height / 2, decal.width, decal.height);
      traceDecalMaskPath(
        ctx,
        decal.maskShape,
        decal.width,
        decal.height,
        true
      );
      ctx.clip('evenodd');
    } else {
      traceDecalMaskPath(ctx, decal.maskShape, decal.width, decal.height);
      ctx.clip();
    }
  }

  if (img) {
    const source: CanvasImageSource = decal.tintColor
      ? getTintedDecalCanvas(
          img,
          decal.src,
          decal.tintColor,
          decal.tintMode ?? 'tint'
        )
      : img;
    ctx.drawImage(
      source,
      -decal.width / 2,
      -decal.height / 2,
      decal.width,
      decal.height
    );
  } else {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.strokeRect(-decal.width / 2, -decal.height / 2, decal.width, decal.height);
  }
  ctx.restore();
}

function drawDecalSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  decal: PlayfieldDecal
) {
  ctx.save();
  ctx.translate(decal.x, decal.y);
  ctx.rotate(degToRad(decal.rotation));

  const halfW = decal.width / 2;
  const halfH = decal.height / 2;

  ctx.strokeStyle = decal.locked ? 'rgba(245, 158, 11, 0.85)' : '#38BDF8';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 3]);
  ctx.strokeRect(-halfW, -halfH, decal.width, decal.height);

  if (decal.maskShape && decal.maskShape !== 'none') {
    ctx.strokeStyle = decal.maskInverted
      ? 'rgba(244, 63, 94, 0.9)'
      : 'rgba(245, 158, 11, 0.85)';
    traceDecalMaskPath(ctx, decal.maskShape, decal.width, decal.height);
    ctx.stroke();
  }

  ctx.setLineDash([]);

  if (decal.locked) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-28, -halfH - 10, 56, 16, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FBBF24';
    ctx.font = '700 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOCKED', 0, -halfH - 2);
    ctx.restore();
    return;
  }

  ctx.strokeStyle = '#38BDF8';

  // Connector line to top rotation handle
  ctx.beginPath();
  ctx.moveTo(0, -halfH);
  ctx.lineTo(0, -halfH - 22);
  ctx.stroke();

  const drawHandle = (x: number, y: number, color: string) => {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#0B0E14';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
  };

  // Top rotation handle
  drawHandle(0, -halfH - 22, '#F59E0B');
  // Bottom-right resize handle
  drawHandle(halfW, halfH, '#38BDF8');

  ctx.restore();
}

