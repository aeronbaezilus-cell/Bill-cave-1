import { Playlist, Track } from '../types/music';
import { formatDuration } from './audioEngine';

export interface SeriesMatch {
  seriesName: string;
  seriesKey: string;
  partNumber: number | null;
  isExplicitPart: boolean;
}

function cleanSeriesTitle(raw: string): string {
  return raw
    .replace(/[\s\-_.:(\[]+(?:of|part|pt|chapter|ch|chap|disc|disk|cd|book|vol|volume|track|trk|ep|episode)?[\s\-_.:(\[]*$/i, '')
    .replace(/^[\s\-_.:]+|[\s\-_.:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractAudiobookSeries(titleOrName: string, album?: string): SeriesMatch {
  const withoutExt = titleOrName
    .replace(/\.(mp3|wav|ogg|oga|opus|m4a|m4b|m4p|mp4|flac|aac|wma|aiff|aif|alac|webm|3gp|amr|mka|caf)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let working = withoutExt;
  let partNumber: number | null = null;
  let isExplicitPart = false;

  // 1. Explicit part/chapter/disc/book/track/vol marker anywhere (preferring the last match)
  const explicitRegex =
    /(?:^|[\s\-_.(\[:])(part|pt|chapter|ch|chap|disc|disk|cd|book|vol|volume|track|trk|ep|episode|#)\s*[-_.:#]*\s*(\d{1,4})(?:\s*(?:of|\/)\s*\d+)?(?=$|[\s\-_.)\]:])/gi;
  let lastMatch: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  while ((m = explicitRegex.exec(working)) !== null) {
    lastMatch = m;
  }

  if (lastMatch && lastMatch.index !== undefined) {
    partNumber = parseInt(lastMatch[2], 10);
    isExplicitPart = true;
    const before = working.slice(0, lastMatch.index);
    const after = working.slice(lastMatch.index + lastMatch[0].length);
    working = `${before} ${after}`.replace(/\s+/g, ' ').trim();
  } else {
    // 2. Leading track/part number like "01 - Title", "01. Title", "1 Title" (skip 4-digit years like "1984")
    const leadingMatch = working.match(/^(\d{1,3})\s*(?:[-._:)\]]+|\s+)\s*(.+)$/);
    if (leadingMatch) {
      partNumber = parseInt(leadingMatch[1], 10);
      isExplicitPart = true;
      working = leadingMatch[2].trim();
    } else {
      // 3. Trailing number like "Dune 01", "Dune (2)", "Dune - 03 of 12" (avoid standalone 4-digit year at end like "1984")
      const trailingMatch = working.match(
        /^(.*?)[\s\-_.:(\[]+(\d{1,3})(?:\s*(?:of|\/)\s*\d+)?[\)\]]*$/i
      );
      if (trailingMatch && trailingMatch[1].trim().length >= 2) {
        partNumber = parseInt(trailingMatch[2], 10);
        isExplicitPart = true;
        working = trailingMatch[1].trim();
      }
    }
  }

  let seriesName = cleanSeriesTitle(working);
  if (!seriesName && album && album !== "Bill's Library") {
    seriesName = cleanSeriesTitle(album);
  }
  if (!seriesName) {
    seriesName = cleanSeriesTitle(withoutExt) || 'Audiobook';
  }

  const seriesKey = seriesName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    seriesName,
    seriesKey: seriesKey || seriesName.toLowerCase(),
    partNumber,
    isExplicitPart,
  };
}

export function compareTracksNumerically(a: Track, b: Track): number {
  const ma = extractAudiobookSeries(a.title, a.album);
  const mb = extractAudiobookSeries(b.title, b.album);

  if (ma.partNumber !== null && mb.partNumber !== null && ma.partNumber !== mb.partNumber) {
    return ma.partNumber - mb.partNumber;
  }
  if (ma.partNumber !== null && mb.partNumber === null) return -1;
  if (ma.partNumber === null && mb.partNumber !== null) return 1;

  return a.title.localeCompare(b.title, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function autoBuildAudiobookPlaylists(
  allTracks: Track[],
  existingPlaylists: Playlist[]
): Playlist[] {
  const visible = allTracks.filter((t) => !t.isCloaked);
  if (visible.length === 0) return existingPlaylists;

  const groups = new Map<
    string,
    { seriesName: string; tracks: Track[]; hasExplicitOrM4b: boolean }
  >();

  for (const track of visible) {
    const info = extractAudiobookSeries(track.title, track.album);
    if (!info.seriesKey) continue;
    const isAudiobookFormat = track.format === 'M4B' || track.artist === 'Audiobook';
    const existing = groups.get(info.seriesKey);
    if (existing) {
      existing.tracks.push(track);
      if (info.isExplicitPart || isAudiobookFormat) {
        existing.hasExplicitOrM4b = true;
      }
    } else {
      groups.set(info.seriesKey, {
        seriesName: info.seriesName,
        tracks: [track],
        hasExplicitOrM4b: info.isExplicitPart || isAudiobookFormat,
      });
    }
  }

  let nextPlaylists = [...existingPlaylists];

  for (const [seriesKey, group] of groups.entries()) {
    const existingIdx = nextPlaylists.findIndex(
      (pl) =>
        pl.seriesKey === seriesKey ||
        pl.name.trim().toLowerCase() === group.seriesName.trim().toLowerCase()
    );

    // Group automatically whenever 2+ tracks share a similar name, or when an existing audiobook playlist matches
    const shouldAutoCreate =
      group.tracks.length >= 2 ||
      existingIdx !== -1 ||
      (group.tracks.length === 1 && group.hasExplicitOrM4b && (group.tracks[0].duration >= 600 || group.tracks[0].format === 'M4B'));

    if (!shouldAutoCreate) continue;

    const sorted = [...group.tracks].sort(compareTracksNumerically);
    const sortedIds = sorted.map((t) => t.id);

    if (existingIdx !== -1) {
      const current = nextPlaylists[existingIdx];
      const existingTrackSet = new Set(current.trackIds);
      const mergedTracks = sorted.map((t) => t.id);
      // Preserve any manually added tracks in that playlist that aren't in the auto group
      const extras = current.trackIds.filter(
        (id) => !mergedTracks.includes(id) && visible.some((vt) => vt.id === id)
      );
      const finalIds = [...mergedTracks, ...extras];
      const changed =
        finalIds.length !== current.trackIds.length ||
        finalIds.some((id, idx) => id !== current.trackIds[idx]) ||
        current.seriesKey !== seriesKey;

      if (changed || !existingTrackSet.size) {
        nextPlaylists[existingIdx] = {
          ...current,
          seriesKey,
          isAutoAudiobook: true,
          description: `${finalIds.length} ${finalIds.length === 1 ? 'part' : 'parts'} · Numerical order`,
          trackIds: finalIds,
        };
      }
    } else {
      nextPlaylists = [
        {
          id: `ab-${seriesKey.replace(/\s+/g, '-').slice(0, 32)}-${Date.now().toString(36)}`,
          name: group.seriesName,
          description: `${sortedIds.length} ${sortedIds.length === 1 ? 'part' : 'parts'} · Numerical order`,
          trackIds: sortedIds,
          seriesKey,
          isAutoAudiobook: true,
        },
        ...nextPlaylists,
      ];
    }
  }

  return nextPlaylists;
}

export function formatPlaylistTotalHours(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0m total';
  const total = Math.floor(totalSeconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const formatted = formatDuration(total);
  if (hrs > 0) {
    return `${hrs}h ${mins}m total · ${formatted}`;
  }
  return `${mins}m total · ${formatted}`;
}
