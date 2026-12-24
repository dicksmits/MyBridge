import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { Header } from '../src/ui/Header';
import { AppShell } from '../src/ui/components/AppShell';
import { App } from '../src/App';
import { TournamentView } from '../src/ui/TournamentView';
import { TdDashboard } from '../src/components/TdDashboard';
import { I18nProvider } from '../src/i18n';
import { parseSnapshotUitHash } from '../src/utils/navigationHistory';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import {
  extraheerClubavondOverzicht,
  filterClubavondParenOpLijn,
  maakClubavondSpeelContext,
} from '../src/engine/tournament/clubavondReplay';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

const MULTI_LIJN_CLUBAVOND_PBN = `% PBN 2.1
[Event "BC De Troef — Donderdagavond"]
[Site "Utrecht"]
[Date "2026.12.01"]
[Scoring "MP"]

[Board "1"]
[Section "A"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:KT3.AT9872.AJ.K9 54.Q.KQ9732.QJT7 Q976.J643.T4.A85 AJ82.K5.865.6432"]
[ScoreTable "Section;PairId_NS;PairId_EW;Names_NS;Names_EW;Contract;Declarer;Result;Score_NS;Score_EW;Percentage_NS;Percentage_EW"]
A 1 2 "Jansen - De Vries" "Bakker - Visser" 4H N 10 420 -420 75.0 25.0
A 3 4 "Smit - Meijer" "Mulder - Bos" 3H N 9 140 -140 25.0 75.0
B 1 2 "Koster - Dijk" "Peters - Hendriks" 4H N 10 420 -420 50.0 50.0

[Board "2"]
[Section "A"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:AK72.864.AKQT.AQ Q3.KJ3.87652.974 854.AQT.J43.KJT3 JT96.9752.9.8652"]
[ScoreTable "Section;PairId_NS;PairId_EW;Names_NS;Names_EW;Contract;Declarer;Result;Score_NS;Score_EW;Percentage_NS;Percentage_EW"]
A 2 1 "Bakker - Visser" "Jansen - De Vries" 6NT N 12 1440 -1440 100.0 0.0
A 3 4 "Smit - Meijer" "Mulder - Bos" 3NT N 12 690 -690 0.0 100.0

[Board "3"]
[Section "B"]
[Dealer "S"]
[Vulnerable "EW"]
[Deal "N:A642.86.A63.8754 T9875.KT92.T4.Q3 K3.AQ54.972.AT92 QJ.J73.KQJ85.KJ6"]
[ScoreTable "Section;PairId_NS;PairId_EW;Names_NS;Names_EW;Contract;Declarer;Result;Score_NS;Score_EW;Percentage_NS;Percentage_EW"]
B 1 2 "Koster - Dijk" "Peters - Hendriks" 1NT S 8 120 -120 100.0 0.0
`;

const ZONDER_SCORETABLE_PBN = `% PBN 2.1
[Event "Losse Clubspellen"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:KT3.AT9872.AJ.K9 54.Q.KQ9732.QJT7 Q976.J643.T4.A85 AJ82.K5.865.6432"]

[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:AK72.864.AKQT.AQ Q3.KJ3.87652.974 854.AQT.J43.KJT3 JT96.9752.9.8652"]
`;

describe('Sessie 273 — Toernooioverzicht Herontwerpen, Competitie Simulator Verbergen & Clubavond Naspelen', () => {
  beforeEach(() => {
    userPreferencesStore.werkVoorkeurenBij({
      inspectieModus: 'off',
      analyseModus: 'speler',
    });
  });

  afterEach(() => {
    userPreferencesStore.werkVoorkeurenBij({
      inspectieModus: 'off',
      analyseModus: 'speler',
    });
  });

  describe('1. Rustigere bovenbalk in Toernooimodus (consistent met Analysetafel)', () => {
    it('verbergt Over & Spelregels, Importeer Spel en systeem-/wedstrijdregel-pills in Header tijdens toernooimodus', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <Header
            actieveTab="spelen"
            isToernooiActief={true}
            onTabWissel={() => {}}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="nav-spelen-btn"');
      expect(html).toContain('data-testid="nav-analyse-btn"');
      expect(html).toContain('data-testid="nav-biedsystemen-btn"');
      expect(html).toContain('data-testid="nav-voorkeuren-btn"');

      expect(html).not.toContain('data-testid="nav-info-over-btn"');
      expect(html).not.toContain('data-testid="global-import-btn"');
      expect(html).not.toContain('data-testid="nav-wedstrijdregels-toggle"');
      expect(html).not.toContain('data-testid="nav-active-system-pill"');
    });

    it('houdt ook AppShell-bovenbalk rustig op Tablet/Mobile in Toernooimodus en via App', () => {
      const shellHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AppShell
            actieveTab="spelen"
            onTabWissel={() => {}}
            isSpeeltafelActief={false}
            isToernooiActief={true}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
          >
            <div>Inhoud</div>
          </AppShell>
        </I18nProvider>
      );

      expect(shellHtml).toContain('data-testid="appshell-topbar"');
      expect(shellHtml).not.toContain('Over &amp; Spelregels');
      expect(shellHtml).not.toContain('Importeer Spel');

      const appHtml = renderToStaticMarkup(
        <App initieleTab="spelen" initieleSpeelModus="toernooi" />
      );
      expect(appHtml).not.toContain('data-testid="nav-info-over-btn"');
      expect(appHtml).not.toContain('data-testid="global-import-btn"');
      expect(appHtml).not.toContain('data-testid="nav-wedstrijdregels-toggle"');
      expect(appHtml).not.toContain('data-testid="nav-active-system-pill"');
    });
  });

  describe('2. Drie duidelijke modi & nieuw Clubavond Naspelen (engine + UI + NL/EN/FR)', () => {
    it('toont exact de 3 hoofdmodi (Historische Toernooien, Clubzitting Naspelen, Clubcompetitie) in NL, EN en FR', () => {
      const nlHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView />
        </I18nProvider>
      );
      expect(nlHtml).toContain('data-testid="subtab-historisch-btn"');
      expect(nlHtml).toContain('data-testid="subtab-clubavond-btn"');
      expect(nlHtml).toContain('data-testid="subtab-clubcompetitie-btn"');
      expect(nlHtml).toContain('Historische Toernooien');
      expect(nlHtml).toContain('Clubzitting');
      expect(nlHtml).toContain('Competitie');

      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentView />
        </I18nProvider>
      );
      expect(enHtml).toContain('Historical Tournaments');
      expect(enHtml).toContain('Club Session');
      expect(enHtml).toContain('Competition');

      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentView />
        </I18nProvider>
      );
      expect(frHtml).toContain('Tournois historiques');
      expect(frHtml).toContain('Séance de club');
      expect(frHtml).toContain('Compétition');
    });

    it('extraheert paren, lijnen, spelersnamen en exacte NZ/OW-bordtoewijzingen uit een clubavond-PBN', () => {
      const multiLijnTour = createHistoricalTournamentFromPbn(
        MULTI_LIJN_CLUBAVOND_PBN,
        'bc-troef-test'
      );
      const overzicht = extraheerClubavondOverzicht(multiLijnTour);

      expect(overzicht.heeftExplicieteParen).toBe(true);
      expect(overzicht.lijnen).toEqual(['A', 'B']);

      const parenLijnA = filterClubavondParenOpLijn(overzicht.paren, 'A');
      expect(parenLijnA.map((p) => p.paarLabel)).toEqual(['1', '2', '3', '4']);

      // Paar 1 in Lijn A: speelt bord 1 op NZ (Zuid) en bord 2 op OW (West), en NIET bord 3 (Lijn B)
      const paarA1 = parenLijnA.find((p) => p.paarLabel === '1');
      expect(paarA1).toBeDefined();
      expect(paarA1?.namen).toContain('Jansen - De Vries');
      expect(paarA1?.borden.map((b) => b.boardNumber)).toEqual([1, 2]);
      expect(paarA1?.borden[0].richting).toBe('NS');
      expect(paarA1?.borden[0].spelerPositieNl).toBe('Zuid');
      expect(paarA1?.borden[1].richting).toBe('EW');
      expect(paarA1?.borden[1].spelerPositieNl).toBe('West');

      // Paar 1 in Lijn B: speelt bord 1 (NS) en bord 3 (NS), niet bord 2
      const parenLijnB = filterClubavondParenOpLijn(overzicht.paren, 'B');
      const paarB1 = parenLijnB.find((p) => p.paarLabel === '1');
      expect(paarB1?.namen).toContain('Koster - Dijk');
      expect(paarB1?.borden.map((b) => b.boardNumber)).toEqual([1, 3]);
    });

    it('extraheert alle 10 paren uit het voorbeeld clubavond-PBN en biedt fallback zonder scoretabel', () => {
      const voorbeeldPbn = fs.readFileSync(
        path.resolve(process.cwd(), 'examples/tournaments/voorbeeld-paren-clubavond.pbn'),
        'utf-8'
      );
      const voorbeeldTour = createHistoricalTournamentFromPbn(voorbeeldPbn, 'vb-clubavond');
      const overzicht = extraheerClubavondOverzicht(voorbeeldTour);

      expect(overzicht.heeftExplicieteParen).toBe(true);
      expect(overzicht.paren).toHaveLength(10);
      const paar2 = overzicht.paren.find((p) => p.paarLabel === '2');
      expect(paar2?.borden.length).toBeGreaterThanOrEqual(5);
      expect(paar2?.borden.every((b) => b.richting === 'EW' && b.spelerPositieNl === 'West')).toBe(true);

      const zonderTabelTour = createHistoricalTournamentFromPbn(
        ZONDER_SCORETABLE_PBN,
        'zonder-tabel'
      );
      const fallbackOverzicht = extraheerClubavondOverzicht(zonderTabelTour);
      expect(fallbackOverzicht.heeftExplicieteParen).toBe(false);
      expect(fallbackOverzicht.paren.length).toBeGreaterThan(0);
      expect(fallbackOverzicht.paren[0].borden.map((b) => b.boardNumber)).toEqual([1, 2]);
    });

    it('toont in Clubavond Naspelen lijn- en paarkiezer, exacte spellen van het gekozen paar en de automatische NZ/OW-tafelcontext', () => {
      const multiLijnTour = createHistoricalTournamentFromPbn(
        MULTI_LIJN_CLUBAVOND_PBN,
        'bc-troef-ui'
      );
      const overzicht = extraheerClubavondOverzicht(multiLijnTour);
      const paarA1 = overzicht.paren.find((p) => p.lijn === 'A' && p.paarLabel === '1');
      expect(paarA1).toBeDefined();

      // Zonder gekozen paar toont de UI lijnkiezer en compacte paarkiezer
      const openKiezerHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView
            tournament={multiLijnTour}
            initialSubTab="clubavond"
            selectedClubavondLijn="A"
            selectedClubavondPaarId={null}
          />
        </I18nProvider>
      );

      expect(openKiezerHtml).toContain('data-testid="clubavond-lijn-kiezer"');
      expect(openKiezerHtml).toContain('data-testid="clubavond-paar-kiezer"');
      expect(openKiezerHtml).toContain('data-testid="clubavond-paar-optie-A-1"');

      // Met gekozen paar klapt het overzicht in (Sessie 274) en toont exact de borden van Paar 1 (Lijn A)
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView
            tournament={multiLijnTour}
            initialSubTab="clubavond"
            selectedClubavondLijn="A"
            selectedClubavondPaarId={paarA1!.id}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="clubavond-actief-paar-balk"');
      expect(html).toContain('Jansen - De Vries');
      expect(html).toContain('data-testid="clubavond-speel-bord-1"');
      expect(html).toContain('data-testid="clubavond-speel-bord-2"');
      // Bord 3 hoort bij Lijn B en mag niet in de spellenlijst van Lijn A Paar 1 staan
      expect(html).not.toContain('data-testid="clubavond-speel-bord-3"');
      expect(html).toContain('NZ');
      expect(html).toContain('OW');

      // Controleer dat maakClubavondSpeelContext de speeltafel automatisch in Zuid (NZ) of West (OW) zet
      const ctxBord1 = maakClubavondSpeelContext(multiLijnTour, paarA1!, paarA1!.borden[0]);
      const ctxBord2 = maakClubavondSpeelContext(multiLijnTour, paarA1!, paarA1!.borden[1]);

      expect(ctxBord1).toMatchObject({
        boardNumber: 1,
        spelerPositieNl: 'Zuid',
        richting: 'NS',
        spelerPaarLabel: '1',
        spelerPaarNummer: 1,
        lijn: 'A',
      });
      expect(ctxBord2).toMatchObject({
        boardNumber: 2,
        spelerPositieNl: 'West',
        richting: 'EW',
        spelerPaarLabel: '1',
        spelerPaarNummer: 1,
        lijn: 'A',
      });
    });
  });

  describe('3. Voorbeeldtoernooien zonder dubbele voettekst', () => {
    it('maakt Toernooibestand laden de prominente hoofdactie met SampleTournamentsList zonder grote zwarte split-knoppen of oude examples-voettekst', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="btn-laad-toernooibestand"');
      expect(html).toContain('Toernooibestand laden (.pbn / .lin / .rrs / .dlm)');
      expect(html).toContain('data-testid="sample-tournaments-list"');
      expect(html).not.toContain('data-testid="toernooi-voorbeelden-voettekst"');
      expect(html).not.toContain('data-testid="btn-laad-voorbeeldtoernooi"');
      expect(html).not.toContain('data-testid="btn-laad-voorbeeld-viertallen"');

      // Geen grote zwarte split-knop (bg-slate-900) in de lege staat
      const legeStaatDeel = html.split('data-testid="toernooi-lege-staat"')[1] ?? '';
      expect(legeStaatDeel).not.toMatch(/(?:^|[\s"])bg-slate-900/);
    });
  });

  describe('4. Competitie Simulator verbergen voor Speler/Trainer, bereikbaar voor Developer & /#toernooi/simulator', () => {
    it('verbergt Competitie Simulator uit de modus-tabs en verwijdert Naar Loopschema Simulator voor Speler en Trainer', () => {
      for (const modus of ['off', 'trainer'] as const) {
        userPreferencesStore.werkVoorkeurenBij({
          inspectieModus: modus,
          analyseModus: modus === 'trainer' ? 'trainer' : 'speler',
        });

        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <TournamentView />
          </I18nProvider>
        );

        expect(html).not.toContain('data-testid="subtab-simulator-dev-btn"');
        expect(html).not.toContain('Competitie Simulator');
        expect(html).not.toContain('Naar Loopschema Simulator');
      }
    });

    it('is verhuisd uit TournamentView (ook in Developer-rol) en staat nu in TdDashboard (Sessie 426)', () => {
      userPreferencesStore.werkVoorkeurenBij({
        inspectieModus: 'developer',
        analyseModus: 'developer',
      });

      const devHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView />
        </I18nProvider>
      );

      expect(devHtml).not.toContain('data-testid="subtab-simulator-dev-btn"');
      expect(devHtml).not.toContain('Naar Loopschema Simulator');

      // Directe hash-routes /#toernooi/simulator en /#toernooi/clubavond blijven herkend
      const simSnap = parseSnapshotUitHash('#toernooi/simulator');
      expect(simSnap).toEqual({
        actieveTab: 'spelen',
        speelModus: 'toernooi',
        toernooiSubTab: 'simulator',
        bordActief: null,
      });

      const clubavondSnap = parseSnapshotUitHash('#toernooi/clubavond');
      expect(clubavondSnap).toEqual({
        actieveTab: 'spelen',
        speelModus: 'toernooi',
        toernooiSubTab: 'clubavond',
        bordActief: null,
      });

      // Oude deep link toont een nette verwijzing naar het TD-scherm
      const directSimHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView initialSubTab="simulator" onOpenTdDashboard={() => {}} />
        </I18nProvider>
      );
      expect(directSimHtml).toContain('data-testid="simulator-verhuisd-melding"');
      expect(directSimHtml).toContain('data-testid="open-td-vanuit-toernooi-btn"');

      // Het volledige loopschema-paneel staat nu in TdDashboard
      const tdHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TdDashboard initialTdToken="td_test_273" />
        </I18nProvider>
      );
      expect(tdHtml).toContain('data-testid="loopschema-importer-paneel"');
      expect(tdHtml).toContain('data-testid="td-loopschema-niet-klaar-hint"');
      expect(tdHtml).not.toContain('data-testid="paar-loopbriefje-sectie"');
    });
  });

  describe('5. Versienummer & UI-standaard documentatie (Alpha 0.273)', () => {
    it('heeft APP_SESSION >= 273 en documenteert Sessie 273 in docs/ui-standaard.md', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(273);
      expect(APP_VERSION).toBe('Alpha 1.2.0');

      const uiStandaard = fs.readFileSync(
        path.resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Sessie 273');
      expect(uiStandaard).toContain('Clubavond Naspelen');
    });
  });
});
