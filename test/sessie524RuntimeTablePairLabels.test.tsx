import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

describe('Sessie 524 — Actieve tafels tonen echte paarlabels uit schema & indeling', () => {
  it('vult nsPair en ewPair in vanuit movement.assignments + seating + registrations wanneer runtime.tables — bevat', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_524',
          tournamentId: 't-524',
          initialDetail: {
            id: 't-524',
            title: 'Clubavond',
            format: 'MP',
            rounds: 3,
            boardsPerRound: 2,
            admissionMode: 'open',
            requiresJoinCode: false,
            status: 'RUNNING',
            currentRound: 1,
            approvedCount: 4,
            registrations: [
              { id: 'p1', pairId: 'p1', playerName: 'Jan', partnerName: 'Karin', status: 'APPROVED' },
              { id: 'p2', pairId: 'p2', playerName: 'Anna', partnerName: 'Bram', status: 'APPROVED' },
              { id: 'p3', pairId: 'p3', playerName: 'Eva', partnerName: 'Frank', status: 'APPROVED' },
              { id: 'p4', pairId: 'p4', playerName: 'Gert', partnerName: 'Hanna', status: 'APPROVED' },
            ],
            seating: [
              { pairNo: 1, pairId: 'p1' },
              { pairNo: 2, pairId: 'p2' },
              { pairNo: 3, pairId: 'p3' },
              { pairNo: 4, pairId: 'p4' },
            ],
            movement: {
              type: 'HOWELL',
              pairCount: 4,
              hasBye: false,
              rounds: 3,
              boardsPerRound: 2,
              assignments: [
                { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
                { round: 1, tableId: 'T2', nsPairId: '3', ewPairId: '4', boardGroup: 2 },
              ],
            },
            tables: [
              { tableId: 't-524-T1', nsPair: '—', ewPair: '—', status: 'READY' },
              { tableId: 't-524-T2', nsPair: '—', ewPair: '—', status: 'READY' },
            ],
            boards: [],
          },
          initialStep: 5,
        })
      )
    );

    expect(html).toContain('data-testid="td-runtime-row-t-524-T1"');
    expect(html).toContain('#1 Jan &amp; Karin');
    expect(html).toContain('#2 Anna &amp; Bram');
    expect(html).toContain('#3 Eva &amp; Frank');
    expect(html).toContain('#4 Gert &amp; Hanna');
  });
});
