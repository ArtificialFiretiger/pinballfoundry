import React, { useMemo, useState } from 'react';
import { Play, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { PRESET_TABLES } from '../data/presets';
import { TableConfig } from '../types/pinball';
import { TableThumbnail } from './TableThumbnail';

interface GalleryPageProps {
  savedTables: TableConfig[];
  highScores: Record<string, number>;
  onPlayTable: (table: TableConfig) => void;
  onEditTable: (table: TableConfig) => void;
  onDeleteSavedTable: (id: string) => void;
  onCreateNewTable: () => void;
}

const CATEGORIES = [
  'All',
  'Classic',
  'Orbit',
  'Multiball',
  'Target Bank',
  'Speedway',
  'Precision',
  'Sandbox',
  'My Saved',
] as const;

type CategoryFilter = (typeof CATEGORIES)[number];

export const GalleryPage: React.FC<GalleryPageProps> = ({
  savedTables,
  highScores,
  onPlayTable,
  onEditTable,
  onDeleteSavedTable,
  onCreateNewTable,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');

  const allEntries = useMemo(() => {
    const presetEntries = PRESET_TABLES.map((t) => ({
      table: t,
      isSaved: false,
      category: t.category || 'Classic',
    }));
    const savedEntries = savedTables.map((t) => ({
      table: t,
      isSaved: true,
      category: 'My Saved',
    }));
    return [...savedEntries, ...presetEntries];
  }, [savedTables]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter(({ table, isSaved, category }) => {
      if (activeCategory === 'My Saved' && !isSaved) return false;
      if (
        activeCategory !== 'All' &&
        activeCategory !== 'My Saved' &&
        (isSaved || category !== activeCategory)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        table.name.toLowerCase().includes(q) ||
        (table.tagline ?? '').toLowerCase().includes(q) ||
        table.author.toLowerCase().includes(q) ||
        table.theme.toLowerCase().includes(q) ||
        category.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, allEntries, searchQuery]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0E14] text-slate-100">
      <div className="max-w-[1200px] mx-auto px-6 py-8 sm:py-10 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              Pinball Table Gallery
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              {PRESET_TABLES.length} built-in templates and {savedTables.length}{' '}
              saved custom {savedTables.length === 1 ? 'table' : 'tables'} ready
              to play or remix.
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateNewTable}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Blank Table</span>
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter tables by category"
            className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#10151F] border border-slate-800"
          >
            {CATEGORIES.map((cat) => {
              const count =
                cat === 'All'
                  ? allEntries.length
                  : cat === 'My Saved'
                  ? savedTables.length
                  : PRESET_TABLES.filter((t) => (t.category || 'Classic') === cat)
                      .length;
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-slate-800 text-amber-400'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tables..."
              aria-label="Search tables"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#10151F] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Gallery Grid */}
        {filteredEntries.length === 0 ? (
          <div className="py-16 px-6 rounded-xl bg-[#10151F] border border-slate-800 text-center space-y-3">
            <p className="text-sm font-medium text-slate-200">
              {activeCategory === 'My Saved' && savedTables.length === 0
                ? 'You have not saved any custom tables yet.'
                : 'No tables match your current search or filter.'}
            </p>
            <p className="text-xs text-slate-400">
              {activeCategory === 'My Saved' && savedTables.length === 0
                ? 'Open any template in the Editor and click "Save Copy" to add it here.'
                : 'Clear your filters to browse all 14 built-in tables.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('All');
                setSearchQuery('');
              }}
              className="mt-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 transition-colors cursor-pointer"
            >
              Show All Tables
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredEntries.map(({ table, isSaved }) => {
              const best = highScores[table.id] || 0;
              return (
                <article
                  key={table.id}
                  className="flex flex-col rounded-xl bg-[#10151F] border border-slate-800/90 overflow-hidden hover:border-slate-700 transition-colors"
                >
                  {/* Clickable Thumbnail launching Play */}
                  <button
                    type="button"
                    onClick={() => onPlayTable(table)}
                    aria-label={`Play ${table.name}`}
                    className="group relative aspect-[520/860] max-h-[280px] w-full bg-[#070A0F] overflow-hidden border-b border-slate-800/80 cursor-pointer text-left"
                  >
                    <TableThumbnail
                      table={table}
                      className="transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14]/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-end p-3">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold shadow">
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play Now</span>
                      </span>
                    </div>
                  </button>

                  {/* Card Details */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400 font-mono tabular-nums">
                        <span className="truncate">
                          {isSaved ? 'Saved' : table.category || 'Classic'}
                          {' · '}
                          {table.elements.length} parts
                        </span>
                        {best > 0 ? (
                          <span className="text-amber-400 shrink-0">
                            {best.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-slate-500 shrink-0">
                            {table.difficulty || table.theme}
                          </span>
                        )}
                      </div>

                      <h2 className="font-display text-base font-semibold text-slate-100 truncate">
                        {table.name}
                      </h2>

                      <p className="text-xs text-slate-400 leading-relaxed line-clamp-2 min-h-[2.25rem]">
                        {table.tagline ||
                          `Custom ${table.theme} cabinet by ${table.author}.`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onPlayTable(table)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTable(table)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                        <span>Edit</span>
                      </button>
                      {isSaved && (
                        <button
                          type="button"
                          aria-label={`Delete ${table.name}`}
                          onClick={() => onDeleteSavedTable(table.id)}
                          className="p-2 rounded-lg bg-[#151B27] hover:bg-rose-500/15 border border-slate-700/80 hover:border-rose-500/40 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
