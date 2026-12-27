import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  challengeBoardToLocalDeal,
  fetchChallengeBoard,
  fetchChallengeStandings,
  finalContractToChallengePayload,
  formatChallengeCardNl,
  formatChallengeContractDisplay,
  resolveChallengeWorkerUrl,
  submitChallengeResult,
  type ChallengeBoard,
  type ChallengeStandingEntry,
} from '../src/network/challengeClient';
import {
  ChallengeLaunchModal,
  ChallengeStandingsCard,
} from '../src/ui/components/ChallengePanel';
import { StartHub } from '../src/ui/components/StartHub';
import { Kleur, Rang } from '../src/types/cards';
import type { FinalContract } from '../src/types/bidding';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MOCK_HASH = 'a'.repeat(64);

function makeSampleBoard(overrides?: Partial<ChallengeBoard>): ChallengeBoard {
  return {
    challengeId: 'daylong-2026-12-26',
    boardNo: 1,
    dealer: 'N',
    vulnerable: 'none',
    hands: {
      N: ['SA', 'SK', 'SQ', 'H2', 'H3', 'H4', 'D2', 'D3', 'D4', 'C2', 'C3', 'C4', 'C5'],
      O: ['SJ', 'ST', 'S9', 'H5', 'H6', 'H7', 'D5', 'D6', 'D7', 'C6', 'C7', 'C8', 'C9'],
      Z: ['S8', 'S7', 'S6', 'HA', 'HK', 'HQ', 'DA', 'DK', 'DQ', 'CA', 'CK', 'CQ', 'CT'],
      W: ['S5', 'S4', 'S3', 'HJ', 'HT', 'H9', 'DJ', 'DT', 'D9', 'CJ', 'S2', 'H8', 'D8'],
    },
    verificationHash: MOCK_HASH,
    ...overrides,
  };
}

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 434 — Daylong / Challenge-modus (Z tegen lokale bots)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. fetchChallengeBoard haalt een bord op zonder ADMIN_KEY en bewaart verificationHash', async () => {
    const sample = makeSampleBoard();
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe('https://tables.example.workers.dev/challenges/daylong-2026-12-26/boards/1');
      const headers = new Headers(init?.headers);
      expect(headers.get('x-admin-key')).toBeNull();
      expect(headers.get('X-Admin-Key')).toBeNull();
      return mockJsonResponse({ ok: true, board: sample });
    });

    const result = await fetchChallengeBoard('daylong-2026-12-26', 1, {
      workerUrl: 'https://tables.example.workers.dev/',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.board.challengeId).toBe('daylong-2026-12-26');
      expect(result.board.boardNo).toBe(1);
      expect(result.board.verificationHash).toBe(MOCK_HASH);
      expect(result.board.hands.N).toHaveLength(13);
      expect(result.board.hands.O).toHaveLength(13);
      expect(result.board.hands.Z).toHaveLength(13);
      expect(result.board.hands.W).toHaveLength(13);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('2. challengeBoardToLocalDeal converteert kaarten, gever en kwetsbaarheid exact naar de lokale engine', () => {
    const board = makeSampleBoard({ dealer: 'O', vulnerable: 'all' });
    const converted = challengeBoardToLocalDeal(board);

    expect(converted.dealer).toBe('E');
    expect(converted.vulnerability).toBe('All');
    expect(converted.deal.north).toHaveLength(13);
    expect(converted.deal.east).toHaveLength(13);
    expect(converted.deal.south).toHaveLength(13);
    expect(converted.deal.west).toHaveLength(13);
    expect(converted.deal.north[0]).toEqual({ kleur: Kleur.Schoppen, rang: Rang.Aas });
    expect(converted.deal.south[4]).toEqual({ kleur: Kleur.Harten, rang: Rang.Heer });
    expect(converted.deal.south[5]).toEqual({ kleur: Kleur.Harten, rang: Rang.Vrouw });
    expect(converted.deal.east[0]).toEqual({ kleur: Kleur.Schoppen, rang: Rang.Boer });
    expect(converted.deal.east[1]).toEqual({ kleur: Kleur.Schoppen, rang: Rang.Tien });

    // Kaartnamen in UI-tekst: Heer, Vrouw, Boer met kleursymbolen
    expect(formatChallengeCardNl('SK', 'nl')).toBe('♠ Heer');
    expect(formatChallengeCardNl('HQ', 'nl')).toBe('♥ Vrouw');
    expect(formatChallengeCardNl('DJ', 'nl')).toBe('♦ Boer');
    expect(formatChallengeCardNl('CT', 'nl')).toBe('♣ 10');
    expect(formatChallengeContractDisplay('3NT', 'X', 'nl')).toBe('3SA X');
    expect(formatChallengeContractDisplay('4S', undefined, 'nl')).toBe('4♠');
    expect(formatChallengeContractDisplay('3NT', 'XX', 'en')).toBe('3NT XX');
  });

  it('3. submitChallengeResult verstuurt payload idempotent (zonder ADMIN_KEY) en handelt duplicate: true en 400-fouten af', async () => {
    const contract: FinalContract = {
      bod: { bieder: 'south', niveau: 3, kleur: 'notrump' },
      declarer: 'south',
      isDouble: true,
      isRedouble: false,
      level: 3,
      suit: 'notrump',
    };
    const payload = finalContractToChallengePayload(
      contract,
      { NS: 9, EW: 4 },
      'speler-1',
      MOCK_HASH,
      'tricks'
    );
    expect(payload).toEqual({
      playerId: 'speler-1',
      verificationHash: MOCK_HASH,
      contract: '3NT',
      declarer: 'Z',
      doubled: 'X',
      tricksWon: { NS: 9, EW: 4 },
      source: 'tricks',
    });

    // Zonder double wordt doubled weggelaten
    const undoubledPayload = finalContractToChallengePayload(
      { ...contract, isDouble: false },
      { NS: 9, EW: 4 },
      'speler-1',
      MOCK_HASH,
      'claim'
    );
    expect('doubled' in undoubledPayload).toBe(false);
    expect(undoubledPayload.source).toBe('claim');

    // Eerste submit: duplicate: false
    const entry: ChallengeStandingEntry = {
      playerId: 'speler-1',
      submittedAt: '2026-12-26T12:32:42.307Z',
      contract: '3NT',
      declarer: 'Z',
      doubled: 'X',
      tricksWon: { NS: 9, EW: 4 },
      scoreNS: 550,
      source: 'tricks',
    };
    const fetchFirst = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe('https://tables.example.workers.dev/challenges/daylong-2026-12-26/boards/1/submit');
      expect(init?.method).toBe('POST');
      const headers = new Headers(init?.headers);
      expect(headers.get('Content-Type')).toBe('application/json');
      expect(headers.get('x-admin-key')).toBeNull();
      expect(JSON.parse(String(init?.body))).toEqual(payload);
      return mockJsonResponse({ ok: true, duplicate: false, entry });
    });

    const first = await submitChallengeResult('daylong-2026-12-26', 1, payload, {
      workerUrl: 'https://tables.example.workers.dev',
      fetchImpl: fetchFirst as unknown as typeof fetch,
    });
    expect(first).toEqual({ ok: true, duplicate: false, entry });

    // Tweede submit: duplicate: true
    const fetchDup = vi.fn(async () => mockJsonResponse({ ok: true, duplicate: true, entry }));
    const dup = await submitChallengeResult('daylong-2026-12-26', 1, payload, {
      workerUrl: 'https://tables.example.workers.dev',
      fetchImpl: fetchDup as unknown as typeof fetch,
    });
    expect(dup).toEqual({ ok: true, duplicate: true, entry });

    // 400 foutcodes: INVALID_BOARD_HASH / INVALID_BOARD_NO / MISSING_FIELDS
    for (const code of ['INVALID_BOARD_HASH', 'INVALID_BOARD_NO', 'MISSING_FIELDS'] as const) {
      const fetchErr = vi.fn(async () => mockJsonResponse({ ok: false, error: code }, 400));
      const res = await submitChallengeResult('daylong-2026-12-26', 1, payload, {
        workerUrl: 'https://tables.example.workers.dev',
        fetchImpl: fetchErr as unknown as typeof fetch,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errorCode).toBe(code);
        expect(res.status).toBe(400);
      }
    }
  });

  it('4. fetchChallengeStandings haalt tussenstand op gesorteerd op scoreNS (hoogste eerst)', async () => {
    const entries: ChallengeStandingEntry[] = [
      {
        playerId: 'speler-2',
        submittedAt: '2026-12-26T12:35:00.000Z',
        contract: '2H',
        declarer: 'Z',
        tricksWon: { NS: 8, EW: 5 },
        scoreNS: 110,
        source: 'tricks',
      },
      {
        playerId: 'speler-1',
        submittedAt: '2026-12-26T12:32:42.307Z',
        contract: '3NT',
        declarer: 'Z',
        tricksWon: { NS: 9, EW: 4 },
        scoreNS: 400,
        source: 'tricks',
      },
    ];
    const fetchStandings = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe('https://tables.example.workers.dev/challenges/daylong-2026-12-26/boards/1/standings');
      const headers = new Headers(init?.headers);
      expect(headers.get('x-admin-key')).toBeNull();
      return mockJsonResponse({
        ok: true,
        challengeId: 'daylong-2026-12-26',
        boardNo: 1,
        entries,
      });
    });

    const res = await fetchChallengeStandings('daylong-2026-12-26', 1, {
      workerUrl: 'https://tables.example.workers.dev',
      fetchImpl: fetchStandings as unknown as typeof fetch,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.entries.map((e) => e.playerId)).toEqual(['speler-1', 'speler-2']);
      expect(res.entries[0].scoreNS).toBe(400);
    }
    expect(resolveChallengeWorkerUrl('https://tables.example.workers.dev/')).toBe(
      'https://tables.example.workers.dev'
    );
    expect(resolveChallengeWorkerUrl('ftp://invalid')).toBe('');
  });

  it('5. UI rendert Daylong-knop op StartHub, launch-modal en tussenstand met eigen rij gemarkeerd + duplicate-melding', () => {
    const hubHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <StartHub
          onStartVrijSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenChallenge={() => {}}
        />
      </I18nProvider>
    );
    expect(hubHtml).toContain('data-testid="start-hub-daylong-btn"');

    const modalHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ChallengeLaunchModal
          isOpen={true}
          initialWorkerUrl="https://tables.example.workers.dev"
          initialChallengeId="daylong-2026-12-26"
          initialBoardNo={1}
          initialPlayerId="speler-1"
          onClose={() => {}}
          onStartBoard={() => {}}
        />
      </I18nProvider>
    );
    expect(modalHtml).toContain('data-testid="challenge-launch-modal"');
    expect(modalHtml).toContain('data-testid="challenge-start-btn"');
    expect(modalHtml).not.toContain('X-Admin-Key');

    const standingsEntries: ChallengeStandingEntry[] = [
      {
        playerId: 'speler-1',
        submittedAt: '2026-12-26T12:32:42.307Z',
        contract: '3NT',
        declarer: 'Z',
        tricksWon: { NS: 9, EW: 4 },
        scoreNS: 400,
        source: 'tricks',
      },
      {
        playerId: 'speler-2',
        submittedAt: '2026-12-26T12:35:00.000Z',
        contract: '2H',
        declarer: 'Z',
        tricksWon: { NS: 8, EW: 5 },
        scoreNS: 110,
        source: 'claim',
      },
    ];
    const cardHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ChallengeStandingsCard
          challengeId="daylong-2026-12-26"
          boardNo={1}
          playerId="speler-1"
          submitStatus="duplicate"
          serverScoreNs={400}
          submitErrorCode={null}
          standings={standingsEntries}
          standingsLoading={false}
          standingsErrorCode={null}
          onRetrySubmit={() => {}}
          onRefreshStandings={() => {}}
        />
      </I18nProvider>
    );
    expect(cardHtml).toContain('data-testid="challenge-standings-card"');
    expect(cardHtml).toContain('Resultaat was al geregistreerd');
    expect(cardHtml).toContain('data-testid="challenge-server-score"');
    expect(cardHtml).toContain('+400');
    expect(cardHtml).toContain('3SA');
    expect(cardHtml).toContain('data-is-own-player="true"');
  });

  it('6. biedt volledige NL/EN/FR vertaalpariteit voor challenge-sleutels en bevat geen ADMIN_KEY', () => {
    const nlKeys = Object.keys(nlVertalingen.challenge).sort();
    expect(Object.keys(enVertalingen.challenge ?? {}).sort()).toEqual(nlKeys);
    expect(Object.keys(frVertalingen.challenge ?? {}).sort()).toEqual(nlKeys);

    const clientSrc = readFileSync(
      resolve(process.cwd(), 'src/network/challengeClient.ts'),
      'utf-8'
    );
    const panelSrc = readFileSync(
      resolve(process.cwd(), 'src/ui/components/ChallengePanel.tsx'),
      'utf-8'
    );
    expect(clientSrc).not.toMatch(/ADMIN_KEY|X-Admin-Key/i);
    expect(panelSrc).not.toMatch(/ADMIN_KEY|X-Admin-Key/i);
  });

  it('7. markeert eigen rij met (jij)/(you)/(vous) en biedt Volgend Daylong-bord (#X) zonder oude bord-hash te hergebruiken', () => {
    const standingsEntries: ChallengeStandingEntry[] = [
      {
        playerId: 'speler-g4fwzc',
        submittedAt: '2026-12-26T12:32:42.307Z',
        contract: '3NT',
        declarer: 'Z',
        tricksWon: { NS: 4, EW: 9 },
        scoreNS: -250,
        source: 'tricks',
      },
    ];

    const nlCard = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ChallengeStandingsCard
          challengeId="daylong-2026-12-26"
          boardNo={1}
          playerId="speler-g4fwzc"
          submitStatus="submitted"
          serverScoreNs={-250}
          submitErrorCode={null}
          standings={standingsEntries}
          standingsLoading={false}
          standingsErrorCode={null}
          onRetrySubmit={() => {}}
          onRefreshStandings={() => {}}
          onNextBoard={() => {}}
          nextBoardLoading={false}
        />
      </I18nProvider>
    );
    expect(nlCard).toContain('data-testid="challenge-own-player-badge"');
    expect(nlCard).toContain('(jij)');
    expect(nlCard).toContain('data-testid="challenge-next-board-btn"');
    expect(nlCard).toContain('Volgend bord (#2)');

    const enCard = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <ChallengeStandingsCard
          challengeId="daylong-2026-12-26"
          boardNo={1}
          playerId="speler-g4fwzc"
          submitStatus="submitted"
          serverScoreNs={-250}
          submitErrorCode={null}
          standings={standingsEntries}
          standingsLoading={false}
          standingsErrorCode={null}
          onRetrySubmit={() => {}}
          onRefreshStandings={() => {}}
          onNextBoard={() => {}}
        />
      </I18nProvider>
    );
    expect(enCard).toContain('(you)');

    const frCard = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <ChallengeStandingsCard
          challengeId="daylong-2026-12-26"
          boardNo={1}
          playerId="speler-g4fwzc"
          submitStatus="submitted"
          serverScoreNs={-250}
          submitErrorCode={null}
          standings={standingsEntries}
          standingsLoading={false}
          standingsErrorCode={null}
          onRetrySubmit={() => {}}
          onRefreshStandings={() => {}}
          onNextBoard={() => {}}
        />
      </I18nProvider>
    );
    expect(frCard).toContain('(vous)');

    // Controleer dat GameTable in Challenge-modus onNextBoard aanroept en App handleNieuwSpel Challenge opschoont
    const gameTableSrc = readFileSync(
      resolve(process.cwd(), 'src/ui/components/GameTable.tsx'),
      'utf-8'
    );
    expect(gameTableSrc).toMatch(/challengeContext\?\.onNextBoard/);

    const appSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    expect(appSrc).toContain('handleNextChallengeBoard');
    expect(appSrc).toMatch(/const handleNieuwSpel[\s\S]*?setActiveChallengeSession\(null\)/);
  });
});
