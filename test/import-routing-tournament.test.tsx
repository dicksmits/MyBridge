import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { parsePBN, importeerVanPbn } from '../src/engine/pbn';
import { parseLIN } from '../src/utils/importers/linImporter';
import {
  analyseerEnParseImportBestand,
  createHistoricalTournamentFromPbn,
  createHistoricalTournamentFromLin,
} from '../src/engine/tournament/historicalTournament';
import { PbnModal, routeerImportBestand } from '../src/ui/components/PbnModal';
import { TournamentView } from '../src/ui/TournamentView';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';

const NBB_PBN_MET_SCORETABLE = `% PBN 2.1
% EXPORT
[Event "NBB Clubavond Paren"]
[Site "Utrecht"]
[Date "2026.11.14"]

[Board "1"]
[West "Van Dijk"]
[North "De Vries"]
[East "Bakker"]
[South "Jansen"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]
[Scoring "MP"]
[ScoreTable "PairId_NS\\2R;PairId_EW\\2R;Contract\\5L;Declarer\\1R;Result\\2R;Score_NS\\6R;Score_EW\\6R;MP_NS\\4R;MP_EW\\4R;Percentage_NS\\4R;Percentage_EW\\4R"]
 1  2 3NT   N  9    400   -400  3.0  1.0  75.0  25.0
 3  4 3NT   S  9    400   -400  3.0  1.0  75.0  25.0
 5  6 2NT   N  9    150   -150  0.0  4.0   0.0 100.0

[Event "#"]
[Site "#"]
[Date "#"]
[Board "2"]
[West "Smit"]
[North "Meijer"]
[East "Bos"]
[South "Visser"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "E:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]
[Scoring "MP"]
[ScoreTable "PairId_NS\\2R;PairId_EW\\2R;Contract\\5L;Declarer\\1R;Result\\2R;Score_NS\\6R;Score_EW\\6R;MP_NS\\4R;MP_EW\\4R;Percentage_NS\\4R;Percentage_EW\\4R"]
 1  4 4S    E 10   -420    420  1.0  3.0  25.0  75.0
 3  6 4S    E  9     50    -50  4.0  0.0 100.0   0.0
 5  2 4S    W 10   -420    420  1.0  3.0  25.0  75.0
`;

const PBN_ALLEEN_HANDEN = `
[Event "Oefensessie Club"]
[Site "Amsterdam"]
[Date "2026.11.14"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]

[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "E:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]
`;

const LIN_MET_RESULTATEN = `
vg|BBO Club Kampioenschap,Ronde 1,I,1,2,Team NZ,0,Team OW,0|
rs|3NN=,4SE=|
pn|Jansen,Van Dijk,De Vries,Bakker|
qx|o1|md|3SAKQJHT98D765C432,ST98HAKQJD432C765,S765H765DAKQJCT98,S432H432DT98CAKQJ|sv|0|
mb|1N|mb|p|mb|3N|mb|p|mb|p|mb|p|
pc|HQ|mc|9|
qx|o2|md|4SAKQJHT98D765C432,ST98HAKQJD432C765,S765H765DAKQJCT98,S432H432DT98CAKQJ|sv|n|
mb|1S|mb|p|mb|4S|mb|p|mb|p|mb|p|
pc|HT|mc|10|
`;

describe('Sessie 131 — Import-routing & Toernooischerm voor PBN ([ScoreTable]), LIN en RRS', () => {
  describe('1. Uniforme detectie & parsing van resultaten in PBN, LIN en RRS', () => {
    it('parset een multi-board NBB-PBN met [ScoreTable] en [North]/[South]/[East]/[West] spelerstags zonder crash', () => {
      const deals = parsePBN(NBB_PBN_MET_SCORETABLE);
      expect(deals).toHaveLength(2);

      // Spel 1
      expect(deals[0].board).toBe(1);
      expect(deals[0].players?.north).toBe('De Vries');
      expect(deals[0].players?.south).toBe('Jansen');
      expect(deals[0].players?.east).toBe('Bakker');
      expect(deals[0].players?.west).toBe('Van Dijk');
      expect(deals[0].scoreTable).toBeDefined();
      expect(deals[0].scoreTable).toHaveLength(3);
      expect(deals[0].scoreTable?.[0]).toMatchObject({
        pairNs: '1',
        pairEw: '2',
        contract: '3NT',
        declarer: 'N',
        result: 9,
        scoreNs: 400,
        scoreEw: -400,
        percentageNs: 75.0,
      });

      // SpelState import crasht niet op header-witregel voorafgaand aan [Board "1"]
      const spelState1 = importeerVanPbn(NBB_PBN_MET_SCORETABLE);
      expect(spelState1.board).toBe(1);
      expect(spelState1.event).toBe('NBB Clubavond Paren');
      expect(spelState1.deal.north).toHaveLength(13);
    });

    it('zet PBN [ScoreTable] om naar frequentiestaten en zaalresultaten in createHistoricalTournamentFromPbn', () => {
      const tour = createHistoricalTournamentFromPbn(NBB_PBN_MET_SCORETABLE);
      expect(tour.heeftResultaten).toBe(true);
      expect(tour.numBoards).toBe(2);

      // Bord 1 heeft 3 zaalresultaten: twee keer +400 (75%) en één keer +150 (0%)
      const board1 = tour.boards[0];
      expect(board1.frequencies).toHaveLength(2);
      expect(board1.frequencies[0]).toMatchObject({
        freq: 2,
        scoreNs: 400,
        scoreEw: -400,
        pctNs: 75.0,
        pctEw: 25.0,
      });
      expect(board1.frequencies[1]).toMatchObject({
        freq: 1,
        scoreNs: 150,
        scoreEw: -150,
        pctNs: 0.0,
        pctEw: 100.0,
      });
      expect(board1.tableResults).toHaveLength(3);
    });

    it('extraheert uitslagen en scores uit BBO .lin met rs| en mc| tags', () => {
      const linDeals = parseLIN(LIN_MET_RESULTATEN);
      expect(linDeals).toHaveLength(2);
      expect(linDeals[0].contract).toBe('3NT');
      expect(linDeals[0].declarer).toBe('N');
      expect(linDeals[0].tricksMade).toBe(9);
      expect(linDeals[0].scoreNs).toBe(400);

      expect(linDeals[1].contract).toBe('4S');
      expect(linDeals[1].declarer).toBe('E');
      expect(linDeals[1].tricksMade).toBe(10);
      expect(linDeals[1].scoreNs).toBe(-420);

      const linTour = createHistoricalTournamentFromLin(LIN_MET_RESULTATEN);
      expect(linTour.heeftResultaten).toBe(true);
      expect(linTour.boards).toHaveLength(2);
      expect(linTour.boards[0].frequencies.length).toBeGreaterThan(0);
      expect(linTour.boards[0].scoreNs).toBe(400);
    });

    it('onderscheidt bestanden zonder resultaten (heeftResultaten: false) van bestanden met resultaten (heeftResultaten: true)', () => {
      const zonderRes = analyseerEnParseImportBestand(PBN_ALLEEN_HANDEN, {
        bestandsnaam: 'oefenset.pbn',
      });
      expect(zonderRes.formaat).toBe('pbn');
      expect(zonderRes.heeftResultaten).toBe(false);
      expect(zonderRes.aantalSpellen).toBe(2);
      expect(zonderRes.aantalUitslagen).toBe(0);

      const metResPbn = analyseerEnParseImportBestand(NBB_PBN_MET_SCORETABLE, {
        bestandsnaam: 'clubavond.pbn',
      });
      expect(metResPbn.formaat).toBe('pbn');
      expect(metResPbn.heeftResultaten).toBe(true);
      expect(metResPbn.aantalSpellen).toBe(2);
      expect(metResPbn.aantalUitslagen).toBe(6);

      const metResLin = analyseerEnParseImportBestand(LIN_MET_RESULTATEN, {
        bestandsnaam: 'bbo-ronde1.lin',
      });
      expect(metResLin.formaat).toBe('lin');
      expect(metResLin.heeftResultaten).toBe(true);
      expect(metResLin.aantalSpellen).toBe(2);
      expect(metResLin.aantalUitslagen).toBeGreaterThanOrEqual(2);
    });
  });

  describe('2. Logisch Import-keuzescherm & Routing in PbnModal', () => {
    it('Scenario 1: Bestand met alleen handen (heeftResultaten === false) routeert direct naar de speeltafel zonder keuzescherm', () => {
      const onImporteerSpelState = vi.fn();
      const onImporteerToernooi = vi.fn();

      const html = renderToStaticMarkup(
        <PbnModal
          isOpen={true}
          onClose={() => {}}
          initieleImportTekst={PBN_ALLEEN_HANDEN}
          onImporteerSpelState={onImporteerSpelState}
          onImporteerToernooi={onImporteerToernooi}
        />
      );

      // Keuzescherm voor resultaten mag NIET getoond worden bij alleen handen
      expect(html).not.toContain('data-testid="import-keuzescherm"');
      expect(html).toContain('data-testid="importeer-direct-speeltafel-btn"');

      // Directe routering van een handen-bestand stuurt direct naar de speeltafel
      const route = routeerImportBestand(PBN_ALLEEN_HANDEN, {
        onImporteerSpelState,
        onImporteerToernooi,
      });
      expect(route.actie).toBe('direct-speeltafel');
      expect(onImporteerSpelState).toHaveBeenCalledTimes(1);
      expect(onImporteerToernooi).not.toHaveBeenCalled();
    });

    it('Scenario 2: Bestand met handen én resultaten (heeftResultaten === true) toont keuzescherm met "Open in Toernooischerm" en "Speel aan Speeltafel"', () => {
      const onImporteerSpelState = vi.fn();
      const onImporteerToernooi = vi.fn();

      const html = renderToStaticMarkup(
        <PbnModal
          isOpen={true}
          onClose={() => {}}
          initieleImportTekst={NBB_PBN_MET_SCORETABLE}
          initieleBestandsnaam="clubavond-nbb.pbn"
          onImporteerSpelState={onImporteerSpelState}
          onImporteerToernooi={onImporteerToernooi}
        />
      );

      expect(html).toContain('data-testid="import-keuzescherm"');
      expect(html).toContain('clubavond-nbb.pbn');
      expect(html).toContain('PBN');
      expect(html).toContain('2 spellen');
      expect(html).toContain('6 uitslagen');
      expect(html).toContain('data-testid="keuze-open-toernooischerm-btn"');
      expect(html).toContain('Open in Toernooischerm');
      expect(html).toContain('data-testid="keuze-speel-speeltafel-btn"');
      expect(html).toContain('Speel aan Speeltafel');

      // Routering van bestand met resultaten toont eerst keuzescherm en ondersteunt beide keuzes
      const routeKeuze = routeerImportBestand(NBB_PBN_MET_SCORETABLE, {
        bestandsnaam: 'clubavond-nbb.pbn',
        onImporteerSpelState,
        onImporteerToernooi,
      });
      expect(routeKeuze.actie).toBe('toon-keuzescherm');

      routeKeuze.kiesToernooischerm();
      expect(onImporteerToernooi).toHaveBeenCalledTimes(1);
      expect(onImporteerToernooi.mock.calls[0][0].boards).toHaveLength(2);

      routeKeuze.kiesSpeeltafel();
      expect(onImporteerSpelState).toHaveBeenCalledTimes(1);
    });
  });

  describe('3. Toernooischerm vrijgeven voor PBN ([ScoreTable]) en LIN naast RRS', () => {
    it('toont in TournamentView de frequentiestaat en zaalresultaten van een PBN met [ScoreTable] en van een LIN met resultaten', () => {
      const pbnTour = createHistoricalTournamentFromPbn(NBB_PBN_MET_SCORETABLE);
      let standing = createInitialTournamentStanding(pbnTour.numBoards);
      standing = recordBoardResult(standing, pbnTour.boards[0], 400, {
        contract: '3NT',
        declarer: 'S',
        tricks: 9,
      });

      const htmlPbn = renderToStaticMarkup(
        <TournamentView tournament={pbnTour} standing={standing} activeBoardIndex={0} />
      );
      const htmlPbnSpelen = renderToStaticMarkup(
        <TournamentView
          tournament={pbnTour}
          standing={standing}
          activeBoardIndex={0}
          initialBoardTab="spelen"
        />
      );

      expect(htmlPbn).toContain('NBB Clubavond Paren');
      expect(htmlPbn).toContain('data-testid="frequentiestaat-sectie"');
      expect(htmlPbn).toContain('75,0%');
      expect(htmlPbn).not.toContain('data-testid="zaalresultaten-tabel"');
      expect(htmlPbn).toContain('3SA');
      expect(htmlPbnSpelen).toContain('3NT');

      const linTour = createHistoricalTournamentFromLin(LIN_MET_RESULTATEN);
      let linStanding = createInitialTournamentStanding(linTour.numBoards);
      linStanding = recordBoardResult(linStanding, linTour.boards[0], 400, {
        contract: '3NT',
        declarer: 'N',
        tricks: 9,
      });

      const htmlLin = renderToStaticMarkup(
        <TournamentView tournament={linTour} standing={linStanding} activeBoardIndex={0} />
      );

      expect(htmlLin).toContain('BBO Club Kampioenschap');
      expect(htmlLin).toContain('data-testid="frequentiestaat-sectie"');
      expect(htmlLin).toContain('+400');
    });

    it('reset bij het laden van een nieuw toernooi alle gespeelde borden en schermt de handen en uitslagen van eerder gespeelde spelnummers weer volledig af', () => {
      // Toernooi 1 wordt ingeladen en Bord 1 wordt gespeeld
      const import1 = analyseerEnParseImportBestand(NBB_PBN_MET_SCORETABLE, {
        bestandsnaam: 'toernooi-1.pbn',
      });
      const tour1 = import1.tournament;

      let standing1 = createInitialTournamentStanding(tour1.numBoards, tour1.id);
      standing1 = recordBoardResult(standing1, tour1.boards[0], 400, {
        contract: '3NT',
        declarer: 'S',
        tricks: 9,
      });

      // In Toernooi 1 is Bord 1 gespeeld: resultaten (frequentiestaat) zijn direct zichtbaar, handen staan op tab Spelen
      const htmlTour1 = renderToStaticMarkup(
        <TournamentView tournament={tour1} standing={standing1} activeBoardIndex={0} />
      );
      const htmlTour1Spelen = renderToStaticMarkup(
        <TournamentView
          tournament={tour1}
          standing={standing1}
          activeBoardIndex={0}
          initialBoardTab="spelen"
        />
      );
      expect(htmlTour1).toContain('data-testid="frequentiestaat-sectie"');
      expect(htmlTour1Spelen).not.toContain('data-testid="hand-verdeling-afgeschermd"');
      expect(htmlTour1Spelen).toContain('data-testid="open-vierhanden-arena"');

      // Nu laadt de speler een tweede toernooi (bijv. LIN of ander PBN-bestand) dat óók een Bord 1 heeft
      const import2 = analyseerEnParseImportBestand(LIN_MET_RESULTATEN, {
        bestandsnaam: 'toernooi-2.lin',
      });
      const tour2 = import2.tournament;

      // Beide geïmporteerde toernooien moeten een eigen uniek toernooi-ID hebben
      expect(tour2.id).not.toBe(tour1.id);

      // Zelfs als de oude standing van Toernooi 1 nog wordt meegegeven aan TournamentView bij een wissel naar Toernooi 2,
      // mag Toernooi 2 NIET de gespeelde status/handen/uitslagen van Bord 1 uit Toernooi 1 tonen!
      const htmlTour2 = renderToStaticMarkup(
        <TournamentView tournament={tour2} standing={standing1} activeBoardIndex={0} />
      );
      const htmlTour2Resultaten = renderToStaticMarkup(
        <TournamentView
          tournament={tour2}
          standing={standing1}
          activeBoardIndex={0}
          initialBoardTab="resultaten"
        />
      );

      expect(htmlTour2).toContain('BBO Club Kampioenschap');
      expect(htmlTour2).toContain('0 / 2 gespeeld');
      expect(htmlTour2).toContain('data-testid="hand-verdeling-afgeschermd"');
      expect(htmlTour2).not.toContain('data-testid="open-vierhanden-arena"');
      expect(htmlTour2Resultaten).toContain('data-testid="spoiler-afscherming-banner"');
      expect(htmlTour2Resultaten).not.toContain('data-testid="frequentiestaat-sectie"');
    });
  });
});
