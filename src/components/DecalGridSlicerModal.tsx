import React, { useEffect, useRef, useState } from 'react';
import { LayoutGrid, Upload, X } from 'lucide-react';
import type { DecalLibraryItem } from '../types/pinball';
import { sliceImageIntoGrid } from '../utils/decals';

interface DecalGridSlicerModalProps {
  open: boolean;
  onClose: () => void;
  onComplete: (
    items: DecalLibraryItem[],
    cols: number,
    rows: number,
    placeOnTable: boolean
  ) => void;
}

const GRID_PRESETS: Array<{ cols: number; rows: number; label: string }> = [
  { cols: 5, rows: 4, label: '5×4' },
  { cols: 4, rows: 4, label: '4×4' },
  { cols: 3, rows: 3, label: '3×3' },
  { cols: 4, rows: 3, label: '4×3' },
  { cols: 6, rows: 4, label: '6×4' },
];

export const DecalGridSlicerModal: React.FC<DecalGridSlicerModalProps> = ({
  open,
  onClose,
  onComplete,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null
  );
  const [baseName, setBaseName] = useState('');
  const [cols, setCols] = useState(5);
  const [rows, setRows] = useState(4);
  const [skipEmpty, setSkipEmpty] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [slicing, setSlicing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      setNaturalSize(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  if (!open) return null;

  const handleSelectFile = (nextFile: File) => {
    if (!nextFile.type.startsWith('image/')) {
      setErrorMsg('Please choose an image file (PNG, JPG, WebP, or SVG).');
      return;
    }
    setErrorMsg(null);
    setFile(nextFile);
    const stripped = nextFile.name.replace(/\.[^.]+$/, '') || 'Decal';
    setBaseName(stripped.slice(0, 22));
  };

  const totalSlices = cols * rows;
  const tilePxW = naturalSize ? Math.round(naturalSize.w / cols) : null;
  const tilePxH = naturalSize ? Math.round(naturalSize.h / rows) : null;

  const handleRunSlice = async (placeOnTable: boolean) => {
    if (!file || slicing) return;
    setSlicing(true);
    setErrorMsg(null);
    try {
      const items = await sliceImageIntoGrid(file, {
        cols,
        rows,
        skipEmpty,
        baseName,
      });
      if (items.length === 0) {
        setErrorMsg(
          'All sliced cells were empty. Uncheck "Skip empty transparent tiles" or adjust the grid.'
        );
        setSlicing(false);
        return;
      }
      onComplete(items, cols, rows, placeOnTable);
      onClose();
    } catch {
      setErrorMsg('Could not slice this image. Please try another file.');
    } finally {
      setSlicing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-xl bg-[#10151F] border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <LayoutGrid className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-slate-100 truncate">
                Slice Image into Grid Decals
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Upload a sprite sheet or artwork and split it into reusable library decals
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close grid slicer dialog"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Upload / Live Grid Preview Stage */}
          {!previewUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleSelectFile(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`h-56 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2.5 px-6 text-center transition-colors cursor-pointer ${
                isDraggingOver
                  ? 'border-amber-400 bg-amber-500/10'
                  : 'border-slate-700 bg-[#0B0E14] hover:border-slate-500'
              }`}
            >
              <Upload className="w-7 h-7 text-amber-400" />
              <div>
                <p className="text-sm font-medium text-slate-100">
                  Choose or drop an image to slice
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  PNG, JPG, WebP, or SVG · Default {cols}×{rows} slices into{' '}
                  <span className="font-mono text-amber-300 tabular-nums">
                    {totalSlices} decals
                  </span>
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <div className="flex items-center gap-2 font-mono tabular-nums min-w-0">
                  <span className="text-slate-200 truncate">{file?.name}</span>
                  {naturalSize && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {naturalSize.w}×{naturalSize.h}px
                      </span>
                    </>
                  )}
                  {tilePxW && tilePxH && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300">
                        {tilePxW}×{tilePxH}px per decal
                      </span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-sky-400 hover:text-sky-300 font-medium shrink-0 cursor-pointer"
                >
                  Change Image
                </button>
              </div>

              {/* Image with Live Grid Overlay */}
              <div className="p-3 rounded-xl bg-[#0B0E14] border border-slate-800 flex items-center justify-center">
                <div className="relative inline-block max-w-full max-h-64 overflow-hidden rounded">
                  <img
                    src={previewUrl}
                    alt="Grid slice preview"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      setNaturalSize({
                        w: img.naturalWidth,
                        h: img.naturalHeight,
                      });
                    }}
                    className="block max-w-full max-h-60 object-contain select-none"
                  />
                  {/* Exact Grid Cut Lines */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 grid pointer-events-none border border-amber-400/80"
                    style={{
                      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: totalSlices }).map((_, i) => (
                      <div
                        key={i}
                        className="border border-amber-400/55 flex items-start justify-start p-0.5"
                      >
                        <span className="font-mono text-[9px] leading-none px-1 py-0.5 bg-slate-950/75 text-amber-300 tabular-nums">
                          {i + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) handleSelectFile(selected);
              e.target.value = '';
            }}
          />

          {/* Grid Configuration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Grid Presets
                </span>
                <span className="text-xs font-mono text-amber-400 tabular-nums">
                  {cols} × {rows} = {totalSlices} decals
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {GRID_PRESETS.map((preset) => {
                  const active = cols === preset.cols && rows === preset.rows;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setCols(preset.cols);
                        setRows(preset.rows);
                      }}
                      className={`py-1.5 rounded-lg border text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                          : 'bg-[#151B27] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <NumberStepper
                  label="Columns"
                  value={cols}
                  min={1}
                  max={12}
                  onChange={setCols}
                />
                <NumberStepper
                  label="Rows"
                  value={rows}
                  min={1}
                  max={12}
                  onChange={setRows}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="slice-base-name"
                  className="block text-xs font-medium text-slate-300"
                >
                  Slice Name Prefix
                </label>
                <input
                  id="slice-base-name"
                  type="text"
                  maxLength={22}
                  value={baseName}
                  placeholder="e.g. Arcade Pack"
                  onChange={(e) => setBaseName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <label className="flex items-center justify-between py-2 px-3 rounded-lg bg-[#151B27] border border-slate-800 cursor-pointer">
                <span className="text-xs font-medium text-slate-200">
                  Skip empty transparent cells
                </span>
                <input
                  type="checkbox"
                  checked={skipEmpty}
                  onChange={(e) => setSkipEmpty(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-400">{errorMsg}</p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0E121A] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!file || slicing}
            onClick={() => handleRunSlice(true)}
            className="px-4 py-2 rounded-lg bg-[#151B27] hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed border border-sky-500/40 text-xs font-semibold text-sky-300 transition-colors cursor-pointer"
          >
            {slicing ? 'Slicing...' : 'Slice & Place All on Table'}
          </button>
          <button
            type="button"
            disabled={!file || slicing}
            onClick={() => handleRunSlice(false)}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
          >
            {slicing ? 'Slicing...' : `Save ${totalSlices} to Library`}
          </button>
        </div>
      </div>
    </div>
  );
};

interface NumberStepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

const NumberStepper: React.FC<NumberStepperProps> = ({
  label,
  value,
  min,
  max,
  onChange,
}) => (
  <div className="space-y-1">
    <span className="block text-[11px] text-slate-400">{label}</span>
    <div className="flex items-center rounded-lg bg-[#0B0E14] border border-slate-800 overflow-hidden">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        className="px-2.5 py-1.5 text-xs font-mono text-slate-300 hover:bg-slate-800 cursor-pointer"
      >
        -
      </button>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const parsed = parseInt(e.target.value, 10);
          if (!Number.isNaN(parsed)) {
            onChange(Math.max(min, Math.min(max, parsed)));
          }
        }}
        className="w-full text-center bg-transparent text-xs font-mono text-slate-100 tabular-nums focus:outline-none"
      />
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        className="px-2.5 py-1.5 text-xs font-mono text-slate-300 hover:bg-slate-800 cursor-pointer"
      >
        +
      </button>
    </div>
  </div>
);
