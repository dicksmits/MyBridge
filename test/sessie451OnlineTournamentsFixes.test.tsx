import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  buildOnlineTournamentShareUrl,
  buildWhatsAppShareUrl,
  isoToEuropeanDateAndTime,
  registerForOnlineTournament,
  saveStoredParticipantToken,
  updateTournamentRegistration,
  type OnlineTournamentSummary,
} from '../src/network/onlineTournamentClient';
import { OnlineTournamentsView } from '../src/ui/components/OnlineTournamentsView';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import { TdDashboard } from '../src/components/TdDashboard';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function makeJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 451 — Online toernooien fixes, echt statusbeheer, QR-modus & spelerslinks', () => {
  const origWindow = globalThis.window;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: createMemoryStorage(),
        location: { hash: '', pathname: '/', origin: 'https://mybridge.test', search: '' },
      },
    });
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: origWindow,
    });
    vi.restoreAllMocks();
  });

  it('1. stuurt exacte player1Name/player2Name payload zonder lege player2Name of oude keys en bouwt deellinks zonder e-mail', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
      return makeJsonResponse({
        ok: true,
        registration: { pairId: 'p-1', player1Name: 'Karel', status: 'APPROVED' },
        participantToken: 'pt-1',
        recoveryCode: 'ZZ11YY',
      });
    });

    await registerForOnlineTournament(
      't-1',
      { playerName: '  Karel  ', partnerName: '   ', joinCode: 'ABC-DEF' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(bodies[0]).toEqual({
      player1Name: 'Karel',
      joinCode: 'ABC-DEF',
    });
    expect(bodies[0]).not.toHaveProperty('player2Name');
    expect(bodies[0]).not.toHaveProperty('playerName');
    expect(bodies[0]).not.toHaveProperty('partnerName');

    await updateTournamentRegistration(
      't-1',
      'p-1',
      { playerName: 'Karel', partnerName: '   ' },
      'pt-1',
      'participant',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(bodies[1]).toEqual({
      player1Name: 'Karel',
    });
    expect(bodies[1]).not.toHaveProperty('player2Name');
    expect(bodies[1]).not.toHaveProperty('joinCode');

    const shareUrl = buildOnlineTournamentShareUrl('t-42', 'https://mybridge.test/');
    expect(shareUrl).toBe('https://mybridge.test/?onlineTournament=t-42');
    expect(shareUrl).not.toContain('@');

    const waUrl = buildWhatsAppShareUrl(`Speel mee: ${shareUrl}`);
    expect(waUrl).toContain('https://wa.me/?text=');
    expect(waUrl).toContain(encodeURIComponent(shareUrl));

    const parts = isoToEuropeanDateAndTime('2026-12-30T19:30:00.000Z');
    expect(parts.date).toMatch(/^\d{2}-\d{2}-\d{4}$/);
    expect(parts.time).toMatch(/^\d{2}:\d{2}$/);
  });

  it('2. rendert 4 directe statusknoppen, calendar-hulp en kopieer/WhatsApp-links in TdOnlineTournamentPanel', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-online-1',
          tdToken: 'td-tok',
          playerBaseUrl: 'https://mybridge.test/',
          initialDetail: {
            id: 't-online-1',
            title: 'Zaterdagavond Paren',
            scheduledAt: '2026-12-30T19:30:00.000Z',
            format: 'MP',
            rounds: 4,
            boardsPerRound: 4,
            admissionMode: 'open',
            requiresJoinCode: false,
            status: 'OPEN',
            approvedCount: 1,
            registrations: [
              { id: 'p-1', pairId: 'p-1', playerName: 'Anna', partnerName: 'Ben', status: 'APPROVED' },
            ],
          },
        }),
      })
    );

    expect(html).toContain('data-testid="td-online-status-btn-OPEN"');
    expect(html).toContain('data-testid="td-online-status-btn-CLOSED"');
    expect(html).toContain('data-testid="td-online-status-btn-RUNNING"');
    expect(html).toContain('data-testid="td-online-status-btn-FINISHED"');
    expect(html).toContain('data-testid="td-online-date-calendar-btn"');
    expect(html).toContain('data-testid="td-online-copy-tournament-link-btn"');
    expect(html).toContain('data-testid="td-online-whatsapp-tournament-link"');
    expect(html).toContain('data-testid="td-online-copy-link-p-1"');
    expect(html).toContain('data-testid="td-online-whatsapp-link-p-1"');
  });

  it('3. verbergt TdOnlineTournamentPanel in fysieke zaalmodus en toont het wel bij online toernooien', () => {
    const physicalHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 'club-zaal-1',
          initialTdToken: 'td-tok',
          initialStatus: {
            title: 'Fysieke Clubavond',
            status: 'active',
            mode: 'physical',
          },
        }),
      })
    );
    expect(physicalHtml).not.toContain('data-testid="td-online-tournament-panel"');
    expect(physicalHtml).not.toContain('data-testid="td-online-status-btn-OPEN"');

    const onlineHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 'online-1',
          initialTdToken: 'td-tok',
          initialStatus: {
            title: 'Online Drive',
            status: 'OPEN',
            mode: 'online',
          },
        }),
      })
    );
    expect(onlineHtml).toContain('data-testid="td-online-tournament-panel"');
    expect(onlineHtml).toContain('data-testid="td-online-status-btn-RUNNING"');
  });

  it('4. toont "Ga naar mijn tafel" bij RUNNING voor ingeschreven speler en niet bij OPEN of niet-ingeschreven', () => {
    saveStoredParticipantToken('t-run-joined', 'pt-secret');
    const tournaments: OnlineTournamentSummary[] = [
      {
        id: 't-run-joined',
        title: 'Lopend met token',
        format: 'MP',
        rounds: 4,
        boardsPerRound: 4,
        admissionMode: 'open',
        requiresJoinCode: false,
        status: 'RUNNING',
        approvedCount: 4,
      },
      {
        id: 't-run-guest',
        title: 'Lopend zonder token',
        format: 'MP',
        rounds: 4,
        boardsPerRound: 4,
        admissionMode: 'open',
        requiresJoinCode: false,
        status: 'RUNNING',
        approvedCount: 4,
      },
    ];

    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: tournaments,
          initialFilter: 'running',
        }),
      })
    );
    expect(html).toContain('data-testid="online-go-to-table-btn-t-run-joined"');
    expect(html).not.toContain('data-testid="online-go-to-table-btn-t-run-guest"');
  });

  it('5. heeft 100% NL/EN/FR sleutelpariteit voor alle nieuwe Sessie 451 keys', () => {
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    for (const key of [
      'gaNaarMijnTafelKnop',
      'kopieerLinkKnop',
      'deelViaWhatsAppKnop',
      'toernooiLinkLabel',
      'kiesDatumKnop',
      'kiesTijdKnop',
      'statusUitlegOpen',
      'statusUitlegClosed',
      'statusUitlegRunning',
      'statusUitlegFinished',
      'tdStatusBijgewerkt',
    ]) {
      expect(nlKeys).toContain(key);
    }
  });
});
