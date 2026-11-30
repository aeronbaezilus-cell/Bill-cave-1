import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Disc,
  EyeOff,
  Heart,
  ListOrdered,
  ListPlus,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { NavTab, Playlist, QueueSlot, Track } from '../types/music';
import { formatDuration } from '../utils/audioEngine';
import { formatPlaylistTotalHours } from '../utils/audiobookPlaylist';
import { getSavedTrackPosition } from '../utils/playbackStorage';

interface LibraryViewsProps {
  activeTab: NavTab;
  tracks: Track[];
  queues: QueueSlot[];
  activeQueueId: string;
  currentTrackId: string | null;
  currentTime: number;
  isPlaying: boolean;
  playlists: Playlist[];
  searchQuery: string;
  savedPositions: Record<string, number>;
  onSelectQueue: (queueId: string) => void;
  onPlayTrackFromQueue: (index: number) => void;
  onPlayTrackDirect: (trackId: string) => void;
  onResetTrackPosition: (trackId: string) => void;
  onAddToQueue: (trackId: string) => void;
  onRemoveFromQueue: (index: number) => void;
  onMoveQueueItem: (index: number, direction: -1 | 1) => void;
  onShuffleQueue: () => void;
  onClearQueue: () => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleCloak: (trackId: string) => void;
  onInspectArtwork: (track: Track) => void;
  onCreatePlaylist: (name: string, initialTrackIds?: string[]) => string;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onAddManyToPlaylist: (playlistId: string, trackIds: string[]) => void;
  onRemoveFromPlaylist: (playlistId: string, trackId: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onSortPlaylistNumerically: (playlistId: string) => void;
  onImportToPlaylist: (playlistId: string) => void;
  onPlayTrackList: (trackIds: string[]) => void;
  onDeleteTracks: (trackIds: string[]) => void;
  onTriggerAddAudio: () => void;
}

type SortKey = 'default' | 'title' | 'artist' | 'duration';

export const LibraryViews: React.FC<LibraryViewsProps> = ({
  activeTab,
  tracks,
  queues,
  activeQueueId,
  currentTrackId,
  currentTime,
  isPlaying,
  playlists,
  searchQuery,
  savedPositions,
  onSelectQueue,
  onPlayTrackFromQueue,
  onPlayTrackDirect,
  onResetTrackPosition,
  onAddToQueue,
  onRemoveFromQueue,
  onMoveQueueItem,
  onShuffleQueue,
  onClearQueue,
  onToggleFavorite,
  onToggleCloak,
  onInspectArtwork,
  onCreatePlaylist,
  onAddToPlaylist,
  onAddManyToPlaylist,
  onRemoveFromPlaylist,
  onDeletePlaylist,
  onSortPlaylistNumerically,
  onImportToPlaylist,
  onPlayTrackList,
  onDeleteTracks,
  onTriggerAddAudio,
}) => {
  const [sortBy, setSortBy] = useState<SortKey>('default');
  const [expandedAlbum, setExpandedAlbum] = useState<string | null>(null);
  const [expandedArtist, setExpandedArtist] = useState<string | null>(null);
  const [expandedPlaylist, setExpandedPlaylist] = useState<string | null>('favorites');
  const [addingToPlaylistId, setAddingToPlaylistId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [pickerFilter, setPickerFilter] = useState('');
  const [playlistPickerTarget, setPlaylistPickerTarget] = useState<{
    label: string;
    trackIds: string[];
  } | null>(null);
  const [inlineNewPlaylistName, setInlineNewPlaylistName] = useState('');

  const trackMap = useMemo(() => {
    const map = new Map<string, Track>();
    tracks.forEach((t) => map.set(t.id, t));
    return map;
  }, [tracks]);

  const activeQueue = useMemo(
    () => queues.find((q) => q.id === activeQueueId) ?? queues[0],
    [queues, activeQueueId]
  );

  const query = searchQuery.trim().toLowerCase();

  const filteredTracks = useMemo(() => {
    const base = query
      ? tracks.filter(
          (t) =>
            t.title.toLowerCase().includes(query) ||
            t.artist.toLowerCase().includes(query) ||
            t.album.toLowerCase().includes(query)
        )
      : tracks;

    const copy = [...base];
    if (sortBy === 'title') copy.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortBy === 'artist') copy.sort((a, b) => a.artist.localeCompare(b.artist));
    else if (sortBy === 'duration') copy.sort((a, b) => a.duration - b.duration);
    return copy;
  }, [tracks, query, sortBy]);

  const albums = useMemo(() => {
    const grouped = new Map<string, { name: string; artist: string; artwork: string; tracks: Track[] }>();
    filteredTracks.forEach((t) => {
      const existing = grouped.get(t.album);
      if (existing) {
        existing.tracks.push(t);
      } else {
        grouped.set(t.album, {
          name: t.album,
          artist: t.artist,
          artwork: t.artwork,
          tracks: [t],
        });
      }
    });
    return Array.from(grouped.values());
  }, [filteredTracks]);

  const artists = useMemo(() => {
    const grouped = new Map<string, { name: string; artwork: string; tracks: Track[]; albums: Set<string> }>();
    filteredTracks.forEach((t) => {
      const existing = grouped.get(t.artist);
      if (existing) {
        existing.tracks.push(t);
        existing.albums.add(t.album);
      } else {
        grouped.set(t.artist, {
          name: t.artist,
          artwork: t.artwork,
          tracks: [t],
          albums: new Set([t.album]),
        });
      }
    });
    return Array.from(grouped.values());
  }, [filteredTracks]);

  const favoriteTracks = useMemo(
    () => filteredTracks.filter((t) => t.isFavorite),
    [filteredTracks]
  );

  const renderTrackRow = (
    track: Track,
    options: {
      indexLabel?: number;
      isActiveRow?: boolean;
      onPlay: () => void;
      queueIndex?: number;
      queueTotal?: number;
      playlistId?: string;
    }
  ) => {
    const isCurrent = options.isActiveRow ?? track.id === currentTrackId;
    const savedSec =
      track.id === currentTrackId
        ? currentTime
        : getSavedTrackPosition(savedPositions, track);
    const hasResume = Math.floor(savedSec) > 0;

    return (
      <div
        key={`${track.id}-${options.queueIndex ?? 'lib'}`}
        className={`group relative flex items-center justify-between gap-2 px-2 py-1 rounded-lg transition-colors ${
          isCurrent
            ? 'bg-amber-400/[0.12] text-zinc-100'
            : 'hover:bg-white/[0.06] text-zinc-200'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {options.indexLabel !== undefined && (
            <span
              className={`font-mono-tabular text-[11px] w-4 text-right shrink-0 ${
                isCurrent ? 'text-amber-400 font-semibold' : 'text-zinc-500'
              }`}
            >
              {options.indexLabel + 1}
            </span>
          )}

          {/* Clickable 30px thumbnail to inspect original audiobook/album art */}
          <button
            type="button"
            onClick={() => onInspectArtwork(track)}
            title="View original cover art"
            aria-label={`View original cover art for ${track.title}`}
            className="relative w-7.5 h-7.5 rounded overflow-hidden bg-zinc-900 border border-white/10 hover:border-amber-400/70 shrink-0 transition-colors"
          >
            <img
              src={track.artwork}
              alt={`${track.album} art`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            {isCurrent && (
              <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                <span className="text-[9px] font-semibold text-amber-400">
                  {isPlaying ? '▶' : '❚❚'}
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={options.onPlay}
            className="min-w-0 flex-1 text-left focus-visible:outline-none"
          >
            <p
              className={`text-xs font-medium truncate leading-tight ${
                isCurrent ? 'text-amber-300' : 'text-zinc-100'
              }`}
            >
              {track.title}
            </p>
            <p className="text-[11px] text-zinc-400 truncate leading-tight mt-0.5">
              {track.artist} · {track.album}
            </p>
          </button>
        </div>

        {/* Right: Tabular Timestamp / Duration & Compact Actions */}
        <div className="flex items-center gap-0.5 shrink-0">
          {hasResume ? (
            <div className="flex items-center gap-1 mr-1">
              <span
                className="font-mono-tabular text-[10px] text-amber-300 bg-amber-400/10 border border-amber-400/20 rounded px-1.5 py-0.5 whitespace-nowrap"
                title={`Saved position: ${formatDuration(savedSec)} of ${formatDuration(track.duration)}`}
              >
                {formatDuration(savedSec)}
                <span className="hidden sm:inline text-zinc-400"> / {formatDuration(track.duration)}</span>
              </span>
              <button
                type="button"
                onClick={() => onResetTrackPosition(track.id)}
                title="Reset saved position to 0:00"
                aria-label={`Reset position for ${track.title}`}
                className="w-6 h-6 hidden sm:flex items-center justify-center rounded-md text-zinc-400 hover:text-amber-300 hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <span className="font-mono-tabular text-[11px] text-zinc-400 mr-1.5 hidden sm:inline whitespace-nowrap">
              {formatDuration(track.duration)}
            </span>
          )}

          <button
            type="button"
            onClick={() => onToggleFavorite(track.id)}
            aria-label={track.isFavorite ? 'Remove favorite' : 'Favorite track'}
            className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
              track.isFavorite
                ? 'text-amber-400'
                : 'text-zinc-500 hover:text-zinc-200 opacity-60 group-hover:opacity-100'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${track.isFavorite ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onToggleCloak(track.id)}
            title={track.isCloaked ? 'Uncloak song' : 'Move to Cloak Access'}
            aria-label={track.isCloaked ? 'Uncloak song' : 'Move to Cloak Access'}
            className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
              track.isCloaked
                ? 'text-amber-400 bg-amber-400/10'
                : 'text-zinc-500 hover:text-amber-300 opacity-60 group-hover:opacity-100'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>

          {options.queueIndex !== undefined ? (
            <>
              <button
                type="button"
                onClick={() => onMoveQueueItem(options.queueIndex!, -1)}
                disabled={options.queueIndex === 0}
                aria-label="Move up"
                className="w-7 h-7 hidden sm:flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/10 disabled:opacity-25 transition-colors"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onMoveQueueItem(options.queueIndex!, 1)}
                disabled={options.queueIndex === (options.queueTotal ?? 1) - 1}
                aria-label="Move down"
                className="w-7 h-7 hidden sm:flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/10 disabled:opacity-25 transition-colors"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onRemoveFromQueue(options.queueIndex!)}
                aria-label="Remove from queue"
                className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-rose-400 hover:bg-white/10 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onAddToQueue(track.id)}
                title="Add to active queue"
                aria-label="Add to active queue"
                className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-amber-300 hover:bg-white/10 transition-colors"
              >
                <ListPlus className="w-3.5 h-3.5" />
              </button>

              {options.playlistId ? (
                <button
                  type="button"
                  onClick={() => onRemoveFromPlaylist(options.playlistId!, track.id)}
                  title="Remove from playlist"
                  aria-label="Remove from playlist"
                  className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-rose-400 hover:bg-white/10 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setPlaylistPickerTarget({
                        label: track.title,
                        trackIds: [track.id],
                      })
                    }
                    title="Add to playlist"
                    aria-label="Add to playlist"
                    className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-amber-300 hover:bg-white/10 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTracks([track.id])}
                    title={`Delete ${track.title}`}
                    aria-label={`Delete ${track.title}`}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-500 hover:text-rose-400 hover:bg-white/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex flex-col h-full min-h-0 overflow-hidden">
      {/* QUEUE TAB */}
      {activeTab === 'queue' && activeQueue && (
        <>
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-white/[0.06]">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {queues.map((q) => {
                const isSelected = q.id === activeQueue.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onSelectQueue(q.id)}
                    className={`h-6 px-2 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06] border border-transparent'
                    }`}
                  >
                    {q.name} · {q.trackIds.filter((id) => trackMap.has(id)).length}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onShuffleQueue}
                disabled={activeQueue.trackIds.length < 2}
                className="h-6 px-2 rounded-md text-[11px] font-medium text-zinc-300 hover:text-zinc-100 hover:bg-white/[0.08] disabled:opacity-40 flex items-center gap-1 transition-colors"
              >
                <Shuffle className="w-3 h-3" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={onClearQueue}
                disabled={activeQueue.trackIds.length === 0}
                className="h-6 px-2 rounded-md text-[11px] font-medium text-zinc-400 hover:text-rose-300 hover:bg-white/[0.08] disabled:opacity-40 transition-colors"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto cave-scroll p-1.5 space-y-0.5">
            {activeQueue.trackIds.filter((id) => trackMap.has(id)).length === 0 ? (
              <div className="py-8 px-4 text-center flex flex-col items-center">
                <p className="text-xs font-medium text-zinc-200">
                  {tracks.length === 0 ? 'No audio or audiobooks imported yet' : 'Queue empty'}
                </p>
                <p className="text-[11px] text-zinc-400 mt-1 max-w-xs">
                  {tracks.length === 0
                    ? 'Import MP3, M4B, M4A, FLAC, OGG, or WAV files. Exact playback positions are remembered automatically.'
                    : 'Add tracks from Tracks or Albums.'}
                </p>
                {tracks.length === 0 && (
                  <button
                    type="button"
                    onClick={onTriggerAddAudio}
                    className="mt-3 h-7 px-3 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Audio</span>
                  </button>
                )}
              </div>
            ) : (
              activeQueue.trackIds
                .map((id, idx) => ({ track: trackMap.get(id), idx }))
                .filter(
                  (item): item is { track: Track; idx: number } =>
                    Boolean(item.track) &&
                    (!query ||
                      item.track!.title.toLowerCase().includes(query) ||
                      item.track!.artist.toLowerCase().includes(query) ||
                      item.track!.album.toLowerCase().includes(query))
                )
                .map(({ track, idx }) =>
                  renderTrackRow(track, {
                    indexLabel: idx,
                    isActiveRow: idx === activeQueue.currentIndex && track.id === currentTrackId,
                    onPlay: () => onPlayTrackFromQueue(idx),
                    queueIndex: idx,
                    queueTotal: activeQueue.trackIds.length,
                  })
                )
            )}
          </div>
        </>
      )}

      {/* TRACKS TAB */}
      {activeTab === 'tracks' && (
        <>
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-white/[0.06]">
            <p className="text-[11px] text-zinc-400 font-mono-tabular">
              {filteredTracks.length} {filteredTracks.length === 1 ? 'track' : 'tracks'}
            </p>
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Sort tracks"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="h-6 px-2 rounded-md bg-white/[0.06] border border-white/10 text-[11px] text-zinc-200 focus:outline-none focus:border-amber-400"
              >
                <option value="default" className="bg-zinc-900">Default</option>
                <option value="title" className="bg-zinc-900">Title</option>
                <option value="artist" className="bg-zinc-900">Artist</option>
                <option value="duration" className="bg-zinc-900">Duration</option>
              </select>
              <button
                type="button"
                onClick={() => onPlayTrackList(filteredTracks.map((t) => t.id))}
                disabled={filteredTracks.length === 0}
                className="h-6 px-2.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 text-[11px] font-medium text-zinc-100 flex items-center gap-1 transition-colors"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Play All</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto cave-scroll p-1.5 space-y-0.5">
            {filteredTracks.length === 0 ? (
              <div className="py-8 px-4 text-center flex flex-col items-center">
                <p className="text-xs text-zinc-300">
                  {query ? `No tracks match "${searchQuery}".` : 'Your library is empty.'}
                </p>
                {!query && (
                  <button
                    type="button"
                    onClick={onTriggerAddAudio}
                    className="mt-3 h-7 px-3 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Audio</span>
                  </button>
                )}
              </div>
            ) : (
              filteredTracks.map((track, idx) =>
                renderTrackRow(track, {
                  indexLabel: idx,
                  onPlay: () => onPlayTrackDirect(track.id),
                })
              )
            )}
          </div>
        </>
      )}

      {/* ALBUMS TAB */}
      {activeTab === 'albums' && (
        <div className="flex-1 overflow-y-auto cave-scroll p-2 space-y-1.5">
          {albums.length === 0 ? (
            <div className="py-8 px-4 text-center flex flex-col items-center">
              <p className="text-xs text-zinc-300">
                {query ? `No albums match "${searchQuery}".` : 'No albums yet.'}
              </p>
              {!query && (
                <button
                  type="button"
                  onClick={onTriggerAddAudio}
                  className="mt-3 h-7 px-3 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Audio</span>
                </button>
              )}
            </div>
          ) : (
            albums.map((album) => {
            const isOpen = expandedAlbum === album.name;
            const totalDuration = album.tracks.reduce((acc, t) => acc + t.duration, 0);
            return (
              <div
                key={album.name}
                className="rounded-xl border border-white/[0.07] bg-white/[0.03] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2.5 px-2.5 py-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (album.tracks[0]) onInspectArtwork(album.tracks[0]);
                    }}
                    title="View original album cover art"
                    className="w-9 h-9 rounded-md overflow-hidden bg-zinc-900 border border-white/10 hover:border-amber-400/70 shrink-0 transition-colors"
                  >
                    <img
                      src={album.artwork}
                      alt={`${album.name} cover`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedAlbum(isOpen ? null : album.name)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-zinc-100 truncate flex items-center gap-1">
                        <Disc className="w-3 h-3 text-amber-400/80 shrink-0" />
                        <span className="truncate">{album.name}</span>
                      </p>
                      <p className="text-[11px] text-zinc-400 truncate font-mono-tabular">
                        {album.artist} · {album.tracks.length} tracks · {formatDuration(totalDuration)}
                      </p>
                    </div>
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    )}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setPlaylistPickerTarget({
                          label: album.name,
                          trackIds: album.tracks.map((t) => t.id),
                        })
                      }
                      title="Add album / audiobook to playlist"
                      aria-label={`Add ${album.name} to playlist`}
                      className="h-7 px-2 rounded-md bg-white/[0.06] hover:bg-white/[0.14] text-[11px] font-medium text-zinc-200 flex items-center gap-1 transition-colors"
                    >
                      <Plus className="w-3 h-3 text-amber-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlayTrackList(album.tracks.map((t) => t.id))}
                      className="h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-amber-400 hover:text-zinc-950 text-[11px] font-medium text-zinc-200 flex items-center gap-1 transition-colors shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Play</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTracks(album.tracks.map((t) => t.id))}
                      title={`Delete ${album.name}`}
                      aria-label={`Delete album ${album.name}`}
                      className="w-7 h-7 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-white/[0.08] flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-white/[0.06] px-1.5 py-1 space-y-0.5">
                    {album.tracks.map((track, idx) =>
                      renderTrackRow(track, {
                        indexLabel: idx,
                        onPlay: () => onPlayTrackDirect(track.id),
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })
          )}
        </div>
      )}

      {/* ARTISTS TAB */}
      {activeTab === 'artists' && (
        <div className="flex-1 overflow-y-auto cave-scroll p-2 space-y-1.5">
          {artists.length === 0 ? (
            <div className="py-8 px-4 text-center flex flex-col items-center">
              <p className="text-xs text-zinc-300">
                {query ? `No artists match "${searchQuery}".` : 'No artists yet.'}
              </p>
              {!query && (
                <button
                  type="button"
                  onClick={onTriggerAddAudio}
                  className="mt-3 h-7 px-3 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Audio</span>
                </button>
              )}
            </div>
          ) : (
            artists.map((artist) => {
            const isOpen = expandedArtist === artist.name;
            return (
              <div
                key={artist.name}
                className="rounded-xl border border-white/[0.07] bg-white/[0.03] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2.5 px-2.5 py-1.5">
                  <button
                    type="button"
                    onClick={() => setExpandedArtist(isOpen ? null : artist.name)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                  >
                    <div className="w-8 h-8 rounded-full bg-white/[0.07] border border-white/10 flex items-center justify-center shrink-0 text-amber-300">
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-zinc-100 truncate">{artist.name}</p>
                      <p className="text-[11px] text-zinc-400 truncate font-mono-tabular">
                        {artist.albums.size} {artist.albums.size === 1 ? 'album' : 'albums'} ·{' '}
                        {artist.tracks.length} {artist.tracks.length === 1 ? 'track' : 'tracks'}
                      </p>
                    </div>
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    )}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlayTrackList(artist.tracks.map((t) => t.id))}
                      className="h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-amber-400 hover:text-zinc-950 text-[11px] font-medium text-zinc-200 flex items-center gap-1 transition-colors shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Play</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTracks(artist.tracks.map((t) => t.id))}
                      title={`Delete all tracks by ${artist.name}`}
                      aria-label={`Delete all tracks by ${artist.name}`}
                      className="w-7 h-7 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-white/[0.08] flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-white/[0.06] px-1.5 py-1 space-y-0.5">
                    {artist.tracks.map((track, idx) =>
                      renderTrackRow(track, {
                        indexLabel: idx,
                        onPlay: () => onPlayTrackDirect(track.id),
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })
          )}
        </div>
      )}

      {/* PLAYLISTS TAB */}
      {activeTab === 'playlists' && (
        <div className="flex-1 overflow-y-auto cave-scroll p-2 space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newPlaylistName.trim()) return;
              const newId = onCreatePlaylist(newPlaylistName.trim());
              setNewPlaylistName('');
              setPickerFilter('');
              setExpandedPlaylist(newId);
              setAddingToPlaylistId(newId);
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Create playlist (e.g. Fantasy Audiobooks)..."
              aria-label="New playlist name"
              className="flex-1 h-8 px-2.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={!newPlaylistName.trim()}
              className="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 disabled:opacity-40 text-[11px] font-semibold transition-colors shrink-0"
            >
              Create
            </button>
          </form>

          {/* Favorites */}
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] overflow-hidden">
            <div className="flex items-center justify-between gap-2.5 px-2.5 py-1.5">
              <button
                type="button"
                onClick={() =>
                  setExpandedPlaylist(expandedPlaylist === 'favorites' ? null : 'favorites')
                }
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
              >
                <div className="w-8 h-8 rounded-md bg-amber-400/15 border border-amber-400/25 flex items-center justify-center shrink-0 text-amber-400">
                  <Heart className="w-3.5 h-3.5 fill-current" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-zinc-100">Favorites</p>
                  <p className="text-[11px] text-zinc-400 font-mono-tabular">
                    {favoriteTracks.length} {favoriteTracks.length === 1 ? 'track' : 'tracks'}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onPlayTrackList(favoriteTracks.map((t) => t.id))}
                disabled={favoriteTracks.length === 0}
                className="h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-amber-400 hover:text-zinc-950 disabled:opacity-40 text-[11px] font-medium text-zinc-200 flex items-center gap-1 transition-colors shrink-0"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Play</span>
              </button>
            </div>
            {expandedPlaylist === 'favorites' && (
              <div className="border-t border-white/[0.06] px-1.5 py-1 space-y-0.5">
                {favoriteTracks.length === 0 ? (
                  <p className="px-2 py-2 text-[11px] text-zinc-500">
                    Tap the heart on any track to add it here.
                  </p>
                ) : (
                  favoriteTracks.map((track, idx) =>
                    renderTrackRow(track, {
                      indexLabel: idx,
                      onPlay: () => onPlayTrackDirect(track.id),
                    })
                  )
                )}
              </div>
            )}
          </div>

          {/* Custom & Auto-Grouped Audiobook Playlists */}
          {playlists.map((pl) => {
            const plTracks = pl.trackIds
              .map((id) => trackMap.get(id))
              .filter((t): t is Track => Boolean(t));
            const totalSeconds = plTracks.reduce((acc, t) => acc + (t.duration || 0), 0);
            const artTrack = plTracks.find((t) => t.hasOriginalArt) ?? plTracks[0] ?? null;
            const unitLabel = pl.isAutoAudiobook
              ? plTracks.length === 1
                ? 'part'
                : 'parts'
              : plTracks.length === 1
                ? 'track'
                : 'tracks';
            const isOpen = expandedPlaylist === pl.id;
            const isAdding = addingToPlaylistId === pl.id;
            const plTrackSet = new Set(pl.trackIds);
            const pickerQ = pickerFilter.trim().toLowerCase();
            const pickableTracks = pickerQ
              ? tracks.filter(
                  (t) =>
                    t.title.toLowerCase().includes(pickerQ) ||
                    t.album.toLowerCase().includes(pickerQ) ||
                    t.artist.toLowerCase().includes(pickerQ)
                )
              : tracks;

            return (
              <div
                key={pl.id}
                className="rounded-xl border border-white/[0.07] bg-white/[0.03] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {artTrack ? (
                      <button
                        type="button"
                        onClick={() => onInspectArtwork(artTrack)}
                        title={`View cover art for ${pl.name}`}
                        aria-label={`View cover art for ${pl.name}`}
                        className="w-11 h-11 rounded-md overflow-hidden bg-zinc-900 border border-white/10 hover:border-amber-400 shrink-0 transition-colors"
                      >
                        <img
                          src={artTrack.artwork}
                          alt={pl.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ) : (
                      <div className="w-11 h-11 rounded-md overflow-hidden bg-zinc-900 border border-white/10 shrink-0 flex items-center justify-center text-[10px] text-zinc-500">
                        PL
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedPlaylist(isOpen ? null : pl.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="text-xs font-semibold text-zinc-100 truncate">{pl.name}</p>
                      <p className="text-[11px] text-zinc-400 truncate font-mono-tabular">
                        {plTracks.length} {unitLabel} · {formatPlaylistTotalHours(totalSeconds)}
                      </p>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedPlaylist(pl.id);
                        setPickerFilter('');
                        setAddingToPlaylistId(isAdding ? null : pl.id);
                      }}
                      title="Add audiobooks or tracks to this playlist"
                      aria-label={`Add audiobooks to ${pl.name}`}
                      className={`h-7 px-2 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors ${
                        isAdding
                          ? 'bg-amber-400 text-zinc-950 font-semibold'
                          : 'bg-white/[0.07] hover:bg-white/[0.15] text-zinc-200'
                      }`}
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlayTrackList(plTracks.map((t) => t.id))}
                      disabled={plTracks.length === 0}
                      className="h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-amber-400 hover:text-zinc-950 disabled:opacity-40 text-[11px] font-medium text-zinc-200 flex items-center gap-1 transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Play</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlaylist(pl.id)}
                      title={`Delete ${pl.name}`}
                      aria-label={`Delete playlist ${pl.name}`}
                      className="w-7 h-7 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-white/[0.08] flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-white/[0.06] px-2 py-1.5 space-y-1.5">
                    {/* Playlist Quick Action Strip */}
                    <div className="flex flex-wrap items-center gap-1.5 px-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPickerFilter('');
                          setAddingToPlaylistId(isAdding ? null : pl.id);
                        }}
                        className={`h-7 px-2.5 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors ${
                          isAdding
                            ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                            : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200'
                        }`}
                      >
                        <Plus className="w-3 h-3" />
                        <span>{isAdding ? 'Done Adding' : 'Add Audiobooks'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onImportToPlaylist(pl.id)}
                        className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-zinc-200 flex items-center gap-1 transition-colors"
                      >
                        <Upload className="w-3 h-3 text-amber-400" />
                        <span>Upload Into Playlist</span>
                      </button>

                      {plTracks.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => onSortPlaylistNumerically(pl.id)}
                          title="Sort audiobooks in numerical order (1, 2, 3...)"
                          className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-zinc-200 flex items-center gap-1 transition-colors"
                        >
                          <ListOrdered className="w-3 h-3 text-amber-400" />
                          <span>Sort 1→N</span>
                        </button>
                      )}
                    </div>

                    {/* Inline Audiobook / Track Picker */}
                    {isAdding && (
                      <div className="rounded-lg bg-black/35 border border-white/[0.08] p-2 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-amber-300">
                            Tap audiobooks or songs to add:
                          </span>
                          {pickableTracks.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onAddManyToPlaylist(
                                  pl.id,
                                  pickableTracks.map((t) => t.id)
                                )
                              }
                              className="text-[10px] font-medium text-zinc-300 hover:text-amber-300"
                            >
                              Add All ({pickableTracks.length})
                            </button>
                          )}
                        </div>

                        {tracks.length > 4 && (
                          <input
                            type="text"
                            value={pickerFilter}
                            onChange={(e) => setPickerFilter(e.target.value)}
                            placeholder="Filter audiobooks to add..."
                            aria-label="Filter audiobooks to add"
                            className="w-full h-7 px-2.5 rounded-md bg-white/[0.05] border border-white/10 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                          />
                        )}

                        {pickableTracks.length === 0 ? (
                          <div className="py-3 text-center space-y-1.5">
                            <p className="text-[11px] text-zinc-400">
                              No audiobooks or tracks in your library yet.
                            </p>
                            <button
                              type="button"
                              onClick={() => onImportToPlaylist(pl.id)}
                              className="h-7 px-3 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Upload className="w-3 h-3" />
                              <span>Upload Audiobook</span>
                            </button>
                          </div>
                        ) : (
                          <div className="max-h-40 overflow-y-auto cave-scroll space-y-0.5">
                            {pickableTracks.map((t) => {
                              const alreadyIn = plTrackSet.has(t.id);
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() =>
                                    alreadyIn
                                      ? onRemoveFromPlaylist(pl.id, t.id)
                                      : onAddToPlaylist(pl.id, t.id)
                                  }
                                  className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-left transition-colors ${
                                    alreadyIn
                                      ? 'bg-amber-400/15 text-amber-200'
                                      : 'hover:bg-white/[0.07] text-zinc-200'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <img
                                      src={t.artwork}
                                      alt={t.title}
                                      referrerPolicy="no-referrer"
                                      className="w-7 h-7 rounded object-cover border border-white/10 shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-[11px] font-medium truncate">{t.title}</p>
                                      <p className="text-[10px] text-zinc-400 truncate font-mono-tabular">
                                        {t.artist} · {formatDuration(t.duration)}
                                      </p>
                                    </div>
                                  </div>
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 flex items-center gap-1 ${
                                      alreadyIn
                                        ? 'bg-amber-400 text-zinc-950'
                                        : 'bg-white/[0.08] text-zinc-200'
                                    }`}
                                  >
                                    {alreadyIn ? (
                                      <>
                                        <Check className="w-2.5 h-2.5" />
                                        <span>Added</span>
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="w-2.5 h-2.5" />
                                        <span>Add</span>
                                      </>
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Playlist Tracks */}
                    {plTracks.length === 0 ? (
                      !isAdding && (
                        <p className="px-2 py-2 text-[11px] text-zinc-500">
                          Empty playlist. Tap <strong>Add Audiobooks</strong> or{' '}
                          <strong>Upload Into Playlist</strong> above.
                        </p>
                      )
                    ) : (
                      <div className="space-y-0.5">
                        {plTracks.map((track, idx) =>
                          renderTrackRow(track, {
                            indexLabel: idx,
                            onPlay: () => onPlayTrackDirect(track.id),
                            playlistId: pl.id,
                          })
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* IN-WINDOW ADD TO PLAYLIST SHEET (Never clipped by scroll containers) */}
      {playlistPickerTarget && (
        <div
          className="absolute inset-0 z-30 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
          onClick={() => setPlaylistPickerTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add to playlist"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-[#0B0D12]/98 border border-white/15 p-3 shadow-2xl space-y-2.5 max-h-[90%] flex flex-col"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-100">Add to Playlist</p>
                <p className="text-[11px] text-zinc-400 truncate">
                  {playlistPickerTarget.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlaylistPickerTarget(null)}
                aria-label="Close playlist picker"
                className="w-7 h-7 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Create New Playlist & Add Immediately */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inlineNewPlaylistName.trim()) return;
                onCreatePlaylist(inlineNewPlaylistName.trim(), playlistPickerTarget.trackIds);
                setInlineNewPlaylistName('');
                setPlaylistPickerTarget(null);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={inlineNewPlaylistName}
                onChange={(e) => setInlineNewPlaylistName(e.target.value)}
                placeholder="New playlist name..."
                aria-label="Create new playlist and add"
                className="flex-1 h-8 px-2.5 rounded-lg bg-white/[0.06] border border-white/15 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={!inlineNewPlaylistName.trim()}
                className="h-8 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-zinc-950 text-[11px] font-semibold shrink-0"
              >
                Create &amp; Add
              </button>
            </form>

            <div className="flex-1 overflow-y-auto cave-scroll space-y-1">
              {playlists.length === 0 ? (
                <p className="py-3 text-center text-[11px] text-zinc-500">
                  No playlists yet. Enter a name above to create one!
                </p>
              ) : (
                playlists.map((pl) => {
                  const allIncluded = playlistPickerTarget.trackIds.every((id) =>
                    pl.trackIds.includes(id)
                  );
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        if (allIncluded) {
                          playlistPickerTarget.trackIds.forEach((id) =>
                            onRemoveFromPlaylist(pl.id, id)
                          );
                        } else {
                          onAddManyToPlaylist(pl.id, playlistPickerTarget.trackIds);
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors ${
                        allIncluded
                          ? 'bg-amber-400/15 border border-amber-400/35 text-amber-200'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] border border-transparent text-zinc-200'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{pl.name}</p>
                        <p className="text-[10px] text-zinc-400 font-mono-tabular">
                          {pl.trackIds.length} {pl.trackIds.length === 1 ? 'item' : 'items'}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded flex items-center gap-1 shrink-0 ${
                          allIncluded
                            ? 'bg-amber-400 text-zinc-950'
                            : 'bg-white/[0.08] text-zinc-200'
                        }`}
                      >
                        {allIncluded ? (
                          <>
                            <Check className="w-2.5 h-2.5" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-2.5 h-2.5" />
                            <span>Add</span>
                          </>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
