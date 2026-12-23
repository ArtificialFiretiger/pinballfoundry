import React, { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Crosshair,
  Download,
  FlipHorizontal,
  Lock,
  Pipette,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  DecalMaskShape,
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
} from '../types/pinball';
import { createDefaultTriggerAction } from '../data/presets';
import { DECAL_MASK_SHAPES } from '../utils/decals';
import { getWallKnots } from '../utils/spline';

interface InspectorPanelProps {
  mode: 'edit' | 'play';
  table: TableConfig;
  selectedElement: TableElement | null;
  selectedDecal: PlayfieldDecal | null;
  selectedTrigger: TriggerComponent | null;
  pickingTriggerActionId: string | null;
  soundLibrary: SoundLibraryItem[];
  onPlaySoundItem?: (src: string) => void;
  onPreviewTriggerSound?: (preset: TriggerBuiltinSound) => void;
  onUpdateTableMeta: (patch: Partial<TableConfig>) => void;
  onUpdatePhysics: (patch: Partial<PhysicsSettings>) => void;
  onUpdateElement: (updated: TableElement) => void;
  onUpdateDecal: (updated: PlayfieldDecal) => void;
  onUpdateTrigger: (updated: TriggerComponent) => void;
  onSelectTrigger: (id: string | null) => void;
  onDuplicateTrigger: (id: string) => void;
  onDeleteTrigger: (id: string) => void;
  onCreateAndLinkTrigger: (onCreated: (triggerId: string) => void) => void;
  onTogglePickTriggerLocation: (actionId: string | null) => void;
  onReorderDecal: (id: string, dir: 'up' | 'down') => void;
  onDuplicateDecal: (id: string) => void;
  onDeleteDecal: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onMirrorElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  runtimeSnapshot: {
    score: number;
    highScore: number;
    ballNumber: number;
    maxBalls: number;
    multiplier: number;
    comboCount: number;
    practiceMode: boolean;
    gameOver: boolean;
    tilted: boolean;
    tiltMeter: number;
    plungerPull: number;
    lastEventText: string;
  } | null;
  onRestartGame: () => void;
}

const ACCENT_COLORS = [
  '#F59E0B',
  '#EF4444',
  '#38BDF8',
  '#10B981',
  '#A855F7',
];

const THEMES: Array<{ id: SurfaceTheme; label: string }> = [
  { id: 'slate', label: 'Midnight Slate' },
  { id: 'mahogany', label: 'Mahogany' },
  { id: 'steel', label: 'Brushed Steel' },
  { id: 'emerald', label: 'Arcade Emerald' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  mode,
  table,
  selectedElement,
  selectedDecal,
  selectedTrigger,
  pickingTriggerActionId,
  soundLibrary,
  onPlaySoundItem,
  onPreviewTriggerSound,
  onUpdateTableMeta,
  onUpdatePhysics,
  onUpdateElement,
  onUpdateDecal,
  onUpdateTrigger,
  onSelectTrigger,
  onDuplicateTrigger,
  onDeleteTrigger,
  onCreateAndLinkTrigger,
  onTogglePickTriggerLocation,
  onReorderDecal,
  onDuplicateDecal,
  onDeleteDecal,
  onDuplicateElement,
  onMirrorElement,
  onDeleteElement,
  onExportJson,
  onImportJson,
  runtimeSnapshot,
  onRestartGame,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (mode === 'play' && runtimeSnapshot) {
    return (
      <div className="p-4 sm:p-5 flex flex-col gap-4 h-full overflow-y-auto">
        <div>
          <span className="text-xs font-medium text-slate-400">Cabinet Score</span>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-amber-400 tabular-nums mt-1 tracking-tight">
            {runtimeSnapshot.score.toLocaleString()}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mt-1.5 font-mono tabular-nums">
            <span>High {runtimeSnapshot.highScore.toLocaleString()}</span>
            <span aria-hidden="true">·</span>
            <span>
              {runtimeSnapshot.practiceMode
                ? 'Practice Mode'
                : `Ball ${runtimeSnapshot.ballNumber} / ${runtimeSnapshot.maxBalls}`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-800/80">
          <div className="bg-[#151B27] border border-slate-800 rounded-lg p-2.5">
            <span className="block text-[11px] text-slate-400">Multiplier</span>
            <span className="font-mono text-base sm:text-lg font-semibold text-emerald-400 tabular-nums">
              {runtimeSnapshot.multiplier}x
            </span>
          </div>
          <div className="bg-[#151B27] border border-slate-800 rounded-lg p-2.5">
            <span className="block text-[11px] text-slate-400">Active Combo</span>
            <span className="font-mono text-base sm:text-lg font-semibold text-sky-400 tabular-nums">
              {runtimeSnapshot.comboCount} hits
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Tilt Sensor</span>
            <span
              className={`font-mono tabular-nums ${
                runtimeSnapshot.tilted
                  ? 'text-rose-400 font-semibold'
                  : runtimeSnapshot.tiltMeter > 60
                  ? 'text-amber-400'
                  : 'text-slate-300'
              }`}
            >
              {runtimeSnapshot.tilted
                ? 'TILTED'
                : `${Math.round(runtimeSnapshot.tiltMeter)}%`}
            </span>
          </div>
          <div className="h-2 bg-[#0B0E14] rounded-full overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-100 ${
                runtimeSnapshot.tilted
                  ? 'bg-rose-500'
                  : runtimeSnapshot.tiltMeter > 60
                  ? 'bg-amber-500'
                  : 'bg-sky-500'
              }`}
              style={{ width: `${Math.min(100, runtimeSnapshot.tiltMeter)}%` }}
            />
          </div>
        </div>

        <div className="px-3 py-2.5 rounded-lg bg-[#151B27] border border-slate-800 text-xs text-slate-200 min-h-[40px] flex items-center">
          {runtimeSnapshot.lastEventText}
        </div>

        {runtimeSnapshot.gameOver && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-100">
                Game Over
              </h3>
              <p className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
                Final Score: {runtimeSnapshot.score.toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={onRestartGame}
              className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 flex flex-col gap-5 h-full overflow-y-auto">
      {selectedDecal ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Decal Properties
              </h2>
              <p className="text-[11px] text-slate-400">
                {selectedDecal.locked
                  ? 'Locked on canvas — clicks pass through to components'
                  : 'Drag corners to resize or top handle to rotate'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateDecal({
                  ...selectedDecal,
                  locked: !selectedDecal.locked,
                })
              }
              title={
                selectedDecal.locked
                  ? 'Unlock decal so it can be selected and dragged on canvas'
                  : 'Lock decal so clicking components does not select it'
              }
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                selectedDecal.locked
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                  : 'bg-[#151B27] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              {selectedDecal.locked ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Locked</span>
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Lock</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#151B27] border border-slate-800">
            <img
              src={selectedDecal.src}
              alt={selectedDecal.name}
              className="w-12 h-12 rounded object-contain bg-[#0B0E14] shrink-0"
            />
            <div className="flex-1 min-w-0">
              <label
                htmlFor="decal-name-input"
                className="block text-[11px] text-slate-400 mb-1"
              >
                Label
              </label>
              <input
                id="decal-name-input"
                type="text"
                value={selectedDecal.name}
                onChange={(e) =>
                  onUpdateDecal({ ...selectedDecal, name: e.target.value })
                }
                className="w-full px-2.5 py-1 rounded bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="space-y-2">
            <ColorChooser
              label="Decal Color"
              value={selectedDecal.tintColor}
              allowAuto
              autoLabel="Original"
              onChange={(c) =>
                onUpdateDecal({
                  ...selectedDecal,
                  tintColor: c,
                })
              }
            />
            {selectedDecal.tintColor && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B0E14] border border-slate-800">
                {(
                  [
                    ['tint', 'Tint Artwork'],
                    ['solid', 'Solid Fill'],
                  ] as const
                ).map(([modeId, label]) => {
                  const active = (selectedDecal.tintMode ?? 'tint') === modeId;
                  return (
                    <button
                      key={modeId}
                      type="button"
                      onClick={() =>
                        onUpdateDecal({ ...selectedDecal, tintMode: modeId })
                      }
                      className={`py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-800 text-amber-400'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-xs font-medium text-slate-300">
                Mask Shape
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateDecal({
                    ...selectedDecal,
                    x: 260,
                    y: 430,
                    width: 520,
                    height: 860,
                    rotation: 0,
                    maskShape:
                      selectedDecal.maskShape &&
                      selectedDecal.maskShape !== 'none'
                        ? selectedDecal.maskShape
                        : 'table',
                  })
                }
                className="px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-[10px] font-medium text-sky-300 transition-colors cursor-pointer"
              >
                Fit as Table Floor
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {DECAL_MASK_SHAPES.map((shape) => {
                const active = (selectedDecal.maskShape ?? 'none') === shape.id;
                return (
                  <button
                    key={shape.id}
                    type="button"
                    onClick={() =>
                      onUpdateDecal({ ...selectedDecal, maskShape: shape.id })
                    }
                    className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg border text-[10px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                        : 'bg-[#151B27] border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <MaskShapeIcon shape={shape.id} />
                    <span className="truncate w-full text-center">
                      {shape.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedDecal.maskShape && selectedDecal.maskShape !== 'none' && (
              <label className="flex items-center justify-between py-2 px-3 rounded-lg bg-[#151B27] border border-slate-800 cursor-pointer">
                <span className="text-xs font-medium text-slate-200">
                  Cutout Window (Invert Mask)
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(selectedDecal.maskInverted)}
                  onChange={(e) =>
                    onUpdateDecal({
                      ...selectedDecal,
                      maskInverted: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
            )}
          </div>

          <SliderField
            label="Opacity"
            value={Math.round(selectedDecal.opacity * 100)}
            min={10}
            max={100}
            step={5}
            unit="%"
            onChange={(v) =>
              onUpdateDecal({ ...selectedDecal, opacity: v / 100 })
            }
          />
          <SliderField
            label="Width"
            value={selectedDecal.width}
            min={30}
            max={600}
            step={4}
            unit="px"
            onChange={(v) => onUpdateDecal({ ...selectedDecal, width: v })}
          />
          <SliderField
            label="Height"
            value={selectedDecal.height}
            min={30}
            max={920}
            step={4}
            unit="px"
            onChange={(v) => onUpdateDecal({ ...selectedDecal, height: v })}
          />
          <SliderField
            label="Rotation"
            value={selectedDecal.rotation}
            min={-180}
            max={180}
            step={5}
            unit="°"
            onChange={(v) => onUpdateDecal({ ...selectedDecal, rotation: v })}
          />

          <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
            <span className="block text-xs font-medium text-slate-300">
              Layer Position
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B0E14] border border-slate-800">
              {(
                [
                  ['under', 'Below Parts'],
                  ['over', 'Above Parts'],
                ] as const
              ).map(([layerId, label]) => {
                const active = (selectedDecal.layer ?? 'under') === layerId;
                return (
                  <button
                    key={layerId}
                    type="button"
                    onClick={() =>
                      onUpdateDecal({ ...selectedDecal, layer: layerId })
                    }
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-800 text-amber-400'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onReorderDecal(selectedDecal.id, 'down')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Send Back</span>
            </button>
            <button
              type="button"
              onClick={() => onReorderDecal(selectedDecal.id, 'up')}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Bring Forward</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onDuplicateDecal(selectedDecal.id)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Duplicate</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteDecal(selectedDecal.id)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-medium text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      ) : selectedTrigger ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-sky-400" />
                <span>Trigger Properties</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Non-visual logic called by parts or rollover groups
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="trigger-name-input"
              className="block text-xs font-medium text-slate-300"
            >
              Trigger Name
            </label>
            <input
              id="trigger-name-input"
              type="text"
              maxLength={48}
              value={selectedTrigger.name}
              onChange={(e) =>
                onUpdateTrigger({ ...selectedTrigger, name: e.target.value })
              }
              className="w-full px-3 py-1.5 rounded-lg bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          {(() => {
            const directCallers = table.elements.filter(
              (el) => el.triggerId === selectedTrigger.id
            ).length;
            const groupCallers = new Set(
              table.elements
                .filter(
                  (el) =>
                    el.type === 'rollover' &&
                    el.groupTriggerId === selectedTrigger.id &&
                    el.group?.trim()
                )
                .map((el) => (el.type === 'rollover' ? el.group?.trim() : ''))
            ).size;
            return (
              <p className="text-[11px] text-slate-400 bg-[#0B0E14] border border-slate-800 rounded-lg px-2.5 py-1.5">
                Called by {directCallers} part{directCallers === 1 ? '' : 's'} &amp;{' '}
                {groupCallers} rollover group{groupCallers === 1 ? '' : 's'}.
              </p>
            );
          })()}

          {/* Add Action Toolbar */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-300">
              Actions ({selectedTrigger.actions.length})
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['add_ball', 'Add Ball'],
                  ['add_extra_balls', '+ Balls Avail'],
                  ['play_sound', 'Play Sound'],
                  ['flash_message', 'Flash Text'],
                  ['set_multiplier', 'Score Multiplier'],
                ] as const
              ).map(([actionType, label]) => (
                <button
                  key={actionType}
                  type="button"
                  onClick={() =>
                    onUpdateTrigger({
                      ...selectedTrigger,
                      actions: [
                        ...selectedTrigger.actions,
                        createDefaultTriggerAction(actionType),
                      ],
                    })
                  }
                  className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-[11px] font-medium text-sky-300 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Action Cards */}
          {selectedTrigger.actions.length === 0 ? (
            <p className="text-[11px] text-slate-500 py-1">
              Add one or more actions above to run when this trigger fires.
            </p>
          ) : (
            <div className="space-y-2.5">
              {selectedTrigger.actions.map((action, idx) => {
                const updateAction = (next: TriggerAction) =>
                  onUpdateTrigger({
                    ...selectedTrigger,
                    actions: selectedTrigger.actions.map((a) =>
                      a.id === action.id ? next : a
                    ),
                  });

                return (
                  <div
                    key={action.id}
                    className="p-2.5 rounded-lg bg-[#0B0E14] border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-amber-300">
                        #{idx + 1}{' '}
                        {action.type === 'add_ball'
                          ? 'Add Ball at Location'
                          : action.type === 'add_extra_balls'
                          ? 'Increase Balls Available'
                          : action.type === 'play_sound'
                          ? 'Play Sound'
                          : action.type === 'flash_message'
                          ? 'Flash Fading Message'
                          : 'Set Score Multiplier'}
                      </span>
                      <button
                        type="button"
                        aria-label="Remove trigger action"
                        onClick={() => {
                          if (pickingTriggerActionId === action.id) {
                            onTogglePickTriggerLocation(null);
                          }
                          onUpdateTrigger({
                            ...selectedTrigger,
                            actions: selectedTrigger.actions.filter(
                              (a) => a.id !== action.id
                            ),
                          });
                        }}
                        className="p-1 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {action.type === 'add_ball' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            <span>X</span>
                            <input
                              type="number"
                              min={24}
                              max={464}
                              value={Math.round(action.x)}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (!Number.isFinite(val)) return;
                                updateAction({
                                  ...action,
                                  x: Math.max(24, Math.min(464, Math.round(val))),
                                });
                              }}
                              className="w-full bg-[#151B27] border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100"
                            />
                          </label>
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            <span>Y</span>
                            <input
                              type="number"
                              min={40}
                              max={820}
                              value={Math.round(action.y)}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (!Number.isFinite(val)) return;
                                updateAction({
                                  ...action,
                                  y: Math.max(40, Math.min(820, Math.round(val))),
                                });
                              }}
                              className="w-full bg-[#151B27] border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100"
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onTogglePickTriggerLocation(
                              pickingTriggerActionId === action.id
                                ? null
                                : action.id
                            )
                          }
                          className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                            pickingTriggerActionId === action.id
                              ? 'bg-sky-500 text-slate-950 border-sky-300'
                              : 'bg-[#151B27] hover:bg-slate-800 border-slate-700 text-sky-300'
                          }`}
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>
                            {pickingTriggerActionId === action.id
                              ? 'Click Playfield to Set Location...'
                              : 'Pick Location on Table'}
                          </span>
                        </button>
                      </div>
                    )}

                    {action.type === 'add_extra_balls' && (
                      <SliderField
                        label="Extra Balls Added"
                        value={action.amount}
                        min={1}
                        max={5}
                        step={1}
                        unit="balls"
                        onChange={(v) => updateAction({ ...action, amount: v })}
                      />
                    )}

                    {action.type === 'play_sound' && (
                      <div className="flex items-center gap-1.5">
                        <select
                          value={
                            action.soundId
                              ? `custom:${action.soundId}`
                              : `builtin:${action.builtinSound ?? 'chime'}`
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val.startsWith('custom:')) {
                              const sid = val.slice(7);
                              updateAction({
                                ...action,
                                soundId: sid,
                              });
                              const found = soundLibrary.find((s) => s.id === sid);
                              if (found && onPlaySoundItem) onPlaySoundItem(found.src);
                            } else {
                              const preset = val.slice(8) as TriggerBuiltinSound;
                              updateAction({
                                ...action,
                                soundId: undefined,
                                builtinSound: preset,
                              });
                              onPreviewTriggerSound?.(preset);
                            }
                          }}
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#151B27] border border-slate-800 text-xs text-slate-100"
                        >
                          <option value="builtin:chime">Synth: Arcade Chime</option>
                          <option value="builtin:multiball">Synth: Multiball Fanfare</option>
                          <option value="builtin:saucer">Synth: Saucer Whoosh</option>
                          <option value="builtin:bumper">Synth: Bumper Punch</option>
                          <option value="builtin:target">Synth: Target Bell</option>
                          {soundLibrary.map((s) => (
                            <option key={s.id} value={`custom:${s.id}`}>
                              Custom: {s.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            if (action.soundId) {
                              const found = soundLibrary.find(
                                (s) => s.id === action.soundId
                              );
                              if (found && onPlaySoundItem) {
                                onPlaySoundItem(found.src);
                                return;
                              }
                            }
                            onPreviewTriggerSound?.(action.builtinSound ?? 'chime');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer shrink-0"
                        >
                          Test
                        </button>
                      </div>
                    )}

                    {action.type === 'flash_message' && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          maxLength={36}
                          placeholder="e.g. MULTIBALL!"
                          value={action.text}
                          onChange={(e) =>
                            updateAction({ ...action, text: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded bg-[#151B27] border border-slate-800 text-xs font-semibold text-slate-100 focus:outline-none focus:border-amber-500"
                        />
                        <ColorChooser
                          label="Color"
                          compact
                          value={action.color}
                          onChange={(c) =>
                            c && updateAction({ ...action, color: c })
                          }
                        />
                        <SliderField
                          label="Display Duration"
                          value={action.duration ?? 1.6}
                          min={0.6}
                          max={3.5}
                          step={0.2}
                          unit="s"
                          onChange={(v) =>
                            updateAction({ ...action, duration: v })
                          }
                        />
                      </div>
                    )}

                    {action.type === 'set_multiplier' && (
                      <div className="space-y-2 pt-1">
                        <SliderField
                          label="Multiplier Value"
                          value={action.multiplierValue ?? 2}
                          min={2}
                          max={5}
                          step={1}
                          unit="x"
                          onChange={(v) =>
                            updateAction({ ...action, multiplierValue: v })
                          }
                        />
                        <SliderField
                          label="Duration"
                          value={action.duration ?? 10}
                          min={3}
                          max={30}
                          step={1}
                          unit="s"
                          onChange={(v) =>
                            updateAction({ ...action, duration: v })
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onDuplicateTrigger(selectedTrigger.id)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteTrigger(selectedTrigger.id)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-medium text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      ) : selectedElement ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100 capitalize">
                {selectedElement.type} Properties
              </h2>
              <p className="text-[11px] text-slate-400">
                Drag directly on canvas or tune values below
              </p>
            </div>
          </div>

          {/* Color Accent Swatches + Custom Color Picker */}
          <ColorChooser
            label="Finish Color"
            value={selectedElement.color}
            onChange={(c) =>
              c && onUpdateElement({ ...selectedElement, color: c })
            }
          />

          {selectedElement.type === 'rollover' && (
            <ColorChooser
              label="Start Color"
              value={selectedElement.startColor}
              allowAuto
              autoLabel="Default"
              allowNone
              noneLabel="None"
              fallbackPickerColor="#0F172A"
              onChange={(c) =>
                onUpdateElement({
                  ...selectedElement,
                  startColor: c,
                })
              }
            />
          )}

          <SliderField
            label="Opacity"
            value={Math.round((selectedElement.opacity ?? 1) * 100)}
            min={0}
            max={100}
            step={5}
            unit="%"
            onChange={(v) =>
              onUpdateElement({ ...selectedElement, opacity: v / 100 })
            }
          />

          <div className="space-y-1.5">
            <label
              htmlFor="inspector-trigger-sound"
              className="block text-xs font-medium text-slate-300"
            >
              Trigger Sound
            </label>
            <div className="flex items-center gap-1.5">
              <select
                id="inspector-trigger-sound"
                value={selectedElement.customSoundId ?? ''}
                onChange={(e) => {
                  const nextId = e.target.value ? e.target.value : undefined;
                  onUpdateElement({
                    ...selectedElement,
                    customSoundId: nextId,
                  });
                  if (nextId && onPlaySoundItem) {
                    const found = soundLibrary.find((s) => s.id === nextId);
                    if (found) onPlaySoundItem(found.src);
                  }
                }}
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              >
                <option value="">Default Synthesized Sound</option>
                {soundLibrary.map((s) => (
                  <option key={s.id} value={s.id}>
                    Custom: {s.name}
                  </option>
                ))}
              </select>
              {selectedElement.customSoundId && onPlaySoundItem && (
                <button
                  type="button"
                  onClick={() => {
                    const found = soundLibrary.find(
                      (s) => s.id === selectedElement.customSoundId
                    );
                    if (found) onPlaySoundItem(found.src);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 transition-colors shrink-0 cursor-pointer"
                >
                  Test
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="inspector-call-trigger"
              className="block text-xs font-medium text-slate-300"
            >
              Call Trigger (On Hit)
            </label>
            <div className="flex items-center gap-1.5">
              <select
                id="inspector-call-trigger"
                value={selectedElement.triggerId ?? ''}
                onChange={(e) =>
                  onUpdateElement({
                    ...selectedElement,
                    triggerId: e.target.value ? e.target.value : undefined,
                  })
                }
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                <option value="">None</option>
                {(table.triggers ?? []).map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name}
                  </option>
                ))}
              </select>
              {selectedElement.triggerId ? (
                <button
                  type="button"
                  onClick={() => onSelectTrigger(selectedElement.triggerId!)}
                  className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-[11px] font-medium text-sky-300 transition-colors shrink-0 cursor-pointer"
                >
                  Edit
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onCreateAndLinkTrigger((newId) =>
                      onUpdateElement({ ...selectedElement, triggerId: newId })
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-200 transition-colors shrink-0 cursor-pointer"
                >
                  + New
                </button>
              )}
            </div>
          </div>

          {/* Type-specific Controls */}
          {selectedElement.type === 'bumper' && (
            <>
              <SliderField
                label="Radius"
                value={selectedElement.radius}
                min={14}
                max={42}
                step={1}
                unit="px"
                onChange={(v) => onUpdateElement({ ...selectedElement, radius: v })}
              />
              <SliderField
                label="Kick Force"
                value={selectedElement.kickForce}
                min={250}
                max={900}
                step={10}
                unit="px/s"
                onChange={(v) => onUpdateElement({ ...selectedElement, kickForce: v })}
              />
              <SliderField
                label="Score Value"
                value={selectedElement.points}
                min={50}
                max={2000}
                step={50}
                unit="pts"
                onChange={(v) => onUpdateElement({ ...selectedElement, points: v })}
              />
            </>
          )}

          {selectedElement.type === 'slingshot' && (
            <>
              <SliderField
                label="Active Face Kick"
                value={selectedElement.kickForce}
                min={250}
                max={900}
                step={10}
                unit="px/s"
                onChange={(v) => onUpdateElement({ ...selectedElement, kickForce: v })}
              />
              <SliderField
                label="Score Value"
                value={selectedElement.points}
                min={50}
                max={1000}
                step={25}
                unit="pts"
                onChange={(v) => onUpdateElement({ ...selectedElement, points: v })}
              />
            </>
          )}

          {selectedElement.type === 'flipper' && (
            <>
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-300">
                  Flipper Side
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B0E14] rounded-lg border border-slate-800">
                  {(['left', 'right'] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() =>
                        onUpdateElement({
                          ...selectedElement,
                          side,
                          restAngle: side === 'left' ? 28 : 152,
                          activeAngle: side === 'left' ? -30 : 210,
                        })
                      }
                      className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                        selectedElement.side === side
                          ? 'bg-slate-800 text-amber-400'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {side}
                    </button>
                  ))}
                </div>
              </div>
              <SliderField
                label="Bat Length"
                value={selectedElement.length}
                min={42}
                max={96}
                step={2}
                unit="px"
                onChange={(v) => onUpdateElement({ ...selectedElement, length: v })}
              />
              <SliderField
                label="Flipper Strength"
                value={selectedElement.strength}
                min={0.6}
                max={1.6}
                step={0.05}
                unit="x"
                onChange={(v) => onUpdateElement({ ...selectedElement, strength: v })}
              />
            </>
          )}

          {selectedElement.type === 'wall' && (
            <>
              <SliderField
                label="Thickness"
                value={selectedElement.thickness}
                min={4}
                max={18}
                step={1}
                unit="px"
                onChange={(v) => onUpdateElement({ ...selectedElement, thickness: v })}
              />
              <SliderField
                label="Bounce Restitution"
                value={selectedElement.restitution}
                min={0.1}
                max={1.15}
                step={0.05}
                unit="e"
                onChange={(v) => onUpdateElement({ ...selectedElement, restitution: v })}
              />
              <label className="flex items-center justify-between py-2 px-3 rounded-lg bg-[#151B27] border border-slate-800 cursor-pointer">
                <span className="text-xs font-medium text-slate-200">
                  One-Way Gate Mode
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(selectedElement.oneWay)}
                  onChange={(e) =>
                    onUpdateElement({ ...selectedElement, oneWay: e.target.checked })
                  }
                  className="w-4 h-4 accent-amber-500"
                />
              </label>

              {selectedElement.oneWay && (
                <div className="p-2.5 rounded-lg bg-[#0B0E14] border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-300">
                      Gate Pass Direction
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateElement({
                          ...selectedElement,
                          oneWaySide:
                            (selectedElement.oneWaySide ?? 'left') === 'left'
                              ? 'right'
                              : 'left',
                        })
                      }
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-[11px] font-medium text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer"
                    >
                      <FlipHorizontal className="w-3 h-3" />
                      Flip Direction
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Amber arrow on the playfield shows which way balls can pass through.
                  </p>
                </div>
              )}

              {/* Spline Curve Editor */}
              <div className="p-2.5 rounded-lg bg-[#0B0E14] border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-200">
                    Spline Curve
                    {selectedElement.controlPoints?.length
                      ? ` (${selectedElement.controlPoints.length} bend${
                          selectedElement.controlPoints.length === 1 ? '' : 's'
                        })`
                      : ''}
                  </span>
                  <div className="flex items-center gap-1">
                    {!selectedElement.controlPoints?.length ? (
                      <button
                        type="button"
                        onClick={() => {
                          const dx = selectedElement.x2 - selectedElement.x1;
                          const dy = selectedElement.y2 - selectedElement.y1;
                          const len = Math.hypot(dx, dy) || 1;
                          const nx = -dy / len;
                          const ny = dx / len;
                          const mx = Math.round(
                            Math.max(
                              20,
                              Math.min(
                                498,
                                (selectedElement.x1 + selectedElement.x2) / 2 + nx * 26
                              )
                            )
                          );
                          const my = Math.round(
                            Math.max(
                              24,
                              Math.min(
                                848,
                                (selectedElement.y1 + selectedElement.y2) / 2 + ny * 26
                              )
                            )
                          );
                          onUpdateElement({
                            ...selectedElement,
                            controlPoints: [{ x: mx, y: my }],
                          });
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-sky-500/15 border border-sky-500/40 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        Enable Curve
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={selectedElement.controlPoints.length >= 16}
                          onClick={() => {
                            const cps = selectedElement.controlPoints ?? [];
                            const knots = getWallKnots(selectedElement);
                            let bestSpan = 0;
                            let bestLen = -1;
                            for (let i = 0; i < knots.length - 1; i++) {
                              const d = Math.hypot(
                                knots[i + 1].x - knots[i].x,
                                knots[i + 1].y - knots[i].y
                              );
                              if (d > bestLen) {
                                bestLen = d;
                                bestSpan = i;
                              }
                            }
                            const a = knots[bestSpan];
                            const b = knots[bestSpan + 1];
                            const newPt = {
                              x: Math.round((a.x + b.x) / 2),
                              y: Math.round((a.y + b.y) / 2),
                            };
                            const nextCps = [
                              ...cps.slice(0, bestSpan),
                              newPt,
                              ...cps.slice(bestSpan),
                            ];
                            onUpdateElement({
                              ...selectedElement,
                              controlPoints: nextCps,
                            });
                          }}
                          className="flex items-center gap-1 px-2 py-1 rounded bg-sky-500/15 border border-sky-500/40 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Add Bend
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateElement({
                              ...selectedElement,
                              controlPoints: undefined,
                            })
                          }
                          title="Remove all bend points and return to straight rail"
                          className="flex items-center gap-1 px-2 py-1 rounded bg-[#151B27] border border-slate-700 text-[11px] font-medium text-slate-300 hover:text-slate-100 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Straighten
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {selectedElement.controlPoints &&
                  selectedElement.controlPoints.length > 0 && (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                      {selectedElement.controlPoints.map((pt, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#151B27] border border-slate-800"
                        >
                          <span className="text-[11px] font-mono text-sky-300 w-7 shrink-0">
                            #{idx + 1}
                          </span>
                          <label className="flex items-center gap-1 text-[10px] text-slate-400 flex-1 min-w-0">
                            <span>X</span>
                            <input
                              type="number"
                              min={18}
                              max={502}
                              value={Math.round(pt.x)}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (!Number.isFinite(val)) return;
                                const nextCps = (
                                  selectedElement.controlPoints ?? []
                                ).map((p, i) =>
                                  i === idx
                                    ? {
                                        ...p,
                                        x: Math.max(18, Math.min(502, Math.round(val))),
                                      }
                                    : p
                                );
                                onUpdateElement({
                                  ...selectedElement,
                                  controlPoints: nextCps,
                                });
                              }}
                              className="w-full min-w-0 bg-[#0B0E14] border border-slate-700 rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-100"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[10px] text-slate-400 flex-1 min-w-0">
                            <span>Y</span>
                            <input
                              type="number"
                              min={22}
                              max={850}
                              value={Math.round(pt.y)}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (!Number.isFinite(val)) return;
                                const nextCps = (
                                  selectedElement.controlPoints ?? []
                                ).map((p, i) =>
                                  i === idx
                                    ? {
                                        ...p,
                                        y: Math.max(22, Math.min(850, Math.round(val))),
                                      }
                                    : p
                                );
                                onUpdateElement({
                                  ...selectedElement,
                                  controlPoints: nextCps,
                                });
                              }}
                              className="w-full min-w-0 bg-[#0B0E14] border border-slate-700 rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-100"
                            />
                          </label>
                          <button
                            type="button"
                            aria-label={`Remove bend point ${idx + 1}`}
                            onClick={() => {
                              const nextCps = (
                                selectedElement.controlPoints ?? []
                              ).filter((_, i) => i !== idx);
                              onUpdateElement({
                                ...selectedElement,
                                controlPoints: nextCps.length > 0 ? nextCps : undefined,
                              });
                            }}
                            className="p-1 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                <p className="text-[11px] text-slate-400 leading-snug">
                  Drag cyan bend handles on canvas or double-click rail to add/remove points.
                </p>
              </div>
            </>
          )}

          {selectedElement.type === 'post' && (
            <>
              <SliderField
                label="Radius"
                value={selectedElement.radius}
                min={5}
                max={20}
                step={1}
                unit="px"
                onChange={(v) => onUpdateElement({ ...selectedElement, radius: v })}
              />
              <SliderField
                label="Rubber Bounce"
                value={selectedElement.restitution}
                min={0.3}
                max={1.25}
                step={0.05}
                unit="e"
                onChange={(v) => onUpdateElement({ ...selectedElement, restitution: v })}
              />
            </>
          )}

          {selectedElement.type === 'target' && (
            <>
              <SliderField
                label="Width"
                value={selectedElement.width}
                min={20}
                max={68}
                step={2}
                unit="px"
                onChange={(v) => onUpdateElement({ ...selectedElement, width: v })}
              />
              <SliderField
                label="Rotation Angle"
                value={selectedElement.angle}
                min={-180}
                max={180}
                step={5}
                unit="°"
                onChange={(v) => onUpdateElement({ ...selectedElement, angle: v })}
              />
              <SliderField
                label="Score Value"
                value={selectedElement.points}
                min={100}
                max={2500}
                step={50}
                unit="pts"
                onChange={(v) => onUpdateElement({ ...selectedElement, points: v })}
              />
              <label className="flex items-center justify-between py-2 px-3 rounded-lg bg-[#151B27] border border-slate-800 cursor-pointer">
                <span className="text-xs font-medium text-slate-200">
                  Drop Target (Retracts on Hit)
                </span>
                <input
                  type="checkbox"
                  checked={selectedElement.dropTarget}
                  onChange={(e) =>
                    onUpdateElement({
                      ...selectedElement,
                      dropTarget: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
              {selectedElement.dropTarget && (
                <SliderField
                  label="Rearm Delay"
                  value={selectedElement.rearmDelay ?? 5}
                  min={1}
                  max={20}
                  step={0.5}
                  unit="s"
                  onChange={(v) => onUpdateElement({ ...selectedElement, rearmDelay: v })}
                />
              )}
            </>
          )}

          {selectedElement.type === 'spinner' && (
            <>
              <SliderField
                label="Gate Width"
                value={selectedElement.width}
                min={26}
                max={74}
                step={2}
                unit="px"
                onChange={(v) => onUpdateElement({ ...selectedElement, width: v })}
              />
              <SliderField
                label="Angle"
                value={selectedElement.angle}
                min={-180}
                max={180}
                step={5}
                unit="°"
                onChange={(v) => onUpdateElement({ ...selectedElement, angle: v })}
              />
              <SliderField
                label="Points / Half-Spin"
                value={selectedElement.points}
                min={25}
                max={500}
                step={25}
                unit="pts"
                onChange={(v) => onUpdateElement({ ...selectedElement, points: v })}
              />
            </>
          )}

          {selectedElement.type === 'rollover' && (
            <>
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-300">
                  Rollover Shape
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ['circle', 'Circle'],
                      ['square', 'Square'],
                      ['triangle', 'Triangle'],
                      ['diamond', 'Diamond'],
                    ] as const
                  ).map(([shapeId, label]) => {
                    const active = (selectedElement.shape ?? 'circle') === shapeId;
                    return (
                      <button
                        key={shapeId}
                        type="button"
                        onClick={() =>
                          onUpdateElement({
                            ...selectedElement,
                            shape: shapeId,
                          })
                        }
                        className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg border text-[10px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                            : 'bg-[#151B27] border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                        }`}
                      >
                        <RolloverShapeIcon shape={shapeId} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(selectedElement.shape ?? 'circle') !== 'circle' && (
                <SliderField
                  label="Shape Rotation"
                  value={selectedElement.angle ?? 0}
                  min={-180}
                  max={180}
                  step={15}
                  unit="°"
                  onChange={(v) =>
                    onUpdateElement({ ...selectedElement, angle: v })
                  }
                />
              )}

              <ColorChooser
                label="Outline Border"
                value={selectedElement.borderColor}
                allowAuto
                autoLabel="Auto"
                allowNone
                noneLabel="None"
                fallbackPickerColor={selectedElement.color}
                onChange={(c) =>
                  onUpdateElement({
                    ...selectedElement,
                    borderColor: c,
                  })
                }
              />

              <SliderField
                label="Revert to Start Timeout"
                value={selectedElement.revertTimeout ?? 5}
                min={0}
                max={30}
                step={0.5}
                unit="s"
                zeroLabel="Off"
                onChange={(v) =>
                  onUpdateElement({ ...selectedElement, revertTimeout: v })
                }
              />

              <label className="flex items-center justify-between py-2 px-3 rounded-lg bg-[#151B27] border border-slate-800 cursor-pointer">
                <div>
                  <span className="block text-xs font-medium text-slate-200">
                    Toggle Start / Finish
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    Flip color state on each detection
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(selectedElement.toggleOnDetect)}
                  onChange={(e) =>
                    onUpdateElement({
                      ...selectedElement,
                      toggleOnDetect: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-amber-500"
                />
              </label>

              <SliderField
                label="Sensor Size"
                value={selectedElement.radius}
                min={9}
                max={24}
                step={1}
                unit="px"
                onChange={(v) => onUpdateElement({ ...selectedElement, radius: v })}
              />
              <SliderField
                label="Score Value"
                value={selectedElement.points}
                min={50}
                max={1000}
                step={50}
                unit="pts"
                onChange={(v) => onUpdateElement({ ...selectedElement, points: v })}
              />
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">
                  Lane Symbol (1-2 chars)
                </label>
                <input
                  type="text"
                  maxLength={2}
                  value={selectedElement.letter ?? ''}
                  onChange={(e) =>
                    onUpdateElement({ ...selectedElement, letter: e.target.value })
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-[#0B0E14] border border-slate-800 text-xs font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Rollover Grouping & Group Trigger */}
              <div className="p-2.5 rounded-lg bg-[#0B0E14] border border-slate-800 space-y-2">
                <span className="block text-xs font-medium text-slate-200">
                  Rollover Group &amp; Group Trigger
                </span>
                <input
                  type="text"
                  maxLength={24}
                  placeholder="Group name (e.g. Top Lanes)"
                  value={selectedElement.group ?? ''}
                  onChange={(e) =>
                    onUpdateElement({
                      ...selectedElement,
                      group: e.target.value || undefined,
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#151B27] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
                />

                {selectedElement.group?.trim() ? (
                  <>
                    {(() => {
                      const gName = selectedElement.group!.trim();
                      const count = table.elements.filter(
                        (el) =>
                          el.type === 'rollover' &&
                          (el.group?.trim() ?? '') === gName
                      ).length;
                      return (
                        <p className="text-[11px] text-sky-300">
                          {count} rollover{count === 1 ? '' : 's'} in group &ldquo;{gName}&rdquo;.
                        </p>
                      );
                    })()}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-slate-300">
                        Group Complete Trigger
                      </label>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={selectedElement.groupTriggerId ?? ''}
                          onChange={(e) =>
                            onUpdateElement({
                              ...selectedElement,
                              groupTriggerId: e.target.value
                                ? e.target.value
                                : undefined,
                            })
                          }
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#151B27] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
                        >
                          <option value="">None</option>
                          {(table.triggers ?? []).map((tr) => (
                            <option key={tr.id} value={tr.id}>
                              {tr.name}
                            </option>
                          ))}
                        </select>
                        {selectedElement.groupTriggerId ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectTrigger(selectedElement.groupTriggerId!)
                            }
                            className="px-2 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-[11px] font-medium text-sky-300 shrink-0 cursor-pointer"
                          >
                            Edit
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onCreateAndLinkTrigger((newId) =>
                                onUpdateElement({
                                  ...selectedElement,
                                  groupTriggerId: newId,
                                })
                              )
                            }
                            className="px-2 py-1.5 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-200 shrink-0 cursor-pointer"
                          >
                            + New
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Assign the same group name to multiple rollovers to fire a trigger when all are lit.
                  </p>
                )}
              </div>
            </>
          )}

          {selectedElement.type === 'saucer' && (
            <>
              <SliderField
                label="Eject Angle"
                value={selectedElement.ejectAngle}
                min={-180}
                max={180}
                step={5}
                unit="°"
                onChange={(v) => onUpdateElement({ ...selectedElement, ejectAngle: v })}
              />
              <SliderField
                label="Eject Speed"
                value={selectedElement.ejectSpeed}
                min={250}
                max={950}
                step={20}
                unit="px/s"
                onChange={(v) => onUpdateElement({ ...selectedElement, ejectSpeed: v })}
              />
              <SliderField
                label="Spin Speed"
                value={selectedElement.spinSpeed ?? 0}
                min={-360}
                max={360}
                step={15}
                unit="°/s"
                onChange={(v) => onUpdateElement({ ...selectedElement, spinSpeed: v })}
              />
              <SliderField
                label="Jackpot Points"
                value={selectedElement.points}
                min={250}
                max={5000}
                step={250}
                unit="pts"
                onChange={(v) => onUpdateElement({ ...selectedElement, points: v })}
              />
            </>
          )}

          {selectedElement.type === 'booster' && (
            <>
              <SliderField
                label="Direction Angle"
                value={selectedElement.angle}
                min={-180}
                max={180}
                step={5}
                unit="°"
                onChange={(v) => onUpdateElement({ ...selectedElement, angle: v })}
              />
              <SliderField
                label="Thrust Force"
                value={selectedElement.force}
                min={600}
                max={3200}
                step={100}
                unit="px/s²"
                onChange={(v) => onUpdateElement({ ...selectedElement, force: v })}
              />
            </>
          )}

          {/* Element Quick Actions */}
          <div className="pt-3 border-t border-slate-800/80 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onDuplicateElement(selectedElement.id)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>
            <button
              type="button"
              onClick={() => onMirrorElement(selectedElement.id)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <FlipHorizontal className="w-3.5 h-3.5" />
              <span>Mirror</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteElement(selectedElement.id)}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-medium text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="pb-3 border-b border-slate-800/80">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Table Physics & Cabinet
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Select any playfield part to inspect it, or tune global physics.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="table-name-input"
              className="block text-xs font-medium text-slate-300"
            >
              Table Name
            </label>
            <input
              id="table-name-input"
              type="text"
              value={table.name}
              onChange={(e) => onUpdateTableMeta({ name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">
              Playfield Surface
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdateTableMeta({ theme: t.id })}
                  className={`px-2.5 py-2 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                    table.theme === t.id
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                      : 'bg-[#151B27] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 pt-2 border-t border-slate-800/80">
            <SliderField
              label="Table Gravity (Slope)"
              value={table.physics.gravity}
              min={420}
              max={1150}
              step={20}
              unit="px/s²"
              onChange={(v) => onUpdatePhysics({ gravity: v })}
            />
            <SliderField
              label="Flipper Power"
              value={table.physics.flipperPower}
              min={0.65}
              max={1.45}
              step={0.05}
              unit="x"
              onChange={(v) => onUpdatePhysics({ flipperPower: v })}
            />
            <SliderField
              label="Bumper Elasticity"
              value={table.physics.bumperElasticity}
              min={0.65}
              max={1.45}
              step={0.05}
              unit="x"
              onChange={(v) => onUpdatePhysics({ bumperElasticity: v })}
            />
            <SliderField
              label="Plunger Spring"
              value={table.physics.plungerStrength}
              min={750}
              max={1500}
              step={25}
              unit="px/s"
              onChange={(v) => onUpdatePhysics({ plungerStrength: v })}
            />
            <SliderField
              label="Ball Diameter"
              value={table.physics.ballRadius * 2}
              min={16}
              max={28}
              step={2}
              unit="px"
              onChange={(v) => onUpdatePhysics({ ballRadius: v / 2 })}
            />
          </div>

          <div className="pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              <span>Import JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJson(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  zeroLabel?: string;
  onChange: (value: number) => void;
}

const SliderField: React.FC<SliderFieldProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit,
  zeroLabel,
  onChange,
}) => {
  const displayValue =
    step < 1 ? Number(value.toFixed(2)) : Math.round(value);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono text-amber-400 tabular-nums">
          {zeroLabel && value === 0 ? zeroLabel : `${displayValue} ${unit}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-[#0B0E14] rounded-lg cursor-pointer"
      />
    </div>
  );
};

const MaskShapeIcon: React.FC<{ shape: DecalMaskShape }> = ({ shape }) => {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 shrink-0"
      fill="currentColor"
      fillOpacity={0.22}
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
    >
      {shape === 'none' && <rect x="4" y="4" width="16" height="16" />}
      {shape === 'rounded' && (
        <rect x="4" y="4" width="16" height="16" rx="4" />
      )}
      {shape === 'circle' && <circle cx="12" cy="12" r="8" />}
      {shape === 'diamond' && <polygon points="12,3 21,12 12,21 3,12" />}
      {shape === 'triangle' && <polygon points="12,4 21,20 3,20" />}
      {shape === 'hexagon' && (
        <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      )}
      {shape === 'star' && (
        <polygon points="12,3 14.7,8.7 21,9.5 16.4,13.9 17.6,20.2 12,17.1 6.4,20.2 7.6,13.9 3,9.5 9.3,8.7" />
      )}
      {shape === 'capsule' && (
        <rect x="3" y="6.5" width="18" height="11" rx="5.5" />
      )}
      {shape === 'table' && (
        <path d="M5 9 C5 4.2 19 4.2 19 9 L19 19 L15 21 L9 21 L5 19 Z" />
      )}
    </svg>
  );
};

const RolloverShapeIcon: React.FC<{ shape: RolloverShape }> = ({ shape }) => (
  <svg
    viewBox="0 0 24 24"
    className="w-4 h-4 shrink-0"
    fill="currentColor"
    fillOpacity={0.22}
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinejoin="round"
  >
    {shape === 'circle' && <circle cx="12" cy="12" r="7" />}
    {shape === 'square' && <rect x="5" y="5" width="14" height="14" rx="2.5" />}
    {shape === 'triangle' && <polygon points="12,4 20,19 4,19" />}
    {shape === 'diamond' && <polygon points="12,4 20,12 12,20 4,12" />}
  </svg>
);

function toHexInputValue(val: string | undefined, fallback = '#F59E0B'): string {
  if (val && /^#[0-9a-fA-F]{6}$/.test(val)) return val;
  if (val && /^#[0-9a-fA-F]{3}$/.test(val)) {
    return `#${val[1]}${val[1]}${val[2]}${val[2]}${val[3]}${val[3]}`;
  }
  return fallback;
}

interface ColorChooserProps {
  label: string;
  value: string | undefined;
  allowAuto?: boolean;
  autoLabel?: string;
  allowNone?: boolean;
  noneLabel?: string;
  compact?: boolean;
  fallbackPickerColor?: string;
  onChange: (next: string | undefined) => void;
}

const ColorChooser: React.FC<ColorChooserProps> = ({
  label,
  value,
  allowAuto = false,
  autoLabel = 'Auto',
  allowNone = false,
  noneLabel = 'None',
  compact = false,
  fallbackPickerColor = '#F59E0B',
  onChange,
}) => {
  const normalized = value && value !== 'none' ? value.toUpperCase() : value;
  const isDefaultPreset =
    typeof normalized === 'string' &&
    normalized !== 'none' &&
    ACCENT_COLORS.some((c) => c.toUpperCase() === normalized);
  const isCustomHex =
    typeof normalized === 'string' &&
    normalized !== 'none' &&
    !isDefaultPreset;

  const pickerHex = toHexInputValue(
    normalized && normalized !== 'none' ? normalized : fallbackPickerColor
  );

  const swatchSize = compact ? 'w-5 h-5' : 'w-6 h-6';

  const statusText =
    normalized === 'none'
      ? noneLabel
      : normalized === undefined
      ? autoLabel
      : normalized;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`font-medium ${
            compact ? 'text-[11px] text-slate-400' : 'text-xs text-slate-300'
          }`}
        >
          {label}
        </span>
        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
          {statusText}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {allowAuto && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className={`px-2 ${
              compact ? 'h-5 text-[10px]' : 'h-6 text-[11px]'
            } rounded-md border font-medium transition-colors cursor-pointer ${
              normalized === undefined
                ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                : 'bg-[#151B27] border-slate-700 text-slate-300 hover:border-slate-500'
            }`}
          >
            {autoLabel}
          </button>
        )}

        {allowNone && (
          <button
            type="button"
            onClick={() => onChange('none')}
            className={`px-2 ${
              compact ? 'h-5 text-[10px]' : 'h-6 text-[11px]'
            } rounded-md border font-medium transition-colors cursor-pointer ${
              normalized === 'none'
                ? 'bg-rose-500/15 border-rose-500/60 text-rose-300'
                : 'bg-[#151B27] border-slate-700 text-slate-300 hover:border-slate-500'
            }`}
          >
            {noneLabel}
          </button>
        )}

        {ACCENT_COLORS.map((hex) => {
          const active = normalized === hex.toUpperCase();
          return (
            <button
              key={hex}
              type="button"
              aria-label={`Select ${label.toLowerCase()} ${hex}`}
              onClick={() => onChange(hex)}
              className={`${swatchSize} rounded-md border transition-transform cursor-pointer ${
                active
                  ? 'border-white scale-110'
                  : 'border-slate-700 hover:scale-105'
              }`}
              style={{ backgroundColor: hex }}
            />
          );
        })}

        <label
          title="Choose any custom color"
          aria-label={`Pick custom ${label.toLowerCase()}`}
          className={`relative ${swatchSize} rounded-md border flex items-center justify-center overflow-hidden transition-transform cursor-pointer ${
            isCustomHex
              ? 'border-white scale-110'
              : 'border-slate-600 hover:scale-105'
          }`}
          style={{
            background: isCustomHex
              ? pickerHex
              : 'conic-gradient(from 0deg, #EF4444, #F59E0B, #10B981, #38BDF8, #A855F7, #EF4444)',
          }}
        >
          <span className="w-3.5 h-3.5 rounded-sm bg-[#0B0E14]/75 flex items-center justify-center pointer-events-none">
            <Pipette className="w-2.5 h-2.5 text-white" />
          </span>
          <input
            type="color"
            value={pickerHex}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
};
