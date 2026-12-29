import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  addTournamentToCompetition,
  advanceOnlineRound,
  buildOnlinePairResultUrl,
  createOnlineCompetition,
  createOnlineFlag,
  fetchOnlineCompetition,
  fetchOnlinePairResult,
  finalizeOnlineTournament,
  pauseOnlineRuntime,
  resetOnlineTable,
  resolveOnlineFlag,
  resumeOnlineRuntime,
  substituteOnlineSeat,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

function makeJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 453 — TD-flowchart Deel 2/3: Spelen, Afsluiten & Resultaten', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    vi.restoreAllMocks();
  });

  it('1. roept alle Stap 5 runtime-, flag- en ronde-endpoints aan met X-TD-Token', async () => {
    const calls: Array<{ url: string; method: string; header?: string; body?: Record<string, unknown> }> = [];
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({
        url: String(url),
        method: init?.method ?? 'GET',
        header: headers['X-TD-Token'],
        body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
      });
      return makeJsonResponse({ ok: true, flagId: 'f-1', currentRound: 2, status: 'RUNNING' });
    });
    const opts = { workerUrl: 'https://worker.test', fetchImpl: mockFetch };

    await pauseOnlineRuntime('t-1', 'td-tok', { ...opts, tableId: 'T1' });
    await resumeOnlineRuntime('t-1', 'td-tok', { ...opts });
    await substituteOnlineSeat('t-1', { tableId: 'T1', seat: 'E', newName: 'Karel' }, 'td-tok', opts);
    await resetOnlineTable('t-1', 'T1', 'td-tok', opts);
    await createOnlineFlag('t-1', { tableId: 'T1', boardNo: 3, reason: 'Verzaking' }, 'td-tok', opts);
    await resolveOnlineFlag('t-1', 'f-1', { status: 'RESOLVED', resolution: '1 slag' }, 'td-tok', opts);
    await advanceOnlineRound('t-1', 1, 'td-tok', opts);

    expect(calls[0]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/runtime/pause', method: 'POST', header: 'td-tok', body: { tableId: 'T1' } });
    expect(calls[1]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/runtime/resume', method: 'POST', header: 'td-tok' });
    expect(calls[2]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/runtime/substitute', method: 'POST', header: 'td-tok', body: { tableId: 'T1', seat: 'E', newName: 'Karel' } });
    expect(calls[3]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/runtime/reset-table', method: 'POST', header: 'td-tok', body: { tableId: 'T1' } });
    expect(calls[4]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/flags', method: 'POST', header: 'td-tok', body: { tableId: 'T1', boardNo: 3, reason: 'Verzaking' } });
    expect(calls[5]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/flags/f-1', method: 'PATCH', header: 'td-tok', body: { status: 'RESOLVED', resolution: '1 slag' } });
    expect(calls[6]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/rounds/1/advance', method: 'POST', header: 'td-tok' });
  });

  it('2. roept finalize, competitions en individuele paarresultaten correct aan', async () => {
    const calls: Array<{ url: string; method: string; header?: string }> = [];
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({ url: String(url), method: init?.method ?? 'GET', header: headers['X-TD-Token'] });
      const u = String(url);
      if (u.endsWith('/finalize')) {
        return makeJsonResponse({
          ok: true,
          status: 'FINISHED',
          expiresAt: '2027-01-28T20:00:00.000Z',
          standings: [{ rank: 1, pairId: 'p-1', pairLabel: 'Anna & Ben', percentage: 64.2 }],
          sessionPbn: '[Event "Club Drive"]',
        });
      }
      if (u.endsWith('/competitions')) {
        return makeJsonResponse({ ok: true, competition: { id: 'comp-1', name: 'Wintercompetitie' } });
      }
      if (u.endsWith('/competitions/comp-1/tournaments')) {
        return makeJsonResponse({ ok: true, competition: { id: 'comp-1', name: 'Wintercompetitie', tournamentIds: ['t-1'] } });
      }
      if (u.endsWith('/competitions/comp-1')) {
        return makeJsonResponse({ ok: true, competition: { id: 'comp-1', name: 'Wintercompetitie', tournamentIds: ['t-1'] } });
      }
      return makeJsonResponse({ ok: true, pairId: 'p-1', pairLabel: 'Anna & Ben', pbn: '[Board "1"]' });
    });
    const opts = { workerUrl: 'https://worker.test', fetchImpl: mockFetch };

    const fin = await finalizeOnlineTournament('t-1', 'td-tok', opts);
    expect(fin.status).toBe('FINISHED');
    expect(fin.expiresAt).toBe('2027-01-28T20:00:00.000Z');
    expect(fin.standings).toHaveLength(1);

    const comp = await createOnlineCompetition('Wintercompetitie', 'td-tok', opts);
    expect(comp.id).toBe('comp-1');
    await addTournamentToCompetition('comp-1', 't-1', 'td-tok', opts);
    const loadedComp = await fetchOnlineCompetition('comp-1', opts);
    expect(loadedComp.name).toBe('Wintercompetitie');

    const pairRes = await fetchOnlinePairResult('t-1', 'p-1', 'td-tok', opts);
    expect(pairRes.pbn).toContain('[Board "1"]');

    const url = buildOnlinePairResultUrl('t-1', 'p-1', 'https://mybridge.test/');
    expect(url).toContain('onlineTournament=t-1');
    expect(url).toContain('pairResult=p-1');

    expect(calls[0]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/finalize', method: 'POST', header: 'td-tok' });
    expect(calls[1]).toMatchObject({ url: 'https://worker.test/competitions', method: 'POST', header: 'td-tok' });
    expect(calls[2]).toMatchObject({ url: 'https://worker.test/competitions/comp-1/tournaments', method: 'POST', header: 'td-tok' });
    expect(calls[3]).toMatchObject({ url: 'https://worker.test/competitions/comp-1', method: 'GET' });
    expect(calls[4]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/results/p-1', method: 'GET', header: 'td-tok' });
  });

  it('3. rendert Stap 5, Stap 6 en Stap 7 compact zonder losse QR-codes', () => {
    const detail: OnlineTournamentDetail = {
      id: 'online-567',
      title: 'Donderdagdrive',
      format: 'MP',
      rounds: 4,
      boardsPerRound: 4,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'RUNNING',
      currentRound: 2,
      approvedCount: 4,
      role: 'td',
      expiresAt: '2027-01-28T20:00:00.000Z',
      sessionPbn: '[Event "Donderdagdrive"]',
      registrations: [
        { id: 'p-1', pairId: 'p-1', playerName: 'Anna', partnerName: 'Ben', status: 'APPROVED' },
        { id: 'p-2', pairId: 'p-2', playerName: 'Cora', partnerName: 'Dirk', status: 'APPROVED' },
      ],
      tables: [
        { tableId: 'T1', nsPair: 'Anna & Ben', ewPair: 'Cora & Dirk', status: 'PLAYING' },
        { tableId: 'T2', nsPair: 'Eva & Fons', ewPair: 'Gert & Henk', status: 'PAUSED' },
      ],
      flags: [
        { flagId: 'f-1', tableId: 'T1', boardNo: 2, reason: 'Verzaking', status: 'OPEN' },
      ],
      standings: [
        { rank: 1, pairId: 'p-1', pairLabel: 'Anna & Ben', percentage: 64.2 },
        { rank: 2, pairId: 'p-2', pairLabel: 'Cora & Dirk', percentage: 51.0 },
      ],
    };

    const step5Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'online-567',
          tdToken: 'td-tok',
          initialDetail: detail,
          initialStep: 5,
        }),
      })
    );
    expect(step5Html).toContain('data-testid="td-step-panel-5"');
    expect(step5Html).toContain('data-testid="td-runtime-tables"');
    expect(step5Html).toContain('data-testid="td-room-pause-btn"');
    expect(step5Html).toContain('data-testid="td-room-resume-btn"');
    expect(step5Html).toContain('data-testid="td-advance-round-btn"');
    expect(step5Html).toContain('T1');
    expect(step5Html).toContain('PLAYING');
    expect(step5Html).not.toContain('data-testid="td-qr-code"');

    const step6Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'online-567',
          tdToken: 'td-tok',
          initialDetail: { ...detail, status: 'FINISHED' },
          initialStep: 6,
        }),
      })
    );
    expect(step6Html).toContain('data-testid="td-step-panel-6"');
    expect(step6Html).toContain('data-testid="td-standings-table"');
    expect(step6Html).toContain('data-testid="td-finalize-btn"');
    expect(step6Html).toContain('data-testid="td-expires-at"');
    expect(step6Html).toContain('data-testid="td-download-session-pbn-btn"');
    expect(step6Html).toContain('data-testid="td-competition-block"');

    const step7Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'online-567',
          tdToken: 'td-tok',
          initialDetail: { ...detail, status: 'FINISHED' },
          initialStep: 7,
        }),
      })
    );
    expect(step7Html).toContain('data-testid="td-step-panel-7"');
    expect(step7Html).toContain('data-testid="td-result-row-p-1"');
    expect(step7Html).toContain('data-testid="td-copy-result-link-p-1"');
    expect(step7Html).toContain('data-testid="td-download-pair-pbn-p-1"');
  });

  it('4. heeft 100% NL/EN/FR sleutelpariteit voor alle nieuwe Sessie 453 keys', () => {
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    for (const key of [
      'rondeVanLabel',
      'pauzeerZaalKnop',
      'hervatZaalKnop',
      'pauzeerTafelKnop',
      'hervatTafelKnop',
      'tafelActiesKnop',
      'stoelVervangenTitel',
      'nieuweNaamLabel',
      'resetTafelKnop',
      'flagsTitel',
      'nieuweFlagPlaceholder',
      'flagMeldenKnop',
      'flagOplossenKnop',
      'volgendeRondeKnop',
      'volgendeRondeBevestigTekst',
      'eindstandTitel',
      'vervaltOpLabel',
      'downloadZittingsPbnKnop',
      'competitieBlokTitel',
      'competitieNieuwPlaceholder',
      'competitieAanmakenKnop',
      'competitieToevoegenKnop',
      'kopieerResultatenlinkKnop',
      'downloadPaarPbnKnop',
    ]) {
      expect(nlKeys).toContain(key);
    }
  });
});
