import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { I18nProvider } from '../src/i18n';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import {
  extraheerClubavondOverzicht,
  maakInitieleToernooiSessies,
  laadHistorischToernooiInSessies,
  laadClubzittingInSessies,
  sluitHistorischToernooiInSessies,
  sluitClubzittingInSessies,
  registreerBordResultaatInSessies,
} from '../src/engine/tournament/clubavondReplay';
import { TournamentView } from '../src/ui/TournamentView';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

const HISTORISCH_PBN = `% PBN 2.1
[Event "NK Paren Finale 2025"]
[Site "Utrecht"]
[Date "2025.11.15"]
[Scoring "MP"]

[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.AKQ2.AK2.A2 JT98.JT98.QJ3.K3 7654.7654.T94.Q4 3.3.8765.JT98765"]
[Contract "3NT"]
[Declarer "N"]
[Result "10"]
{Educatieve noot: speel op tijd de ruiten vrij.}
[ScoreTable "PairId_NS;PairId_EW;Contract;Declarer;Result;Score_NS;Percentage_NS;Percentage_EW"]
1 2 3NT N 10 430 100.0 0.0
3 4 3NT N 9 400 50.0 50.0
5 6 4H N 9 -50 0.0 100.0

[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:KQJ2.987.A54.KQ2 987.AKQ2.KJ3.876 A654.654.Q92.A54 T3.JT3.T876.JT93"]
[Contract "2S"]
[Declarer "N"]
[Result "9"]
[ScoreTable "PairId_NS;PairId_EW;Contract;Declarer;Result;Score_NS;Percentage_NS;Percentage_EW"]
1 2 2S N 9 140 100.0 0.0
3 4 2S N 8 110 0.0 100.0
`;

const CLUBZITTING_PBN = `% PBN 2.1
[Event "BC De Troef — Dinsdagzitting"]
[Site "Haarlem"]
[Date "2026.12.01"]
[Scoring "MP"]

[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:KT3.AT9872.AJ.K9 54.Q.KQ9732.QJT7 Q976.J643.T4.A85 AJ82.K5.865.6432"]
[ScoreTable "Section;PairId_NS;PairId_EW;Names_NS;Names_EW;Contract;Declarer;Result;Score_NS;Score_EW;Percentage_NS;Percentage_EW"]
A 1 2 "Bakker - Visser" "Jansen - De Vries" 3H N 8 0 50 50.0 50.0
A 3 4 "Smit - Meijer" "Mulder - Bos" 2H N 8 110 0 100.0 0.0
`;

describe('Sessie 276 — Opschonen Historische Toernooien: Onafhankelijke Wedstrijden, Minder Ruis & Beter Contrast', () => {
  describe('1. Volledige scheiding & zelfstandig schakelen tussen Historische Toernooien en Clubzitting Naspelen', () => {
    it('beheert in de pure sessiestate een historisch toernooi en een clubzitting volledig onafhankelijk (laden, scoren en sluiten zonder vermenging)', () => {
      const histTour = createHistoricalTournamentFromPbn(HISTORISCH_PBN, 'hist-276');
      const clubTour = createHistoricalTournamentFromPbn(CLUBZITTING_PBN, 'club-276');

      let sessies = maakInitieleToernooiSessies();
      sessies = laadHistorischToernooiInSessies(sessies, histTour, 5);
      expect(sessies.historisch.tournament?.id).toBe('hist-276');
      expect(sessies.historisch.standing?.tournamentId).toBe('hist-276');
      expect(sessies.clubzitting.tournament).toBeNull();
      expect(sessies.clubzitting.standing).toBeUndefined();

      // Laad een clubzitting terwijl het historische toernooi actief blijft
      sessies = laadClubzittingInSessies(sessies, clubTour);
      expect(sessies.historisch.tournament?.id).toBe('hist-276');
      expect(sessies.clubzitting.tournament?.id).toBe('club-276');
      expect(sessies.clubzitting.standing?.tournamentId).toBe('club-276');

      // Registreer een bordresultaat op de clubzitting: mag historisch standing NIET aanpassen
      sessies = registreerBordResultaatInSessies(sessies, 'clubzitting', clubTour.boards[0], -100, {
        contract: '3H',
        declarer: 'N',
        tricks: 7,
        playerSeat: 'W',
        playedLine: 'EW',
      });
      expect(sessies.clubzitting.standing?.playedBoardsCount).toBe(1);
      expect(sessies.historisch.standing?.playedBoardsCount).toBe(0);

      // Registreer een bordresultaat op het historische toernooi: mag clubzitting standing NIET aanpassen
      sessies = registreerBordResultaatInSessies(sessies, 'historisch', histTour.boards[0], 430, {
        contract: '3NT',
        declarer: 'N',
        tricks: 10,
        playerSeat: 'S',
        playedLine: 'NS',
      });
      expect(sessies.historisch.standing?.playedBoardsCount).toBe(1);
      expect(sessies.clubzitting.standing?.playedBoardsCount).toBe(1);
      expect(sessies.historisch.standing?.results[1]?.scoreNs).toBe(430);
      expect(sessies.clubzitting.standing?.results[1]?.scoreNs).toBe(-100);

      // Sluit het historische toernooi: clubzitting blijft volledig intact
      const naSluitHist = sluitHistorischToernooiInSessies(sessies);
      expect(naSluitHist.historisch.tournament).toBeNull();
      expect(naSluitHist.historisch.standing).toBeUndefined();
      expect(naSluitHist.clubzitting.tournament?.id).toBe('club-276');
      expect(naSluitHist.clubzitting.standing?.playedBoardsCount).toBe(1);

      // Sluit de clubzitting (vanuit eerdere state): historisch toernooi blijft volledig intact
      const naSluitClub = sluitClubzittingInSessies(sessies);
      expect(naSluitClub.clubzitting.tournament).toBeNull();
      expect(naSluitClub.clubzitting.standing).toBeUndefined();
      expect(naSluitClub.historisch.tournament?.id).toBe('hist-276');
      expect(naSluitClub.historisch.standing?.playedBoardsCount).toBe(1);
    });

    it('toont in TournamentView beide actieve wedstrijden gescheiden met eigen titel, voortgang en actieve-wedstrijd indicator', () => {
      const histTour = createHistoricalTournamentFromPbn(HISTORISCH_PBN, 'hist-view-276');
      const clubTour = createHistoricalTournamentFromPbn(CLUBZITTING_PBN, 'club-view-276');
      const histStanding = recordBoardResult(
        createInitialTournamentStanding(2, histTour.id, { spelerPaarNummer: 3 }),
        histTour.boards[0],
        430,
        { contract: '3NT', declarer: 'N', tricks: 10, playerSeat: 'S', playedLine: 'NS' }
      );
      const clubStanding = createInitialTournamentStanding(1, clubTour.id);
      const clubOverzicht = extraheerClubavondOverzicht(clubTour);
      const paarA2 = clubOverzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '2')!;

      // 1) Tab Historische Toernooien toont alleen het historische toernooi + 1/2 gespeeld
      const histHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView
            initialSubTab="training"
            tournament={histTour}
            standing={histStanding}
            clubzittingTournament={clubTour}
            clubzittingStanding={clubStanding}
            selectedClubavondLijn="A"
            selectedClubavondPaarId={paarA2.id}
          />
        </I18nProvider>
      );
      expect(histHtml).toContain('NK Paren Finale 2025');
      expect(histHtml).not.toContain('BC De Troef — Dinsdagzitting');
      expect(histHtml).toContain('data-testid="subtab-historisch-actief-stip"');
      expect(histHtml).toContain('data-testid="subtab-clubavond-actief-stip"');

      // 2) Tab Clubzitting Naspelen toont alleen de clubzitting (niet het historische toernooi)
      const clubHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView
            initialSubTab="clubavond"
            tournament={histTour}
            standing={histStanding}
            clubzittingTournament={clubTour}
            clubzittingStanding={clubStanding}
            selectedClubavondLijn="A"
            selectedClubavondPaarId={paarA2.id}
          />
        </I18nProvider>
      );
      expect(clubHtml).toContain('BC De Troef — Dinsdagzitting');
      expect(clubHtml).not.toContain('NK Paren Finale 2025');

      // 3) Alleen historisch actief + clubzitting leeg (null): Clubzitting Naspelen blijft leeg
      const clubLeegHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView
            initialSubTab="clubavond"
            tournament={histTour}
            standing={histStanding}
            clubzittingTournament={null}
          />
        </I18nProvider>
      );
      expect(clubLeegHtml).toContain('data-testid="clubavond-lege-staat"');
      expect(clubLeegHtml).not.toContain('NK Paren Finale 2025');

      // 4) Alleen clubzitting actief + historisch leeg (undefined): Historische Toernooien blijft leeg
      const histLeegHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView
            initialSubTab="training"
            tournament={undefined}
            clubzittingTournament={clubTour}
            clubzittingStanding={clubStanding}
          />
        </I18nProvider>
      );
      expect(histLeegHtml).toContain('data-testid="toernooi-lege-staat"');
      expect(histLeegHtml).not.toContain('BC De Troef — Dinsdagzitting');
    });
  });

  describe('2. Minder gelijktijdige informatie & rustigere indeling op Historische Toernooien', () => {
    it('plaatst secundaire blokken (handmatige registratie en gespeelde spellen) in standaard ingeklapte uitklapblokken, toont geen Zaalresultaten per Tafel en toont commentaar consistent boven actief-bord-arena', () => {
      const histTour = createHistoricalTournamentFromPbn(HISTORISCH_PBN, 'hist-compact-276');
      const playedStanding = recordBoardResult(
        createInitialTournamentStanding(2, histTour.id, { spelerPaarNummer: 1 }),
        histTour.boards[0],
        430,
        { contract: '3NT', declarer: 'N', tricks: 10, playerSeat: 'S', playedLine: 'NS' }
      );

      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentTraining
            tournament={histTour}
            initialStanding={playedStanding}
            hideTopScoringBar={true}
          />
        </I18nProvider>
      );

      // Primaire bord-tabs, commentaar en CTA direct zichtbaar (standaard tab 'resultaten' na spelen)
      expect(htmlNl).toContain('data-testid="actief-bord-arena"');
      expect(htmlNl).toContain('data-testid="speel-aan-speeltafel-btn"');
      expect(htmlNl).toContain('data-testid="frequentiestaat-sectie"');
      expect(htmlNl).toContain('data-testid="educatief-commentaar-sectie"');
      expect(htmlNl.indexOf('data-testid="actief-bord-arena"')).toBeLessThan(
        htmlNl.indexOf('data-testid="educatief-commentaar-sectie"')
      );
      expect(htmlNl.indexOf('data-testid="educatief-commentaar-sectie"')).toBeLessThan(
        htmlNl.indexOf('data-testid="frequentiestaat-sectie"')
      );

      // Zaalresultaten per Tafel is verwijderd op het Historisch Toernooischerm
      expect(htmlNl).not.toContain('data-testid="historisch-zaalresultaten-uitklap"');
      expect(htmlNl).not.toContain('data-testid="zaalresultaten-tabel"');
      expect(htmlNl).not.toContain('data-testid="historisch-commentaar-uitklap"');

      // Resterende secundaire blokken zijn ingeklapte <details>-elementen (geen `open` attribuut op de tag)
      expect(htmlNl).toMatch(/<details\b(?![^>]*\bopen\b)[^>]*data-testid="historisch-gespeelde-spellen-uitklap"/);
      const htmlNlSpelen = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentTraining
            tournament={histTour}
            initialStanding={playedStanding}
            hideTopScoringBar={true}
            initialBoardTab="spelen"
          />
        </I18nProvider>
      );
      expect(htmlNlSpelen).toMatch(/<details\b(?![^>]*\bopen\b)[^>]*data-testid="historisch-handmatige-invoer-uitklap"/);

      // Meertalige weergave in EN en FR
      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentTraining
            tournament={histTour}
            initialStanding={playedStanding}
            hideTopScoringBar={true}
          />
        </I18nProvider>
      );
      const htmlEnSpelen = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentTraining
            tournament={histTour}
            initialStanding={playedStanding}
            hideTopScoringBar={true}
            initialBoardTab="spelen"
          />
        </I18nProvider>
      );
      expect(htmlEnSpelen).toContain('data-testid="historisch-handmatige-invoer-uitklap"');
      expect(htmlEn).not.toContain('Table Results');
      expect(htmlEn).toContain('Commentary &amp; Notes');

      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentTraining
            tournament={histTour}
            initialStanding={playedStanding}
            hideTopScoringBar={true}
          />
        </I18nProvider>
      );
      const htmlFrSpelen = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentTraining
            tournament={histTour}
            initialStanding={playedStanding}
            hideTopScoringBar={true}
            initialBoardTab="spelen"
          />
        </I18nProvider>
      );
      expect(htmlFrSpelen).toContain('data-testid="historisch-handmatige-invoer-uitklap"');
      expect(htmlFr).not.toContain('Résultats par table');
      expect(htmlFr).toContain('Commentaire &amp; Explications');
    });
  });

  describe('3. Contrast & leesbaarheid op lichte achtergronden (Zero Layout Shift + tabular-nums)', () => {
    it('gebruikt hoog contrast (text-slate-700/800/900 en text-emerald-800) en tabular-nums voor metadata, tabelkoppen en percentages op lichte achtergronden', () => {
      const histTour = createHistoricalTournamentFromPbn(HISTORISCH_PBN, 'hist-contrast-276');
      const playedStanding = recordBoardResult(
        createInitialTournamentStanding(2, histTour.id, { spelerPaarNummer: 1 }),
        histTour.boards[0],
        430,
        { contract: '3NT', declarer: 'N', tricks: 10, playerSeat: 'S', playedLine: 'NS' }
      );

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView
            initialSubTab="training"
            tournament={histTour}
            standing={playedStanding}
            clubzittingTournament={null}
          />
        </I18nProvider>
      );

      // Stepper en tabellen gebruiken tabular-nums voor Zero Layout Shift
      expect(html).toContain('tabular-nums');
      // Tabelkoppen en percentages gebruiken hoog contrast (text-slate-800 / text-emerald-800 op lichte achtergronden)
      expect(html).toContain('text-slate-800');
      expect(html).toContain('text-emerald-800');

      // Lege staat gebruikt goed leesbare secundaire tekst (geen vaag text-slate-400 voor linktekst/labels)
      const emptyHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView initialSubTab="training" tournament={undefined} clubzittingTournament={null} />
        </I18nProvider>
      );
      const legeStaat = emptyHtml.split('data-testid="toernooi-lege-staat"')[1] ?? '';
      expect(legeStaat).toContain('text-slate-700');
    });
  });

  describe('4. Versienummer & UI-standaard documentatie (Alpha 0.276)', () => {
    it('heeft APP_SESSION >= 276 en documenteert Sessie 276 in docs/ui-standaard.md', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(276);
      expect(APP_VERSION).toBe('Alpha 1.2.0');

      const uiStandaard = fs.readFileSync(
        path.resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Sessie 276');
      expect(uiStandaard).toContain('Onafhankelijke wedstrijden');
    });
  });
});
