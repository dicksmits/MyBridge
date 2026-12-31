import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  DEFAULT_SEEDING_PENALTY_WEIGHTS,
  buildMeetingKey,
  createSeededRng,
  fisherYatesShuffle,
  generateSeating,
  mapSeatingToMovementTables,
  scoreSeating,
  type CompetitionHistory,
  type SeatingSlotInput,
} from '../src/engine/tournament/seeding';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import type { OnlineTournamentDetail } from '../src/network/onlineTournamentClient';

const SAMPLE_PAIRS: SeatingSlotInput[] = [
  { pairId: 'p-1', playerName: 'Anna', partnerName: 'Ben' },
  { pairId: 'p-2', playerName: 'Cora', partnerName: 'Dirk' },
  { pairId: 'p-3', playerName: 'Eva', partnerName: 'Fons' },
  { pairId: 'p-4', playerName: 'Gert', partnerName: 'Henk' },
  { pairId: 'p-5', playerName: 'Ida', partnerName: 'Jan' },
  { pairId: 'p-6', playerName: 'Karin', partnerName: 'Leo' },
];

function makeDetail(status: OnlineTournamentDetail['status'], currentRound = 0): OnlineTournamentDetail {
  return {
    id: 'tour-477',
    title: 'WIP2000 Testdrive',
    format: 'MP',
    status,
    currentRound,
    rounds: 2,
    boardsPerRound: 4,
    admissionMode: 'open',
    requiresJoinCode: false,
    registrations: [
      { id: 'p-1', pairId: 'p-1', playerName: 'Anna', partnerName: 'Ben', status: 'APPROVED' },
      { id: 'p-2', pairId: 'p-2', playerName: 'Cora', partnerName: 'Dirk', status: 'APPROVED' },
      { id: 'p-3', pairId: 'p-3', playerName: 'Eva', partnerName: 'Fons', status: 'APPROVED' },
      { id: 'p-4', pairId: 'p-4', playerName: 'Gert', partnerName: 'Henk', status: 'APPROVED' },
    ],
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
    seating: [],
    pendingCount: 0,
    approvedCount: 4,
  };
}

describe('Sessie 477 — Willekeurig indelen (Fisher-Yates) & datamodel competitie-ontmoetingen', () => {
  it('1. fisherYatesShuffle muteert input niet, behoudt alle paren en is reproduceerbaar met seed', () => {
    const input = ['p-1', 'p-2', 'p-3', 'p-4', 'p-5', 'p-6'];
    const snapshot = [...input];

    const run1 = fisherYatesShuffle(input, createSeededRng('seed-477'));
    const run2 = fisherYatesShuffle(input, createSeededRng('seed-477'));
    const run3 = fisherYatesShuffle(input, createSeededRng('seed-other'));

    expect(input).toEqual(snapshot);
    expect(run1).toEqual(run2);
    expect([...run1].sort()).toEqual([...input].sort());
    expect(run1).not.toEqual(run3);
  });

  it('2. buildMeetingKey normaliseert paar-combinaties alfabetisch tot pairA::pairB', () => {
    expect(buildMeetingKey('p-2', 'p-1')).toBe('p-1::p-2');
    expect(buildMeetingKey('p-1', 'p-2')).toBe('p-1::p-2');
    expect(buildMeetingKey(' zeta ', ' alpha ')).toBe('alpha::zeta');
  });

  it('3. scoreSeating berekent 0 zonder historie en telt herhaling, kwadratische 3e+ straf, sit-out en richting', () => {
    const seating = [
      { pairNo: 1, pairId: 'p-1', label: 'Anna & Ben' },
      { pairNo: 2, pairId: 'p-2', label: 'Cora & Dirk' },
      { pairNo: 3, pairId: 'p-3', label: 'Eva & Fons' },
      { pairNo: 4, pairId: null, label: 'BYE' },
    ];

    expect(scoreSeating(seating, {}, DEFAULT_SEEDING_PENALTY_WEIGHTS)).toBe(0);

    const historyRepeat2: CompetitionHistory = {
      meetingCounts: { [buildMeetingKey('p-1', 'p-2')]: 1 },
      sitOutCounts: { 'p-3': 1 },
      nsCounts: { 'p-1': 2, 'p-3': 1 },
    };
    const score2 = scoreSeating(seating, historyRepeat2, {
      repeatMeeting: 10,
      repeatedSitOut: 15,
      sameDirection: 2,
      extraRepeatMeetingQuadratic: 10,
    });
    // p-1 vs p-2 (prev=1): 1*10 = 10
    // p-3 BYE (prev=1): 1*15 = 15 (speelt geen NZ tijdens een stilzitronde)
    // NS: p-1 (2*2=4)
    expect(score2).toBe(29);

    const historyRepeat3: CompetitionHistory = {
      meetingCounts: { [buildMeetingKey('p-1', 'p-2')]: 2 },
    };
    const score3 = scoreSeating(seating, historyRepeat3, {
      repeatMeeting: 10,
      repeatedSitOut: 15,
      sameDirection: 2,
      extraRepeatMeetingQuadratic: 10,
    });
    // p-1 vs p-2 (prev=2 => 3e ontmoeting): 2*10 + (2-1)^2 * 10 = 30
    expect(score3).toBe(30);
    expect(score3).toBeGreaterThan(20);
  });

  it('4. generateSeating ondersteunt random en competition-balanced fallback, met BYE op het einde', () => {
    const oddPairs = SAMPLE_PAIRS.slice(0, 5);
    const r1 = generateSeating(oddPairs, { pairCount: 6 }, { seedingMode: 'random', seed: 42 });
    const r2 = generateSeating(oddPairs, { pairCount: 6 }, { seedingMode: 'random', seed: 42 });
    const balFallback = generateSeating(
      oddPairs,
      { pairCount: 6 },
      { seedingMode: 'competition-balanced', seed: 42 }
    );

    expect(r1).toHaveLength(6);
    expect(r1[5].pairId).toBeNull();
    expect(r1).toEqual(r2);
    expect(balFallback).toEqual(r1);
    expect(
      r1
        .slice(0, 5)
        .map((s) => s.pairId)
        .sort()
    ).toEqual(oddPairs.map((p) => p.pairId).sort());
  });

  it('5. mapSeatingToMovementTables koppelt geschudde paren aan <tournamentId>-T<n>-tafels', () => {
    const seating = generateSeating(
      SAMPLE_PAIRS.slice(0, 4),
      { pairCount: 4 },
      { seedingMode: 'random', seed: 'map-477' }
    );
    const mapped = mapSeatingToMovementTables(
      seating,
      {
        tournamentId: 'tour-477',
        assignments: [
          { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
          { round: 1, tableId: 'T2', nsPairId: '3', ewPairId: '4', boardGroup: 2 },
        ],
      }
    );

    expect(mapped[0].tableId).toBe('tour-477-T1');
    expect(mapped[1].tableId).toBe('tour-477-T2');
    expect(mapped[0].nsPairId).toBe(seating[0].pairId);
    expect(mapped[0].ewPairId).toBe(seating[1].pairId);
    expect(mapped[1].nsPairId).toBe(seating[2].pairId);
    expect(mapped[1].ewPairId).toBe(seating[3].pairId);
  });

  it('6. TdOnlineTournamentPanel toont knop Opnieuw willekeurig indelen alleen vóór start', () => {
    const openHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'tour-477',
          tdToken: 'tdk_477',
          initialDetail: makeDetail('OPEN', 0),
          initialStep: 4,
        }),
      })
    );
    expect(openHtml).toContain('data-testid="td-seating-reshuffle-btn"');

    const runningHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'tour-477',
          tdToken: 'tdk_477',
          initialDetail: makeDetail('RUNNING', 1),
          initialStep: 4,
        }),
      })
    );
    expect(runningHtml).not.toContain('data-testid="td-seating-reshuffle-btn"');

    expect(nlVertalingen.onlineTournaments.opnieuwWillekeurigIndelenKnop).toBeTruthy();
    expect(enVertalingen.onlineTournaments?.opnieuwWillekeurigIndelenKnop).toBeTruthy();
    expect(frVertalingen.onlineTournaments?.opnieuwWillekeurigIndelenKnop).toBeTruthy();
    expect(nlVertalingen.onlineTournaments.indelingOpnieuwGeschudMelding).toBeTruthy();
    expect(enVertalingen.onlineTournaments?.indelingOpnieuwGeschudMelding).toBeTruthy();
    expect(frVertalingen.onlineTournaments?.indelingOpnieuwGeschudMelding).toBeTruthy();
  });
});
