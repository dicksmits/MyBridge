import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { TournamentView } from '../src/ui/TournamentView';
import { ClubCompetitieView } from '../src/ui/components/ClubCompetitieView';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import {
  maakNieuwClubSeizoen,
  slaClubCompetitieStateOp,
} from '../src/engine/tournament/clubChampionship';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';

const TEST_TOERNOOI_PBN = `
[Event "Test Historisch Toernooi 1993"]
[Site "MyBridge"]
[Date "1993.05.12"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.AKQ.AKQ.AKQ T987.JT9.JT9.JT9 6543.876.876.876 2.5432.5432.5432"]
[Contract "3NT"]
[Declarer "S"]
[Score "NS 400"]

[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "N:AKQJ.AKQ.AKQ.AKQ T987.JT9.JT9.JT9 6543.876.876.876 2.5432.5432.5432"]
[Contract "4H"]
[Declarer "N"]
[Score "NS 620"]
`;

const TEST_TOERNOOI = createHistoricalTournamentFromPbn(TEST_TOERNOOI_PBN, 'test-hist-tour');

describe('Sessie 361 — Toernooischerm uitleg & tooltips + Rustiger Competitiescherm', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Korte uitleg & uitgebreide tooltip per modus in TournamentView (NL / EN / FR)', () => {
    it('toont in NL de korte uitleg en interactieve uitgebreide tooltip voor Historische Toernooien, Clubzitting en Competitie', () => {
      stelActieveTaalIn('nl');

      // 1a. Historische Toernooien
      const htmlHist = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView initialSubTab="training" />
        </I18nProvider>
      );
      expect(htmlHist).toContain('data-testid="toernooi-modus-uitleg-balk"');
      expect(htmlHist).toContain('data-testid="toernooi-modus-korte-uitleg"');
      expect(htmlHist).toContain(
        'Speel een compleet historisch toernooi via een clubloopschema en behaal een percentage ten opzichte van het originele toernooi.'
      );
      expect(htmlHist).toContain('data-testid="toernooi-info-tooltip-btn-training"');
      // Tooltiptekst bevat NBB Multiplex en alleen Zuid
      expect(htmlHist).toContain('NBB Multiplex');
      expect(htmlHist).toContain('alleen Zuid');

      // 1b. Clubzitting
      const htmlClub = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView initialSubTab="clubavond" />
        </I18nProvider>
      );
      expect(htmlClub).toContain(
        'Kies een paarnummer en speel de clubzitting na met frequentietabellen.'
      );
      expect(htmlClub).toContain('data-testid="toernooi-info-tooltip-btn-clubavond"');
      expect(htmlClub).toContain('vergeleken wordt met jezelf');
      expect(htmlClub).toContain('geen mogelijkheid is om alleen Zuid te zitten');

      // 1c. Competitie
      const htmlComp = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView initialSubTab="clubcompetitie" />
        </I18nProvider>
      );
      expect(htmlComp).toContain(
        'Speel een competitiezitting met een willekeurig paarnummer en een clubloopschema.'
      );
      expect(htmlComp).toContain('data-testid="toernooi-info-tooltip-btn-clubcompetitie"');
      expect(htmlComp).toContain('promotie');
      expect(htmlComp).toContain('degradatie');
    });

    it('toont in EN de korte uitleg en uitgebreide tooltip (B16) voor alle drie de modi', () => {
      stelActieveTaalIn('en');

      // EN: Historische toernooien
      const htmlHistEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentView initialSubTab="training" />
        </I18nProvider>
      );
      expect(htmlHistEn).toContain(
        'Play a full historical tournament following a club movement and earn a percentage against the historical event.'
      );
      expect(htmlHistEn).toContain('NBB Multiplex');
      expect(htmlHistEn).toContain('South only');

      // EN: Clubzitting
      const htmlClubEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentView initialSubTab="clubavond" />
        </I18nProvider>
      );
      expect(htmlClubEn).toContain(
        'Choose a pair number and replay the club session with frequency tables.'
      );
      expect(htmlClubEn).toContain('compared with yourself');
      expect(htmlClubEn).toContain('no option to sit South only');

      // EN: Competitie
      const htmlCompEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentView initialSubTab="clubcompetitie" />
        </I18nProvider>
      );
      expect(htmlCompEn).toContain(
        'Play a league session with a random pair number and a club movement.'
      );
      expect(htmlCompEn).toContain('promotion and relegation');
    });

    it('toont in FR de korte uitleg en uitgebreide tooltip (B16) voor alle drie de modi', () => {
      stelActieveTaalIn('fr');

      // FR: Historische toernooien
      const htmlHistFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentView initialSubTab="training" />
        </I18nProvider>
      );
      expect(htmlHistFr).toContain(
        'Jouez un tournoi historique complet selon un schéma de club et obtenez un pourcentage par rapport au tournoi d&#x27;origine.'
      );
      expect(htmlHistFr).toContain('NBB Multiplex');
      expect(htmlHistFr).toContain('Sud uniquement');

      // FR: Clubzitting
      const htmlClubFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentView initialSubTab="clubavond" />
        </I18nProvider>
      );
      expect(htmlClubFr).toContain(
        'Choisissez un numéro de paire et rejouez la séance de club avec les tableaux de fréquences.'
      );
      expect(htmlClubFr).toContain('comparé à vous-même');
      expect(htmlClubFr).toContain('pas possible de jouer uniquement Sud');

      // FR: Competitie
      const htmlCompFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentView initialSubTab="clubcompetitie" />
        </I18nProvider>
      );
      expect(htmlCompFr).toContain(
        'Jouez une séance de compétition avec un numéro de paire aléatoire et un schéma de club.'
      );
      expect(htmlCompFr).toContain('promotions/relégations');
    });
  });

  describe('2. Start- & insteloptie "Alleen Zuid spelen" bij Historische Toernooien', () => {
    it('bevat de keuze "Alleen Zuid spelen" in de instellingen en roteert niet wanneer geactiveerd', () => {
      stelActieveTaalIn('nl');
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentTraining
            tournament={TEST_TOERNOOI}
            alleenZuid={true}
          />
        </I18nProvider>
      );

      // De toggle/keuze is zichtbaar in de instellingen
      expect(html).toContain('data-testid="toernooi-alleen-zuid-toggle"');
      expect(html).toContain('Alleen Zuid');

      // Spelerpositie blijft Zuid
      expect(html).toContain('data-testid="speler-lijn-badge"');
      const badgeMatch = html.match(/data-testid="speler-lijn-badge"[^>]*>(.*?)<\/span>/);
      expect(badgeMatch?.[1]).toContain('Zuid');
      expect(badgeMatch?.[1]).not.toContain('West');
    });

    it('biedt meertalige labels voor de Alleen Zuid optie (EN / FR)', () => {
      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentTraining
            tournament={TEST_TOERNOOI}
            alleenZuid={true}
          />
        </I18nProvider>
      );
      expect(enHtml).toContain('data-testid="toernooi-alleen-zuid-toggle"');
      expect(enHtml).toContain('South only');

      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentTraining
            tournament={TEST_TOERNOOI}
            alleenZuid={true}
          />
        </I18nProvider>
      );
      expect(frHtml).toContain('data-testid="toernooi-alleen-zuid-toggle"');
      expect(frHtml).toContain('Sud uniquement');
    });
  });

  describe('3. Competitiescherm: Rustige tabs (Bord & Frequentiestaat / Mijn Zitting / Standen per Lijn)', () => {
    it('toont 3 duidelijke detailtabs en standaard uitsluitend het actieve bord met frequentiestaat', () => {
      const state = maakNieuwClubSeizoen();
      slaClubCompetitieStateOp(state);

      stelActieveTaalIn('nl');
      const defaultHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubCompetitieView
            clubState={state}
            initialBordIndex={0}
            initialDetailTab="bord"
          />
        </I18nProvider>
      );

      // Detailnavigatie tabs
      expect(defaultHtml).toContain('data-testid="club-detail-nav-tabs"');
      expect(defaultHtml).toContain('data-testid="club-detail-tab-bord"');
      expect(defaultHtml).toContain('data-testid="club-detail-tab-zitting"');
      expect(defaultHtml).toContain('data-testid="club-detail-tab-standen"');
      expect(defaultHtml).toContain('Bord &amp; Frequentiestaat');
      expect(defaultHtml).toContain('Mijn Zitting');
      expect(defaultHtml).toContain('Standen per Lijn');

      // In de default tab 'bord' is het actieve bord zichtbaar en zijn de lange lijsten verborgen
      expect(defaultHtml).toContain('data-testid="club-frequentiestaat-afgeschermd"');
      expect(defaultHtml).not.toContain('data-testid="club-zitting-speloverzicht"');
      expect(defaultHtml).not.toContain('data-testid="club-standen-sectie"');
    });

    it('toont Mijn Zitting wanneer de zitting-tab geactiveerd is', () => {
      const state = maakNieuwClubSeizoen();
      const zittingHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubCompetitieView
            clubState={state}
            initialBordIndex={0}
            initialDetailTab="zitting"
          />
        </I18nProvider>
      );

      expect(zittingHtml).toContain('data-testid="club-zitting-speloverzicht"');
      expect(zittingHtml).not.toContain('data-testid="club-frequentiestaat-afgeschermd"');
      expect(zittingHtml).not.toContain('data-testid="club-standen-sectie"');
    });

    it('toont Standen per Lijn wanneer de standen-tab geactiveerd is', () => {
      const state = maakNieuwClubSeizoen();
      const standenHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubCompetitieView
            clubState={state}
            initialBordIndex={0}
            initialDetailTab="standen"
          />
        </I18nProvider>
      );

      expect(standenHtml).toContain('data-testid="club-standen-sectie"');
      expect(standenHtml).not.toContain('data-testid="club-frequentiestaat-afgeschermd"');
      expect(standenHtml).not.toContain('data-testid="club-zitting-speloverzicht"');
    });

    it('bevat vertaalde tabbladen in EN en FR zonder layout shift', () => {
      const state = maakNieuwClubSeizoen();

      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <ClubCompetitieView clubState={state} initialDetailTab="bord" />
        </I18nProvider>
      );
      expect(enHtml).toContain('Board &amp; Frequency Sheet');
      expect(enHtml).toContain('My Session');
      expect(enHtml).toContain('Division Standings');

      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <ClubCompetitieView clubState={state} initialDetailTab="bord" />
        </I18nProvider>
      );
      expect(frHtml).toContain('Donne &amp; Feuille de fréquences');
      expect(frHtml).toContain('Ma séance');
      expect(frHtml).toContain('Classement par division');
    });
  });
});
