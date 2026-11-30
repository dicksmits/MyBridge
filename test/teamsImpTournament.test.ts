import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  berekenTeamsImpVoorBord,
  isViertallenTournament,
  berekenTeamsMatchStanding,
} from '../src/engine/tournament/teamsImpTournament';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import { haalVoorbeeldToernooi } from '../src/data/examplesRegistry';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { GameTable } from '../src/ui/components/GameTable';

describe('Opdracht 177 — Viertallen (IMP-Telling): Open vs Gesloten Kamer', () => {
  it('1. WBF IMP-berekening (Law 78B) tussen Open en Gesloten Kamer', () => {
    // Gelijkspel
    const gelijk = berekenTeamsImpVoorBord(400, 400);
    expect(gelijk.puntenVerschil).toBe(0);
    expect(gelijk.imps).toBe(0);

    // Kleine winst (+30 punten -> +1 IMP conform Law 78B schedule 20-40)
    const plus30 = berekenTeamsImpVoorBord(650, 620);
    expect(plus30.puntenVerschil).toBe(30);
    expect(plus30.imps).toBe(1);

    // Klein verlies (-30 punten -> -1 IMP)
    const min30 = berekenTeamsImpVoorBord(-430, -400);
    expect(min30.puntenVerschil).toBe(-30);
    expect(min30.imps).toBe(-1);

    // Manchevoldoening vs down (+450 punten -> +10 IMP)
    const mancheSwing = berekenTeamsImpVoorBord(400, -50);
    expect(mancheSwing.puntenVerschil).toBe(450);
    expect(mancheSwing.imps).toBe(10);

    // Tegengestelde mancheswing (-450 punten -> -10 IMP)
    const tegenManche = berekenTeamsImpVoorBord(-50, 400);
    expect(tegenManche.puntenVerschil).toBe(-450);
    expect(tegenManche.imps).toBe(-10);

    // Grote slem swing (+1530 punten -> +17 IMP conform Law 78B schedule 1500-1740)
    const slemSwing = berekenTeamsImpVoorBord(1430, -100);
    expect(slemSwing.puntenVerschil).toBe(1530);
    expect(slemSwing.imps).toBe(17);
  });

  it('2. Herkent voorbeeld-viertallen toernooi en lekt geen gegevens van ongespeelde spellen', () => {
    const voorbeeld = haalVoorbeeldToernooi('viertallen');
    expect(voorbeeld).toBeDefined();

    const tournament = createHistoricalTournamentFromPbn(voorbeeld!.pbnRaw, voorbeeld!.id);
    expect(isViertallenTournament(tournament)).toBe(true);

    const standing = berekenTeamsMatchStanding(tournament, {});
    expect(standing.isViertallen).toBe(true);
    expect(standing.totalBoards).toBe(6);
    expect(standing.playedBoardsCount).toBe(0);
    expect(standing.jouwTeamImps).toBe(0);
    expect(standing.tegenstanderImps).toBe(0);
    expect(standing.saldoImps).toBe(0);
    expect(standing.origOpenImps).toBe(0);
    expect(standing.origTegenstanderImps).toBe(0);
    expect(standing.origSaldoImps).toBe(0);

    // Alle 6 borden zijn initieel ongespeeld en tonen geen gelekte kamerdata
    expect(standing.boardComparisons).toHaveLength(6);
    const bord1 = standing.boardComparisons[0];
    expect(bord1.boardNumber).toBe(1);
    expect(bord1.isPlayedByUser).toBe(false);
    expect(bord1.origOpen).toBeUndefined();
    expect(bord1.closedRoom).toBeUndefined();
    expect(bord1.imps).toBe(0);
  });

  it('3. Werkt teamscore en IMP-saldo bij als de speler een spel speelt t.o.v. de Gesloten Kamer', () => {
    const voorbeeld = haalVoorbeeldToernooi('viertallen');
    const tournament = createHistoricalTournamentFromPbn(voorbeeld!.pbnRaw, voorbeeld!.id);
    let rolling = createInitialTournamentStanding(tournament.numBoards, tournament.id);

    // Speler speelt Bord 1 in de Open Kamer en behaalt +400 (bijv. 3SA gemaakt als NZ)
    const bord1 = tournament.boards[0];
    rolling = recordBoardResult(rolling, bord1, 400, {
      contract: '3NT',
      declarer: 'S',
      tricks: 9,
    });

    const standing = berekenTeamsMatchStanding(tournament, rolling.results);
    expect(standing.playedBoardsCount).toBe(1);

    // Bord 1 is nu gespeeld door de gebruiker:
    // Jouw Open (+400) minus Gesloten (-400) = +800 pt -> +13 IMP!
    const comp1 = standing.boardComparisons[0];
    expect(comp1.isPlayedByUser).toBe(true);
    expect(comp1.userOpen?.scoreNs).toBe(400);
    expect(comp1.closedRoom?.scoreNs).toBe(-400);
    expect(comp1.origOpen?.scoreNs).toBe(-430); // Origineel Open blijft behouden als referentie!
    expect(comp1.puntenVerschil).toBe(800);
    expect(comp1.imps).toBe(13);

    // Lopende stand: Jouw team staat op 13 IMP, tegenstanders op 0 IMP
    expect(standing.jouwTeamImps).toBe(13);
    expect(standing.tegenstanderImps).toBe(0);
    expect(standing.saldoImps).toBe(13);

    // Bord 2 is nog ongespeeld en bevat geen gelekte kamerdata
    const comp2 = standing.boardComparisons[1];
    expect(comp2.isPlayedByUser).toBe(false);
    expect(comp2.origOpen).toBeUndefined();
    expect(comp2.closedRoom).toBeUndefined();
  });

  it('4. Rendert het Viertallen Team-Scorebord en toont de vergelijking uitsluitend bord voor bord', () => {
    const voorbeeld = haalVoorbeeldToernooi('viertallen');
    const tournament = createHistoricalTournamentFromPbn(voorbeeld!.pbnRaw, voorbeeld!.id);

    // 1. Initiële weergave (nog geen borden gespeeld): tabel toont geen bordrijen maar de melding 'Nog geen spellen voltooid'
    const htmlLeeg = renderToStaticMarkup(
      createElement(TournamentTraining, { tournament })
    );

    expect(htmlLeeg).toContain('data-testid="viertallen-team-scorebord"');
    expect(htmlLeeg).toContain('Jouw Team (Open Kamer NZ)');
    expect(htmlLeeg).toContain('Tegenstanders (Gesloten Kamer NZ)');
    expect(htmlLeeg).toContain('data-testid="viertallen-vergelijking-tabel"');
    expect(htmlLeeg).toContain('Nog geen spellen voltooid');
    expect(htmlLeeg).not.toContain('data-testid="viertallen-bord-rij-1"');

    // 2. Weergave nadat speler bord 1 heeft gespeeld: uitsluitend bord 1 wordt zichtbaar in de tabel
    let rolling = createInitialTournamentStanding(tournament.numBoards, tournament.id);
    rolling = recordBoardResult(rolling, tournament.boards[0], 400, {
      contract: '3NT',
      declarer: 'S',
      tricks: 9,
    });

    const htmlGespeeld = renderToStaticMarkup(
      createElement(TournamentTraining, { tournament, standing: rolling })
    );

    expect(htmlGespeeld).toContain('+13 IMP');
    expect(htmlGespeeld).toContain('+800');
    expect(htmlGespeeld).toContain('data-testid="viertallen-bord-rij-1"');
    // Bord 2 is nog niet gespeeld en mag dus nog NIET in de tabel staan:
    expect(htmlGespeeld).not.toContain('data-testid="viertallen-bord-rij-2"');
  });

  it('5. Toernooibord start aan de Speeltafel altijd met een blanco veiling (auction niet vooraf voltooid)', () => {
    const voorbeeld = haalVoorbeeldToernooi('viertallen');
    const tournament = createHistoricalTournamentFromPbn(voorbeeld!.pbnRaw, voorbeeld!.id);
    const bord1 = tournament.boards[0];

    // Het toernooibord bevat in PBN historische contract- en biedgegevens:
    expect(bord1.contract).toBeDefined();
    expect(bord1.bids).toBeDefined();
    expect(bord1.bids!.length).toBeGreaterThan(0);

    // In toernooimodus moet het spel blanco starten zodat de speler zelf biedt:
    const htmlTable = renderToStaticMarkup(
      createElement(GameTable, {
        initialHanden: {
          Noord: bord1.deal.north,
          Oost: bord1.deal.east,
          Zuid: bord1.deal.south,
          West: bord1.deal.west,
        },
        initialBiedingen: undefined,
        autoStartMetInitialBiedingen: false,
        isToernooiModus: true,
        autoStartVeiling: false,
      })
    );

    // De Speeltafel bevindt zich in de veilingfase en heeft nog geen afgerond contract
    expect(htmlTable).toContain('data-testid="zuid-biedhand-vergroot"');
    expect(htmlTable).not.toContain('data-testid="topbar-contract-badge"');
  });
});
