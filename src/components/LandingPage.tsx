import React from 'react';
import { ArrowRight, Play, SlidersHorizontal } from 'lucide-react';
import heroCabinetImg from '../assets/images/hero_pinball_cabinet_1795860073788.jpg';
import mechanicsDetailImg from '../assets/images/playfield_mechanics_detail_1795860073710.jpg';
import { PRESET_TABLES } from '../data/presets';
import { TableConfig } from '../types/pinball';
import { TableThumbnail } from './TableThumbnail';
import type { AppPage } from './TopBar';

interface LandingPageProps {
  highScores: Record<string, number>;
  savedCount: number;
  onNavigate: (page: AppPage) => void;
  onPlayTable: (table: TableConfig) => void;
  onEditTable: (table: TableConfig) => void;
}

const FEATURED_IDS = [
  'preset-silver-comet',
  'preset-carousel-chaos',
  'preset-emerald-vault',
  'preset-hyper-loop',
];

export const LandingPage: React.FC<LandingPageProps> = ({
  highScores,
  savedCount,
  onNavigate,
  onPlayTable,
  onEditTable,
}) => {
  const featuredTables = FEATURED_IDS.map((id) =>
    PRESET_TABLES.find((t) => t.id === id)
  ).filter((t): t is TableConfig => Boolean(t));

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0E14] text-slate-100">
      {/* 1. Hero Section */}
      <section className="max-w-[1200px] mx-auto px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center gap-6">
            <div className="space-y-4">
              <p className="text-xs font-medium text-amber-400 tracking-wide">
                Custom Arcade Workbench · {PRESET_TABLES.length} Built-in Tables
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-50 leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.4rem)',
                  textWrap: 'balance',
                }}
              >
                Build, tune, and play custom pinball tables
              </h1>
              <p className="text-base text-slate-300 leading-relaxed max-w-[46ch]">
                Browse 14 playable arcade tables from fast orbital speedways to
                multiball vaults, or step into the workbench to shape curved
                rails, custom triggers, artwork decals, and sound effects.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('gallery')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Browse Game Gallery</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('editor')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-700/90 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-slate-300" />
                <span>Launch Table Editor</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-full min-h-[260px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-800 bg-[#10151F]">
              <img
                src={heroCabinetImg}
                alt="Custom brushed steel and walnut pinball machine cabinet in a design workshop"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0B0E14]/70 via-transparent to-transparent pointer-events-none"
              />
            </div>
          </div>
        </div>

        {/* Quantitative Studio Spec Strip */}
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 border-y border-slate-800/90 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90">
          <div className="py-5 pr-6">
            <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {PRESET_TABLES.length + savedCount}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Playable Gallery Tables
            </div>
          </div>
          <div className="py-5 lg:px-6">
            <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
              14×
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Physics Substeps per Frame
            </div>
          </div>
          <div className="py-5 pr-6 lg:px-6">
            <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
              10
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Mechanical Playfield Parts
            </div>
          </div>
          <div className="py-5 lg:pl-6">
            <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
              31
            </div>
            <div className="text-xs text-slate-400 mt-1">
              MCP Live Table Endpoints
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Playable Tables */}
      <section className="max-w-[1200px] mx-auto px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              Featured Arcade Tables
            </h2>
            <p className="text-sm text-slate-400 mt-1.5">
              Jump straight into a live game or open any layout in the editor to
              inspect its physics and triggers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className="text-sm font-medium text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            View all {PRESET_TABLES.length} tables →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredTables.map((tbl) => {
            const best = highScores[tbl.id] || 0;
            return (
              <article
                key={tbl.id}
                className="flex flex-col rounded-xl bg-[#10151F] border border-slate-800/90 overflow-hidden hover:border-slate-700 transition-colors"
              >
                <div className="aspect-[520/860] max-h-[270px] w-full bg-[#070A0F] overflow-hidden border-b border-slate-800/80">
                  <TableThumbnail table={tbl} />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                      <span>{tbl.category || 'Arcade'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tbl.difficulty || 'Medium'}</span>
                      {best > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-400">
                            Best {best.toLocaleString()}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-100">
                      {tbl.name}
                    </h3>
                    {tbl.tagline && (
                      <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                        {tbl.tagline}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onPlayTable(tbl)}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditTable(tbl)}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#151B27] hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Engineering & Craftsmanship Split */}
      <section className="max-w-[1200px] mx-auto px-6 py-12 lg:py-16 border-t border-slate-800/80">
        <div className="grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-800 bg-[#10151F]">
              <img
                src={mechanicsDetailImg}
                alt="Close-up of chrome pinball pop bumpers, brass posts, and steel ball on dark slate playfield"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center gap-8">
            <div>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50"
                style={{ textWrap: 'balance' }}
              >
                Precision mechanical playfield simulation
              </h2>
              <p className="text-sm text-slate-400 mt-2 max-w-[60ch]">
                Every table runs on the same real-time collision engine with full
                keyboard, touch, and camera tracking support.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  01. Sub-Stepped Ball Physics
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Swept flipper collision checks prevent ball tunneling at high
                  impact speeds while transferring realistic angular velocity.
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  02. Spline Rails & Spinning Saucers
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Shape smooth Catmull-Rom guide rails, set drop target re-arm
                  timers, and configure kickout saucers with rotating eject angles.
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  03. Logic Triggers & Sound Library
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Chain custom triggers to spawn multiballs, activate timed
                  score multipliers, display flash banners, and play custom WAV/MP3 FX.
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  04. Custom Decals & Grid Slicer
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Upload artwork, slice sprite sheets into 20 decals at once,
                  layer decals above or below components, and punch cutout windows.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Quiet Footer */}
      <footer className="border-t border-slate-800/80 bg-[#0E121A]">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="font-display text-sm font-bold text-slate-100">
              Pinball Foundry
            </span>
            <p className="text-xs text-slate-500">
              Browser-based pinball cabinet simulator & table workbench.
            </p>
          </div>
          <div className="flex items-center gap-6 text-xs font-medium text-slate-400">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="hover:text-slate-100 transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="hover:text-slate-100 transition-colors cursor-pointer"
            >
              Gallery
            </button>
            <button
              type="button"
              onClick={() => onNavigate('play')}
              className="hover:text-slate-100 transition-colors cursor-pointer"
            >
              Play
            </button>
            <button
              type="button"
              onClick={() => onNavigate('editor')}
              className="hover:text-slate-100 transition-colors cursor-pointer"
            >
              Editor
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
