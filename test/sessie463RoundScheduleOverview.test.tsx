import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  RoundScheduleOverview,
  buildRoundScheduleModel,
  formatBoardRange,
} from '../src/components/RoundScheduleOverview';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import type { OnlineTournamentDetail } from '../src/network/onlineTournamentClient';

describe('Sessie 463 — Overzicht ronden (Tafel × Ronde-matrix & Per paar)', () => {
  it('1. formatBoardRange berekent spelbereiken voor genummerde spelsets en behoudt letterseries', () => {
    expect(formatBoardRange(1, 4)).toBe('1–4');
    expect(formatBoardRange(2, 4)).toBe('5–8');
    expect(formatBoardRange('3', 3)).toBe('7–9');
    expect(formatBoardRange('A', 4)).toBe('A');
  });

  it('2. buildRoundScheduleModel bouwt tafelmatrix, BYE-rij en per-paar overzicht uit movement + pairSeating', () => {
    const model = buildRoundScheduleModel({
      movement: {
        type: 'HOWELL',
        pairCount: 5,
        hasBye: true,
        rounds: 5,
        boardsPerRound: 4,
      },
      seating: [
        { pairNo: 1, pairId: 'p1', label: 'Anna & Ben' },
        { pairNo: 2, pairId: 'p2', label: 'Cora & Dirk' },
        { pairNo: 3, pairId: 'p3', label: 'Eva & Fons' },
        { pairNo: 4, pairId: 'p4', label: 'Gert & Henk' },
        { pairNo: 5, pairId: 'p5', label: 'Ida & Jan' },
        { pairNo: 6, pairId: null, label: 'BYE' },
      ],
      registrations: [],
    });

    expect(model.rounds).toEqual([1, 2, 3, 4, 5]);
    expect(model.tables.length).toBeGreaterThanOrEqual(2);
    expect(model.hasByeRow).toBe(true);
    expect(model.pairs.filter((p) => !p.isBye)).toHaveLength(5);

    // Elke ronde heeft precies 1 stilzit-paar bij 5 paren
    for (const r of model.rounds) {
      const byePair = model.byeByRound[r];
      expect(typeof byePair).toBe('number');
      expect(model.pairMatrix[byePair as number][r].kind).toBe('bye');
    }
  });

  it('3. rendert Tafelmatrix, tab-switch, Markeer paar, Print-knop en Per paar-weergave met highlights', () => {
    const matrixHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(RoundScheduleOverview, {
          movement: {
            type: 'MITCHELL',
            pairCount: 4,
            hasBye: false,
            rounds: 2,
            boardsPerRound: 4,
            assignments: [
              { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
              { round: 1, tableId: 'T2', nsPairId: '3', ewPairId: '4', boardGroup: 2 },
              { round: 2, tableId: 'T1', nsPairId: '1', ewPairId: '4', boardGroup: 2 },
              { round: 2, tableId: 'T2', nsPairId: '3', ewPairId: '2', boardGroup: 1 },
            ],
          },
          seating: [
            { pairNo: 1, pairId: 'p1', label: 'Anna & Ben' },
            { pairNo: 2, pairId: 'p2', label: 'Cora & Dirk' },
            { pairNo: 3, pairId: 'p3', label: 'Eva & Fons' },
            { pairNo: 4, pairId: 'p4', label: 'Gert & Henk' },
          ],
          registrations: [],
          initialHighlightedPair: 1,
        }),
      })
    );

    expect(matrixHtml).toContain('data-testid="td-round-overview"');
    expect(matrixHtml).toContain('data-testid="td-round-view-table-btn"');
    expect(matrixHtml).toContain('data-testid="td-round-view-pair-btn"');
    expect(matrixHtml).toContain('data-testid="td-round-highlight-select"');
    expect(matrixHtml).toContain('data-testid="td-round-print-btn"');
    expect(matrixHtml).toContain('T1');
    expect(matrixHtml).toContain('R1');
    expect(matrixHtml).toContain('1–4');
    expect(matrixHtml).toContain('ring-sky-500');

    const pairHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(RoundScheduleOverview, {
          movement: {
            type: 'MITCHELL',
            pairCount: 4,
            hasBye: false,
            rounds: 2,
            boardsPerRound: 4,
            assignments: [
              { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
              { round: 1, tableId: 'T2', nsPairId: '3', ewPairId: '4', boardGroup: 2 },
            ],
          },
          seating: [
            { pairNo: 1, pairId: 'p1', label: 'Anna & Ben' },
            { pairNo: 2, pairId: 'p2', label: 'Cora & Dirk' },
            { pairNo: 3, pairId: 'p3', label: 'Eva & Fons' },
            { pairNo: 4, pairId: 'p4', label: 'Gert & Henk' },
          ],
          registrations: [],
          initialViewMode: 'pair',
        }),
      })
    );
    expect(pairHtml).toContain('data-testid="td-round-pair-matrix"');
    expect(pairHtml).toContain('T1 · NZ vs 2');
    expect(pairHtml).toContain('T1 · OW vs 1');
  });

  it('4. toont Overzicht ronden in Stap 4 (direct zichtbaar) en in Stap 5 (inklapbaar) met NL/EN/FR sleutelpariteit', () => {
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    for (const key of [
      'overzichtRondenTitel',
      'overzichtTabTafelmatrix',
      'overzichtTabPerPaar',
      'overzichtMarkeerPaar',
      'overzichtGeenMarkering',
      'overzichtToonNamen',
      'overzichtPrintKnop',
      'overzichtStilzitRij',
      'overzichtSpellenKort',
    ]) {
      expect(nlKeys).toContain(key);
    }

    const detail: OnlineTournamentDetail = {
      id: 't-463',
      title: 'Overzichtdrive',
      format: 'MP',
      rounds: 3,
      boardsPerRound: 4,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'CLOSED',
      approvedCount: 4,
      role: 'td',
      movement: { type: 'MITCHELL', pairCount: 4, hasBye: false, rounds: 3, boardsPerRound: 4 },
      seating: [
        { pairNo: 1, pairId: 'p1', label: 'Anna & Ben' },
        { pairNo: 2, pairId: 'p2', label: 'Cora & Dirk' },
        { pairNo: 3, pairId: 'p3', label: 'Eva & Fons' },
        { pairNo: 4, pairId: 'p4', label: 'Gert & Henk' },
      ],
      registrations: [],
    };

    const step4Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-463',
          tdToken: 'td-tok',
          initialDetail: detail,
          initialStep: 4,
        }),
      })
    );
    expect(step4Html).toContain('data-testid="td-round-overview"');

    const step5Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-463',
          tdToken: 'td-tok',
          initialDetail: { ...detail, status: 'RUNNING', currentRound: 1 },
          initialStep: 5,
        }),
      })
    );
    expect(step5Html).toContain('data-testid="td-step5-round-overview"');
    expect(step5Html).toContain('data-testid="td-round-overview"');
  });
});
