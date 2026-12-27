import { readFileSync } from 'node:fs';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  fetchChallengeStandings,
  formatChallengeDate,
  formatChallengeImp,
  formatChallengeMpPct,
  resolveChallengeFieldSize,
  type ChallengeStandingEntry,
} from '../src/network/challengeClient';
import {
  ChallengeCompactOverlayHint,
  ChallengeStandingsCard,
} from '../src/ui/components/ChallengePanel';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { stelActieveTaalIn } from '../src/i18n';

const TEST_WORKER_URL = 'https://mybridge-worker.test';

afterEach(() => {
  vi.restoreAllMocks();
  stelActieveTaalIn('nl');
});

describe('Sessie 436 — Daily Challenge-ranglijst uitbreiding (datum, fieldSize, mpPct, imp)', () => {
  it('parsed top-level fieldSize, mpPct en imp direct uit de standings-response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          challengeId: 'daylong-2026-12-27',
          boardNo: 1,
          fieldSize: 12,
          entries: [
            {
              playerId: 'speler-1',
              submittedAt: '2026-12-27T14:05:00.000Z',
              contract: '3NT',
              declarer: 'Z',
              tricksWon: { NS: 10, EW: 3 },
              scoreNS: 430,
              source: 'tricks',
              fieldSize: 12,
              mpPct: 100,
              imp: 4,
            },
            {
              playerId: 'speler-2',
              submittedAt: '2026-12-27T14:10:00.000Z',
              contract: '3NT',
              declarer: 'Z',
              tricksWon: { NS: 9, EW: 4 },
              scoreNS: 400,
              source: 'tricks',
              fieldSize: 12,
              mpPct: 33.3,
              imp: -2,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await fetchChallengeStandings('daylong-2026-12-27', 1, {
      workerUrl: TEST_WORKER_URL,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.fieldSize).toBe(12);
    expect(res.entries[0].mpPct).toBe(100);
    expect(res.entries[0].imp).toBe(4);
    expect(res.entries[0].fieldSize).toBe(12);
    expect(res.entries[1].mpPct).toBe(33.3);
    expect(res.entries[1].imp).toBe(-2);
  });

  it('behoudt veilige fallback voor oudere responses zonder fieldSize, mpPct en imp', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          challengeId: 'daylong-2026-12-26',
          boardNo: 1,
          entries: [
            {
              playerId: 'oud-speler',
              submittedAt: '2026-12-26T12:00:00.000Z',
              contract: '4S',
              declarer: 'Z',
              tricksWon: { NS: 10, EW: 3 },
              scoreNS: 420,
              source: 'tricks',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await fetchChallengeStandings('daylong-2026-12-26', 1, {
      workerUrl: TEST_WORKER_URL,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.fieldSize).toBeUndefined();
    expect(res.entries[0].mpPct).toBeUndefined();
    expect(res.entries[0].imp).toBeUndefined();
    expect(res.entries[0].fieldSize).toBeUndefined();
    expect(resolveChallengeFieldSize(res.entries, res.fieldSize)).toBe(1);
  });

  it('formatteert datum, mpPct, imp en fieldSize deterministisch met veilige fallbacks', () => {
    expect(formatChallengeDate('2026-12-27T14:05:00.000Z', 'nl')).toBe('27-12-2026');
    expect(formatChallengeDate('2026-12-27T14:05:00.000Z', 'fr')).toBe('27/12/2026');
    expect(formatChallengeDate('2026-12-27T14:05:00.000Z', 'en')).toBe('2026-12-27');
    expect(formatChallengeDate('', 'nl')).toBe('—');
    expect(formatChallengeDate('geen-datum', 'nl')).toBe('—');

    expect(formatChallengeMpPct(100)).toBe('100%');
    expect(formatChallengeMpPct(66.666)).toBe('66.7%');
    expect(formatChallengeMpPct(0)).toBe('0%');
    expect(formatChallengeMpPct(undefined)).toBe('—');
    expect(formatChallengeMpPct(Number.NaN)).toBe('—');

    expect(formatChallengeImp(5)).toBe('+5');
    expect(formatChallengeImp(2.5)).toBe('+2.5');
    expect(formatChallengeImp(-3)).toBe('-3');
    expect(formatChallengeImp(0)).toBe('0');
    expect(formatChallengeImp(-0)).toBe('0');
    expect(formatChallengeImp(undefined)).toBe('—');

    const baseEntry: ChallengeStandingEntry = {
      playerId: 'p1',
      submittedAt: '2026-12-27T10:00:00.000Z',
      contract: '3NT',
      declarer: 'Z',
      tricksWon: { NS: 9, EW: 4 },
      scoreNS: 400,
      source: 'tricks',
    };
    expect(resolveChallengeFieldSize([baseEntry], 8)).toBe(8);
    expect(resolveChallengeFieldSize([{ ...baseEntry, fieldSize: 6 }], undefined)).toBe(6);
    expect(resolveChallengeFieldSize([baseEntry, { ...baseEntry, playerId: 'p2' }], undefined)).toBe(2);
    expect(resolveChallengeFieldSize([], undefined)).toBe(0);
  });

  it('toont datum, fieldSize, mpPct en imp in ChallengeStandingsCard en valt veilig terug bij oudere entries', () => {
    stelActieveTaalIn('nl');
    const entries: ChallengeStandingEntry[] = [
      {
        playerId: 'speler-jij',
        submittedAt: '2026-12-27T14:05:00.000Z',
        contract: '3NT',
        declarer: 'Z',
        tricksWon: { NS: 10, EW: 3 },
        scoreNS: 430,
        source: 'tricks',
        fieldSize: 12,
        mpPct: 100,
        imp: 4,
      },
      {
        playerId: 'speler-oud',
        submittedAt: '2026-12-26T12:00:00.000Z',
        contract: '4S',
        declarer: 'Z',
        tricksWon: { NS: 10, EW: 3 },
        scoreNS: 420,
        source: 'tricks',
      },
    ];

    const html = renderToStaticMarkup(
      <ChallengeStandingsCard
        challengeId="daylong-2026-12-27"
        boardNo={1}
        playerId="speler-jij"
        submitStatus="submitted"
        serverScoreNs={430}
        submitErrorCode={null}
        standings={entries}
        standingsLoading={false}
        standingsErrorCode={null}
        fieldSize={12}
        onRetrySubmit={() => {}}
        onRefreshStandings={() => {}}
      />
    );

    expect(html).toContain('data-testid="challenge-field-size"');
    expect(html).toContain('Veld: 12');
    expect(html).toContain('Datum');
    expect(html).toContain('MP%');
    expect(html).toContain('IMP');
    expect(html).toContain('27-12-2026');
    expect(html).toContain('26-12-2026');
    expect(html).toContain('100%');
    expect(html).toContain('+4');
    expect(html).toContain('—');
    expect(html).toContain('data-is-own-player="true"');
    expect(html).toContain('data-testid="challenge-own-player-badge"');
  });

  it('toont op tablet/mobiel een duidelijke aanduiding met server-score en hoe de tussenstand te openen', () => {
    stelActieveTaalIn('nl');
    const submittedHtml = renderToStaticMarkup(
      <ChallengeCompactOverlayHint
        submitStatus="submitted"
        serverScoreNs={430}
        fieldSize={12}
        standings={[]}
      />
    );
    expect(submittedHtml).toContain('data-testid="eindscore-challenge-hint"');
    expect(submittedHtml).toContain('data-testid="eindscore-challenge-server-score"');
    expect(submittedHtml).toContain('+430');
    expect(submittedHtml).toContain('Veld: 12');
    expect(submittedHtml).toContain('Tussenstand');

    const submittingHtml = renderToStaticMarkup(
      <ChallengeCompactOverlayHint
        submitStatus="submitting"
        serverScoreNs={null}
        fieldSize={null}
        standings={[]}
      />
    );
    expect(submittingHtml).toContain('Resultaat insturen');

    const gameTableSource = readFileSync('src/ui/components/GameTable.tsx', 'utf8');
    expect(gameTableSource).toContain('<ChallengeCompactOverlayHint');
    expect(gameTableSource).toContain("t('challenge.tussenstandKnop')");
  });

  it('heeft NL, EN en FR vertalingen voor alle nieuwe standings-kolommen, veldgrootte en mobiele hint', () => {
    const keys = [
      'veldGrootteLabel',
      'kolomDatum',
      'kolomMpPct',
      'kolomImp',
      'tussenstandKnop',
      'tussenstandMobielHint',
    ] as const;
    for (const k of keys) {
      expect(nlVertalingen.challenge?.[k]).toBeTruthy();
      expect(enVertalingen.challenge?.[k]).toBeTruthy();
      expect(frVertalingen.challenge?.[k]).toBeTruthy();
    }
  });
});
