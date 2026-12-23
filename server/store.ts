import type {
  DecalLibraryItem,
  DecalMaskShape,
  ElementType,
  PhysicsSettings,
  PlayfieldDecal,
  RolloverShape,
  SoundLibraryItem,
  SurfaceTheme,
  TableConfig,
  TableElement,
  TriggerAction,
  TriggerBuiltinSound,
  TriggerComponent,
} from '../src/types/pinball.ts';
import {
  PRESET_TABLES,
  createDefaultElement,
  createDefaultTrigger,
  createDefaultTriggerAction,
  ensureShooterLaneElements,
  nextElementId,
} from '../src/data/presets.ts';
import {
  DECAL_MASK_SHAPES,
  DECAL_THEMES,
  createDecalFromLibraryItem,
  createDecalId,
} from '../src/utils/decals.ts';
import { createSoundId } from '../src/utils/sounds.ts';

export interface WorkspaceSnapshot {
  version: number;
  table: TableConfig;
  canUndo: boolean;
  canRedo: boolean;
  savedTables: TableConfig[];
  decalLibrary: DecalLibraryItem[];
  soundLibrary: SoundLibraryItem[];
  sourceClientId?: string;
}

export type WorkspaceListener = (snapshot: WorkspaceSnapshot) => void;

const VALID_THEMES: ReadonlySet<string> = new Set<SurfaceTheme>([
  'slate',
  'mahogany',
  'steel',
  'emerald',
]);

const VALID_ELEMENT_TYPES: ReadonlySet<string> = new Set<ElementType>([
  'bumper',
  'slingshot',
  'flipper',
  'wall',
  'post',
  'spinner',
  'target',
  'rollover',
  'saucer',
  'booster',
]);

const VALID_MASK_SHAPES: ReadonlySet<string> = new Set<DecalMaskShape>(
  DECAL_MASK_SHAPES.map((m) => m.id)
);

const VALID_ROLLOVER_SHAPES: ReadonlySet<string> = new Set<RolloverShape>([
  'circle',
  'square',
  'triangle',
  'diamond',
]);

const VALID_BUILTIN_SOUNDS: ReadonlySet<string> = new Set<TriggerBuiltinSound>([
  'chime',
  'multiball',
  'saucer',
  'bumper',
  'target',
]);

function cloneTable(t: TableConfig): TableConfig {
  return ensureShooterLaneElements(JSON.parse(JSON.stringify(t)) as TableConfig);
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function finiteNum(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function sanitizeColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  return fallback;
}

function sanitizeImageSrc(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1_500_000) return null;
  if (
    /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml)(;charset=utf-8)?;base64,/i.test(
      trimmed
    ) ||
    /^data:image\/svg\+xml;utf8,/i.test(trimmed)
  ) {
    // Reject embedded script tags or event handlers inside SVG data URIs
    const decoded = trimmed.toLowerCase();
    if (decoded.includes('<script') || decoded.includes('%3cscript')) {
      return null;
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeAudioSrc(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 10_000_000) return null;
  if (
    /^data:(audio\/(wav|wave|x-wav|mpeg|mp3|ogg|mp4|m4a|x-m4a|aac|webm|flac)|application\/octet-stream);base64,/i.test(
      trimmed
    )
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeSvgToDataUri(svgRaw: string): string | null {
  const trimmed = svgRaw.trim();
  if (!trimmed.startsWith('<svg') || trimmed.length > 200_000) return null;
  // Strip script elements, foreignObject, and inline on* event handlers
  const cleaned = trimmed
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
  return `data:image/svg+xml;utf8,${encodeURIComponent(cleaned)}`;
}

function mirrorElementAcrossCenter(el: TableElement): TableElement {
  const center = 243;
  const copy = JSON.parse(JSON.stringify(el)) as TableElement;
  copy.id = nextElementId(el.type);

  if (copy.type === 'wall') {
    copy.x1 = Math.round(2 * center - copy.x1);
    copy.x2 = Math.round(2 * center - copy.x2);
    if (copy.controlPoints) {
      copy.controlPoints = copy.controlPoints.map((pt) => ({
        x: Math.round(2 * center - pt.x),
        y: pt.y,
      }));
    }
  } else if (copy.type === 'slingshot') {
    copy.x1 = Math.round(2 * center - copy.x1);
    copy.x2 = Math.round(2 * center - copy.x2);
    copy.x3 = Math.round(2 * center - copy.x3);
  } else if (copy.type === 'flipper') {
    copy.x = Math.round(2 * center - copy.x);
    copy.side = copy.side === 'left' ? 'right' : 'left';
    copy.restAngle = 180 - copy.restAngle;
    copy.activeAngle = 180 - copy.activeAngle;
  } else {
    copy.x = Math.round(2 * center - copy.x);
    if (copy.type === 'saucer') {
      copy.ejectAngle = 180 - copy.ejectAngle;
    } else if (
      copy.type === 'target' ||
      copy.type === 'spinner' ||
      copy.type === 'booster'
    ) {
      copy.angle = copy.type === 'booster' ? 180 - copy.angle : -copy.angle;
    } else if (copy.type === 'rollover' && copy.angle) {
      copy.angle = -copy.angle;
    }
  }
  return copy;
}

class WorkspaceStore {
  private table: TableConfig = cloneTable(PRESET_TABLES[0]);
  private history: TableConfig[] = [];
  private future: TableConfig[] = [];
  private savedTables: TableConfig[] = [];
  private decalLibrary: DecalLibraryItem[] = [];
  private soundLibrary: SoundLibraryItem[] = [];
  private version = 1;
  private listeners = new Set<WorkspaceListener>();

  subscribe(listener: WorkspaceListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(sourceClientId?: string): void {
    const snap = this.getSnapshot(sourceClientId);
    for (const listener of this.listeners) {
      try {
        listener(snap);
      } catch {
        // ignore closed listener errors
      }
    }
  }

  getSnapshot(sourceClientId?: string): WorkspaceSnapshot {
    return {
      version: this.version,
      table: cloneTable(this.table),
      canUndo: this.history.length > 0,
      canRedo: this.future.length > 0,
      savedTables: this.savedTables.map(cloneTable),
      decalLibrary: this.decalLibrary.map((d) => ({ ...d })),
      soundLibrary: this.soundLibrary.map((s) => ({ ...s })),
      sourceClientId,
    };
  }

  private commit(updater: (prev: TableConfig) => TableConfig): TableConfig {
    this.history = [...this.history.slice(-29), cloneTable(this.table)];
    this.future = [];
    this.table = updater(cloneTable(this.table));
    this.version += 1;
    this.emit();
    return cloneTable(this.table);
  }

  syncFromBrowser(payload: {
    table?: TableConfig;
    savedTables?: TableConfig[];
    decalLibrary?: DecalLibraryItem[];
    soundLibrary?: SoundLibraryItem[];
    clientId?: string;
  }): WorkspaceSnapshot {
    if (
      payload.table &&
      typeof payload.table.id === 'string' &&
      Array.isArray(payload.table.elements) &&
      payload.table.physics
    ) {
      this.table = cloneTable(payload.table);
    }
    if (Array.isArray(payload.savedTables)) {
      this.savedTables = payload.savedTables.slice(0, 50).map(cloneTable);
    }
    if (Array.isArray(payload.decalLibrary)) {
      this.decalLibrary = payload.decalLibrary.slice(0, 80).map((d) => ({ ...d }));
    }
    if (Array.isArray(payload.soundLibrary)) {
      this.soundLibrary = payload.soundLibrary.slice(0, 50).map((s) => ({ ...s }));
    }
    this.version += 1;
    this.emit(payload.clientId);
    return this.getSnapshot(payload.clientId);
  }

  listPresets() {
    return PRESET_TABLES.map((p) => ({
      id: p.id,
      name: p.name,
      author: p.author,
      theme: p.theme,
      elementCount: p.elements.length,
      decalCount: p.decals?.length ?? 0,
    }));
  }

  loadPreset(presetId: string): TableConfig {
    const found = PRESET_TABLES.find((p) => p.id === presetId);
    if (!found) {
      throw new Error(
        `Unknown presetId "${presetId}". Available: ${PRESET_TABLES.map((p) => p.id).join(', ')}`
      );
    }
    this.history = [...this.history.slice(-29), cloneTable(this.table)];
    this.future = [];
    this.table = cloneTable(found);
    this.version += 1;
    this.emit();
    return cloneTable(this.table);
  }

  updateTableMeta(patch: {
    name?: string;
    author?: string;
    theme?: string;
  }): TableConfig {
    return this.commit((prev) => ({
      ...prev,
      name:
        typeof patch.name === 'string' && patch.name.trim()
          ? patch.name.trim().slice(0, 64)
          : prev.name,
      author:
        typeof patch.author === 'string' && patch.author.trim()
          ? patch.author.trim().slice(0, 64)
          : prev.author,
      theme:
        typeof patch.theme === 'string' && VALID_THEMES.has(patch.theme)
          ? (patch.theme as SurfaceTheme)
          : prev.theme,
    }));
  }

  updatePhysics(patch: Partial<PhysicsSettings>): PhysicsSettings {
    const updated = this.commit((prev) => ({
      ...prev,
      physics: {
        gravity: clamp(
          finiteNum(patch.gravity, prev.physics.gravity),
          420,
          1150
        ),
        ballRadius: clamp(
          finiteNum(patch.ballRadius, prev.physics.ballRadius),
          8,
          14
        ),
        flipperPower: clamp(
          finiteNum(patch.flipperPower, prev.physics.flipperPower),
          0.6,
          1.5
        ),
        bumperElasticity: clamp(
          finiteNum(patch.bumperElasticity, prev.physics.bumperElasticity),
          0.6,
          1.5
        ),
        friction: clamp(
          finiteNum(patch.friction, prev.physics.friction),
          0.99,
          0.9999
        ),
        plungerStrength: clamp(
          finiteNum(patch.plungerStrength, prev.physics.plungerStrength),
          700,
          1550
        ),
      },
    }));
    return updated.physics;
  }

  addElement(input: Record<string, unknown>): TableElement {
    const type = String(input.type ?? '') as ElementType;
    if (!VALID_ELEMENT_TYPES.has(type)) {
      throw new Error(
        `Invalid element type "${type}". Must be one of: ${Array.from(VALID_ELEMENT_TYPES).join(', ')}`
      );
    }
    if (this.table.elements.length >= 250) {
      throw new Error('Maximum element limit (250) reached on table.');
    }

    const x = clamp(finiteNum(input.x, 243), 24, 464);
    const y = clamp(finiteNum(input.y, 340), 40, 830);
    const base = createDefaultElement(type, x, y);
    const merged = this.applyElementPatch(base, input);

    this.commit((prev) => ({
      ...prev,
      elements: [...prev.elements, merged],
    }));
    return merged;
  }

  updateElement(id: string, patch: Record<string, unknown>): TableElement {
    const existing = this.table.elements.find((e) => e.id === id);
    if (!existing) {
      throw new Error(`Element "${id}" not found.`);
    }
    const updated = this.applyElementPatch(existing, patch);
    this.commit((prev) => ({
      ...prev,
      elements: prev.elements.map((e) => (e.id === id ? updated : e)),
    }));
    return updated;
  }

  private applyElementPatch(
    el: TableElement,
    patch: Record<string, unknown>
  ): TableElement {
    const color = sanitizeColor(patch.color, el.color);
    const label =
      typeof patch.label === 'string' ? patch.label.slice(0, 32) : el.label;
    const opacity =
      patch.opacity !== undefined || el.opacity !== undefined
        ? clamp(finiteNum(patch.opacity, el.opacity ?? 1), 0, 1)
        : undefined;
    const customSoundId =
      patch.customSoundId === null || patch.customSoundId === ''
        ? undefined
        : typeof patch.customSoundId === 'string'
        ? patch.customSoundId.trim().slice(0, 64) || undefined
        : el.customSoundId;
    const triggerId =
      patch.triggerId === null || patch.triggerId === ''
        ? undefined
        : typeof patch.triggerId === 'string'
        ? patch.triggerId.trim().slice(0, 64) || undefined
        : el.triggerId;

    switch (el.type) {
      case 'bumper':
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x: clamp(finiteNum(patch.x, el.x), 24, 464),
          y: clamp(finiteNum(patch.y, el.y), 40, 820),
          radius: clamp(finiteNum(patch.radius, el.radius), 12, 48),
          kickForce: clamp(finiteNum(patch.kickForce, el.kickForce), 200, 1000),
          points: clamp(finiteNum(patch.points, el.points), 0, 10000),
        };
      case 'slingshot':
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x1: clamp(finiteNum(patch.x1, el.x1), 18, 468),
          y1: clamp(finiteNum(patch.y1, el.y1), 25, 845),
          x2: clamp(finiteNum(patch.x2, el.x2), 18, 468),
          y2: clamp(finiteNum(patch.y2, el.y2), 25, 845),
          x3: clamp(finiteNum(patch.x3, el.x3), 18, 468),
          y3: clamp(finiteNum(patch.y3, el.y3), 25, 845),
          kickForce: clamp(finiteNum(patch.kickForce, el.kickForce), 200, 1000),
          points: clamp(finiteNum(patch.points, el.points), 0, 5000),
        };
      case 'flipper': {
        const side =
          patch.side === 'left' || patch.side === 'right'
            ? patch.side
            : el.side;
        const defaultRest = side === 'left' ? 28 : 152;
        const defaultActive = side === 'left' ? -30 : 210;
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x: clamp(finiteNum(patch.x, el.x), 24, 464),
          y: clamp(finiteNum(patch.y, el.y), 100, 835),
          side,
          length: clamp(finiteNum(patch.length, el.length), 36, 110),
          restAngle: clamp(
            finiteNum(
              patch.restAngle,
              patch.side && patch.side !== el.side ? defaultRest : el.restAngle
            ),
            -180,
            360
          ),
          activeAngle: clamp(
            finiteNum(
              patch.activeAngle,
              patch.side && patch.side !== el.side
                ? defaultActive
                : el.activeAngle
            ),
            -180,
            360
          ),
          strength: clamp(finiteNum(patch.strength, el.strength), 0.5, 1.8),
        };
      }
      case 'wall': {
        let controlPoints = el.controlPoints;
        if (patch.controlPoints === null) {
          controlPoints = undefined;
        } else if (Array.isArray(patch.controlPoints)) {
          const parsed = patch.controlPoints
            .slice(0, 16)
            .filter(
              (pt): pt is { x: unknown; y: unknown } =>
                typeof pt === 'object' && pt !== null
            )
            .map((pt, idx) => {
              const fallback = el.controlPoints?.[idx];
              return {
                x: clamp(finiteNum(pt.x, fallback?.x ?? 243), 18, 502),
                y: clamp(finiteNum(pt.y, fallback?.y ?? 340), 22, 850),
              };
            });
          controlPoints = parsed.length > 0 ? parsed : undefined;
        }
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x1: clamp(finiteNum(patch.x1, el.x1), 18, 502),
          y1: clamp(finiteNum(patch.y1, el.y1), 22, 850),
          x2: clamp(finiteNum(patch.x2, el.x2), 18, 502),
          y2: clamp(finiteNum(patch.y2, el.y2), 22, 850),
          controlPoints,
          thickness: clamp(finiteNum(patch.thickness, el.thickness), 3, 22),
          restitution: clamp(
            finiteNum(patch.restitution, el.restitution),
            0.1,
            1.3
          ),
          oneWay:
            typeof patch.oneWay === 'boolean' ? patch.oneWay : el.oneWay,
          oneWaySide:
            patch.oneWaySide === 'left' || patch.oneWaySide === 'right'
              ? patch.oneWaySide
              : el.oneWaySide,
        };
      }
      case 'post':
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x: clamp(finiteNum(patch.x, el.x), 20, 466),
          y: clamp(finiteNum(patch.y, el.y), 30, 840),
          radius: clamp(finiteNum(patch.radius, el.radius), 4, 24),
          restitution: clamp(
            finiteNum(patch.restitution, el.restitution),
            0.2,
            1.4
          ),
        };
      case 'spinner':
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x: clamp(finiteNum(patch.x, el.x), 24, 464),
          y: clamp(finiteNum(patch.y, el.y), 40, 820),
          width: clamp(finiteNum(patch.width, el.width), 22, 84),
          angle: clamp(finiteNum(patch.angle, el.angle), -180, 180),
          points: clamp(finiteNum(patch.points, el.points), 0, 2000),
        };
      case 'target':
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x: clamp(finiteNum(patch.x, el.x), 24, 464),
          y: clamp(finiteNum(patch.y, el.y), 40, 820),
          width: clamp(finiteNum(patch.width, el.width), 18, 80),
          angle: clamp(finiteNum(patch.angle, el.angle), -180, 180),
          points: clamp(finiteNum(patch.points, el.points), 0, 5000),
          dropTarget:
            typeof patch.dropTarget === 'boolean'
              ? patch.dropTarget
              : el.dropTarget,
          rearmDelay: clamp(
            finiteNum(patch.rearmDelay, el.rearmDelay ?? 5),
            0.5,
            60
          ),
        };
      case 'rollover': {
        const shape =
          typeof patch.shape === 'string' && VALID_ROLLOVER_SHAPES.has(patch.shape)
            ? (patch.shape as RolloverShape)
            : el.shape ?? 'circle';
        const angle =
          patch.angle !== undefined || el.angle !== undefined
            ? clamp(finiteNum(patch.angle, el.angle ?? 0), -180, 180)
            : undefined;
        const group =
          patch.group === null || patch.group === ''
            ? undefined
            : typeof patch.group === 'string'
            ? patch.group.trim().slice(0, 24) || undefined
            : el.group;
        const groupTriggerId =
          patch.groupTriggerId === null || patch.groupTriggerId === ''
            ? undefined
            : typeof patch.groupTriggerId === 'string'
            ? patch.groupTriggerId.trim().slice(0, 64) || undefined
            : el.groupTriggerId;
        const startColor =
          patch.startColor === null ||
          patch.startColor === '' ||
          patch.startColor === 'default' ||
          patch.startColor === 'auto'
            ? undefined
            : patch.startColor === 'none'
            ? 'none'
            : typeof patch.startColor === 'string'
            ? sanitizeColor(patch.startColor, el.startColor ?? '#0F172A')
            : el.startColor;
        const borderColor =
          patch.borderColor === null ||
          patch.borderColor === '' ||
          patch.borderColor === 'auto'
            ? undefined
            : patch.borderColor === 'none'
            ? 'none'
            : typeof patch.borderColor === 'string'
            ? sanitizeColor(patch.borderColor, el.borderColor ?? el.color)
            : el.borderColor;
        const revertTimeout = clamp(
          finiteNum(patch.revertTimeout, el.revertTimeout ?? 5),
          0,
          60
        );
        const toggleOnDetect =
          typeof patch.toggleOnDetect === 'boolean'
            ? patch.toggleOnDetect
            : el.toggleOnDetect;
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x: clamp(finiteNum(patch.x, el.x), 24, 496),
          y: clamp(finiteNum(patch.y, el.y), 40, 820),
          radius: clamp(finiteNum(patch.radius, el.radius), 8, 26),
          points: clamp(finiteNum(patch.points, el.points), 0, 3000),
          letter:
            typeof patch.letter === 'string'
              ? patch.letter.slice(0, 2)
              : el.letter,
          shape,
          angle,
          startColor,
          borderColor,
          revertTimeout,
          toggleOnDetect,
          group,
          groupTriggerId,
        };
      }
      case 'saucer':
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x: clamp(finiteNum(patch.x, el.x), 30, 455),
          y: clamp(finiteNum(patch.y, el.y), 50, 780),
          radius: clamp(finiteNum(patch.radius, el.radius), 14, 30),
          ejectAngle: clamp(
            finiteNum(patch.ejectAngle, el.ejectAngle),
            -180,
            180
          ),
          ejectSpeed: clamp(
            finiteNum(patch.ejectSpeed, el.ejectSpeed),
            200,
            1000
          ),
          points: clamp(finiteNum(patch.points, el.points), 0, 10000),
          spinSpeed: clamp(
            finiteNum(patch.spinSpeed, el.spinSpeed ?? 0),
            -720,
            720
          ),
        };
      case 'booster':
        return {
          ...el,
          color,
          label,
          opacity,
          customSoundId,
          triggerId,
          x: clamp(finiteNum(patch.x, el.x), 30, 460),
          y: clamp(finiteNum(patch.y, el.y), 50, 800),
          width: clamp(finiteNum(patch.width, el.width), 24, 120),
          height: clamp(finiteNum(patch.height, el.height), 20, 120),
          angle: clamp(finiteNum(patch.angle, el.angle), -180, 180),
          force: clamp(finiteNum(patch.force, el.force), 400, 3600),
          points: clamp(finiteNum(patch.points, el.points), 0, 2000),
        };
    }
  }

  deleteElement(id: string): boolean {
    const exists = this.table.elements.some((e) => e.id === id);
    if (!exists) throw new Error(`Element "${id}" not found.`);
    this.commit((prev) => ({
      ...prev,
      elements: prev.elements.filter((e) => e.id !== id),
    }));
    return true;
  }

  duplicateElement(id: string, dx = 16, dy = 16): TableElement {
    const target = this.table.elements.find((e) => e.id === id);
    if (!target) throw new Error(`Element "${id}" not found.`);
    const copy = JSON.parse(JSON.stringify(target)) as TableElement;
    copy.id = nextElementId(copy.type);
    const ox = clamp(dx, -200, 200);
    const oy = clamp(dy, -200, 200);
    if (copy.type === 'wall') {
      copy.x1 += ox;
      copy.y1 += oy;
      copy.x2 += ox;
      copy.y2 += oy;
      if (copy.controlPoints) {
        copy.controlPoints = copy.controlPoints.map((pt) => ({
          x: pt.x + ox,
          y: pt.y + oy,
        }));
      }
    } else if (copy.type === 'slingshot') {
      copy.x1 += ox;
      copy.y1 += oy;
      copy.x2 += ox;
      copy.y2 += oy;
      copy.x3 += ox;
      copy.y3 += oy;
    } else {
      copy.x += ox;
      copy.y += oy;
    }
    this.commit((prev) => ({
      ...prev,
      elements: [...prev.elements, copy],
    }));
    return copy;
  }

  mirrorElement(id: string): TableElement {
    const target = this.table.elements.find((e) => e.id === id);
    if (!target) throw new Error(`Element "${id}" not found.`);
    const mirrored = mirrorElementAcrossCenter(target);
    this.commit((prev) => ({
      ...prev,
      elements: [...prev.elements, mirrored],
    }));
    return mirrored;
  }

  clearPlayfield(): TableConfig {
    return this.commit((prev) => ({
      ...prev,
      elements: prev.elements.filter((el) => {
        if (el.type === 'flipper' && el.y > 700) return true;
        if (el.type === 'wall' && el.y1 > 600 && el.y2 > 600) return true;
        if (el.id === 'wall-shooter-divider' || el.id === 'wall-shooter-gate')
          return true;
        return false;
      }),
    }));
  }

  listDecalThemes() {
    return {
      themes: DECAL_THEMES.map((t) => ({
        id: t.id,
        label: t.label,
        items: t.items.map((item) => ({
          id: item.id,
          name: item.name,
          width: item.width,
          height: item.height,
        })),
      })),
      uploadedLibrary: this.decalLibrary.map((item) => ({
        id: item.id,
        name: item.name,
        width: item.width,
        height: item.height,
      })),
      maskShapes: DECAL_MASK_SHAPES,
    };
  }

  addDecal(input: Record<string, unknown>): PlayfieldDecal {
    if ((this.table.decals?.length ?? 0) >= 60) {
      throw new Error('Maximum decal count (60) reached on table.');
    }

    let decal: PlayfieldDecal | null = null;
    if (typeof input.libraryItemId === 'string') {
      const allStarters = DECAL_THEMES.flatMap((t) => t.items);
      const found =
        allStarters.find((i) => i.id === input.libraryItemId) ||
        this.decalLibrary.find((i) => i.id === input.libraryItemId);
      if (!found) {
        throw new Error(`Decal library item "${input.libraryItemId}" not found.`);
      }
      decal = createDecalFromLibraryItem(found);
    } else if (typeof input.svg === 'string') {
      const uri = sanitizeSvgToDataUri(input.svg);
      if (!uri) {
        throw new Error('Invalid or unsafe SVG markup.');
      }
      decal = {
        id: createDecalId(),
        name:
          typeof input.name === 'string' && input.name.trim()
            ? input.name.trim().slice(0, 32)
            : 'Agent SVG Decal',
        src: uri,
        x: 243,
        y: 410,
        width: 180,
        height: 180,
        rotation: 0,
        opacity: 0.85,
        maskShape: 'none',
        maskInverted: false,
        layer: 'under',
      };
    } else if (typeof input.src === 'string') {
      const safeSrc = sanitizeImageSrc(input.src);
      if (!safeSrc) {
        throw new Error(
          'Decal src must be a valid https:// URL or safe data:image/* URI.'
        );
      }
      decal = {
        id: createDecalId(),
        name:
          typeof input.name === 'string' && input.name.trim()
            ? input.name.trim().slice(0, 32)
            : 'Custom Decal',
        src: safeSrc,
        x: 243,
        y: 410,
        width: 180,
        height: 180,
        rotation: 0,
        opacity: 0.85,
        maskShape: 'none',
        maskInverted: false,
        layer: 'under',
      };
    } else {
      throw new Error(
        'Provide libraryItemId, svg markup, or src URL/data URI to add a decal.'
      );
    }

    const patched = this.applyDecalPatch(decal, input);
    this.commit((prev) => ({
      ...prev,
      decals: [...(prev.decals ?? []), patched],
    }));
    return patched;
  }

  updateDecal(id: string, patch: Record<string, unknown>): PlayfieldDecal {
    const target = (this.table.decals ?? []).find((d) => d.id === id);
    if (!target) throw new Error(`Decal "${id}" not found.`);
    const updated = this.applyDecalPatch(target, patch);
    this.commit((prev) => ({
      ...prev,
      decals: (prev.decals ?? []).map((d) => (d.id === id ? updated : d)),
    }));
    return updated;
  }

  private applyDecalPatch(
    decal: PlayfieldDecal,
    patch: Record<string, unknown>
  ): PlayfieldDecal {
    const fitAsFloor = Boolean(patch.fitAsFloor);
    const nextMask =
      typeof patch.maskShape === 'string' &&
      VALID_MASK_SHAPES.has(patch.maskShape)
        ? (patch.maskShape as DecalMaskShape)
        : fitAsFloor && (!decal.maskShape || decal.maskShape === 'none')
        ? 'table'
        : decal.maskShape ?? 'none';

    const tintColor =
      patch.tintColor === null ||
      patch.tintColor === '' ||
      patch.tintColor === 'none' ||
      patch.tintColor === 'original'
        ? undefined
        : typeof patch.tintColor === 'string'
        ? /^#[0-9a-fA-F]{3,8}$/.test(patch.tintColor.trim())
          ? patch.tintColor.trim()
          : decal.tintColor
        : decal.tintColor;

    const tintMode =
      patch.tintMode === 'tint' || patch.tintMode === 'solid'
        ? patch.tintMode
        : decal.tintMode;

    return {
      ...decal,
      name:
        typeof patch.name === 'string' && patch.name.trim()
          ? patch.name.trim().slice(0, 32)
          : decal.name,
      x: fitAsFloor ? 260 : clamp(finiteNum(patch.x, decal.x), 0, 520),
      y: fitAsFloor ? 430 : clamp(finiteNum(patch.y, decal.y), 0, 860),
      width: fitAsFloor
        ? 520
        : clamp(finiteNum(patch.width, decal.width), 28, 600),
      height: fitAsFloor
        ? 860
        : clamp(finiteNum(patch.height, decal.height), 28, 920),
      rotation: fitAsFloor
        ? 0
        : clamp(finiteNum(patch.rotation, decal.rotation), -180, 180),
      opacity: clamp(finiteNum(patch.opacity, decal.opacity), 0.1, 1),
      tintColor,
      tintMode,
      maskShape: nextMask,
      maskInverted:
        typeof patch.maskInverted === 'boolean'
          ? patch.maskInverted
          : Boolean(decal.maskInverted),
      layer:
        patch.layer === 'over' || patch.layer === 'under'
          ? patch.layer
          : decal.layer ?? 'under',
      locked:
        typeof patch.locked === 'boolean'
          ? patch.locked
          : Boolean(decal.locked),
    };
  }

  reorderDecal(
    id: string,
    direction: 'up' | 'down' | 'top' | 'bottom'
  ): PlayfieldDecal[] {
    const list = [...(this.table.decals ?? [])];
    const idx = list.findIndex((d) => d.id === id);
    if (idx === -1) throw new Error(`Decal "${id}" not found.`);

    const [item] = list.splice(idx, 1);
    if (direction === 'top') list.push(item);
    else if (direction === 'bottom') list.unshift(item);
    else if (direction === 'up') list.splice(Math.min(list.length, idx + 1), 0, item);
    else list.splice(Math.max(0, idx - 1), 0, item);

    const updated = this.commit((prev) => ({
      ...prev,
      decals: list,
    }));
    return updated.decals ?? [];
  }

  duplicateDecal(id: string): PlayfieldDecal {
    const target = (this.table.decals ?? []).find((d) => d.id === id);
    if (!target) throw new Error(`Decal "${id}" not found.`);
    const copy: PlayfieldDecal = {
      ...target,
      id: createDecalId(),
      x: clamp(target.x + 18, 0, 520),
      y: clamp(target.y + 18, 0, 860),
    };
    this.commit((prev) => ({
      ...prev,
      decals: [...(prev.decals ?? []), copy],
    }));
    return copy;
  }

  deleteDecal(id: string): boolean {
    const exists = (this.table.decals ?? []).some((d) => d.id === id);
    if (!exists) throw new Error(`Decal "${id}" not found.`);
    this.commit((prev) => ({
      ...prev,
      decals: (prev.decals ?? []).filter((d) => d.id !== id),
    }));
    return true;
  }

  undo(): { undone: boolean; table: TableConfig } {
    if (this.history.length === 0) {
      return { undone: false, table: cloneTable(this.table) };
    }
    const previous = this.history[this.history.length - 1];
    this.history = this.history.slice(0, -1);
    this.future = [...this.future, cloneTable(this.table)];
    this.table = previous;
    this.version += 1;
    this.emit();
    return { undone: true, table: cloneTable(this.table) };
  }

  redo(): { redone: boolean; table: TableConfig } {
    if (this.future.length === 0) {
      return { redone: false, table: cloneTable(this.table) };
    }
    const next = this.future[this.future.length - 1];
    this.future = this.future.slice(0, -1);
    this.history = [...this.history, cloneTable(this.table)];
    this.table = next;
    this.version += 1;
    this.emit();
    return { redone: true, table: cloneTable(this.table) };
  }

  saveTableCopy(name?: string): TableConfig {
    const customId = this.table.id.startsWith('custom-')
      ? this.table.id
      : `custom-${Date.now().toString(36)}`;
    const toSave: TableConfig = {
      ...cloneTable(this.table),
      id: customId,
      name:
        typeof name === 'string' && name.trim()
          ? name.trim().slice(0, 64)
          : this.table.name,
      author: 'Custom Builder',
    };
    this.table = cloneTable(toSave);
    const exists = this.savedTables.some((t) => t.id === customId);
    this.savedTables = exists
      ? this.savedTables.map((t) => (t.id === customId ? toSave : t))
      : [toSave, ...this.savedTables];
    this.version += 1;
    this.emit();
    return cloneTable(toSave);
  }

  listSavedTables() {
    return this.savedTables.map((t) => ({
      id: t.id,
      name: t.name,
      theme: t.theme,
      elementCount: t.elements.length,
      decalCount: t.decals?.length ?? 0,
    }));
  }

  loadSavedTable(id: string): TableConfig {
    const found = this.savedTables.find((t) => t.id === id);
    if (!found) throw new Error(`Saved table "${id}" not found.`);
    this.history = [...this.history.slice(-29), cloneTable(this.table)];
    this.future = [];
    this.table = cloneTable(found);
    this.version += 1;
    this.emit();
    return cloneTable(this.table);
  }

  deleteSavedTable(id: string): boolean {
    const exists = this.savedTables.some((t) => t.id === id);
    if (!exists) throw new Error(`Saved table "${id}" not found.`);
    this.savedTables = this.savedTables.filter((t) => t.id !== id);
    this.version += 1;
    this.emit();
    return true;
  }

  importTableJson(raw: unknown): TableConfig {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Table JSON must be an object.');
    }
    const parsed = raw as Partial<TableConfig>;
    if (!Array.isArray(parsed.elements) || !parsed.physics) {
      throw new Error('Table JSON must include elements array and physics.');
    }
    const imported: TableConfig = {
      id: `custom-${Date.now().toString(36)}`,
      name:
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim().slice(0, 64)
          : 'Imported Table',
      author:
        typeof parsed.author === 'string' && parsed.author.trim()
          ? parsed.author.trim().slice(0, 64)
          : 'MCP Agent',
      theme:
        typeof parsed.theme === 'string' && VALID_THEMES.has(parsed.theme)
          ? (parsed.theme as SurfaceTheme)
          : 'slate',
      width: 520,
      height: 860,
      physics: {
        gravity: clamp(finiteNum(parsed.physics.gravity, 780), 420, 1150),
        ballRadius: clamp(finiteNum(parsed.physics.ballRadius, 11), 8, 14),
        flipperPower: clamp(
          finiteNum(parsed.physics.flipperPower, 1.05),
          0.6,
          1.5
        ),
        bumperElasticity: clamp(
          finiteNum(parsed.physics.bumperElasticity, 1.05),
          0.6,
          1.5
        ),
        friction: clamp(finiteNum(parsed.physics.friction, 0.9985), 0.99, 0.9999),
        plungerStrength: clamp(
          finiteNum(parsed.physics.plungerStrength, 1150),
          700,
          1550
        ),
      },
      elements: parsed.elements.slice(0, 250),
      decals: Array.isArray(parsed.decals) ? parsed.decals.slice(0, 60) : [],
      triggers: Array.isArray(parsed.triggers)
        ? parsed.triggers
            .slice(0, 60)
            .filter(
              (t): t is TriggerComponent =>
                typeof t === 'object' &&
                t !== null &&
                typeof t.name === 'string' &&
                Array.isArray(t.actions)
            )
            .map((t) => ({
              id: typeof t.id === 'string' && t.id.trim() ? t.id.trim().slice(0, 64) : nextElementId('trigger'),
              name: t.name.trim().slice(0, 32) || 'Trigger',
              actions: this.sanitizeTriggerActions(t.actions),
            }))
        : [],
    };
    this.history = [...this.history.slice(-29), cloneTable(this.table)];
    this.future = [];
    this.table = ensureShooterLaneElements(imported);
    this.version += 1;
    this.emit();
    return cloneTable(this.table);
  }

  private sanitizeTriggerActions(rawActions: unknown): TriggerAction[] {
    if (!Array.isArray(rawActions)) return [];
    const results: TriggerAction[] = [];
    for (const raw of rawActions.slice(0, 16)) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const type = String(obj.type ?? '');
      const id =
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim().slice(0, 64)
          : nextElementId('act');

      if (type === 'add_ball') {
        const def = createDefaultTriggerAction('add_ball') as Extract<
          TriggerAction,
          { type: 'add_ball' }
        >;
        results.push({
          id,
          type: 'add_ball',
          x: clamp(finiteNum(obj.x, def.x), 24, 496),
          y: clamp(finiteNum(obj.y, def.y), 40, 830),
          vx: clamp(finiteNum(obj.vx, def.vx ?? 0), -800, 800),
          vy: clamp(finiteNum(obj.vy, def.vy ?? 40), -800, 800),
        });
      } else if (type === 'add_extra_balls') {
        results.push({
          id,
          type: 'add_extra_balls',
          amount: Math.round(clamp(finiteNum(obj.amount, 1), 1, 10)),
        });
      } else if (type === 'play_sound') {
        const soundId =
          typeof obj.soundId === 'string' && obj.soundId.trim()
            ? obj.soundId.trim().slice(0, 64)
            : undefined;
        const builtinSound =
          typeof obj.builtinSound === 'string' &&
          VALID_BUILTIN_SOUNDS.has(obj.builtinSound)
            ? (obj.builtinSound as TriggerBuiltinSound)
            : 'chime';
        results.push({
          id,
          type: 'play_sound',
          soundId,
          builtinSound,
        });
      } else if (type === 'flash_message') {
        results.push({
          id,
          type: 'flash_message',
          text:
            typeof obj.text === 'string' && obj.text.trim()
              ? obj.text.trim().slice(0, 48)
              : 'BONUS TRIGGERED!',
          color: sanitizeColor(obj.color, '#F59E0B'),
          duration: clamp(finiteNum(obj.duration, 1.6), 0.4, 5),
          x: clamp(finiteNum(obj.x, 243), 40, 460),
          y: clamp(finiteNum(obj.y, 310), 60, 780),
        });
      }
    }
    return results;
  }

  listTriggers(): TriggerComponent[] {
    return (this.table.triggers ?? []).map((t) =>
      JSON.parse(JSON.stringify(t)) as TriggerComponent
    );
  }

  addTrigger(input: Record<string, unknown>): TriggerComponent {
    const existing = this.table.triggers ?? [];
    if (existing.length >= 60) {
      throw new Error('Maximum trigger count (60) reached on table.');
    }
    const name =
      typeof input.name === 'string' && input.name.trim()
        ? input.name.trim().slice(0, 32)
        : `Trigger ${existing.length + 1}`;
    const base = createDefaultTrigger(name);
    const actions =
      input.actions !== undefined
        ? this.sanitizeTriggerActions(input.actions)
        : base.actions;
    const trigger: TriggerComponent = {
      id: base.id,
      name,
      actions,
    };
    this.commit((prev) => ({
      ...prev,
      triggers: [...(prev.triggers ?? []), trigger],
    }));
    return JSON.parse(JSON.stringify(trigger)) as TriggerComponent;
  }

  updateTrigger(id: string, patch: Record<string, unknown>): TriggerComponent {
    const target = (this.table.triggers ?? []).find((t) => t.id === id);
    if (!target) throw new Error(`Trigger "${id}" not found.`);
    const updated: TriggerComponent = {
      ...target,
      name:
        typeof patch.name === 'string' && patch.name.trim()
          ? patch.name.trim().slice(0, 32)
          : target.name,
      actions:
        patch.actions !== undefined
          ? this.sanitizeTriggerActions(patch.actions)
          : target.actions,
    };
    this.commit((prev) => ({
      ...prev,
      triggers: (prev.triggers ?? []).map((t) => (t.id === id ? updated : t)),
    }));
    return JSON.parse(JSON.stringify(updated)) as TriggerComponent;
  }

  deleteTrigger(id: string): boolean {
    const exists = (this.table.triggers ?? []).some((t) => t.id === id);
    if (!exists) throw new Error(`Trigger "${id}" not found.`);
    this.commit((prev) => ({
      ...prev,
      triggers: (prev.triggers ?? []).filter((t) => t.id !== id),
      elements: prev.elements.map((el) => {
        const hasTrigger = el.triggerId === id;
        const hasGroupTrigger =
          el.type === 'rollover' && el.groupTriggerId === id;
        if (!hasTrigger && !hasGroupTrigger) return el;
        const copy = { ...el };
        if (hasTrigger) delete copy.triggerId;
        if (copy.type === 'rollover' && hasGroupTrigger) {
          delete copy.groupTriggerId;
        }
        return copy;
      }),
    }));
    return true;
  }

  listSoundLibrary(): SoundLibraryItem[] {
    return this.soundLibrary.map((s) => ({ ...s }));
  }

  addSound(name: string, src: string): SoundLibraryItem {
    const cleanName = (name.trim() || 'Custom Sound').slice(0, 28);
    const validatedSrc = sanitizeAudioSrc(src);
    if (!validatedSrc) {
      throw new Error('Invalid audio data source or URL.');
    }
    const item: SoundLibraryItem = {
      id: createSoundId(),
      name: cleanName,
      src: validatedSrc,
    };
    this.soundLibrary = [item, ...this.soundLibrary].slice(0, 50);
    this.version += 1;
    this.emit();
    return { ...item };
  }

  deleteSound(id: string): boolean {
    const exists = this.soundLibrary.some((s) => s.id === id);
    if (!exists) throw new Error(`Sound item "${id}" not found.`);
    this.soundLibrary = this.soundLibrary.filter((s) => s.id !== id);
    this.version += 1;
    this.emit();
    return true;
  }
}

export const workspaceStore = new WorkspaceStore();
