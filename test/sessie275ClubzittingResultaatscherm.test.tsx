import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { I18nProvider } from '../src/i18n';
import { parsePBN } from '../src/engine/pbn';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import {
  extraheerClubavondOverzicht,
  bouwClubavondFrequentiestaat,
  vergelijkClubavondResultaat,
  maakClubavondSpeelContext,
  maakClubavondReferentie,
} from '../src/engine/tournament/clubavondReplay';
import { ClubavondVergelijkingKaart } from '../src/ui/components/ClubavondVergelijkingKaart';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import { GameTable } from '../src/ui/components/GameTable';
import { TournamentView } from '../src/ui/TournamentView';
import { APP_SESSION, APP_VERSION } from '../src/config/version';
import type { FinalContract } from '../src/types/bidding';

const CLUBZITTING_OW_PBN = `% PBN 2.1
[Event "BC De Troef — Clubzitting"]
[Site "Utrecht"]
[Date "2026.12.01"]
[Scoring "MP"]

[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:KT3.AT9872.AJ.K9 54.Q.KQ9732.QJT7 Q976.J643.T4.A85 AJ82.K5.865.6432"]
[ScoreTable "Section;PairId_NS;PairId_EW;Names_NS;Names_EW;Contract;Declarer;Result;Score_NS;Score_EW;Percentage_NS;Percentage_EW"]
A 1 2 "Bakker - Visser" "Jansen - De Vries" 3H N 8 0 50 50.0 50.0
A 3 4 "Smit - Meijer" "Mulder - Bos" 3H N 8 0 50 50.0 50.0
A 5 6 "Koster - Dijk" "Peters - Hendriks" 2H N 8 110 0 100.0 0.0
A 7 8 "De Boer - Groot" "Vink - Vos" 3HX N 7 0 300 0.0 100.0
`;

const CONTRACT_3H_NOORD: FinalContract = {
  bod: { bieder: 'north', niveau: 3, kleur: 'hearts' },
  level: 3,
  suit: 'hearts',
  declarer: 'north',
  isDouble: false,
  isRedouble: false,
};

describe('Sessie 275 — Verfijning Clubzitting Resultaatscherm (Clubzitting, Terugknop & OW/NZ Scorevergelijking)', () => {
  describe('1. PBN tweekoloms-scorenormalisatie (Score_NS=0, Score_EW=50) & exacte OW-vergelijking met frequentietabel', () => {
    it('normaliseert Score_NS=0 / Score_EW=50 correct naar scoreNs=-50, scoreEw=+50 en OW eigenScore=+50', () => {
      const deals = parsePBN(CLUBZITTING_OW_PBN);
      expect(deals.length).toBe(1);
      const rijen = deals[0].scoreTable ?? [];
      expect(rijen[0].scoreNs).toBe(-50);
      expect(rijen[0].scoreEw).toBe(50);
      expect(rijen[2].scoreNs).toBe(110);
      expect(rijen[2].scoreEw).toBe(-110);
      expect(rijen[3].scoreNs).toBe(-300);
      expect(rijen[3].scoreEw).toBe(300);

      const tour = createHistoricalTournamentFromPbn(CLUBZITTING_OW_PBN, 'zitting-275');
      const overzicht = extraheerClubavondOverzicht(tour);
      const paarA2 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '2');
      expect(paarA2).toBeDefined();
      expect(paarA2!.borden[0].richting).toBe('EW');
      expect(paarA2!.borden[0].origineelResultaat).toMatchObject({
        contract: '3H',
        declarer: 'N',
        tricksMade: 8,
        scoreNs: -50,
        scoreEw: 50,
        eigenScore: 50,
        eigenPct: 50.0,
      });
    });

    it('rekent OW +100 (NZ -2) tegenover OW +50 (NZ -1 op de zitting) exact door als +50 voor OW met consistente Law 78A percentage en plaatsing', () => {
      const tour = createHistoricalTournamentFromPbn(CLUBZITTING_OW_PBN, 'zitting-275-ow');
      const overzicht = extraheerClubavondOverzicht(tour);
      const paarA2 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '2')!;
      const bord1 = paarA2.borden[0];
      const freq = bouwClubavondFrequentiestaat(bord1.board, 'A');

      // Frequentietabel Lijn A (4 paren): +110 (×1), -50 (×2), -300 (×1)
      expect(freq.map((r) => r.scoreNs)).toEqual([110, -50, -300]);

      // Jij speelt OW en houdt NZ op 3H -2 -> scoreNs = -100, OW = +100
      const cmp = vergelijkClubavondResultaat({
        richting: 'EW',
        spelerPaarLabel: '2',
        lijn: 'A',
        eigenResultaat: {
          contract: '3H',
          declarer: 'N',
          tricksMade: 7,
          scoreNs: -100,
        },
        clubavondResultaat: bord1.origineelResultaat,
        frequenties: freq,
      });

      // OW +100 vs OW +50 = +50 voor OW
      expect(cmp.status).toBe('beter');
      expect(cmp.eigenResultaat.eigenScore).toBe(100);
      expect(cmp.clubavondResultaat?.eigenScore).toBe(50);
      expect(cmp.verschilScore).toBe(50);
      // Verslaat 3 van de 4 paren (+110 ×1, -50 ×2), verliest alleen van -300 (×1) -> exact 75.0% (Law 78A), plaats 2 / 4
      expect(cmp.eigenResultaat.eigenPct).toBe(75.0);
      expect(cmp.verschilPct).toBe(25.0);
      expect(cmp.eigenPlaatsing).toMatchObject({
        eigenScore: 100,
        scoreNs: -100,
        eigenPct: 75.0,
        rangNummer: 2,
        totaalParen: 4,
      });
    });
  });

  describe('2. Consequente naamgeving "clubzitting" & knop "Terug naar de clubzitting" (NL / EN / FR)', () => {
    it('toont Vergelijking met clubzitting, Clubzittingresultaat, OW +100 vs +50 (+50) en tussenliggende eigen score in de frequentietabel', () => {
      const tour = createHistoricalTournamentFromPbn(CLUBZITTING_OW_PBN, 'zitting-275-kaart');
      const overzicht = extraheerClubavondOverzicht(tour);
      const paarA2 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '2')!;
      const ctx = maakClubavondSpeelContext(tour, paarA2, paarA2.borden[0]);
      const ref = maakClubavondReferentie(ctx);

      const nlHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubavondVergelijkingKaart
            referentie={ref}
            eigenResultaat={{
              contract: '3H',
              declarer: 'N',
              tricksMade: 7,
              scoreNs: -100,
            }}
            initialFreqOpen={true}
            testId="speeltafel-clubavond-vergelijking"
          />
        </I18nProvider>
      );

      expect(nlHtml).toContain('Vergelijking met clubzitting');
      expect(nlHtml).toContain('Clubzittingresultaat');
      expect(nlHtml).not.toContain('Vergelijking met clubavond');
      expect(nlHtml).not.toContain('Clubavondresultaat');
      expect(nlHtml).toContain('+100');
      expect(nlHtml).toContain('+50');
      expect(nlHtml).toContain('75.0%');
      expect(nlHtml).toContain('2 / 4');
      // Eigen tussenliggende score (-100 NZ / +100 OW) is zichtbaar ingevoegd in de frequentietabel
      expect(nlHtml).toContain('-100');

      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <ClubavondVergelijkingKaart
            referentie={ref}
            eigenResultaat={{ contract: '3H', declarer: 'N', tricksMade: 7, scoreNs: -100 }}
          />
        </I18nProvider>
      );
      expect(enHtml).toContain('Club Session Comparison');
      expect(enHtml).toContain('Club session result');

      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <ClubavondVergelijkingKaart
            referentie={ref}
            eigenResultaat={{ contract: '3H', declarer: 'N', tricksMade: 7, scoreNs: -100 }}
          />
        </I18nProvider>
      );
      expect(frHtml).toContain('Comparaison séance club');
      expect(frHtml).toContain('Résultat séance club');
    });

    it('toont "Overzicht" (NL/EN/FR) op de gele ScoreScreen-knop en plaatst spelerlabel op Oost-West op het resultaatscherm van een clubzitting', () => {
      const nlClubHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ScoreScreen
            contract={CONTRACT_3H_NOORD}
            tricksMade={7}
            vulnerability="None"
            boardNumber={1}
            isToernooiModus={true}
            isClubzitting={true}
            spelerLijn="EW"
            onNieuwSpel={() => {}}
            onTerugNaarToernooi={() => {}}
          />
        </I18nProvider>
      );

      expect(nlClubHtml).toContain('<span>Overzicht</span>');
      expect(nlClubHtml).not.toContain('Terug naar Toernooioverzicht');
      expect(nlClubHtml).toContain('Oost-West: (Speler (jij))');
      expect(nlClubHtml).not.toContain('Noord-Zuid: (Speler (jij))');
      expect(nlClubHtml).toContain('<span>Noord-Zuid:</span>');

      const enClubHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <ScoreScreen
            contract={CONTRACT_3H_NOORD}
            tricksMade={7}
            vulnerability="None"
            boardNumber={1}
            isToernooiModus={true}
            isClubzitting={true}
            spelerLijn="EW"
            onNieuwSpel={() => {}}
            onTerugNaarToernooi={() => {}}
          />
        </I18nProvider>
      );
      expect(enClubHtml).toContain('<span>Overview</span>');

      const frClubHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <ScoreScreen
            contract={CONTRACT_3H_NOORD}
            tricksMade={7}
            vulnerability="None"
            boardNumber={1}
            isToernooiModus={true}
            isClubzitting={true}
            spelerLijn="EW"
            onNieuwSpel={() => {}}
            onTerugNaarToernooi={() => {}}
          />
        </I18nProvider>
      );
      expect(frClubHtml).toContain('<span>Aperçu</span>');

      // Regulier toernooi (geen clubzitting) gebruikt eveneens het beknopte label Overzicht (Sessie 282)
      const regulierHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ScoreScreen
            contract={CONTRACT_3H_NOORD}
            tricksMade={7}
            vulnerability="None"
            boardNumber={1}
            isToernooiModus={true}
            onNieuwSpel={() => {}}
            onTerugNaarToernooi={() => {}}
          />
        </I18nProvider>
      );
      expect(regulierHtml).toContain('<span>Overzicht</span>');
      expect(regulierHtml).not.toContain('Terug naar Toernooioverzicht');
    });

    it('rendert op Desktop het GameTable-resultaatscherm voor een clubzitting met "Terug naar de clubzitting" en de OW-vergelijkingskaart', () => {
      const tour = createHistoricalTournamentFromPbn(CLUBZITTING_OW_PBN, 'zitting-275-gt');
      const overzicht = extraheerClubavondOverzicht(tour);
      const paarA2 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '2')!;
      const bord1 = paarA2.borden[0];
      const ctx = maakClubavondSpeelContext(tour, paarA2, bord1);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={{
              Noord: bord1.board.deal.north,
              Oost: bord1.board.deal.east,
              Zuid: bord1.board.deal.south,
              West: bord1.board.deal.west,
            }}
            gever="Noord"
            vulnerability="None"
            boardNumber={1}
            mensPositie="West"
            isToernooiModus={true}
            clubavondContext={ctx}
            initialFinalContract={CONTRACT_3H_NOORD}
            initialSlagenStand={{ nz: 7, ow: 6 }}
            initialResultaatGeopend={true}
            onTerugNaarToernooi={() => {}}
            viewportOverride={{ width: 1440, height: 900 }}
          />
        </I18nProvider>
      );

      expect(html).toContain('Terug naar de clubzitting');
      expect(html).not.toContain('Terug naar Toernooioverzicht');
      expect(html).toContain('data-testid="speeltafel-clubavond-vergelijking"');
      expect(html).toContain('Vergelijking met clubzitting');
      expect(html).toContain('Clubzittingresultaat');
      expect(html).toContain('+100');
      expect(html).toContain('+50');
      expect(html).toContain('75.0%');
    });

    it('toont op het toernooischerm de knop "Clubzitting Naspelen" (en geen "Clubavond") in NL, EN en FR', () => {
      const nlHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView initialSubTab="clubavond" />
        </I18nProvider>
      );
      expect(nlHtml).toContain('Clubzitting Naspelen');
      expect(nlHtml).not.toContain('Clubavond Naspelen');

      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentView initialSubTab="clubavond" />
        </I18nProvider>
      );
      expect(enHtml).toContain('Replay Club Session');

      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentView initialSubTab="clubavond" />
        </I18nProvider>
      );
      expect(frHtml).toContain('Rejouer Séance Club');
    });
  });

  describe('3. Versienummer & UI-standaard documentatie (Alpha 0.275)', () => {
    it('heeft APP_SESSION >= 275 en documenteert Sessie 275 in docs/ui-standaard.md', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(275);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);

      const uiStandaard = fs.readFileSync(
        path.resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Sessie 275');
      expect(uiStandaard).toContain('Terug naar de clubzitting');
    });
  });
});
