import React from 'react';
import { NavTab } from '../types/music';

interface MusicoletNavTabsProps {
  activeTab: NavTab;
  isOpen: boolean;
  onSelectTab: (tab: NavTab) => void;
  onToggleOpen: () => void;
  panelOpacity: number;
}

const TABS: { id: NavTab; label: string }[] = [
  { id: 'queue', label: 'Queue' },
  { id: 'tracks', label: 'Tracks' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'features', label: 'Features' },
];

export const MusicoletNavTabs: React.FC<MusicoletNavTabsProps> = ({
  activeTab,
  isOpen,
  onSelectTab,
  onToggleOpen,
  panelOpacity,
}) => {
  const barBg = `rgba(10, 12, 17, ${Math.min(0.56, Math.max(0.24, (panelOpacity - 8) / 100))})`;

  return (
    <nav
      aria-label="Library windows"
      style={{ backgroundColor: barBg }}
      className="relative z-[42] border-b border-white/[0.06] backdrop-blur-md px-3.5 md:px-5 flex items-center justify-center sm:justify-start"
    >
      <div
        role="tablist"
        aria-label="Library navigation"
        className="flex items-center justify-between sm:justify-start w-full sm:w-auto gap-3 sm:gap-6 overflow-x-auto no-scrollbar"
      >
        {TABS.map((tab) => {
          const isActive = isOpen && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => {
                if (isOpen && activeTab === tab.id) {
                  onToggleOpen();
                } else {
                  onSelectTab(tab.id);
                  if (!isOpen) onToggleOpen();
                }
              }}
              className={`relative h-9 py-1.5 text-xs font-medium tracking-wide transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:text-amber-300 ${
                isActive ? 'text-amber-400' : 'text-zinc-300/85 hover:text-zinc-100'
              }`}
            >
              {tab.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-amber-400 rounded-t-full"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
