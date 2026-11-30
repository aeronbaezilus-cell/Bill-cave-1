export type NavTab = 'queue' | 'tracks' | 'albums' | 'artists' | 'playlists' | 'features';

export type FeatureSection =
  | 'all'
  | 'visualizer'
  | 'background'
  | 'eq'
  | 'wallpaper'
  | 'sleep'
  | 'cloak';

export type RepeatMode = 'off' | 'all' | 'one';

export type VisualizerMode =
  | 'bars'
  | 'pulse'
  | 'mirror'
  | 'wave'
  | 'radial'
  | 'peaks'
  | 'dots'
  | 'off';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // seconds
  artwork: string;
  format: string;
  sourceType: 'local';
  audioUrl?: string;
  fingerprint?: string;
  isFavorite?: boolean;
  isCloaked?: boolean;
  hasOriginalArt?: boolean;
  addedAt: number;
}

export interface QueueSlot {
  id: string;
  name: string;
  trackIds: string[];
  currentIndex: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  seriesKey?: string;
  isAutoAudiobook?: boolean;
}

export interface WallpaperPreset {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  isCustom?: boolean;
}

export interface EqSettings {
  bands: [number, number, number, number, number]; // dB (-12 to +12)
  preset: string;
  caveReverb: boolean;
}

export interface WallpaperAppearance {
  selectedId: string;
  dimmer: number; // 0 to 85 (%)
  blur: number; // 0 to 20 (px)
  panelOpacity: number; // 30 to 90 (%)
}
