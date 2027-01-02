import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  fetchOnlineTournaments,
  saveOnlineTournamentBoards,
  subscribeOnlineClientResponse,
  type OnlineClientResponseLog,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import {
  TdOnlineTournamentPanel,
  computeOnlinePreflightIssues,
} from '../src/components/TdOnlineTournamentPanel';
import { TdDashboard } from '../src/components/TdDashboard';

function makeJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_PBN = [
  '[Board "1"]',
  '[Dealer "N"]',
  '[Vulnerable "None"]',
  '[Deal "N:AKQ.JT9.876.5432 432.876.AKQ.JT98 876.543.JT9.AKQ7 JT95.AKQ2.5432.6"]',
  '',
  '[Board "2"]',
  '[Dealer "E"]',
  '[Vulnerable "NS"]',
  '[Deal "N:432.876.AKQ.JT98 876.543.JT9.AKQ7 JT95.AKQ2.5432.6 AKQ.JT9.876.5432"]',
].join('\n');

describe('Sessie 465 — Fysieke modus uitfaseren & online 7-stappen tools verbeteren', () => {
  it('1. onlineTournamentClient logt HTTP-status en errorCode naar globale listener en callback (succes & fout)', async () => {
    const events: OnlineClientResponseLog[] = [];
    const unsubscribe = subscribeOnlineClientResponse((entry) => {
      events.push(entry);
    });
    try {
      const okFetch = vi.fn(async () => makeJsonResponse({ ok: true, tournaments: [] }, 200));
      await fetchOnlineTournaments({ workerUrl: 'https://worker.test', fetchImpl: okFetch });

      const errFetch = vi.fn(async () =>
        makeJsonResponse({ ok: false, error: 'INVALID_BOARDS', message: 'bad pbn' }, 400)
      );
      await expect(
        fetchOnlineTournaments({ workerUrl: 'https://worker.test', fetchImpl: errFetch })
      ).rejects.toThrow();

      expect(events).toHaveLength(2);
      expect(events[0].status).toBe(200);
      expect(events[0].ok).toBe(true);
      expect(events[0].errorCode).toBeUndefined();
      expect(events[0].method).toBe('GET');

      expect(events[1].status).toBe(400);
      expect(events[1].ok).toBe(false);
      expect(events[1].errorCode).toBe('INVALID_BOARDS');
    } finally {
      unsubscribe();
    }
  });

  it('2. saveOnlineTournamentBoards retourneert pbnText voor directe preview en download in Stap 3', async () => {
    const mockFetch = vi.fn(async () =>
      makeJsonResponse({
        ok: true,
        boards: { source: 'GENERATED', count: 4, updatedAt: 1735550000000 },
      })
    );
    const res = await saveOnlineTournamentBoards(
      't-465',
      { mode: 'generate', count: 4 },
      'td-tok',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(res.pbnText).toBeDefined();
    expect(res.pbnText).toContain('[Deal "');
    expect(res.boardsCount).toBe(4);
  });

  it('3. computeOnlinePreflightIssues detecteert bordaantal-mismatch, ontbrekende paren en placeholder-namen', () => {
    const issues = computeOnlinePreflightIssues({
      boardsCount: 8,
      movementRounds: 3,
      movementBoardsPerRound: 4,
      pairCount: 4,
      hasBye: false,
      seating: [
        { pairNo: 1, pairId: 'p1' },
        { pairNo: 2, pairId: 'p2' },
        { pairNo: 3, pairId: null },
        { pairNo: 4, pairId: 'p4' },
      ],
      registrations: [
        { id: 'r1', pairId: 'p1', playerName: 'Speler 1', partnerName: 'Partner 1', status: 'APPROVED' },
        { id: 'r2', pairId: 'p2', playerName: 'Anna', partnerName: '', status: 'APPROVED' },
        { id: 'r4', pairId: 'p4', playerName: 'Cora', partnerName: 'Dirk', status: 'APPROVED' },
      ],
    });
    expect(issues.hasAnyIssue).toBe(true);
    expect(issues.boardCountMismatch).toEqual({ actual: 8, expected: 12 });
    expect(issues.missingPairNumbers).toEqual([3]);
    expect(issues.placeholderPairNumbers).toEqual([1, 2]);
  });

  it('4. Stap 3 toont alle 4 handen + Download zittings-PBN; Stap 4 & 5 tonen niet-blokkerende preflight-waarschuwing', () => {
    const detail: OnlineTournamentDetail = {
      id: 't-465',
      title: 'Online Clubdrive',
      format: 'MP',
      rounds: 3,
      boardsPerRound: 4,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'CLOSED',
      approvedCount: 3,
      role: 'td',
      movement: { type: 'HOWELL', pairCount: 4, hasBye: false, rounds: 3, boardsPerRound: 4 },
      boardsCount: 2,
      storedBoards: { source: 'PBN_IMPORT', count: 2, pbnText: SAMPLE_PBN },
      registrations: [
        { id: 'r1', pairId: 'p1', playerName: 'Speler 1', partnerName: '', status: 'APPROVED' },
        { id: 'r2', pairId: 'p2', playerName: 'Anna', partnerName: 'Ben', status: 'APPROVED' },
      ],
      seating: [
        { pairNo: 1, pairId: 'p1' },
        { pairNo: 2, pairId: 'p2' },
        { pairNo: 3, pairId: null },
        { pairNo: 4, pairId: null },
      ],
      currentRound: 1,
      tables: [{ tableId: 'T1', nsPair: '1', ewPair: '2', status: 'READY' }],
    };

    const step3Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-465',
          tdToken: 'tok',
          initialDetail: detail,
          initialStep: 3,
        }),
      })
    );
    expect(step3Html).toContain('data-testid="td-step3-download-pbn-btn"');
    expect(step3Html).toContain('data-testid="td-online-boards-preview"');
    expect(step3Html).toContain('Bord 1');
    expect(step3Html).toContain('Bord 2');
    expect(step3Html).toContain('O:');
    expect(step3Html).toContain('Z:');

    const step4Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-465',
          tdToken: 'tok',
          initialDetail: detail,
          initialStep: 4,
        }),
      })
    );
    expect(step4Html).toContain('data-testid="td-online-preflight-warning"');
    expect(step4Html).toContain('2 / 12');

    const step5Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-465',
          tdToken: 'tok',
          initialDetail: detail,
          initialStep: 5,
        }),
      })
    );
    expect(step5Html).toContain('data-testid="td-online-preflight-warning"');

    // NL / EN / FR sleutelpariteit
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    expect(Object.keys(enVertalingen.onlineTournaments ?? {}).sort()).toEqual(nlKeys);
    expect(Object.keys(frVertalingen.onlineTournaments ?? {}).sort()).toEqual(nlKeys);
    for (const key of [
      'spellenOverzichtTitel',
      'preflightTitel',
      'preflightBordenMismatch',
      'preflightOntbrekendeParen',
      'preflightPlaceholderNamen',
      'debugVulTestnamenKnop',
      'debugTestnamenIngevuldMelding',
      'geenOnlineToernooiGeselecteerd',
    ]) {
      expect(nlKeys).toContain(key);
    }
  });

  it('5. TdDashboard verbergt fysieke modus/oude flow en behoudt de gedeelde schil + Vul testnamen in Debug', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 'online-465',
          initialTdToken: 'tok-465',
          initialLastResponse: { status: 400, errorCode: 'INVALID_BOARDS', token: 'secret_tok' },
        }),
      })
    );

    // Online 7-stappen flowchart is de enige standaardweergave
    expect(html).toContain('data-testid="td-online-tournament-panel"');
    expect(html).toContain('data-testid="td-7step-stepper"');

    // Oude fysieke elementen zijn verborgen
    expect(html).not.toContain('data-testid="td-create-tournament-mode-select"');
    expect(html).not.toContain('data-testid="td-create-tournament-id-input"');
    expect(html).not.toContain('data-testid="td-setup-section"');
    expect(html).not.toContain('data-testid="td-open-loopbriefje-btn"');
    expect(html).not.toContain('data-testid="td-assign-table-btn"');
    expect(html).not.toContain('data-testid="td-save-pairs-btn"');
    expect(html).not.toContain('data-testid="td-generate-boards-btn"');

    // Gedeelde schil blijft volledig intact + nieuwe Vul testnamen knop in Debug
    expect(html).toContain('data-testid="td-logout-btn"');
    expect(html).toContain('data-testid="td-debug-panel"');
    expect(html).toContain('data-testid="td-worker-url-input"');
    expect(html).toContain('data-testid="td-player-base-url-input"');
    expect(html).toContain('data-testid="td-last-response-json"');
    expect(html).toContain('data-testid="td-addressbook-export-btn"');
    expect(html).toContain('data-testid="td-debug-backup-export-btn"');
    expect(html).toContain('data-testid="td-debug-fill-test-names-btn"');

    // Gevoelige tokens blijven gemaskeerd in debug JSON
    const rawIdx = html.indexOf('data-testid="td-last-response-json"');
    expect(html.slice(rawIdx)).not.toContain('secret_tok');
    expect(html.slice(rawIdx)).toContain('[redacted]');
  });
});
