import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CircleDot,
  Crosshair,
  Disc,
  FastForward,
  FlipHorizontal2,
  ImagePlus,
  LayoutGrid,
  Lock,
  Minus,
  MousePointer2,
  Plug,
  Plus,
  RotateCw,
  Save,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  DecalLibraryItem,
  ElementType,
  PlayfieldDecal,
  SoundLibraryItem,
  TableConfig,
  TableElement,
  TriggerComponent,
} from '../types/pinball';
import { DECAL_THEMES } from '../utils/decals';

interface ComponentPaletteProps {
  mode: 'edit' | 'play';
  placingType: ElementType | null;
  onSelectPlacingType: (type: ElementType | null) => void;
  onQuickAddElement: (type: ElementType) => void;
  elements: TableElement[];
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onDeleteElement: (id: string) => void;
  decals: PlayfieldDecal[];
  decalLibrary: DecalLibraryItem[];
  soundLibrary: SoundLibraryItem[];
  triggers: TriggerComponent[];
  selectedDecalId: string | null;
  selectedTriggerId: string | null;
  onSelectTrigger: (id: string | null) => void;
  onAddTrigger: () => void;
  onDeleteTrigger: (id: string) => void;
  onUploadDecalFile: (file: File) => void;
  onOpenGridSlicer: () => void;
  onStampLibraryDecal: (item: DecalLibraryItem) => void;
  onDeleteLibraryDecal: (id: string) => void;
  onSelectDecal: (id: string | null) => void;
  onToggleDecalLock: (id: string) => void;
  onDeleteDecal: (id: string) => void;
  onUploadSoundFile: (file: File) => void;
  onDeleteSoundItem: (id: string) => void;
  onPlaySoundItem: (src: string) => void;
  savedTables: TableConfig[];
  activeTableId: string;
  onSaveTable: () => void;
  onLoadSavedTable: (table: TableConfig) => void;
  onDeleteSavedTable: (id: string) => void;
  // Play mode props
  practiceMode: boolean;
  onTogglePracticeMode: () => void;
  onDropTestBall: () => void;
  onResetGame: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenMcp: () => void;
  onBrowseGallery: () => void;
}

interface PaletteItem {
  type: ElementType;
  label: string;
  hint: string;
  icon: React.ReactNode;
}

const MECHANIC_ITEMS: PaletteItem[] = [
  {
    type: 'bumper',
    label: 'Pop Bumper',
    hint: 'Radial kicker',
    icon: <CircleDot className="w-4 h-4 text-amber-400" />,
  },
  {
    type: 'slingshot',
    label: 'Slingshot',
    hint: 'Active rubber wedge',
    icon: <Zap className="w-4 h-4 text-rose-400" />,
  },
  {
    type: 'flipper',
    label: 'Flipper',
    hint: 'Left or right bat',
    icon: <FlipHorizontal2 className="w-4 h-4 text-amber-400" />,
  },
  {
    type: 'saucer',
    label: 'Kickout Saucer',
    hint: 'Capture & eject hole',
    icon: <Disc className="w-4 h-4 text-purple-400" />,
  },
];

const TARGET_ITEMS: PaletteItem[] = [
  {
    type: 'target',
    label: 'Drop Target',
    hint: 'Bank clear bonus',
    icon: <Shield className="w-4 h-4 text-emerald-400" />,
  },
  {
    type: 'spinner',
    label: 'Spinner Gate',
    hint: 'Rotational counter',
    icon: <RotateCw className="w-4 h-4 text-sky-400" />,
  },
  {
    type: 'rollover',
    label: 'Rollover Switch',
    hint: 'Lane multiplier',
    icon: <Sparkles className="w-4 h-4 text-sky-400" />,
  },
  {
    type: 'booster',
    label: 'Boost Pad',
    hint: 'Directional thruster',
    icon: <FastForward className="w-4 h-4 text-emerald-400" />,
  },
];

const STRUCTURE_ITEMS: PaletteItem[] = [
  {
    type: 'wall',
    label: 'Guide Wall',
    hint: 'Rail or one-way gate',
    icon: <Minus className="w-4 h-4 text-slate-300" />,
  },
  {
    type: 'post',
    label: 'Rubber Post',
    hint: 'Bouncy deflector pin',
    icon: <Crosshair className="w-4 h-4 text-rose-400" />,
  },
];

const COMPONENT_FILTER_OPTIONS: Array<{ value: 'all' | ElementType; label: string }> = [
  { value: 'all', label: 'All Types' },
  { value: 'bumper', label: 'Bumpers' },
  { value: 'flipper', label: 'Flippers' },
  { value: 'slingshot', label: 'Slingshots' },
  { value: 'saucer', label: 'Saucers' },
  { value: 'target', label: 'Targets' },
  { value: 'spinner', label: 'Spinners' },
  { value: 'rollover', label: 'Rollovers' },
  { value: 'booster', label: 'Boost Pads' },
  { value: 'wall', label: 'Walls & Gates' },
  { value: 'post', label: 'Posts' },
];

function getElementIcon(type: ElementType): React.ReactNode {
  switch (type) {
    case 'bumper':
      return <CircleDot className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    case 'slingshot':
      return <Zap className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
    case 'flipper':
      return <FlipHorizontal2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    case 'saucer':
      return <Disc className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
    case 'target':
      return <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    case 'spinner':
      return <RotateCw className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    case 'rollover':
      return <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    case 'booster':
      return <FastForward className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    case 'wall':
      return <Minus className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
    case 'post':
      return <Crosshair className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
  }
}

function getElementBaseName(el: TableElement): string {
  switch (el.type) {
    case 'bumper':
      return 'Pop Bumper';
    case 'slingshot':
      return 'Slingshot';
    case 'flipper':
      return `Flipper (${el.side === 'left' ? 'Left' : 'Right'})`;
    case 'saucer':
      return 'Kickout Saucer';
    case 'target':
      return el.dropTarget ? 'Drop Target' : 'Standup Target';
    case 'spinner':
      return 'Spinner Gate';
    case 'rollover':
      return el.letter?.trim() ? `Rollover "${el.letter.trim()}"` : 'Rollover Switch';
    case 'booster':
      return 'Boost Pad';
    case 'wall':
      return el.oneWay ? 'One-Way Gate' : 'Guide Wall';
    case 'post':
      return 'Rubber Post';
  }
}

function getElementDisplayName(el: TableElement): string {
  if (el.label?.trim()) return el.label.trim();
  return getElementBaseName(el);
}

function getElementMetaText(el: TableElement): string {
  const parts: string[] = [];
  if (el.label?.trim()) {
    parts.push(getElementBaseName(el));
  }
  if (el.type === 'wall') {
    const mx = Math.round((el.x1 + el.x2) / 2);
    const my = Math.round((el.y1 + el.y2) / 2);
    parts.push(`${mx}, ${my}`);
    if (el.oneWay && el.label?.trim()) parts.push('1-Way');
    if (el.controlPoints?.length) parts.push('Curved');
  } else if (el.type === 'slingshot') {
    const mx = Math.round((el.x1 + el.x2 + el.x3) / 3);
    const my = Math.round((el.y1 + el.y2 + el.y3) / 3);
    parts.push(`${mx}, ${my}`);
  } else {
    parts.push(`${Math.round(el.x)}, ${Math.round(el.y)}`);
    if (el.type === 'rollover' && el.group?.trim()) {
      parts.push(`Grp: ${el.group.trim()}`);
    }
  }
  if ((el.opacity ?? 1) <= 0.01) {
    parts.push('Hidden');
  }
  return parts.join(' · ');
}

export const ComponentPalette: React.FC<ComponentPaletteProps> = ({
  mode,
  placingType,
  onSelectPlacingType,
  onQuickAddElement,
  elements,
  selectedElementId,
  onSelectElement,
  onDeleteElement,
  decals,
  decalLibrary,
  soundLibrary,
  triggers,
  selectedDecalId,
  selectedTriggerId,
  onSelectTrigger,
  onAddTrigger,
  onDeleteTrigger,
  onUploadDecalFile,
  onOpenGridSlicer,
  onStampLibraryDecal,
  onDeleteLibraryDecal,
  onSelectDecal,
  onToggleDecalLock,
  onDeleteDecal,
  onUploadSoundFile,
  onDeleteSoundItem,
  onPlaySoundItem,
  savedTables,
  activeTableId,
  onSaveTable,
  onLoadSavedTable,
  onDeleteSavedTable,
  practiceMode,
  onTogglePracticeMode,
  onDropTestBall,
  onResetGame,
  muted,
  onToggleMute,
  onOpenMcp,
  onBrowseGallery,
}) => {
  const decalInputRef = useRef<HTMLInputElement>(null);
  const soundInputRef = useRef<HTMLInputElement>(null);
  const [decalTab, setDecalTab] = useState<string>('cosmic');
  const prevLibraryCountRef = useRef(decalLibrary.length);
  const [componentsExpanded, setComponentsExpanded] = useState(true);
  const [componentFilterType, setComponentFilterType] = useState<'all' | ElementType>('all');
  const [componentSearch, setComponentSearch] = useState('');

  const filteredElements = useMemo(() => {
    const query = componentSearch.trim().toLowerCase();
    return elements.filter((el) => {
      if (componentFilterType !== 'all' && el.type !== componentFilterType) {
        return false;
      }
      if (!query) return true;
      const name = getElementDisplayName(el).toLowerCase();
      const meta = getElementMetaText(el).toLowerCase();
      return (
        name.includes(query) ||
        meta.includes(query) ||
        el.type.includes(query) ||
        el.id.toLowerCase().includes(query)
      );
    });
  }, [componentFilterType, componentSearch, elements]);

  useEffect(() => {
    if (decalLibrary.length > prevLibraryCountRef.current) {
      setDecalTab('uploads');
    }
    prevLibraryCountRef.current = decalLibrary.length;
  }, [decalLibrary.length]);

  if (mode === 'play') {
    return (
      <div className="p-4 sm:p-5 flex flex-col gap-5 h-full overflow-y-auto">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-100">
            Session Controls
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Keyboard or on-screen cabinet buttons drive live physics.
          </p>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
            <span className="text-slate-300">Left Flippers</span>
            <span className="font-mono text-slate-100 tabular-nums">Z / A / Left</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
            <span className="text-slate-300">Right Flippers</span>
            <span className="font-mono text-slate-100 tabular-nums">/ / D / Right</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
            <span className="text-slate-300">Plunger Launch</span>
            <span className="font-mono text-slate-100 tabular-nums">Hold Space / Down</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
            <span className="text-slate-300">Table Nudge</span>
            <span className="font-mono text-slate-100 tabular-nums">W / Up Arrow</span>
          </div>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onTogglePracticeMode}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              practiceMode
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                : 'bg-[#161D2B] border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span>Practice Mode (Infinite)</span>
            <span className="font-mono">{practiceMode ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onDropTestBall}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#161D2B] border border-slate-700/80 text-xs font-medium text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Spawn Extra Ball</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#161D2B] border border-slate-800 text-xs font-medium text-slate-300 hover:border-slate-700 transition-colors cursor-pointer"
          >
            <span>Synthesized Audio</span>
            <span className="flex items-center gap-1.5 font-mono text-slate-200">
              {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
              {muted ? 'MUTED' : 'ON'}
            </span>
          </button>

          <button
            type="button"
            onClick={onResetGame}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-800 text-xs font-semibold text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Restart Session
          </button>
        </div>
      </div>
    );
  }

  const renderGroup = (title: string, items: PaletteItem[]) => (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-slate-400">{title}</h3>
      <div className="grid grid-cols-1 gap-1.5">
        {items.map((item) => {
          const isSelected = placingType === item.type;
          return (
            <div
              key={item.type}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/x-pinball-type', item.type);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              className={`group flex items-center justify-between rounded-lg border transition-colors ${
                isSelected
                  ? 'bg-amber-500/15 border-amber-500/60'
                  : 'bg-[#151B27] border-slate-800/90 hover:border-slate-700'
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  onSelectPlacingType(isSelected ? null : item.type)
                }
                className="flex-1 flex items-center gap-2.5 px-3 py-2 text-left min-w-0 cursor-pointer"
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="min-w-0">
                  <span className="block text-xs font-medium text-slate-100 truncate">
                    {item.label}
                  </span>
                  <span className="block text-[11px] text-slate-400 truncate">
                    {item.hint}
                  </span>
                </span>
              </button>
              <button
                type="button"
                title={`Add ${item.label} to center`}
                onClick={() => onQuickAddElement(item.type)}
                className="px-2.5 py-2 text-slate-400 hover:text-amber-400 transition-colors shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="p-4 flex flex-col gap-5 h-full overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-semibold text-slate-100">
          Component Palette
        </h2>
        <button
          type="button"
          onClick={() => onSelectPlacingType(null)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            placingType === null
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
              : 'bg-slate-800 text-slate-300 hover:text-slate-100'
          }`}
        >
          <MousePointer2 className="w-3.5 h-3.5" />
          <span>Select</span>
        </button>
      </div>

      {placingType && (
        <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center justify-between gap-2">
          <span>Click playfield to place</span>
          <button
            type="button"
            onClick={() => onSelectPlacingType(null)}
            className="text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
          >
            Done
          </button>
        </div>
      )}

      {renderGroup('Active Mechanics', MECHANIC_ITEMS)}
      {renderGroup('Targets & Sensors', TARGET_ITEMS)}
      {renderGroup('Rails & Posts', STRUCTURE_ITEMS)}

      {/* Selectable List of Placed Table Components */}
      <div className="pt-3 border-t border-slate-800/90 space-y-2.5">
        <button
          type="button"
          onClick={() => setComponentsExpanded((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
        >
          <span className="text-xs font-semibold text-slate-400 group-hover:text-slate-200 transition-colors flex items-center gap-1">
            {componentsExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>Table Components ({elements.length})</span>
          </span>
          <span className="text-[10px] text-slate-500">
            {componentsExpanded ? 'Hide' : 'Show'}
          </span>
        </button>

        {componentsExpanded && (
          elements.length === 0 ? (
            <p className="text-[11px] text-slate-500">
              No components placed on the playfield yet.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={componentSearch}
                    onChange={(e) => setComponentSearch(e.target.value)}
                    placeholder="Filter parts..."
                    aria-label="Filter table components"
                    className="w-full pl-6 pr-2 py-1 rounded-md bg-[#0B0E14] border border-slate-800 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <select
                  value={componentFilterType}
                  onChange={(e) =>
                    setComponentFilterType(e.target.value as 'all' | ElementType)
                  }
                  aria-label="Filter component type"
                  className="px-1.5 py-1 rounded-md bg-[#0B0E14] border border-slate-800 text-[11px] text-slate-300 focus:outline-none focus:border-amber-500 max-w-[96px]"
                >
                  {COMPONENT_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {filteredElements.length === 0 ? (
                <p className="text-[11px] text-slate-500 py-1">
                  No components match the current filter.
                </p>
              ) : (
                <div className="space-y-1 max-h-60 overflow-y-auto pr-0.5">
                  {filteredElements.map((el) => {
                    const isSelected = selectedElementId === el.id;
                    const displayName = getElementDisplayName(el);
                    const metaText = getElementMetaText(el);
                    return (
                      <div
                        key={el.id}
                        className={`flex items-center justify-between rounded-lg border px-2 py-1.5 transition-colors ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-500/50'
                            : 'bg-[#151B27] border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectElement(el.id)}
                          className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
                        >
                          {getElementIcon(el.type)}
                          <div className="min-w-0">
                            <span className="block text-xs font-medium text-slate-100 truncate">
                              {displayName}
                            </span>
                            <span className="block text-[10px] text-slate-400 truncate font-mono tabular-nums">
                              {metaText}
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${displayName}`}
                          onClick={() => onDeleteElement(el.id)}
                          className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )
        )}
      </div>

      {/* Non-Visual Logic & Triggers */}
      <div className="pt-3 border-t border-slate-800/90 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-400">
            Logic &amp; Triggers ({triggers.length})
          </h3>
          <button
            type="button"
            onClick={onAddTrigger}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-xs font-medium text-sky-300 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Add Trigger</span>
          </button>
        </div>

        {triggers.length === 0 ? (
          <p className="text-[11px] text-slate-500">
            Non-visual named triggers called by components or rollover groups.
          </p>
        ) : (
          <div className="space-y-1.5">
            {triggers.map((tr) => {
              const actionLabels = tr.actions.map((a) => {
                if (a.type === 'add_ball') return 'Add Ball';
                if (a.type === 'add_extra_balls') return `+${a.amount} Ball`;
                if (a.type === 'play_sound') return 'Sound';
                return 'Flash Msg';
              });
              return (
                <div
                  key={tr.id}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                    selectedTriggerId === tr.id
                      ? 'bg-sky-500/15 border-sky-500/50'
                      : 'bg-[#151B27] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTrigger(tr.id)}
                    className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-xs font-medium text-slate-100 truncate">
                        {tr.name}
                      </span>
                      <span className="block text-[10px] text-slate-400 truncate">
                        {tr.actions.length === 0
                          ? 'No actions'
                          : actionLabels.join(' · ')}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete trigger ${tr.name}`}
                    onClick={() => onDeleteTrigger(tr.id)}
                    className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Decal Library & Custom Image Upload */}
      <div className="pt-3 border-t border-slate-800/90 space-y-2.5">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-400">Decal Library</h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => decalInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-medium text-amber-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 shrink-0" />
              <span>Upload</span>
            </button>
            <button
              type="button"
              onClick={onOpenGridSlicer}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-xs font-medium text-sky-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>Slice Grid</span>
            </button>
          </div>
          <input
            ref={decalInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onUploadDecalFile(file);
                setDecalTab('uploads');
              }
              e.target.value = '';
            }}
          />
        </div>

        {/* Library Theme Tabs: Uploads + 5 Starter Themes */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0E14] border border-slate-800">
          <button
            type="button"
            onClick={() => setDecalTab('uploads')}
            className={`py-1 px-1.5 rounded text-[11px] font-medium truncate transition-colors cursor-pointer ${
              decalTab === 'uploads'
                ? 'bg-slate-800 text-amber-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Uploads ({decalLibrary.length})
          </button>
          {DECAL_THEMES.map((theme) => (
            <button
              key={theme.id}
              type="button"
              onClick={() => setDecalTab(theme.id)}
              className={`py-1 px-1.5 rounded text-[11px] font-medium truncate transition-colors cursor-pointer ${
                decalTab === theme.id
                  ? 'bg-slate-800 text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {theme.label}
            </button>
          ))}
        </div>

        {/* Active Theme / Uploads Grid */}
        {decalTab === 'uploads' ? (
          decalLibrary.length === 0 ? (
            <p className="text-[11px] text-slate-500 py-1">
              Uploaded images are saved here so you can stamp them multiple times.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {decalLibrary.map((item) => (
                <div
                  key={item.id}
                  className="relative group rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onStampLibraryDecal(item)}
                    title={`Add "${item.name}" to playfield`}
                    className="w-full flex flex-col items-center gap-1 p-1.5 cursor-pointer"
                  >
                    <img
                      src={item.src}
                      alt={item.name}
                      className="w-8 h-8 rounded object-contain bg-[#0B0E14] pointer-events-none"
                    />
                    <span className="text-[10px] text-slate-300 truncate w-full text-center">
                      {item.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name} from library`}
                    onClick={() => onDeleteLibraryDecal(item.id)}
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-slate-900 border border-slate-700 text-slate-400 hover:text-rose-400 hidden group-hover:flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {(DECAL_THEMES.find((t) => t.id === decalTab)?.items ?? []).map(
              (item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onStampLibraryDecal(item)}
                  title={`Add "${item.name}" to playfield`}
                  className="flex flex-col items-center gap-1 p-1.5 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer"
                >
                  <img
                    src={item.src}
                    alt={item.name}
                    className="w-8 h-8 object-contain pointer-events-none"
                  />
                  <span className="text-[10px] text-slate-300 truncate w-full text-center">
                    {item.name}
                  </span>
                </button>
              )
            )}
          </div>
        )}

        {/* Placed Decals on Current Table */}
        {decals.length > 0 && (
          <div className="space-y-1.5 pt-2">
            <span className="block text-[11px] font-medium text-slate-400">
              Placed on Table ({decals.length})
            </span>
            {decals.map((d) => (
              <div
                key={d.id}
                className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1.5 ${
                  selectedDecalId === d.id
                    ? 'bg-sky-500/15 border-sky-500/40'
                    : 'bg-[#151B27] border-slate-800 hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDecal(d.id)}
                  className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
                >
                  <img
                    src={d.src}
                    alt={d.name}
                    className="w-6 h-6 rounded object-cover bg-[#0B0E14] shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block text-xs font-medium text-slate-200 truncate">
                      {d.name}
                    </span>
                    {(d.locked ||
                      d.layer === 'over' ||
                      (d.maskShape && d.maskShape !== 'none')) && (
                      <span className="block text-[10px] text-slate-400 capitalize truncate">
                        {[
                          d.locked ? 'Locked' : null,
                          d.layer === 'over' ? 'Above parts' : null,
                          d.maskShape && d.maskShape !== 'none'
                            ? `${d.maskShape} mask`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={d.locked ? `Unlock ${d.name}` : `Lock ${d.name}`}
                  title={
                    d.locked
                      ? 'Unlock decal on canvas'
                      : 'Lock decal so clicking components does not select it'
                  }
                  onClick={() => onToggleDecalLock(d.id)}
                  className={`p-1 rounded transition-colors cursor-pointer shrink-0 ${
                    d.locked
                      ? 'text-amber-400 hover:text-amber-300'
                      : 'text-slate-500 hover:text-slate-200'
                  }`}
                >
                  {d.locked ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${d.name}`}
                  onClick={() => onDeleteDecal(d.id)}
                  className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Sound Library Section */}
        <div className="pt-3 border-t border-slate-800/90 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-400">
              Sound Library ({soundLibrary.length})
            </h3>
            <button
              type="button"
              onClick={() => soundInputRef.current?.click()}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-medium text-amber-300 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>Upload Sound</span>
            </button>
            <input
              ref={soundInputRef}
              type="file"
              accept="audio/wav,audio/mp3,audio/ogg,audio/m4a,audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadSoundFile(file);
                e.target.value = '';
              }}
            />
          </div>

          {soundLibrary.length === 0 ? (
            <p className="text-[11px] text-slate-500">
              Upload custom WAV, MP3, or OGG sound effects to trigger when table parts are hit.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {soundLibrary.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between bg-[#151B27] border border-slate-800 rounded-lg px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-xs font-medium text-slate-200 truncate">
                      {s.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlaySoundItem(s.src)}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-medium text-slate-200 transition-colors cursor-pointer"
                    >
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSoundItem(s.id)}
                      className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-800/90 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-400">Saved Tables</h3>
          <button
            type="button"
            onClick={onSaveTable}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-amber-400" />
            <span>Save Copy</span>
          </button>
        </div>

        {savedTables.length === 0 ? (
          <p className="text-xs text-slate-500">
            Save a custom layout to store it locally in your browser.
          </p>
        ) : (
          <div className="space-y-1.5">
            {savedTables.map((t) => (
              <div
                key={t.id}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                  activeTableId === t.id
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : 'bg-[#151B27] border-slate-800 hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onLoadSavedTable(t)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <span className="block text-xs font-medium text-slate-100 truncate">
                    {t.name}
                  </span>
                  <span className="block text-[11px] text-slate-400 font-mono tabular-nums">
                    {t.elements.length} parts
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${t.name}`}
                  onClick={() => onDeleteSavedTable(t.id)}
                  className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-800/90 space-y-2">
        <button
          type="button"
          onClick={onBrowseGallery}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-amber-400" />
          <span>Load Template from Gallery</span>
        </button>
        <button
          type="button"
          onClick={onOpenMcp}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          <Plug className="w-3.5 h-3.5 text-sky-400" />
          <span>MCP Agent Endpoint</span>
        </button>
      </div>
    </div>
  );
};
