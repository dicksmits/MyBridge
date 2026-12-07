import type { SampleTournamentManifestEntry } from '../competition/sampleTournamentsLoader';
import type { HistoricalTournament } from './historicalTournament';

export const BRIDGE_PLUS_SOURCE_ID = 'bridgeplus';

const BRIDGE_PLUS_PATTERN = /\bbridge\s*plus\b|bridgeplus|bridge\+|\broy\s+ren[eé]\b/i;

export function isBridgePlusSourceText(value?: string | null): boolean {
  if (!value) return false;
  return BRIDGE_PLUS_PATTERN.test(value);
}

export function detectTournamentSourceFromMetadata(meta: {
  source?: string | null;
  site?: string | null;
  phpFrdon?: string | null;
  event?: string | null;
  title?: string | null;
}): string | undefined {
  const explicit = meta.source?.trim().toLowerCase();
  if (explicit) {
    return explicit;
  }
  if (
    isBridgePlusSourceText(meta.site) ||
    isBridgePlusSourceText(meta.phpFrdon) ||
    isBridgePlusSourceText(meta.event) ||
    isBridgePlusSourceText(meta.title)
  ) {
    return BRIDGE_PLUS_SOURCE_ID;
  }
  return undefined;
}

export function isBridgePlusTournament(
  tournament:
    | Pick<HistoricalTournament, 'id' | 'title' | 'event' | 'source' | 'sourceSite'>
    | null
    | undefined
): boolean {
  if (!tournament) return false;
  if (tournament.source?.trim().toLowerCase() === BRIDGE_PLUS_SOURCE_ID) {
    return true;
  }
  return (
    isBridgePlusSourceText(tournament.sourceSite) ||
    isBridgePlusSourceText(tournament.event) ||
    isBridgePlusSourceText(tournament.title)
  );
}

export function isBridgePlusManifestEntry(
  entry:
    | Pick<SampleTournamentManifestEntry, 'id' | 'title' | 'source'>
    | null
    | undefined
): boolean {
  if (!entry) return false;
  if (entry.source?.trim().toLowerCase() === BRIDGE_PLUS_SOURCE_ID) {
    return true;
  }
  if (typeof entry.title === 'string') {
    return isBridgePlusSourceText(entry.title);
  }
  return Object.values(entry.title).some((val) => isBridgePlusSourceText(val));
}
