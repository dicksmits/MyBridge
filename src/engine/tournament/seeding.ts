/**
 * Pure indelings- en competitie-ontmoetingsmodule (Sessie 477, WIP2000-voorbereiding).
 *
 * - Direct actief: willekeurige paarindeling via Fisher-Yates shuffle (optioneel seeded).
 * - Voorbereiding: datamodel (`MeetingMatrix`, `CompetitionHistory`, `SeedingPenaltyWeights`)
 *   en pure scoringsfunctie (`scoreSeating`) voor toekomstige competitie-gebalanceerde indeling.
 *
 * Geen DOM, I/O of netwerkafhankelijkheden; input-arrays worden nooit gemuteerd.
 */

export type SeedingMode = 'random' | 'competition-balanced';

/**
 * Genormaliseerde ontmoetingsmatrix met alfabetisch gesorteerde sleutel `pairA::pairB -> count`.
 */
export type MeetingMatrix = Record<string, number>;

export interface CompetitionHistory {
  meetingCounts?: MeetingMatrix;
  sitOutCounts?: Record<string, number>;
  nsCounts?: Record<string, number>;
}

export interface SeedingPenaltyWeights {
  repeatMeeting: number;
  repeatedSitOut: number;
  sameDirection: number;
  extraRepeatMeetingQuadratic: number;
}

export const DEFAULT_SEEDING_PENALTY_WEIGHTS: Readonly<SeedingPenaltyWeights> = {
  repeatMeeting: 10,
  repeatedSitOut: 15,
  sameDirection: 2,
  extraRepeatMeetingQuadratic: 10,
};

export interface SeatingSlotInput {
  id?: string;
  pairId: string;
  playerName?: string;
  partnerName?: string;
  label?: string;
}

export interface SeatingAssignmentSlot {
  pairNo: number;
  pairId: string | null;
  label?: string;
}

export interface SeedingMovementAssignment {
  round: number;
  tableId: string;
  nsPairId: string;
  ewPairId: string;
  boardGroup?: string | number;
}

export interface SeedingSchemaInput {
  pairCount?: number;
  totalPairs?: number;
  tournamentId?: string;
  assignments?: readonly SeedingMovementAssignment[];
}

export interface GenerateSeatingOptions {
  seedingMode?: SeedingMode;
  seed?: number | string;
  rng?: () => number;
  history?: CompetitionHistory;
  weights?: Partial<SeedingPenaltyWeights>;
  requestedPairCount?: number;
}

/**
 * Bouwt een deterministische PRNG (Mulberry32) op basis van een getal- of tekst-seed
 * zodat een willekeurige indeling exact reproduceerbaar is.
 */
export function createSeededRng(seed: number | string): () => number {
  let state: number;
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    state = seed | 0;
  } else {
    const str = String(seed);
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    state = h | 0;
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pure Fisher-Yates shuffle. Muteert de input-array nooit.
 */
export function fisherYatesShuffle<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

/**
 * Genormaliseerde sleutel voor een paar-combinatie (alfabetisch gesorteerd `pairA::pairB`).
 */
export function buildMeetingKey(pairA: string, pairB: string): string {
  const a = pairA.trim();
  const b = pairB.trim();
  return a <= b ? `${a}::${b}` : `${b}::${a}`;
}

function isByeId(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  return !trimmed || trimmed.toUpperCase() === 'BYE';
}

function resolveScopedTableIdForSeeding(tournamentId: string | undefined, rawTableId: string): string {
  const cleanRaw = rawTableId.trim() || 'T1';
  const cleanTid = (tournamentId ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleanTid) return cleanRaw;
  const prefix = `${cleanTid}-`;
  if (cleanRaw.startsWith(prefix)) return cleanRaw;
  const trailingTableMatch = cleanRaw.match(/(?:^|[-_:])(T\d+)$/i);
  const suffix = trailingTableMatch
    ? trailingTableMatch[1].toUpperCase()
    : cleanRaw.replace(/[^a-zA-Z0-9_-]/g, '-');
  return `${prefix}${suffix}`;
}

function resolvePairIdFromAssignmentToken(
  token: string,
  pairIdByNo: Map<number, string | null>,
  knownPairIds: Set<string>
): string | null {
  const trimmed = token.trim();
  if (!trimmed || trimmed.toUpperCase() === 'BYE') return null;
  if (/^\d+$/.test(trimmed)) {
    const num = Number.parseInt(trimmed, 10);
    if (pairIdByNo.has(num)) return pairIdByNo.get(num) ?? null;
  }
  const match = trimmed.match(/^(?:pair[-_]?|p)(\d+)$/i);
  if (match && !knownPairIds.has(trimmed)) {
    const num = Number.parseInt(match[1], 10);
    if (pairIdByNo.has(num)) return pairIdByNo.get(num) ?? null;
  }
  return knownPairIds.has(trimmed) ? trimmed : null;
}

function scoreMeetingPenalty(prevCount: number, weights: SeedingPenaltyWeights): number {
  if (prevCount <= 0) return 0;
  // 2e ontmoeting (prevCount === 1): alleen repeatMeeting.
  // 3e+ ontmoeting (prevCount >= 2): extra kwadratische straf ((prevCount - 1)^2).
  const base = prevCount * weights.repeatMeeting;
  const quadraticExtra =
    prevCount >= 2 ? (prevCount - 1) * (prevCount - 1) * weights.extraRepeatMeetingQuadratic : 0;
  return base + quadraticExtra;
}

/**
 * Pure scoringsfunctie voor een kandidaat-indeling (lager = beter).
 *
 * Wanneer `schemaAssignments` is meegegeven worden alle rondematchups, stilzitrondes (BYE)
 * en NZ-richtingen exact geteld; zonder `schemaAssignments` worden opeenvolgende paren
 * `(1 vs 2, 3 vs 4, ...)` impliciet geëvalueerd.
 */
export function scoreSeating(
  seating: readonly SeatingAssignmentSlot[],
  history?: CompetitionHistory,
  weights?: Partial<SeedingPenaltyWeights>,
  schemaAssignments?: readonly SeedingMovementAssignment[]
): number {
  if (!history) return 0;
  const meetingCounts = history.meetingCounts;
  const sitOutCounts = history.sitOutCounts;
  const nsCounts = history.nsCounts;
  if (!meetingCounts && !sitOutCounts && !nsCounts) return 0;

  const w: SeedingPenaltyWeights = {
    ...DEFAULT_SEEDING_PENALTY_WEIGHTS,
    ...(weights ?? {}),
  };

  let totalPenalty = 0;

  if (schemaAssignments && schemaAssignments.length > 0) {
    const pairIdByNo = new Map<number, string | null>();
    const knownPairIds = new Set<string>();
    for (const slot of seating) {
      const normalizedId = isByeId(slot.pairId) ? null : (slot.pairId as string).trim();
      pairIdByNo.set(slot.pairNo, normalizedId);
      if (normalizedId) knownPairIds.add(normalizedId);
    }

    for (const assignment of schemaAssignments) {
      const nsId = resolvePairIdFromAssignmentToken(assignment.nsPairId, pairIdByNo, knownPairIds);
      const ewId = resolvePairIdFromAssignmentToken(assignment.ewPairId, pairIdByNo, knownPairIds);

      if (nsId && ewId && nsId !== ewId) {
        if (meetingCounts) {
          const prev = meetingCounts[buildMeetingKey(nsId, ewId)] ?? 0;
          totalPenalty += scoreMeetingPenalty(prev, w);
        }
        if (nsCounts) {
          const prevNs = nsCounts[nsId] ?? 0;
          if (prevNs > 0) totalPenalty += prevNs * w.sameDirection;
        }
      } else if (nsId && !ewId && sitOutCounts) {
        const prevSitOut = sitOutCounts[nsId] ?? 0;
        if (prevSitOut > 0) totalPenalty += prevSitOut * w.repeatedSitOut;
      } else if (!nsId && ewId && sitOutCounts) {
        const prevSitOut = sitOutCounts[ewId] ?? 0;
        if (prevSitOut > 0) totalPenalty += prevSitOut * w.repeatedSitOut;
      }
    }

    return totalPenalty;
  }

  for (let i = 0; i < seating.length; i += 2) {
    const first = seating[i];
    const second = seating[i + 1];
    const nsId = first && !isByeId(first.pairId) ? (first.pairId as string).trim() : null;
    const ewId = second && !isByeId(second.pairId) ? (second.pairId as string).trim() : null;

    if (nsId && ewId && nsId !== ewId) {
      if (meetingCounts) {
        const prev = meetingCounts[buildMeetingKey(nsId, ewId)] ?? 0;
        totalPenalty += scoreMeetingPenalty(prev, w);
      }
      if (nsCounts) {
        const prevNs = nsCounts[nsId] ?? 0;
        if (prevNs > 0) totalPenalty += prevNs * w.sameDirection;
      }
    } else if (nsId && !ewId && sitOutCounts) {
      const prevSitOut = sitOutCounts[nsId] ?? 0;
      if (prevSitOut > 0) totalPenalty += prevSitOut * w.repeatedSitOut;
    } else if (!nsId && ewId && sitOutCounts) {
      const prevSitOut = sitOutCounts[ewId] ?? 0;
      if (prevSitOut > 0) totalPenalty += prevSitOut * w.repeatedSitOut;
    }
  }

  return totalPenalty;
}

function formatSlotLabel(pair: SeatingSlotInput): string | undefined {
  if (pair.label && pair.label.trim()) return pair.label.trim();
  const primary = (pair.playerName ?? '').trim();
  const partner = (pair.partnerName ?? '').trim();
  if (primary && partner) return `${primary} & ${partner}`;
  if (primary) return primary;
  return undefined;
}

/**
 * Genereert een paarindeling (`pairNo: 1..count` met optionele `BYE`-slots aan het einde).
 * - `seedingMode: 'random'` (standaard): Fisher-Yates shuffle (reproduceerbaar met `seed`).
 * - `seedingMode: 'competition-balanced'`: valt in WIP2000-voorbereiding netjes terug op
 *   `'random'` wanneer er nog geen competitie-historie of gebalanceerde solver is.
 */
export function generateSeating(
  pairs: readonly SeatingSlotInput[],
  schema?: SeedingSchemaInput | null,
  options?: GenerateSeatingOptions
): SeatingAssignmentSlot[] {
  const requestedPairCount =
    options?.requestedPairCount ?? schema?.pairCount ?? schema?.totalPairs ?? 0;
  const count = Math.max(
    pairs.length,
    requestedPairCount,
    pairs.length % 2 === 1 ? pairs.length + 1 : pairs.length
  );

  const rng =
    options?.seed !== undefined
      ? createSeededRng(options.seed)
      : (options?.rng ?? Math.random);

  // 'competition-balanced' valt bewust terug op 'random' (Fisher-Yates) zolang
  // er geen competitie-historie is (voorbereiding voor WIP2000).
  const orderedPairs = fisherYatesShuffle(pairs, rng);

  const slots: SeatingAssignmentSlot[] = [];
  for (let i = 0; i < count; i += 1) {
    const pair = orderedPairs[i];
    if (pair) {
      const label = formatSlotLabel(pair);
      slots.push({
        pairNo: i + 1,
        pairId: pair.pairId,
        ...(label ? { label } : {}),
      });
    } else {
      slots.push({
        pairNo: i + 1,
        pairId: null,
        label: 'BYE',
      });
    }
  }
  return slots;
}

/**
 * Koppelt een (geschudde) paarindeling aan het gekozen loopschema en garandeert
 * `<tournamentId>-T<n>`-tafel-ID's wanneer `tournamentId` in het schema staat.
 */
export function mapSeatingToMovementTables(
  seating: readonly SeatingAssignmentSlot[],
  schema: SeedingSchemaInput
): SeedingMovementAssignment[] {
  const assignments = schema.assignments ?? [];
  const pairIdByNo = new Map<number, string | null>();
  const knownPairIds = new Set<string>();
  for (const slot of seating) {
    const normalizedId = isByeId(slot.pairId) ? null : (slot.pairId as string).trim();
    pairIdByNo.set(slot.pairNo, normalizedId);
    if (normalizedId) knownPairIds.add(normalizedId);
  }

  return assignments.map((row) => {
    const resolvedNs = resolvePairIdFromAssignmentToken(row.nsPairId, pairIdByNo, knownPairIds);
    const resolvedEw = resolvePairIdFromAssignmentToken(row.ewPairId, pairIdByNo, knownPairIds);
    return {
      ...row,
      tableId: resolveScopedTableIdForSeeding(schema.tournamentId, row.tableId),
      nsPairId: resolvedNs ?? 'BYE',
      ewPairId: resolvedEw ?? 'BYE',
    };
  });
}
