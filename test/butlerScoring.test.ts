import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  berekenDatumScore,
  berekenButlerVoorSpel,
  berekenButlerToernooiStand,
  berekenButlerEindstandVoorParen,
  formatDatumScore,
  formatButlerImp,
} from '../src/engine/butlerScoring';
import {
  createHistoricalTournamentFromPbn,
  createHistoricalTournamentFromRrs,
  createHistoricalTournamentFromLin,
} from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { TournamentView, type TournamentViewProps } from '../src/ui/TournamentView';
import { stelActieveTaalIn, t } from '../src/i18n';

const VOORBEELD_PBN_MET_ZAALRESULTATEN = `
[Event "Clubavond Butler Test"]
[Site "MyBridge"]
[Date "2026.11.19"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.AKQ2.AK2.A2 JT98.JT98.QT9.K3 7654.7654.876.Q4 3.3.J543.JT98765"]
[ScoreTable "Table;PairId_NS;PairId_EW;Contract;Declarer;Result;Score_NS"]
1 1 2 4H N 10 420
2 3 4 4H N 10 420
3 5 6 4H N 10 420
4 7 8 4H N 10 420
5 9 10 4H N 11 450
6 11 12 4H N 9 -50

[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:AKQ2.AKQ2.AK2.A2 JT98.JT98.QT9.K3 7654.7654.876.Q4 3.3.J543.JT98765"]
[ScoreTable "Table;PairId_NS;PairId_EW;Contract;Declarer;Result;Score_NS"]
1 1 2 3NT S 9 600
2 3 4 3NT S 9 600
3 5 6 3NT S 9 600
4 7 8 3NT S 9 600
`;

describe('Opdracht 186 — Butler-Telling (Datumscore & IMP-Uitslag) in Toernooien', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1) berekent de datumscore (afgerond gemiddelde) en laat bij >= 6 tafels de uiterste top- en bodemscore weg', () => {
    // Minder dan 6 tafels (4 tafels): geen extremen weglaten
    const vierTafels = [400, 420, 420, 440];
    expect(berekenDatumScore(vierTafels)).toBe(420);

    // 6 tafels met extreme uitschieters (+620 en -100):
    // Zonder extremen blijven [420, 420, 420, 420] over -> datumscore = 420
    const zesTafels = [620, 420, 420, 420, 420, -100];
    expect(berekenDatumScore(zesTafels)).toBe(420);

    // Zelfde 6 tafels met trimExtremes: false -> som = 620 + 4*420 - 100 = 2200; 2200 / 6 = 366.67 -> afgerond op 10-tal = 370
    expect(berekenDatumScore(zesTafels, { trimExtremes: false })).toBe(370);

    // 6 tafels met verschillende middenscores: [-50, 170, 420, 420, 430, 650]
    // Zonder -50 en 650: [170, 420, 420, 430] -> som = 1440 / 4 = 360
    expect(berekenDatumScore([-50, 170, 420, 420, 430, 650])).toBe(360);
  });

  it('2) zet (eigenScore - datumScore) om in IMPs volgens de officiële WBF Law 78B IMP-schaal', () => {
    const zaalScores = [650, 420, 420, 420, 420, -50]; // Datumscore = 420

    // Eigen score +620 vs datum +420 -> verschil +200 -> +5 IMP (WBF schaal 170..210)
    const winst = berekenButlerVoorSpel(620, zaalScores);
    expect(winst.datumScore).toBe(420);
    expect(winst.verschil).toBe(200);
    expect(winst.imps).toBe(5);
    expect(winst.aantalZaalScores).toBe(6);
    expect(winst.aantalGetrimd).toBe(1);

    // Eigen score +170 vs datum +420 -> verschil -250 -> -6 IMP (WBF schaal 220..260)
    const verlies = berekenButlerVoorSpel(170, zaalScores);
    expect(verlies.datumScore).toBe(420);
    expect(verlies.verschil).toBe(-250);
    expect(verlies.imps).toBe(-6);

    // Eigen score +420 vs datum +420 -> verschil 0 -> 0 IMP
    const gelijk = berekenButlerVoorSpel(420, zaalScores);
    expect(gelijk.imps).toBe(0);
    expect(formatDatumScore(420)).toBe('Datum: +420');
    expect(formatButlerImp(6)).toBe('+6 IMP');
    expect(formatButlerImp(-2)).toBe('-2 IMP');
  });

  it('3) berekent zowel IMP-score per spel als cumulatieve totaalstand (IMP) over gespeelde spellen in PBN, RRS en LIN', () => {
    const pbnTour = createHistoricalTournamentFromPbn(
      VOORBEELD_PBN_MET_ZAALRESULTATEN,
      'butler-pbn-test'
    );

    let standing = createInitialTournamentStanding(pbnTour.numBoards, pbnTour.id);
    // Spel 1: datumscore uit [420, 420, 420, 420, 450, -50] (getrimd: 4x 420) = +420.
    // Speler haalt +650 -> verschil +230 -> +6 IMP
    standing = recordBoardResult(standing, pbnTour.boards[0], 650, {
      contract: '4H',
      declarer: 'N',
      tricks: 11,
    });
    // Spel 2: datumscore uit [600, 600, 600, 600] = +600.
    // Speler haalt +550 -> verschil -50 -> -2 IMP
    standing = recordBoardResult(standing, pbnTour.boards[1], 550, {
      contract: '3NT',
      declarer: 'S',
      tricks: 9,
    });

    const butlerStand = berekenButlerToernooiStand(pbnTour, standing.results);
    expect(butlerStand.playedBoardsCount).toBe(2);
    expect(butlerStand.boardResults[0].datumScore).toBe(420);
    expect(butlerStand.boardResults[0].imps).toBe(6);
    expect(butlerStand.boardResults[0].cumulatiefImps).toBe(6);

    expect(butlerStand.boardResults[1].datumScore).toBe(600);
    expect(butlerStand.boardResults[1].imps).toBe(-2);
    expect(butlerStand.boardResults[1].cumulatiefImps).toBe(4);
    expect(butlerStand.totaalImps).toBe(4);

    // Controleer ook paren-eindstand in Butler-modus voor de simulator
    const parenButler = berekenButlerEindstandVoorParen([
      { spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 650 },
      { spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: 420 },
      { spelNummer: 1, tafelNummer: 3, nsPaar: 5, owPaar: 6, scoreNs: 420 },
      { spelNummer: 1, tafelNummer: 4, nsPaar: 7, owPaar: 8, scoreNs: 190 },
    ]);
    // Gemiddelde van [650, 420, 420, 190] = 1680 / 4 = 420 -> Paar 1 (+650) krijgt +6 IMP
    const paar1 = parenButler.find((p) => p.paarNummer === 1);
    expect(paar1?.totaalImps).toBe(6);
    expect(parenButler[0].paarNummer).toBe(1);

    // Controleer ook RRS en LIN toernooien met zaalresultaten
    const rrsTour = createHistoricalTournamentFromRrs(
      `[Tour]\nEvent=RRS Butler\n[Board 1]\ndealer=N\nvulnab=None\ndeal=N:AKQ2.AKQ2.AK2.A2 JT98.JT98.QT9.K3 7654.7654.876.Q4 3.3.J543.JT98765\nfr1=4^420^0^50.0^50.0\n`
    );
    const rrsButler = berekenButlerToernooiStand(rrsTour, {
      1: {
        boardNumber: 1,
        scoreNs: 420,
        scoreEw: -420,
        matchpointPctNs: 50,
        matchpointPctEw: 50,
        rankSummary: '',
      },
    });
    expect(rrsButler.boardResults[0].datumScore).toBe(420);
    expect(rrsButler.boardResults[0].imps).toBe(0);

    const linTour = createHistoricalTournamentFromLin(
      `qx|o1|md|3SAK2HAK2DAK2CA2,SJT9HJT9DQT9CK3,S765H765D876CQ4|sv|0|mb|4H|mb|p|mb|p|mb|p|mc|10|\n` +
        `qx|c1|md|3SAK2HAK2DAK2CA2,SJT9HJT9DQT9CK3,S765H765D876CQ4|sv|0|mb|4H|mb|p|mb|p|mb|p|mc|10|`
    );
    expect(linTour.boards).toHaveLength(1);
  });

  it('4) gebruikt t(...) vertalingen voor NL, EN en FR voor alle Butler- en telmethode-labels', () => {
    stelActieveTaalIn('nl');
    expect(t('toernooiTelling.parenMatchpoints')).toBe('Paren (Matchpoints %)');
    expect(t('toernooiTelling.butlerImp')).toBe('Butler (IMP t.o.v. datumscore)');
    expect(t('toernooiTelling.viertallenImp')).toBe('Viertallen (IMP Open/Gesloten)');

    stelActieveTaalIn('en');
    expect(t('toernooiTelling.parenMatchpoints')).toContain('Pairs (Matchpoints %)');
    expect(t('toernooiTelling.butlerImp')).toContain('Butler (IMP');
    expect(t('toernooiTelling.viertallenImp')).toContain('Teams (IMP');

    stelActieveTaalIn('fr');
    expect(t('toernooiTelling.parenMatchpoints')).toContain('Paires (Matchpoints %)');
    expect(t('toernooiTelling.butlerImp')).toContain('Butler (IMP');
    expect(t('toernooiTelling.viertallenImp')).toContain('Quatre (IMP');
  });

  it('5) toont de telmethode-schakelaar in het Toernooischerm en wisselt direct tussen Matchpoints (%) en Butler (IMP)', () => {
    const pbnTour = createHistoricalTournamentFromPbn(
      VOORBEELD_PBN_MET_ZAALRESULTATEN,
      'butler-ui-test'
    );
    let standing = createInitialTournamentStanding(pbnTour.numBoards, pbnTour.id);
    // Spel 1: datum +420, speler scoort +650 -> +6 IMP (100% MP)
    standing = recordBoardResult(standing, pbnTour.boards[0], 650, {
      contract: '4H',
      declarer: 'N',
      tricks: 11,
    });
    // Spel 2: datum +600, speler scoort +550 -> -2 IMP (0% MP)
    standing = recordBoardResult(standing, pbnTour.boards[1], 550, {
      contract: '3NT',
      declarer: 'S',
      tricks: 9,
    });

    // 1. Weergave in Matchpoints (%) modus
    const htmlMp = renderToStaticMarkup(
      React.createElement(TournamentTraining, {
        tournament: pbnTour,
        standing,
        initialScoringMethod: 'matchpoints',
      })
    );
    expect(htmlMp).toContain('data-testid="telmethode-schakelaar"');
    expect(htmlMp).toContain('Paren (Matchpoints %)');
    expect(htmlMp).toContain('Butler (IMP t.o.v. datumscore)');
    expect(htmlMp).toContain('Viertallen (IMP Open/Gesloten)');
    expect(htmlMp).toContain('data-testid="rolling-percentage-banner"');
    expect(htmlMp).toContain('50,0%');

    // 2. Weergave na wissel naar Butler (IMP t.o.v. datumscore)
    const htmlButler = renderToStaticMarkup(
      React.createElement(TournamentTraining, {
        tournament: pbnTour,
        standing,
        initialScoringMethod: 'butler',
      })
    );
    expect(htmlButler).toContain('data-testid="butler-scorebord"');
    expect(htmlButler).toContain('Datum: +420');
    expect(htmlButler).toContain('Datum: +600');
    expect(htmlButler).toContain('+6 IMP');
    expect(htmlButler).toContain('-2 IMP');
    // Cumulatief IMP-totaal (+6 - 2 = +4 IMP)
    expect(htmlButler).toContain('+4 IMP');

    // 3. Ook vanuit TournamentView beschikbaar
    const htmlView = renderToStaticMarkup(
      React.createElement<TournamentViewProps>(TournamentView, {
        tournament: pbnTour,
        standing,
      })
    );
    expect(htmlView).toContain('data-testid="telmethode-schakelaar"');
    expect(htmlView).toContain('Butler (IMP t.o.v. datumscore)');
  });
});
