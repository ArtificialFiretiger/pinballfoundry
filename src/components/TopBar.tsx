import React from 'react';

export type AppPage = 'landing' | 'gallery' | 'play' | 'editor';

interface TopBarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onPrimaryAction: () => void;
}

const NAV_ITEMS: Array<{ id: AppPage; label: string }> = [
  { id: 'landing', label: 'Home' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'play', label: 'Play' },
  { id: 'editor', label: 'Editor' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activePage,
  onNavigate,
  onPrimaryAction,
}) => {
  const primaryLabel =
    activePage === 'editor'
      ? 'Play Table'
      : activePage === 'play'
      ? 'Edit Table'
      : 'Open Editor';

  const isSecondaryStyle = activePage === 'play';

  return (
    <header className="border-b border-slate-800/90 bg-[#0E121A] shrink-0">
      <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Title (single text element) */}
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 cursor-pointer hover:text-amber-400 transition-colors"
        >
          Pinball Foundry
        </button>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                  isActive
                    ? 'text-amber-400 border-amber-400'
                    : 'text-slate-400 border-transparent hover:text-slate-100 hover:border-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isSecondaryStyle
                ? 'bg-slate-800 text-slate-100 border border-slate-700 hover:bg-slate-700'
                : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            }`}
          >
            {primaryLabel}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-around border-t border-slate-800/70 px-2 py-1.5"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'text-amber-400 border-amber-400'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
