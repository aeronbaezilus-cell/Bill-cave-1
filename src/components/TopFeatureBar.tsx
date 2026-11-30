import React from 'react';
import { Settings } from 'lucide-react';

interface TopFeatureBarProps {
  isFeaturesOpen: boolean;
  hasActiveFeatureHighlight: boolean;
  onToggleFeaturesWindow: () => void;
  panelOpacity: number;
}

export const TopFeatureBar: React.FC<TopFeatureBarProps> = ({
  isFeaturesOpen,
  hasActiveFeatureHighlight,
  onToggleFeaturesWindow,
  panelOpacity,
}) => {
  const headerBg = `rgba(10, 12, 17, ${Math.min(0.68, panelOpacity / 100)})`;

  return (
    <header
      style={{ backgroundColor: headerBg }}
      className="relative z-[45] flex items-center justify-between gap-3 px-4 md:px-5 h-11 border-b border-white/[0.07] backdrop-blur-md transition-colors duration-200"
    >
      {/* Left: Brand Name Only */}
      <span className="font-display text-sm font-semibold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
        Bill&apos;s Cave
      </span>

      {/* Right: Settings Icon (opens all features inside the main window) */}
      <div className="relative flex items-center shrink-0">
        <button
          type="button"
          onClick={onToggleFeaturesWindow}
          aria-label={isFeaturesOpen ? 'Close Features window' : 'Open Features window'}
          aria-expanded={isFeaturesOpen}
          title="Features & Settings"
          className={`relative w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${
            isFeaturesOpen
              ? 'text-amber-400 bg-amber-400/15'
              : hasActiveFeatureHighlight
                ? 'text-amber-300 hover:text-amber-200 hover:bg-white/[0.08]'
                : 'text-zinc-200 hover:text-amber-300 hover:bg-white/[0.08]'
          }`}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
