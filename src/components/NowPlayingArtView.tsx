import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  CloudRain,
  Disc3,
  EyeOff,
  FastForward,
  Heart,
  ImagePlus,
  Menu,
  MoreVertical,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  SlidersVertical,
} from 'lucide-react';
import { Track, VisualizerMode } from '../types/music';
import { formatDuration } from '../utils/audioEngine';
import { AudioVisualizer } from './AudioVisualizer';

interface NowPlayingArtViewProps {
  track: Track | null;
  isCurrentTrack: boolean;
  isPlaying: boolean;
  currentTime: number;
  savedPosition: number;
  visualizerMode: VisualizerMode;
  visualizerSensitivity: number;
  visualizerColor: string;
  visualizerDensity: number;
  visualizerGlow: boolean;
  onClose: () => void;
  onTogglePlay: () => void;
  onPlayTrack: (trackId: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleCloak: (trackId: string) => void;
  onResetPosition: (trackId: string) => void;
  onReplaceArtwork: (trackId: string, file: File) => void;
  onOpenEq: () => void;
  onOpenBackgroundSound: () => void;
  onOpenQueue: () => void;
}

export const NowPlayingArtView: React.FC<NowPlayingArtViewProps> = ({
  track,
  isCurrentTrack,
  isPlaying,
  currentTime,
  savedPosition,
  visualizerMode,
  visualizerSensitivity,
  visualizerColor,
  visualizerDensity,
  visualizerGlow,
  onClose,
  onTogglePlay,
  onPlayTrack,
  onPrev,
  onNext,
  onSeek,
  onToggleFavorite,
  onToggleCloak,
  onResetPosition,
  onReplaceArtwork,
  onOpenEq,
  onOpenBackgroundSound,
  onOpenQueue,
}) => {
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const wokeAtRef = useRef<number>(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [artFitMode, setArtFitMode] = useState<'cover' | 'contain'>('cover');

  const clearHideTimer = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  const scheduleAutoHide = (menuIsOpen: boolean) => {
    clearHideTimer();
    if (menuIsOpen) return;
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
      setMenuOpen(false);
    }, 5000);
  };

  const wakeControls = () => {
    setControlsVisible(true);
    scheduleAutoHide(menuOpen);
  };

  useEffect(() => {
    setImgFailed(false);
    setMenuOpen(false);
    if (track) {
      setControlsVisible(true);
      scheduleAutoHide(false);
    }
    return () => clearHideTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id, track?.artwork]);

  useEffect(() => {
    if (!track || !controlsVisible) {
      clearHideTimer();
      return;
    }
    scheduleAutoHide(menuOpen);
    return () => clearHideTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuOpen, controlsVisible, track?.id]);

  useEffect(() => {
    if (!track) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else {
        wakeControls();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, onClose, menuOpen]);

  if (!track) return null;

  const displayTime = isCurrentTrack ? currentTime : savedPosition;
  const duration = Math.max(1, track.duration || displayTime || 1);
  const progressPct = Math.min(100, Math.max(0, (displayTime / duration) * 100));
  const activePlaying = isCurrentTrack && isPlaying;

  const handlePrimaryPlay = () => {
    wakeControls();
    if (isCurrentTrack) {
      onTogglePlay();
    } else {
      onPlayTrack(track.id);
    }
  };

  const handleSkipBy = (delta: number) => {
    wakeControls();
    const target = Math.max(0, Math.min(duration, displayTime + delta));
    onSeek(target);
  };

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!controlsVisible) {
      // First touch/click on the screen only wakes the controls so hidden buttons aren't pressed by accident
      e.preventDefault();
      e.stopPropagation();
      wokeAtRef.current = Date.now();
      wakeControls();
      return;
    }
    scheduleAutoHide(menuOpen);
  };

  const handleContainerClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() - wokeAtRef.current < 350) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Now playing artwork for ${track.title}`}
      onPointerDownCapture={handleContainerPointerDown}
      onClickCapture={handleContainerClickCapture}
      className="fixed inset-0 z-50 bg-[#050608] text-zinc-100 flex items-center justify-center overflow-hidden select-none"
    >
      {/* 16:9 Full HD (1920x1080) PC Stage / Full-Screen Mobile Stage */}
      <div className="relative w-full h-full md:w-[min(100vw,calc(100vh*16/9),1920px)] md:h-[min(100vh,calc(100vw*9/16),1080px)] flex flex-col justify-between overflow-hidden bg-[#050608] md:shadow-2xl">
        {/* Hidden cover art replacement input */}
        <input
          ref={coverInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onReplaceArtwork(track.id, file);
            }
            e.target.value = '';
          }}
        />

        {/* Full-bleed 16:9 Edge-to-Edge Audiobook / Track Cover Artwork */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
          {!imgFailed ? (
            artFitMode === 'contain' ? (
              <>
                <img
                  src={track.artwork}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45"
                />
                <img
                  src={track.artwork}
                  alt={`${track.title} cover art`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="relative w-full h-full object-contain object-center"
                />
              </>
            ) : (
              <img
                src={track.artwork}
                alt={`${track.title} cover art`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-center"
              />
            )
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-[#0e1118] to-black flex items-center justify-center">
              <Disc3 className="w-24 h-24 text-amber-400/25" />
            </div>
          )}

          {/* Measured readability scrims: fade controls scrim after 10s, keep subtle bottom visualizer scrim when visualizer is active */}
          <div
            aria-hidden="true"
            className={`absolute inset-0 bg-gradient-to-b from-black/45 via-black/15 to-black/90 transition-opacity duration-300 ${
              controlsVisible ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-[#040507] via-black/65 to-transparent transition-opacity duration-300 ${
              controlsVisible ? 'opacity-100' : visualizerMode !== 'off' ? 'opacity-45' : 'opacity-0'
            }`}
          />
        </div>

        {/* Top Navigation Row: Collapse Chevron, Grab Handle, 16:9 Fit/Fill & Change Art */}
        <div
          className={`relative z-10 w-full max-w-2xl md:max-w-5xl xl:max-w-[1440px] mx-auto px-3 sm:px-6 pt-3 md:pt-5 flex items-center justify-between transition-opacity duration-300 ${
            controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to player"
            title="Minimize artwork"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-zinc-100/90 hover:text-white hover:bg-black/35 transition-colors"
          >
            <ChevronDown className="w-6 h-6" strokeWidth={2} />
          </button>

          <div aria-hidden="true" className="w-9 h-1 rounded-full bg-white/35" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setArtFitMode((prev) => (prev === 'cover' ? 'contain' : 'cover'))}
              aria-label={artFitMode === 'cover' ? 'Switch cover art to Fit' : 'Switch cover art to 16:9 Fill'}
              title={artFitMode === 'cover' ? '16:9 Fill (click for Fit)' : 'Fit (click for 16:9 Fill)'}
              className="min-w-[44px] min-h-[44px] px-2.5 flex items-center justify-center rounded-full text-[11px] font-medium text-zinc-200/85 hover:text-white hover:bg-black/35 transition-colors"
            >
              {artFitMode === 'cover' ? 'Fill' : 'Fit'}
            </button>

            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              aria-label="Change cover art"
              title="Change cover art"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-zinc-200/85 hover:text-amber-300 hover:bg-black/35 transition-colors"
            >
              <ImagePlus className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Lower Immersive Control Stage (controls fade after 10s; visualizer remains visible) */}
        <div className="relative z-10 w-full max-w-2xl md:max-w-5xl xl:max-w-[1440px] mx-auto px-5 sm:px-8 pb-5 sm:pb-8 flex flex-col gap-4">
          {/* Title, Subtitle & Favorite / More Actions */}
          <div
            className={`flex items-end justify-between gap-3 transition-opacity duration-300 ${
              controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <div className="min-w-0 flex-1">
              <h1
                style={{ color: 'var(--cave-accent-bright, #fcd34d)' }}
                className="font-display text-lg sm:text-2xl md:text-3xl font-medium tracking-wide truncate drop-shadow-sm"
              >
                {track.title}
              </h1>
              <p className="text-xs sm:text-sm text-zinc-300/85 truncate mt-0.5">
                {track.artist} · {track.album}
              </p>
            </div>

            <div className="flex items-center gap-0.5 shrink-0 relative">
              <button
                type="button"
                onClick={() => onToggleFavorite(track.id)}
                aria-label={track.isFavorite ? 'Remove from favorites' : 'Favorite track'}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full transition-colors ${
                  track.isFavorite
                    ? 'text-amber-400'
                    : 'text-zinc-200/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <Heart className={`w-5 h-5 ${track.isFavorite ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="More artwork options"
                aria-expanded={menuOpen}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-zinc-200/80 hover:text-white hover:bg-white/10 transition-colors"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 bottom-12 z-30 w-52 rounded-xl bg-zinc-950/95 border border-white/15 p-1.5 shadow-2xl backdrop-blur-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenBackgroundSound();
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-zinc-100 hover:bg-white/10 rounded-lg flex items-center gap-2"
                  >
                    <CloudRain className="w-3.5 h-3.5 text-amber-400" />
                    <span>Background Sound</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      coverInputRef.current?.click();
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-zinc-100 hover:bg-white/10 rounded-lg flex items-center gap-2"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-amber-400" />
                    <span>Set Custom Cover Art</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onResetPosition(track.id);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-zinc-100 hover:bg-white/10 rounded-lg flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                    <span>Restart from 0:00</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleCloak(track.id);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-zinc-100 hover:bg-white/10 rounded-lg flex items-center gap-2"
                  >
                    <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                    <span>{track.isCloaked ? 'Restore from Cloak' : 'Move to Cloak Access'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Always-visible Visualizer (glides cleanly to bottom edge when controls disappear) */}
          {visualizerMode !== 'off' && (
            <div className="pointer-events-none">
              <AudioVisualizer
                mode={visualizerMode}
                isPlaying={activePlaying}
                sensitivity={visualizerSensitivity}
                color={visualizerColor}
                barCount={visualizerDensity}
                glow={visualizerGlow}
                className="w-full h-14 md:h-20"
              />
            </div>
          )}

          {/* Auto-hiding Lower Controls (disappear after 5s untouched, reappear on touch) */}
          <div
            className={`flex flex-col gap-4 overflow-hidden transition-all duration-500 ease-out ${
              controlsVisible
                ? 'max-h-[340px] opacity-100 mt-0'
                : 'max-h-0 opacity-0 -mt-4 pointer-events-none'
            }`}
          >
            {/* Accent Scrubber Bar & Exact H:MM:SS Timestamps */}
            <div className="space-y-2">
              <div className="relative flex items-center h-5">
                <div className="w-full h-[3px] rounded-full bg-white/25 overflow-hidden pointer-events-none">
                  <div
                    className="h-full transition-[width] duration-150"
                    style={{
                      width: `${progressPct}%`,
                      backgroundColor: 'var(--cave-accent, #f59e0b)',
                    }}
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="absolute w-3.5 h-3.5 rounded-full pointer-events-none -translate-x-1/2"
                  style={{
                    left: `${progressPct}%`,
                    backgroundColor: 'var(--cave-accent, #f59e0b)',
                    boxShadow: '0 0 12px rgba(var(--cave-accent-rgb, 245, 158, 11), 0.75)',
                  }}
                />
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={1}
                  value={Math.min(displayTime, duration)}
                  onChange={(e) => {
                    onSeek(Number(e.target.value));
                  }}
                  aria-label="Seek audio position"
                  className="cave-slider absolute inset-0 w-full opacity-0 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-200/90">
                <span>{formatDuration(displayTime)}</span>
                <span>{formatDuration(track.duration)}</span>
              </div>
            </div>

            {/* Hero Outlined Transport Row */}
            <div className="flex items-center justify-center gap-4 sm:gap-9 py-1">
              <button
                type="button"
                onClick={() => handleSkipBy(-15)}
                aria-label="Rewind 15 seconds"
                title="Rewind 15s"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-zinc-300/75 hover:text-amber-300 hover:bg-white/10 font-mono-tabular text-xs transition-colors"
              >
                -15s
              </button>

              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous track"
                style={{ color: 'var(--cave-accent, #f59e0b)' }}
                className="min-w-[56px] min-h-[56px] flex items-center justify-center rounded-full hover:brightness-125 hover:bg-white/10 active:scale-95 transition-all"
              >
                <Rewind className="w-10 h-10" strokeWidth={1.6} />
              </button>

              <button
                type="button"
                onClick={handlePrimaryPlay}
                aria-label={activePlaying ? 'Pause' : 'Play'}
                style={{ color: 'var(--cave-accent, #f59e0b)' }}
                className="min-w-[64px] min-h-[64px] flex items-center justify-center rounded-full hover:brightness-125 hover:bg-white/10 active:scale-95 transition-all"
              >
                {activePlaying ? (
                  <Pause className="w-11 h-11" strokeWidth={1.7} />
                ) : (
                  <Play className="w-11 h-11 ml-1" strokeWidth={1.7} />
                )}
              </button>

              <button
                type="button"
                onClick={onNext}
                aria-label="Next track"
                style={{ color: 'var(--cave-accent, #f59e0b)' }}
                className="min-w-[56px] min-h-[56px] flex items-center justify-center rounded-full hover:brightness-125 hover:bg-white/10 active:scale-95 transition-all"
              >
                <FastForward className="w-10 h-10" strokeWidth={1.6} />
              </button>

              <button
                type="button"
                onClick={() => handleSkipBy(15)}
                aria-label="Forward 15 seconds"
                title="Forward 15s"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-zinc-300/75 hover:text-amber-300 hover:bg-white/10 font-mono-tabular text-xs transition-colors"
              >
                +15s
              </button>
            </div>

            {/* Bottom Utility Bar: Cave EQ · Change Cover Art · Queue */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={onOpenEq}
                aria-label="Open Cave Equalizer"
                title="Cave EQ"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-zinc-200/85 hover:text-amber-300 hover:bg-white/10 transition-colors"
              >
                <SlidersVertical className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="h-9 px-5 rounded border border-emerald-400/35 bg-black/50 hover:bg-black/75 hover:border-amber-400/60 text-[11px] font-medium tracking-widest text-zinc-100 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-3.5 h-3.5 text-zinc-200" />
                <span>COVER ART</span>
              </button>

              <button
                type="button"
                onClick={onOpenQueue}
                aria-label="Open Queue"
                title="Queue"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-zinc-200/85 hover:text-amber-300 hover:bg-white/10 transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
