import React, { useEffect, useRef, useState } from 'react';
import {
  Grid3X3,
  LocateFixed,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  ZoomIn,
} from 'lucide-react';
import { renderPlayfield } from '../canvas/renderer';
import { createDefaultElement } from '../data/presets';
import {
  CABINET_LEFT_X,
  SHOOTER_DIVIDER_X,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  hitTestElement,
  releasePlunger,
  spawnTestBallAt,
} from '../physics/engine';
import {
  ElementType,
  GameRuntime,
  PlayfieldDecal,
  TableConfig,
  TableElement,
  TriggerComponent,
} from '../types/pinball';
import { hitTestDecal } from '../utils/decals';
import { findBestControlPointInsertIndex } from '../utils/spline';

interface PlayfieldCanvasProps {
  mode: 'edit' | 'play';
  table: TableConfig;
  runtimeRef: React.MutableRefObject<GameRuntime | null>;
  selectedId: string | null;
  selectedDecalId: string | null;
  selectedTrigger: TriggerComponent | null;
  pickingTriggerLocation: boolean;
  placingType: ElementType | null;
  gridSnap: boolean;
  canUndo: boolean;
  canRedo: boolean;
  leftFlipperActive: boolean;
  rightFlipperActive: boolean;
  plungerCharging: boolean;
  onSelectElement: (id: string | null) => void;
  onSelectDecal: (id: string | null) => void;
  onPickTriggerLocation: (x: number, y: number) => void;
  onPlaceElement: (el: TableElement) => void;
  onUpdateElementLive: (el: TableElement, commitHistory: boolean) => void;
  onUpdateDecalLive: (decal: PlayfieldDecal, commitHistory: boolean) => void;
  onDropImageFile: (file: File, x: number, y: number) => void;
  onDeleteSelected: () => void;
  onToggleGridSnap: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearPlayfield: () => void;
  onFinishPlacing: () => void;
  onLeftFlipper: (pressed: boolean) => void;
  onRightFlipper: (pressed: boolean) => void;
  onPlungerHold: (charging: boolean) => void;
  onNudge: () => void;
}

type DragSession =
  | {
      kind: 'element';
      elementId: string;
      handle: 'move' | 'p1' | 'p2' | 'p3' | 'rotate' | 'cp';
      controlPointIndex?: number;
      startWorldX: number;
      startWorldY: number;
      initialElement: TableElement;
      moved: boolean;
    }
  | {
      kind: 'decal';
      decalId: string;
      handle: 'move' | 'resize' | 'rotate';
      startWorldX: number;
      startWorldY: number;
      initialDecal: PlayfieldDecal;
      moved: boolean;
    };

const GRID_SIZE = 10;

type ZoomPreset = 'fit' | '1.2x' | '1.5x' | '2x';

const ZOOM_OPTIONS: Array<{ id: ZoomPreset; label: string; factor?: number }> = [
  { id: 'fit', label: 'Fit' },
  { id: '1.2x', label: '1.2×', factor: 1.2 },
  { id: '1.5x', label: '1.5×', factor: 1.5 },
  { id: '2x', label: '2×', factor: 2.0 },
];

function snapValue(val: number, enabled: boolean): number {
  if (!enabled) return Math.round(val);
  return Math.round(val / GRID_SIZE) * GRID_SIZE;
}

export const PlayfieldCanvas: React.FC<PlayfieldCanvasProps> = ({
  mode,
  table,
  runtimeRef,
  selectedId,
  selectedDecalId,
  selectedTrigger,
  pickingTriggerLocation,
  placingType,
  gridSnap,
  canUndo,
  canRedo,
  leftFlipperActive,
  rightFlipperActive,
  plungerCharging,
  onSelectElement,
  onSelectDecal,
  onPickTriggerLocation,
  onPlaceElement,
  onUpdateElementLive,
  onUpdateDecalLive,
  onDropImageFile,
  onDeleteSelected,
  onToggleGridSnap,
  onUndo,
  onRedo,
  onClearPlayfield,
  onFinishPlacing,
  onLeftFlipper,
  onRightFlipper,
  onPlungerHold,
  onNudge,
}) => {
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [zoomPreset, setZoomPreset] = useState<ZoomPreset>('fit');
  const [followBall, setFollowBall] = useState<boolean>(true);
  const [layoutMetrics, setLayoutMetrics] = useState<{
    canvasW: number;
    canvasH: number;
    viewportW: number;
    viewportH: number;
    activeScale: number;
    toolbarW: number;
  }>({
    canvasW: 420,
    canvasH: Math.round((420 * WORLD_HEIGHT) / WORLD_WIDTH),
    viewportW: 420,
    viewportH: Math.round((420 * WORLD_HEIGHT) / WORLD_WIDTH),
    activeScale: 420 / WORLD_WIDTH,
    toolbarW: 436,
  });

  const dragRef = useRef<DragSession | null>(null);
  const panDragRef = useRef<{
    active: boolean;
    startClientX: number;
    startClientY: number;
    startScrollLeft: number;
    startScrollTop: number;
  }>({
    active: false,
    startClientX: 0,
    startClientY: 0,
    startScrollLeft: 0,
    startScrollTop: 0,
  });
  const plungerDragRef = useRef<{ active: boolean; startY: number }>({
    active: false,
    startY: 0,
  });

  const leftPointersRef = useRef<Map<number, string>>(new Map());
  const rightPointersRef = useRef<Map<number, string>>(new Map());
  const plungerPointersRef = useRef<Map<number, string>>(new Map());

  // Measure available stage container and compute canvas & bounded viewport dimensions
  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const isWideEnoughForSidePads = window.innerWidth >= 520;
      const sidePadReserve = mode === 'play' && isWideEnoughForSidePads ? 132 : 16;
      const toolbarReserve = rect.width < 560 ? 78 : 50;
      const bottomControlsReserve =
        mode === 'play' ? (isWideEnoughForSidePads ? 52 : 124) : 16;
      const bezelPadding = 24;

      const availW = Math.max(200, rect.width - sidePadReserve - bezelPadding);
      const availH = Math.max(
        240,
        rect.height - toolbarReserve - bottomControlsReserve - bezelPadding
      );

      const fitScale = Math.max(
        0.28,
        Math.min(1.05, availW / WORLD_WIDTH, availH / WORLD_HEIGHT)
      );
      const selectedOption = ZOOM_OPTIONS.find((z) => z.id === zoomPreset);
      const activeScale = selectedOption?.factor ?? fitScale;

      const canvasW = Math.floor(WORLD_WIDTH * activeScale);
      const canvasH = Math.floor(WORLD_HEIGHT * activeScale);
      const viewportW = Math.min(Math.floor(availW), canvasW);
      const viewportH = Math.min(Math.floor(availH), canvasH);
      const toolbarW = Math.min(
        Math.floor(availW + 16),
        Math.max(300, viewportW + 16)
      );

      setLayoutMetrics({
        canvasW,
        canvasH,
        viewportW,
        viewportH,
        activeScale,
        toolbarW,
      });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [mode, zoomPreset]);

  useEffect(() => {
    if (zoomPreset === 'fit' && scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = 0;
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [zoomPreset]);

  // Global safety cleanup for flipper & plunger pointer maps so controls can never lock up
  useEffect(() => {
    if (mode !== 'play') {
      leftPointersRef.current.clear();
      rightPointersRef.current.clear();
      plungerPointersRef.current.clear();
      return;
    }

    const releasePointerId = (pointerId: number) => {
      if (leftPointersRef.current.delete(pointerId)) {
        if (leftPointersRef.current.size === 0) onLeftFlipper(false);
      }
      if (rightPointersRef.current.delete(pointerId)) {
        if (rightPointersRef.current.size === 0) onRightFlipper(false);
      }
      if (plungerPointersRef.current.delete(pointerId)) {
        if (plungerPointersRef.current.size === 0) onPlungerHold(false);
      }
    };

    const releaseAllPointers = () => {
      if (leftPointersRef.current.size > 0) {
        leftPointersRef.current.clear();
        onLeftFlipper(false);
      }
      if (rightPointersRef.current.size > 0) {
        rightPointersRef.current.clear();
        onRightFlipper(false);
      }
      if (plungerPointersRef.current.size > 0) {
        plungerPointersRef.current.clear();
        onPlungerHold(false);
      }
    };

    const onGlobalPointerEnd = (e: PointerEvent) => {
      releasePointerId(e.pointerId);
    };

    const onGlobalPointerMove = (e: PointerEvent) => {
      // Catch mouse releases missed outside the iframe/window boundary
      if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
        const clearMouse = (map: Map<number, string>, onRelease: () => void) => {
          let removed = false;
          for (const [id, type] of map.entries()) {
            if (type === 'mouse') {
              map.delete(id);
              removed = true;
            }
          }
          if (removed && map.size === 0) onRelease();
        };
        clearMouse(leftPointersRef.current, () => onLeftFlipper(false));
        clearMouse(rightPointersRef.current, () => onRightFlipper(false));
        clearMouse(plungerPointersRef.current, () => onPlungerHold(false));
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) releaseAllPointers();
    };

    window.addEventListener('pointerup', onGlobalPointerEnd);
    window.addEventListener('pointercancel', onGlobalPointerEnd);
    window.addEventListener('pointermove', onGlobalPointerMove);
    window.addEventListener('blur', releaseAllPointers);
    window.addEventListener('contextmenu', releaseAllPointers);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pointerup', onGlobalPointerEnd);
      window.removeEventListener('pointercancel', onGlobalPointerEnd);
      window.removeEventListener('pointermove', onGlobalPointerMove);
      window.removeEventListener('blur', releaseAllPointers);
      window.removeEventListener('contextmenu', releaseAllPointers);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [mode, onLeftFlipper, onPlungerHold, onRightFlipper]);

  const stateRef = useRef({
    mode,
    table,
    selectedId,
    selectedDecalId,
    selectedTrigger,
    hoveredId,
    placingType,
    gridSnap,
    ghostPos,
    followBall,
    activeScale: layoutMetrics.activeScale,
  });
  stateRef.current = {
    mode,
    table,
    selectedId,
    selectedDecalId,
    selectedTrigger,
    hoveredId,
    placingType,
    gridSnap,
    ghostPos,
    followBall,
    activeScale: layoutMetrics.activeScale,
  };

  useEffect(() => {
    let rafId = 0;
    const renderLoop = () => {
      const canvas = canvasRef.current;
      const s = stateRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const renderScale = Math.min(3.2, Math.max(1, s.activeScale) * dpr);
        const targetW = Math.round(WORLD_WIDTH * renderScale);
        const targetH = Math.round(WORLD_HEIGHT * renderScale);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(renderScale, renderScale);
          const ghost =
            s.mode === 'edit' && s.placingType && s.ghostPos
              ? createDefaultElement(
                  s.placingType,
                  snapValue(s.ghostPos.x, s.gridSnap),
                  snapValue(s.ghostPos.y, s.gridSnap)
                )
              : null;

          renderPlayfield(ctx, s.table, runtimeRef.current, {
            mode: s.mode,
            selectedId: s.selectedId,
            selectedDecalId: s.selectedDecalId,
            selectedTrigger: s.mode === 'edit' ? s.selectedTrigger : null,
            hoveredId: s.hoveredId,
            gridSnap: s.gridSnap,
            gridSize: GRID_SIZE,
            ghostElement: ghost,
          });
          ctx.restore();
        }

        // Smooth camera scroll following the active ball when zoomed in
        const scroller = scrollContainerRef.current;
        if (
          s.mode === 'play' &&
          s.followBall &&
          scroller &&
          (scroller.scrollWidth > scroller.clientWidth + 1 ||
            scroller.scrollHeight > scroller.clientHeight + 1)
        ) {
          const balls = runtimeRef.current?.balls;
          if (balls && balls.length > 0) {
            const targetBall = balls.reduce(
              (best, b) => (b.y > best.y ? b : best),
              balls[0]
            );
            const pad = 8; // p-2 = 8px bezel inset
            const scaleX = canvas.offsetWidth / WORLD_WIDTH;
            const scaleY = canvas.offsetHeight / WORLD_HEIGHT;
            const lookAheadX = Math.max(-28, Math.min(28, targetBall.vx * 0.04));
            const lookAheadY = Math.max(-42, Math.min(42, targetBall.vy * 0.05));
            const ballCssX = pad + (targetBall.x + lookAheadX) * scaleX;
            const ballCssY = pad + (targetBall.y + lookAheadY) * scaleY;
            const maxLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
            const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
            const desiredLeft = Math.max(
              0,
              Math.min(maxLeft, ballCssX - scroller.clientWidth * 0.5)
            );
            const desiredTop = Math.max(
              0,
              Math.min(maxTop, ballCssY - scroller.clientHeight * 0.5)
            );
            const dx = desiredLeft - scroller.scrollLeft;
            const dy = desiredTop - scroller.scrollTop;
            scroller.scrollLeft =
              Math.abs(dx) < 0.75 ? desiredLeft : scroller.scrollLeft + dx * 0.2;
            scroller.scrollTop =
              Math.abs(dy) < 0.75 ? desiredTop : scroller.scrollTop + dy * 0.2;
          }
        }
      }
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, [runtimeRef]);

  const toWorldCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * WORLD_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * WORLD_HEIGHT;
    return { x, y };
  };

  const clampPlayfieldX = (x: number) =>
    Math.max(CABINET_LEFT_X + 14, Math.min(SHOOTER_DIVIDER_X - 14, x));
  const clampPlayfieldY = (y: number) => Math.max(40, Math.min(820, y));

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = toWorldCoords(e.clientX, e.clientY);

    if (mode === 'play') {
      const rt = runtimeRef.current;
      if (!rt) return;

      if (e.shiftKey && x < SHOOTER_DIVIDER_X - 10) {
        rt.balls.push(spawnTestBallAt(x, y, table.physics.ballRadius));
        rt.lastEventText = 'Spawned test ball at cursor';
        return;
      }

      if (x >= SHOOTER_DIVIDER_X - 10 && y >= 680) {
        plungerDragRef.current = { active: true, startY: y };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
      return;
    }

    // Edit Mode: picking spawn location for a trigger action
    if (pickingTriggerLocation) {
      const px = snapValue(clampPlayfieldX(x), gridSnap);
      const py = snapValue(clampPlayfieldY(y), gridSnap);
      onPickTriggerLocation(px, py);
      return;
    }

    // Edit Mode: placing a new component
    if (placingType) {
      const px = snapValue(clampPlayfieldX(x), gridSnap);
      const py = snapValue(clampPlayfieldY(y), gridSnap);
      const newEl = createDefaultElement(placingType, px, py);
      onPlaceElement(newEl);
      if (!e.shiftKey) {
        onFinishPlacing();
      }
      return;
    }

    // 1. Selected physical element priority
    const ordered = [...table.elements].reverse();
    if (selectedId) {
      const sel = table.elements.find((el) => el.id === selectedId);
      if (sel) {
        const res = hitTestElement(sel, x, y);
        if (res.hit && res.handle) {
          dragRef.current = {
            kind: 'element',
            elementId: sel.id,
            handle: res.handle,
            controlPointIndex: res.controlPointIndex,
            startWorldX: x,
            startWorldY: y,
            initialElement: JSON.parse(JSON.stringify(sel)) as TableElement,
            moved: false,
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          return;
        }
      }
    }

    // 2. Selected decal resize/rotate handles priority (skip if locked)
    const decals = table.decals ?? [];
    if (selectedDecalId) {
      const selDecal = decals.find((d) => d.id === selectedDecalId);
      if (selDecal && !selDecal.locked) {
        const res = hitTestDecal(selDecal, x, y);
        if (res.hit && (res.handle === 'resize' || res.handle === 'rotate')) {
          dragRef.current = {
            kind: 'decal',
            decalId: selDecal.id,
            handle: res.handle,
            startWorldX: x,
            startWorldY: y,
            initialDecal: { ...selDecal },
            moved: false,
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          return;
        }
      }
    }

    // 3. Decals layered ABOVE components (top-down, skip locked)
    for (let i = decals.length - 1; i >= 0; i--) {
      const d = decals[i];
      if (d.layer !== 'over' || d.locked) continue;
      const res = hitTestDecal(d, x, y);
      if (res.hit && res.handle) {
        onSelectDecal(d.id);
        dragRef.current = {
          kind: 'decal',
          decalId: d.id,
          handle: res.handle,
          startWorldX: x,
          startWorldY: y,
          initialDecal: { ...d },
          moved: false,
        };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }
    }

    // 4. Any physical element top-down
    for (const el of ordered) {
      const res = hitTestElement(el, x, y);
      if (res.hit && res.handle) {
        onSelectElement(el.id);
        dragRef.current = {
          kind: 'element',
          elementId: el.id,
          handle: res.handle,
          controlPointIndex: res.controlPointIndex,
          startWorldX: x,
          startWorldY: y,
          initialElement: JSON.parse(JSON.stringify(el)) as TableElement,
          moved: false,
        };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }
    }

    // 5. Decals layered BELOW components (top-down, skip locked)
    for (let i = decals.length - 1; i >= 0; i--) {
      const d = decals[i];
      if (d.layer === 'over' || d.locked) continue;
      const res = hitTestDecal(d, x, y);
      if (res.hit && res.handle) {
        onSelectDecal(d.id);
        dragRef.current = {
          kind: 'decal',
          decalId: d.id,
          handle: res.handle,
          startWorldX: x,
          startWorldY: y,
          initialDecal: { ...d },
          moved: false,
        };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }
    }

    onSelectElement(null);
    onSelectDecal(null);

    const scroller = scrollContainerRef.current;
    if (
      scroller &&
      (scroller.scrollWidth > scroller.clientWidth + 1 ||
        scroller.scrollHeight > scroller.clientHeight + 1)
    ) {
      panDragRef.current = {
        active: true,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startScrollLeft: scroller.scrollLeft,
        startScrollTop: scroller.scrollTop,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode === 'edit' && panDragRef.current.active) {
      const scroller = scrollContainerRef.current;
      if (scroller) {
        scroller.scrollLeft =
          panDragRef.current.startScrollLeft -
          (e.clientX - panDragRef.current.startClientX);
        scroller.scrollTop =
          panDragRef.current.startScrollTop -
          (e.clientY - panDragRef.current.startClientY);
      }
      return;
    }

    const { x, y } = toWorldCoords(e.clientX, e.clientY);

    if (mode === 'play') {
      if (plungerDragRef.current.active && runtimeRef.current) {
        const dy = Math.max(0, y - plungerDragRef.current.startY);
        runtimeRef.current.plungerPull = Math.min(1, dy / 75);
      }
      return;
    }

    if (placingType) {
      setGhostPos({ x: clampPlayfieldX(x), y: clampPlayfieldY(y) });
      return;
    }

    const drag = dragRef.current;
    if (drag) {
      const dx = x - drag.startWorldX;
      const dy = y - drag.startWorldY;
      if (Math.hypot(dx, dy) > 2) drag.moved = true;

      if (drag.kind === 'decal') {
        const init = drag.initialDecal;
        let updated: PlayfieldDecal = init;
        if (drag.handle === 'move') {
          updated = {
            ...init,
            x: snapValue(init.x + dx, gridSnap),
            y: snapValue(init.y + dy, gridSnap),
          };
        } else if (drag.handle === 'rotate') {
          const angleDeg = Math.round(
            (Math.atan2(y - init.y, x - init.x) * 180) / Math.PI + 90
          );
          updated = { ...init, rotation: angleDeg };
        } else if (drag.handle === 'resize') {
          const rad = (-init.rotation * Math.PI) / 180;
          const rdx = x - init.x;
          const rdy = y - init.y;
          const lx = rdx * Math.cos(rad) - rdy * Math.sin(rad);
          const ly = rdx * Math.sin(rad) + rdy * Math.cos(rad);
          const aspect = init.width / Math.max(1, init.height);
          const newW = Math.max(28, Math.min(600, Math.round(Math.abs(lx) * 2)));
          const newH = e.shiftKey
            ? Math.max(28, Math.min(920, Math.round(Math.abs(ly) * 2)))
            : Math.max(28, Math.min(920, Math.round(newW / aspect)));
          updated = { ...init, width: newW, height: newH };
        }
        onUpdateDecalLive(updated, false);
        return;
      }

      const init = drag.initialElement;
      let updated: TableElement = init;

      if (drag.handle === 'move') {
        const sdx = snapValue(dx, gridSnap);
        const sdy = snapValue(dy, gridSnap);
        if (init.type === 'wall') {
          updated = {
            ...init,
            x1: init.x1 + sdx,
            y1: init.y1 + sdy,
            x2: init.x2 + sdx,
            y2: init.y2 + sdy,
            controlPoints: init.controlPoints?.map((pt) => ({
              x: pt.x + sdx,
              y: pt.y + sdy,
            })),
          };
        } else if (init.type === 'slingshot') {
          updated = {
            ...init,
            x1: init.x1 + sdx,
            y1: init.y1 + sdy,
            x2: init.x2 + sdx,
            y2: init.y2 + sdy,
            x3: init.x3 + sdx,
            y3: init.y3 + sdy,
          };
        } else {
          updated = {
            ...init,
            x: snapValue(init.x + dx, gridSnap),
            y: snapValue(init.y + dy, gridSnap),
          };
        }
      } else if (init.type === 'wall') {
        if (drag.handle === 'p1') {
          updated = {
            ...init,
            x1: snapValue(x, gridSnap),
            y1: snapValue(y, gridSnap),
          };
        } else if (drag.handle === 'p2') {
          updated = {
            ...init,
            x2: snapValue(x, gridSnap),
            y2: snapValue(y, gridSnap),
          };
        } else if (
          drag.handle === 'cp' &&
          drag.controlPointIndex !== undefined &&
          init.controlPoints
        ) {
          const nextCps = init.controlPoints.map((pt, idx) =>
            idx === drag.controlPointIndex
              ? { x: snapValue(x, gridSnap), y: snapValue(y, gridSnap) }
              : pt
          );
          updated = {
            ...init,
            controlPoints: nextCps,
          };
        }
      } else if (init.type === 'slingshot') {
        if (drag.handle === 'p1') {
          updated = { ...init, x1: snapValue(x, gridSnap), y1: snapValue(y, gridSnap) };
        } else if (drag.handle === 'p2') {
          updated = { ...init, x2: snapValue(x, gridSnap), y2: snapValue(y, gridSnap) };
        } else if (drag.handle === 'p3') {
          updated = { ...init, x3: snapValue(x, gridSnap), y3: snapValue(y, gridSnap) };
        }
      } else if (drag.handle === 'rotate') {
        const cx = 'x' in init ? init.x : 0;
        const cy = 'y' in init ? init.y : 0;
        const angleDeg = Math.round((Math.atan2(y - cy, x - cx) * 180) / Math.PI);
        if (init.type === 'saucer') {
          updated = { ...init, ejectAngle: angleDeg };
        } else if (
          init.type === 'spinner' ||
          init.type === 'target' ||
          init.type === 'booster'
        ) {
          updated = { ...init, angle: angleDeg };
        }
      }

      onUpdateElementLive(updated, false);
      return;
    }

    let foundHover: string | null = null;
    for (let i = table.elements.length - 1; i >= 0; i--) {
      const el = table.elements[i];
      if (hitTestElement(el, x, y).hit) {
        foundHover = el.id;
        break;
      }
    }
    if (foundHover !== hoveredId) setHoveredId(foundHover);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panDragRef.current.active) {
      panDragRef.current.active = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }

    if (mode === 'play') {
      if (plungerDragRef.current.active && runtimeRef.current) {
        plungerDragRef.current.active = false;
        releasePlunger(runtimeRef.current, table);
      }
      return;
    }

    const drag = dragRef.current;
    if (drag) {
      if (drag.moved) {
        if (drag.kind === 'decal') {
          const current = (table.decals ?? []).find((d) => d.id === drag.decalId);
          if (current) onUpdateDecalLive(current, true);
        } else {
          const current = table.elements.find((el) => el.id === drag.elementId);
          if (current) onUpdateElementLive(current, true);
        }
      }
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (mode !== 'edit' || placingType) return;
    const { x, y } = toWorldCoords(e.clientX, e.clientY);

    const orderedWalls = table.elements
      .filter((el): el is Extract<TableElement, { type: 'wall' }> => el.type === 'wall')
      .reverse();
    const selectedWall = selectedId
      ? orderedWalls.find((w) => w.id === selectedId)
      : undefined;
    const candidates = selectedWall
      ? [selectedWall, ...orderedWalls.filter((w) => w.id !== selectedWall.id)]
      : orderedWalls;

    for (const wall of candidates) {
      const res = hitTestElement(wall, x, y);
      if (!res.hit) continue;

      if (res.handle === 'cp' && res.controlPointIndex !== undefined) {
        const currentCps = wall.controlPoints ?? [];
        const nextCps = currentCps.filter((_, idx) => idx !== res.controlPointIndex);
        onSelectElement(wall.id);
        onUpdateElementLive(
          {
            ...wall,
            controlPoints: nextCps.length > 0 ? nextCps : undefined,
          },
          true
        );
        return;
      }

      if (res.handle === 'move') {
        const currentCps = wall.controlPoints ?? [];
        if (currentCps.length >= 16) return;
        const insertIdx = findBestControlPointInsertIndex(wall, x, y);
        const newPt = { x: snapValue(x, gridSnap), y: snapValue(y, gridSnap) };
        const nextCps = [
          ...currentCps.slice(0, insertIdx),
          newPt,
          ...currentCps.slice(insertIdx),
        ];
        onSelectElement(wall.id);
        onUpdateElementLive({ ...wall, controlPoints: nextCps }, true);
        return;
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (mode !== 'edit') return;
    const { x, y } = toWorldCoords(e.clientX, e.clientY);
    const px = snapValue(clampPlayfieldX(x), gridSnap);
    const py = snapValue(clampPlayfieldY(y), gridSnap);

    // Support dragging an image file directly onto the playfield as a custom decal
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onDropImageFile(file, px, py);
      return;
    }

    const type = e.dataTransfer.getData('application/x-pinball-type') as ElementType;
    if (!type) return;
    onPlaceElement(createDefaultElement(type, px, py));
  };

  // Multi-touch & iframe-safe flipper/plunger pad handlers
  const handleSideFlipperDown =
    (side: 'left' | 'right') => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
        return;
      }
      e.currentTarget.blur();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      const map = side === 'left' ? leftPointersRef.current : rightPointersRef.current;
      if (e.pointerType === 'mouse') {
        for (const [id, type] of map.entries()) {
          if (type === 'mouse') map.delete(id);
        }
      }
      map.set(e.pointerId, e.pointerType || 'touch');
      if (side === 'left') onLeftFlipper(true);
      else onRightFlipper(true);
    };

  const handleSideFlipperUp =
    (side: 'left' | 'right') => (e: React.PointerEvent<HTMLButtonElement>) => {
      const map = side === 'left' ? leftPointersRef.current : rightPointersRef.current;
      const hadPointer = map.delete(e.pointerId);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      if (hadPointer && map.size === 0) {
        if (side === 'left') onLeftFlipper(false);
        else onRightFlipper(false);
      }
    };

  const handlePlungerBtnDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }
    e.currentTarget.blur();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (e.pointerType === 'mouse') {
      for (const [id, type] of plungerPointersRef.current.entries()) {
        if (type === 'mouse') plungerPointersRef.current.delete(id);
      }
    }
    plungerPointersRef.current.set(e.pointerId, e.pointerType || 'touch');
    onPlungerHold(true);
  };

  const handlePlungerBtnUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const hadPointer = plungerPointersRef.current.delete(e.pointerId);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (hadPointer && plungerPointersRef.current.size === 0) {
      onPlungerHold(false);
    }
  };

  const hasSelection = Boolean(selectedId || selectedDecalId);
  const hasScrollOverflow =
    layoutMetrics.canvasW > layoutMetrics.viewportW + 1 ||
    layoutMetrics.canvasH > layoutMetrics.viewportH + 1;

  const handleToggleFollowBall = () => {
    const next = !followBall;
    setFollowBall(next);
    if (next && zoomPreset === 'fit') {
      setZoomPreset('1.5x');
    }
  };

  return (
    <main
      ref={stageContainerRef}
      className="flex-1 flex flex-col items-center justify-center bg-[#0B0E14] px-2 sm:px-4 py-2 sm:py-3 min-w-0 min-h-0 overflow-hidden"
    >
      {/* Compact Workbench Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1"
        style={{ width: layoutMetrics.toolbarW }}
      >
        {mode === 'edit' ? (
          <>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title="Undo (Ctrl+Z)"
                className="p-2 rounded-lg bg-[#151B27] border border-slate-800 text-slate-300 hover:text-slate-100 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title="Redo (Ctrl+Y)"
                className="p-2 rounded-lg bg-[#151B27] border border-slate-800 text-slate-300 hover:text-slate-100 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleGridSnap}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  gridSnap
                    ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                    : 'bg-[#151B27] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                <span>Snap {gridSnap ? 'On' : 'Off'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Zoom Level Selector */}
              <div
                role="group"
                aria-label="Playfield zoom level"
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#151B27] border border-slate-800"
              >
                <ZoomIn className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1 hidden sm:block shrink-0" />
                {ZOOM_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setZoomPreset(opt.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-mono font-medium transition-colors cursor-pointer ${
                      zoomPreset === opt.id
                        ? 'bg-slate-800 text-amber-400'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {hasSelection && (
                <button
                  type="button"
                  onClick={onDeleteSelected}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs font-medium text-rose-300 hover:bg-rose-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Remove</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClearPlayfield}
                title="Keep flippers & lower lanes, clear upper playfield"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#151B27] border border-slate-800 text-xs font-medium text-slate-300 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear Upper</span>
                <span className="sm:hidden">Clear</span>
              </button>
            </div>
          </>
        ) : (
          <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-medium text-slate-200 truncate">
                {table.name}
              </span>
              <span className="hidden lg:inline font-mono text-[11px] text-slate-500 whitespace-nowrap">
                Space launch · Shift+Click ball
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div
                role="group"
                aria-label="Playfield zoom level"
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#151B27] border border-slate-800"
              >
                <ZoomIn className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1 hidden sm:block shrink-0" />
                {ZOOM_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setZoomPreset(opt.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-mono font-medium transition-colors cursor-pointer ${
                      zoomPreset === opt.id
                        ? 'bg-slate-800 text-amber-400'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleToggleFollowBall}
                aria-pressed={followBall}
                title="Automatically scroll viewport to follow the active ball when zoomed in"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  followBall
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#151B27] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>Follow Ball</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Table Cabinet Row: Left Flipper Pad | Playfield Bezel | Right Flipper Pad */}
      <div className="flex items-end justify-center gap-2 sm:gap-3">
        {mode === 'play' && (
          <button
            type="button"
            aria-label="Left Flipper"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleSideFlipperDown('left')}
            onPointerUp={handleSideFlipperUp('left')}
            onPointerCancel={handleSideFlipperUp('left')}
            onLostPointerCapture={handleSideFlipperUp('left')}
            style={{ WebkitTouchCallout: 'none' }}
            className={`hidden min-[520px]:flex flex-col items-center justify-center w-12 sm:w-14 h-32 sm:h-40 mb-6 rounded-l-xl rounded-r-md border select-none touch-none transition-transform duration-75 cursor-pointer ${
              leftFlipperActive
                ? 'bg-amber-500 text-slate-950 border-amber-300 scale-95 shadow-lg shadow-amber-500/25'
                : 'bg-[#171E2C] text-slate-200 border-slate-700 hover:border-slate-500'
            }`}
          >
            <span className="font-display text-sm font-bold tracking-wide">
              L
            </span>
            <span className="text-[10px] font-medium opacity-80 mt-0.5">
              Flip
            </span>
          </button>
        )}

        <div
          ref={scrollContainerRef}
          style={{
            width: layoutMetrics.viewportW + 16,
            height: layoutMetrics.viewportH + 16,
          }}
          className={`relative rounded-2xl p-2 bg-[#161C26] border border-slate-800 shadow-2xl ${
            hasScrollOverflow
              ? 'overflow-auto'
              : 'overflow-hidden flex items-center justify-center'
          }`}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => setGhostPos(null)}
            onDoubleClick={handleDoubleClick}
            onDragOver={(e) => {
              if (mode === 'edit') e.preventDefault();
            }}
            onDrop={handleDrop}
            style={{
              width: layoutMetrics.canvasW,
              height: layoutMetrics.canvasH,
            }}
            className={`rounded-xl touch-none select-none block shrink-0 ${
              mode === 'edit'
                ? placingType || pickingTriggerLocation
                  ? 'cursor-crosshair'
                  : hoveredId
                  ? 'cursor-grab'
                  : 'cursor-default'
                : 'cursor-pointer'
            }`}
          />
        </div>

        {mode === 'play' && (
          <button
            type="button"
            aria-label="Right Flipper"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleSideFlipperDown('right')}
            onPointerUp={handleSideFlipperUp('right')}
            onPointerCancel={handleSideFlipperUp('right')}
            onLostPointerCapture={handleSideFlipperUp('right')}
            style={{ WebkitTouchCallout: 'none' }}
            className={`hidden min-[520px]:flex flex-col items-center justify-center w-12 sm:w-14 h-32 sm:h-40 mb-6 rounded-r-xl rounded-l-md border select-none touch-none transition-transform duration-75 cursor-pointer ${
              rightFlipperActive
                ? 'bg-amber-500 text-slate-950 border-amber-300 scale-95 shadow-lg shadow-amber-500/25'
                : 'bg-[#171E2C] text-slate-200 border-slate-700 hover:border-slate-500'
            }`}
          >
            <span className="font-display text-sm font-bold tracking-wide">
              R
            </span>
            <span className="text-[10px] font-medium opacity-80 mt-0.5">
              Flip
            </span>
          </button>
        )}
      </div>

      {/* Play Mode Quick Action Bar below table */}
      {mode === 'play' && (
        <div
          className="mt-2.5 flex items-center justify-between gap-2"
          style={{ width: layoutMetrics.toolbarW }}
        >
          <button
            type="button"
            aria-label="Left Flipper"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleSideFlipperDown('left')}
            onPointerUp={handleSideFlipperUp('left')}
            onPointerCancel={handleSideFlipperUp('left')}
            onLostPointerCapture={handleSideFlipperUp('left')}
            style={{ WebkitTouchCallout: 'none' }}
            className={`min-[520px]:hidden flex-1 py-3 px-3 rounded-lg border text-xs font-semibold select-none touch-none transition-colors cursor-pointer ${
              leftFlipperActive
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-[#171E2C] text-slate-100 border-slate-700'
            }`}
          >
            Left Flipper
          </button>

          <button
            type="button"
            onClick={onNudge}
            className="py-2 px-3.5 rounded-lg bg-[#151B27] hover:bg-slate-800 active:bg-slate-700 border border-slate-800 text-xs font-medium text-slate-200 select-none touch-none whitespace-nowrap shrink-0 cursor-pointer"
          >
            Nudge
          </button>

          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handlePlungerBtnDown}
            onPointerUp={handlePlungerBtnUp}
            onPointerCancel={handlePlungerBtnUp}
            onLostPointerCapture={handlePlungerBtnUp}
            style={{ WebkitTouchCallout: 'none' }}
            className={`flex-1 sm:flex-none sm:px-5 py-2 rounded-lg border text-xs font-semibold select-none touch-none whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              plungerCharging
                ? 'bg-rose-500 text-white border-rose-400'
                : 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-500/40'
            }`}
          >
            Hold & Release Plunger
          </button>

          <button
            type="button"
            aria-label="Right Flipper"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleSideFlipperDown('right')}
            onPointerUp={handleSideFlipperUp('right')}
            onPointerCancel={handleSideFlipperUp('right')}
            onLostPointerCapture={handleSideFlipperUp('right')}
            style={{ WebkitTouchCallout: 'none' }}
            className={`min-[520px]:hidden flex-1 py-3 px-3 rounded-lg border text-xs font-semibold select-none touch-none transition-colors cursor-pointer ${
              rightFlipperActive
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-[#171E2C] text-slate-100 border-slate-700'
            }`}
          >
            Right Flipper
          </button>
        </div>
      )}
    </main>
  );
};
