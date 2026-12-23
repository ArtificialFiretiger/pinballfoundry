import React from 'react';
import {
  LayoutGrid,
  PlusCircle,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PRESET_TABLES } from '../data/presets';
import { GameRuntime, TableConfig } from '../types/pinball';
import { PlayfieldCanvas } from './PlayfieldCanvas';

export interface PlayRuntimeSnapshot {
  score: number;
  highScore: number;
  ballNumber: number;
  maxBalls: number;
  multiplier: number;
  scoreMultiplierValue: number;
  scoreMultiplierTimer: number;
  comboCount: number;
  practiceMode: boolean;
  gameOver: boolean;
  tilted: boolean;
  tiltMeter: number;
  plungerPull: number;
  plungerCharging: boolean;
  leftFlipperPressed: boolean;
  rightFlipperPressed: boolean;
  lastEventText: string;
}

interface PlayPageProps {
  table: TableConfig;
  savedTables: TableConfig[];
  runtimeRef: React.MutableRefObject<GameRuntime | null>;
  runtimeSnapshot: PlayRuntimeSnapshot | null;
  practiceMode: boolean;
  muted: boolean;
  onSelectTable: (table: TableConfig) => void;
  onBrowseGallery: () => void;
  onEditTable: () => void;
  onTogglePracticeMode: () => void;
  onDropTestBall: () => void;
  onResetGame: () => void;
  onToggleMute: () => void;
  onLeftFlipper: (pressed: boolean) => void;
  onRightFlipper: (pressed: boolean) => void;
  onPlungerHold: (charging: boolean) => void;
  onNudge: () => void;
}

const noop = () => {};

export const PlayPage: React.FC<PlayPageProps> = ({
  table,
  savedTables,
  runtimeRef,
  runtimeSnapshot,
  practiceMode,
  muted,
  onSelectTable,
  onBrowseGallery,
  onEditTable,
  onTogglePracticeMode,
  onDropTestBall,
  onResetGame,
  onToggleMute,
  onLeftFlipper,
  onRightFlipper,
  onPlungerHold,
  onNudge,
}) => {
  const allTables = [...savedTables, ...PRESET_TABLES];
  const totalMultiplier = runtimeSnapshot
    ? runtimeSnapshot.multiplier *
      (runtimeSnapshot.scoreMultiplierTimer > 0
        ? runtimeSnapshot.scoreMultiplierValue
        : 1)
    : 1;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#0B0E14]">
      {/* Mobile Compact Score Strip (< 768px) */}
      {runtimeSnapshot && (
        <div className="flex md:hidden items-center justify-between gap-2 px-4 py-2 border-b border-slate-800 bg-[#10151F] shrink-0">
          <div className="flex items-baseline gap-3 min-w-0">
            <span className="font-mono text-lg font-bold text-amber-400 tabular-nums">
              {runtimeSnapshot.score.toLocaleString()}
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
              {runtimeSnapshot.practiceMode
                ? 'Practice'
                : `Ball ${runtimeSnapshot.ballNumber}/${runtimeSnapshot.maxBalls}`}
            </span>
            <span className="font-mono text-xs text-emerald-400 tabular-nums">
              {totalMultiplier}x
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onTogglePracticeMode}
              title="Toggle infinite balls practice mode"
              className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                practiceMode
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#151B27] border-slate-800 text-slate-300'
              }`}
            >
              ∞
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-1.5 rounded bg-[#151B27] border border-slate-800 text-slate-300 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onResetGame}
              className="px-2.5 py-1 rounded bg-slate-800 text-[11px] font-medium text-slate-200 cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-row min-h-0 overflow-hidden">
        {/* Main Playfield Stage */}
        <div className="flex-1 min-w-0 min-h-0 flex">
          <PlayfieldCanvas
            mode="play"
            table={table}
            runtimeRef={runtimeRef}
            selectedId={null}
            selectedDecalId={null}
            selectedTrigger={null}
            pickingTriggerLocation={false}
            placingType={null}
            gridSnap={false}
            canUndo={false}
            canRedo={false}
            leftFlipperActive={runtimeSnapshot?.leftFlipperPressed ?? false}
            rightFlipperActive={runtimeSnapshot?.rightFlipperPressed ?? false}
            plungerCharging={runtimeSnapshot?.plungerCharging ?? false}
            onSelectElement={noop}
            onSelectDecal={noop}
            onPickTriggerLocation={noop}
            onPlaceElement={noop}
            onUpdateElementLive={noop}
            onUpdateDecalLive={noop}
            onDropImageFile={noop}
            onDeleteSelected={noop}
            onToggleGridSnap={noop}
            onUndo={noop}
            onRedo={noop}
            onClearPlayfield={noop}
            onFinishPlacing={noop}
            onLeftFlipper={onLeftFlipper}
            onRightFlipper={onRightFlipper}
            onPlungerHold={onPlungerHold}
            onNudge={onNudge}
          />
        </div>

        {/* Arcade Scoreboard & Session Panel (>= 768px) */}
        <aside className="hidden md:flex flex-col w-72 lg:w-80 border-l border-slate-800/90 bg-[#10151F] min-h-0 shrink-0 overflow-y-auto p-5 gap-5">
          {/* Active Table Switcher */}
          <div className="space-y-2 pb-4 border-b border-slate-800/80">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-400">
                Active Machine
              </span>
              <button
                type="button"
                onClick={onBrowseGallery}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <LayoutGrid className="w-3 h-3" />
                <span>Gallery</span>
              </button>
            </div>
            <select
              aria-label="Select pinball machine"
              value={table.id}
              onChange={(e) => {
                const found = allTables.find((t) => t.id === e.target.value);
                if (found) onSelectTable(found);
              }}
              className="w-full px-3 py-2 rounded-lg bg-[#151B27] border border-slate-800 text-sm font-display font-semibold text-slate-100 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              {savedTables.length > 0 && (
                <optgroup label="My Saved Tables">
                  {savedTables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Gallery Templates">
                {PRESET_TABLES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Live Scoreboard */}
          {runtimeSnapshot && (
            <div className="space-y-4">
              <div>
                <span className="text-xs font-medium text-slate-400">
                  Cabinet Score
                </span>
                <div className="font-mono text-3xl font-bold text-amber-400 tabular-nums mt-1 tracking-tight">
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

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#151B27] border border-slate-800 rounded-lg p-2.5">
                  <span className="block text-[11px] text-slate-400">
                    Multiplier
                  </span>
                  <span className="font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                    {totalMultiplier}x
                  </span>
                  {runtimeSnapshot.scoreMultiplierTimer > 0 && (
                    <span className="block text-[10px] font-mono text-emerald-300 tabular-nums">
                      {Math.ceil(runtimeSnapshot.scoreMultiplierTimer)}s boost
                    </span>
                  )}
                </div>
                <div className="bg-[#151B27] border border-slate-800 rounded-lg p-2.5">
                  <span className="block text-[11px] text-slate-400">
                    Active Combo
                  </span>
                  <span className="font-mono text-lg font-semibold text-sky-400 tabular-nums">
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
                      : runtimeSnapshot.tiltMeter > 60
                      ? `DANGER ${Math.round(runtimeSnapshot.tiltMeter)}%`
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
                    style={{
                      width: `${Math.min(100, runtimeSnapshot.tiltMeter)}%`,
                    }}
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
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onResetGame}
                      className="py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Play Again
                    </button>
                    <button
                      type="button"
                      onClick={onBrowseGallery}
                      className="py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      Switch Table
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Session Controls */}
          <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
            <label className="flex items-center justify-between py-2 px-3 rounded-lg bg-[#151B27] border border-slate-800 cursor-pointer">
              <div>
                <span className="block text-xs font-medium text-slate-100">
                  Practice Mode
                </span>
                <span className="block text-[11px] text-slate-400">
                  Infinite balls
                </span>
              </div>
              <input
                type="checkbox"
                checked={practiceMode}
                onChange={onTogglePracticeMode}
                className="w-4 h-4 accent-amber-500"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onDropTestBall}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5 text-sky-400" />
                <span>Add Ball</span>
              </button>
              <button
                type="button"
                onClick={onResetGame}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                <span>Restart</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                {muted ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    <span>Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Sound On</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onEditTable}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                <span>Edit Table</span>
              </button>
            </div>
          </div>

          {/* Controls Legend */}
          <div className="pt-4 border-t border-slate-800/80 space-y-2 mt-auto">
            <h3 className="text-xs font-semibold text-slate-300">Controls</h3>
            <dl className="space-y-1.5 text-[11px]">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Left Flipper</dt>
                <dd className="font-mono text-slate-200">Z / A / ←</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Right Flipper</dt>
                <dd className="font-mono text-slate-200">/ / D / →</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Launch Plunger</dt>
                <dd className="font-mono text-slate-200">Hold Space / ↓</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Nudge Table</dt>
                <dd className="font-mono text-slate-200">W / ↑</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
};
