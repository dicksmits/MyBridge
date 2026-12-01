import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { I18nProvider } from '../src/i18n';
import { TournamentView } from '../src/ui/TournamentView';
import { ClubavondReplayPanel } from '../src/ui/components/ClubavondReplayPanel';
import { ClubavondVergelijkingKaart } from '../src/ui/components/ClubavondVergelijkingKaart';
import { BoardTable } from '../src/ui/BoardTable';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import {
  extraheerClubavondOverzicht,
  bouwClubavondFrequentiestaat,
  vergelijkClubavondResultaat,
  maakClubavondSpeelContext,
  maakClubavondReferentie,
} from '../src/engine/tournament/clubavondReplay';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import { addCompletedGame, setActiveGameId, clearGameHistory } from '../src/store/gameHistoryStore';
import { historicalBoardToCompletedGame } from '../src/engine/tournament/historicalTournament';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

const CLUBAVOND_PBN = `% PBN 2.1
[Event "BC De Troef — Donderdagavond"]
[Site "Utrecht"]
[Date "2026.12.01"]
[Scoring "MP"]

[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:KT3.AT9872.AJ.K9 54.Q.KQ9732.QJT7 Q976.J643.T4.A85 AJ82.K5.865.6432"]
[ScoreTable "Section;PairId_NS;PairId_EW;Names_NS;Names_EW;Contract;Declarer;Result;Score_NS;Score_EW;Percentage_NS;Percentage_EW"]
A 1 2 "Jansen - De Vries" "Bakker - Visser" 4H N 10 420 -420 50.0 50.0
A 3 4 "Smit - Meijer" "Mulder - Bos" 4H N 11 450 -450 100.0 0.0
A 5 6 "Koster - Dijk" "Peters - Hendriks" 3H N 9 140 -140 0.0 100.0
B 1 2 "De Boer - Groot" "Vink - Vos" 4H N 9 -50 50 50.0 50.0

[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:AK72.864.AKQT.AQ Q3.KJ3.87652.974 854.AQT.J43.KJT3 JT96.9752.9.8652"]
[ScoreTable "Section;PairId_NS;PairId_EW;Names_NS;Names_EW;Contract;Declarer;Result;Score_NS;Score_EW;Percentage_NS;Percentage_EW"]
A 2 1 "Bakker - Visser" "Jansen - De Vries" 6NT N 12 1440 -1440 100.0 0.0
A 3 4 "Smit - Meijer" "Mulder - Bos" 3NT N 12 690 -690 0.0 100.0
`;

describe('Sessie 274 — Clubavond Naspelen: Compacte Paarkeuze, Inklapbaar Overzicht & Vergelijking met Clubavondresultaat', () => {
  beforeEach(() => {
    clearGameHistory();
  });

  describe('1. Pure engine: origineel clubavondresultaat, PBN-frequentietabel & vergelijking (NZ en OW)', () => {
    it('extraheert het originele clubavondresultaat en de lijn-specifieke frequentietabel uit PBN', () => {
      const tour = createHistoricalTournamentFromPbn(CLUBAVOND_PBN, 'club-274');
      const overzicht = extraheerClubavondOverzicht(tour);

      const paarA1 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '1');
      expect(paarA1).toBeDefined();

      const bord1 = paarA1!.borden.find((b) => b.boardNumber === 1)!;
      expect(bord1.origineelResultaat).toMatchObject({
        contract: '4H',
        declarer: 'N',
        tricksMade: 10,
        scoreNs: 420,
        scoreEw: -420,
        eigenScore: 420,
        eigenPct: 50.0,
      });

      const freqLijnA = bouwClubavondFrequentiestaat(tour.boards[0], 'A');
      expect(freqLijnA.map((f) => f.scoreNs)).toEqual([450, 420, 140]);

      const freqLijnB = bouwClubavondFrequentiestaat(tour.boards[0], 'B');
      expect(freqLijnB.map((f) => f.scoreNs)).toEqual([-50]);
    });

    it('berekent beter / gelijk / minder en plaatsing in de frequentietabel voor zowel NZ als OW', () => {
      const tour = createHistoricalTournamentFromPbn(CLUBAVOND_PBN, 'club-274-cmp');
      const overzicht = extraheerClubavondOverzicht(tour);
      const paarA1 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '1')!;

      // Bord 1 (NZ): clubavond was 4H N 10 (+420, 50.0%). Speler haalt 4H N 11 (+450, 100.0%, rang 1/3) -> Beter
      const bord1 = paarA1.borden[0];
      const freq1 = bouwClubavondFrequentiestaat(bord1.board, 'A');
      const cmpBeter = vergelijkClubavondResultaat({
        richting: 'NS',
        spelerPaarLabel: '1',
        lijn: 'A',
        eigenResultaat: { contract: '4H', declarer: 'N', tricksMade: 11, scoreNs: 450 },
        clubavondResultaat: bord1.origineelResultaat,
        frequenties: freq1,
      });
      expect(cmpBeter.status).toBe('beter');
      expect(cmpBeter.verschilScore).toBe(30);
      expect(cmpBeter.verschilPct).toBe(50);
      expect(cmpBeter.eigenPlaatsing?.rangNummer).toBe(1);
      expect(cmpBeter.eigenPlaatsing?.totaalParen).toBe(3);

      // Bord 1 (NZ): exact gelijk (+420)
      const cmpGelijk = vergelijkClubavondResultaat({
        richting: 'NS',
        spelerPaarLabel: '1',
        lijn: 'A',
        eigenResultaat: { contract: '4H', declarer: 'N', tricksMade: 10, scoreNs: 420 },
        clubavondResultaat: bord1.origineelResultaat,
        frequenties: freq1,
      });
      expect(cmpGelijk.status).toBe('gelijk');
      expect(cmpGelijk.verschilScore).toBe(0);
      expect(cmpGelijk.eigenPlaatsing?.rangNummer).toBe(2);

      // Bord 1 (NZ): minder (+140 vs +420)
      const cmpMinder = vergelijkClubavondResultaat({
        richting: 'NS',
        spelerPaarLabel: '1',
        lijn: 'A',
        eigenResultaat: { contract: '3H', declarer: 'N', tricksMade: 9, scoreNs: 140 },
        clubavondResultaat: bord1.origineelResultaat,
        frequenties: freq1,
      });
      expect(cmpMinder.status).toBe('minder');
      expect(cmpMinder.verschilScore).toBe(-280);
      expect(cmpMinder.eigenPlaatsing?.rangNummer).toBe(3);

      // Bord 2 (OW): clubavond was 6NT N 12 (scoreNs +1440 -> OW -1440, 0.0%).
      // Speler verdedigt beter en houdt ze op 3NT N 12 (scoreNs +690 -> OW -690, 100.0%, rang 1/2) -> Beter!
      const bord2 = paarA1.borden[1];
      const freq2 = bouwClubavondFrequentiestaat(bord2.board, 'A');
      const cmpOwBeter = vergelijkClubavondResultaat({
        richting: 'EW',
        spelerPaarLabel: '1',
        lijn: 'A',
        eigenResultaat: { contract: '3NT', declarer: 'N', tricksMade: 12, scoreNs: 690 },
        clubavondResultaat: bord2.origineelResultaat,
        frequenties: freq2,
      });
      expect(cmpOwBeter.status).toBe('beter');
      expect(cmpOwBeter.eigenResultaat.eigenScore).toBe(-690);
      expect(cmpOwBeter.verschilScore).toBe(750);
      expect(cmpOwBeter.eigenPlaatsing?.rangNummer).toBe(1);
      expect(cmpOwBeter.eigenPlaatsing?.totaalParen).toBe(2);
    });
  });

  describe('2. Compacte paarkeuze & inklapbaar parenoverzicht zodra een paar is gekozen', () => {
    it('toont compacte paar-pills wanneer nog geen paar is gekozen, en klapt het overzicht in met samenvattingsregel + Wijzig paar zodra een paar is geselecteerd', () => {
      const tour = createHistoricalTournamentFromPbn(CLUBAVOND_PBN, 'club-274-ui');
      const overzicht = extraheerClubavondOverzicht(tour);
      const paarA1 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '1')!;

      // Zonder geselecteerd paar: compacte paarkiezer is open (geen grote min-h-[60px] kaarten)
      const openHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubavondReplayPanel
            tournament={tour}
            selectedLijn="A"
            onSelectLijn={() => {}}
            selectedPaarId={null}
            onSelectPaarId={() => {}}
            onTriggerBestandLaden={() => {}}
            onLaadVoorbeeldClubavond={() => {}}
            onSluitToernooi={() => {}}
            onSpeelBord={() => {}}
          />
        </I18nProvider>
      );

      expect(openHtml).toContain('data-testid="clubavond-paar-kiezer"');
      expect(openHtml).toContain('data-testid="clubavond-paar-optie-A-1"');
      expect(openHtml).not.toContain('min-h-[60px]');

      // Met geselecteerd paar: parenoverzicht is ingeklapt, samenvattingsregel + Wijzig paar zichtbaar
      const ingeklaptHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubavondReplayPanel
            tournament={tour}
            selectedLijn="A"
            onSelectLijn={() => {}}
            selectedPaarId={paarA1.id}
            onSelectPaarId={() => {}}
            onTriggerBestandLaden={() => {}}
            onLaadVoorbeeldClubavond={() => {}}
            onSluitToernooi={() => {}}
            onSpeelBord={() => {}}
          />
        </I18nProvider>
      );

      expect(ingeklaptHtml).toContain('data-testid="clubavond-actief-paar-balk"');
      expect(ingeklaptHtml).toContain('Paar 1 · Lijn A');
      expect(ingeklaptHtml).toContain('data-testid="clubavond-wijzig-paar-btn"');
      expect(ingeklaptHtml).toContain('Wijzig paar');
      expect(ingeklaptHtml).not.toContain('data-testid="clubavond-paar-kiezer"');
      expect(ingeklaptHtml).toContain('data-testid="clubavond-spellenlijst"');

      // Ook meertalig in EN en FR
      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentView
            tournament={tour}
            initialSubTab="clubavond"
            selectedClubavondLijn="A"
            selectedClubavondPaarId={paarA1.id}
          />
        </I18nProvider>
      );
      expect(enHtml).toContain('Change pair');
      expect(enHtml).toContain('Frequency Table');

      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentView
            tournament={tour}
            initialSubTab="clubavond"
            selectedClubavondLijn="A"
            selectedClubavondPaarId={paarA1.id}
          />
        </I18nProvider>
      );
      expect(frHtml).toContain('Changer de paire');
      expect(frHtml).toContain('Table de fréquences');
    });
  });

  describe('3. Frequentietabel per spel & compacte vergelijking op de spellenlijst', () => {
    it('toont de PBN-frequentietabel per spel en een directe Beter/Gelijk/Minder-vergelijking zodra een bord is gespeeld', () => {
      const tour = createHistoricalTournamentFromPbn(CLUBAVOND_PBN, 'club-274-freq');
      const overzicht = extraheerClubavondOverzicht(tour);
      const paarA1 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '1')!;

      let standing = createInitialTournamentStanding(2, tour.id, { spelerPaarNummer: 1 });
      standing = recordBoardResult(standing, tour.boards[0], 450, {
        contract: '4H',
        declarer: 'N',
        tricks: 11,
        playerSeat: 'S',
        playedLine: 'NS',
      });

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubavondReplayPanel
            tournament={tour}
            standing={standing}
            selectedLijn="A"
            onSelectLijn={() => {}}
            selectedPaarId={paarA1.id}
            onSelectPaarId={() => {}}
            onTriggerBestandLaden={() => {}}
            onLaadVoorbeeldClubavond={() => {}}
            onSluitToernooi={() => {}}
            onSpeelBord={() => {}}
            initialOpenFreqBoard={1}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="clubavond-freq-toggle-1"');
      expect(html).toContain('data-testid="clubavond-freq-tabel-1"');
      expect(html).toContain('+450');
      expect(html).toContain('+420');
      expect(html).toContain('+140');
      expect(html).toContain('data-testid="clubavond-vergelijking-badge-1"');
      expect(html).toContain('Beter');
    });
  });

  describe('4. Vergelijking na spelen (Speeltafel) & tijdens analyseren (Analysetafel)', () => {
    it('rendert de ClubavondVergelijkingKaart met gespeeld/geanalyseerd resultaat, clubavondresultaat en frequentietabel, ook op de Analysetafel', () => {
      const tour = createHistoricalTournamentFromPbn(CLUBAVOND_PBN, 'club-274-analyse');
      const overzicht = extraheerClubavondOverzicht(tour);
      const paarA1 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '1')!;
      const bord1 = paarA1.borden[0];
      const ctx1 = maakClubavondSpeelContext(tour, paarA1, bord1);
      const ref1 = maakClubavondReferentie(ctx1);

      expect(ctx1.frequenties.length).toBe(3);
      expect(ctx1.origineelResultaat?.scoreNs).toBe(420);

      // Directe vergelijkingskaart (gebruikt op zowel Speeltafel-resultaat als Analysetafel)
      const kaartHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubavondVergelijkingKaart
            referentie={ref1}
            eigenResultaat={{
              contract: '4H',
              declarer: 'N',
              tricksMade: 11,
              scoreNs: 450,
            }}
            initialFreqOpen={true}
            testId="speeltafel-clubavond-vergelijking"
          />
        </I18nProvider>
      );

      expect(kaartHtml).toContain('data-testid="speeltafel-clubavond-vergelijking"');
      expect(kaartHtml).toContain('Beter');
      expect(kaartHtml).toContain('4♥');
      expect(kaartHtml).toContain('Paar 1 · Lijn A');
      expect(kaartHtml).toContain('+450');
      expect(kaartHtml).toContain('+420');
      expect(kaartHtml).toContain('1 / 3');

      // Analysetafel (BoardTable) toont de clubavond-vergelijking wanneer het actieve spel een clubavondReferentie heeft
      const completed = {
        ...historicalBoardToCompletedGame(bord1.board, tour.title),
        id: 'club-274-analyse-b1',
        score: 450,
        tricksMade: 11,
        clubavondReferentie: ref1,
      };
      addCompletedGame(completed);
      setActiveGameId(completed.id);

      const analyseHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );

      expect(analyseHtml).toContain('data-testid="analysetafel-clubavond-vergelijking"');
      expect(analyseHtml).toContain('Paar 1 · Lijn A');
      expect(analyseHtml).toContain('+420');
    });
  });

  describe('5. Versienummer & UI-standaard documentatie (Alpha 0.274)', () => {
    it('heeft APP_SESSION >= 274 en documenteert Sessie 274 in docs/ui-standaard.md', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(274);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);

      const uiStandaard = fs.readFileSync(
        path.resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Sessie 274');
      expect(uiStandaard).toContain('Wijzig paar');
    });
  });
});
