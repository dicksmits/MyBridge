import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { StartHub } from '../src/ui/components/StartHub';
import { stelActieveTaalIn, I18nProvider } from '../src/i18n';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { clearGameHistory } from '../src/store/gameHistoryStore';

describe('Sessie 209 — Uitnodigend Hoofdscherm & Helder "Over MyBridge & Credits" (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences(DEFAULT_PREFERENCES);
    userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
    clearGameHistory();
  });

  describe('1. Hoofdscherm (StartHub) uitnodigender, meertalig (NL / EN / FR) en voorbereid op logo/achtergrond', () => {
    it('verwijdert "Individuele Bridge Hub", toont een logo-slot en achtergrondhook, en vertaalt alle 3 actiekaarten en footer in NL, EN en FR', () => {
      // NL
      stelActieveTaalIn('nl');
      const nlHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <StartHub
            onStartVrijSpel={() => {}}
            onOpenToernooien={() => {}}
            onOpenInspectorMetSpel={() => {}}
            onOpenGeschiedenis={() => {}}
            aantalGeschiedenisSpellen={3}
            onHervatTafel={() => {}}
            heeftLopendSpel={true}
            onOpenOver={() => {}}
          />
        </I18nProvider>
      );

      expect(nlHtml).not.toMatch(/Individuele Bridge Hub/i);
      expect(nlHtml).toContain('data-testid="start-hub-logo-slot"');
      expect(nlHtml).toContain('data-testid="start-hub-hero-banner"');
      expect(nlHtml).toContain('Welkom bij MyBridge');
      expect(nlHtml).toContain(
        'Jouw persoonlijke bridgetafel om te oefenen, toernooien te spelen en elk spel te doorgronden.'
      );
      expect(nlHtml).toContain(
        'Kies hieronder hoe je wilt beginnen: speel direct een vrij spel met jouw eigen biedsysteem, stap in een volledig toernooi met krachtenvergelijking, of pak je laatste spel weer op.'
      );
      expect(nlHtml).toContain('Vrij Spel / Oefenen');
      expect(nlHtml).toContain('Toernooien &amp; Competitie');
      expect(nlHtml).toContain('Verder waar je gebleven was');
      expect(nlHtml).toContain('Hervat Lopend Spel');
      expect(nlHtml).toContain('Spelgeschiedenis');
      expect(nlHtml).toContain('Steun dit hobbyproject (Ko-fi)');
      expect(nlHtml).toContain('Over MyBridge &amp; Credits');

      // EN
      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <StartHub
            onStartVrijSpel={() => {}}
            onOpenToernooien={() => {}}
            onOpenInspectorMetSpel={() => {}}
            onOpenGeschiedenis={() => {}}
            aantalGeschiedenisSpellen={3}
            onHervatTafel={() => {}}
            heeftLopendSpel={true}
            onOpenOver={() => {}}
          />
        </I18nProvider>
      );

      expect(enHtml).not.toMatch(/Individuele Bridge Hub/i);
      expect(enHtml).toContain('Welcome to MyBridge');
      expect(enHtml).toContain(
        'Your personal bridge table to practice, play tournaments, and analyze every deal.'
      );
      expect(enHtml).toContain(
        'Choose how you want to start below: jump straight into a free deal with your own bidding system, play a full duplicate tournament, or resume your latest board.'
      );
      expect(enHtml).toContain('Free Play / Practice');
      expect(enHtml).toContain('Tournaments &amp; Club Play');
      expect(enHtml).toContain('Resume Your Game');
      expect(enHtml).toContain('Support this hobby project (Ko-fi)');
      expect(enHtml).toContain('About MyBridge &amp; Credits');

      // FR
      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <StartHub
            onStartVrijSpel={() => {}}
            onOpenToernooien={() => {}}
            onOpenInspectorMetSpel={() => {}}
            onOpenGeschiedenis={() => {}}
            aantalGeschiedenisSpellen={3}
            onHervatTafel={() => {}}
            heeftLopendSpel={true}
            onOpenOver={() => {}}
          />
        </I18nProvider>
      );

      expect(frHtml).not.toMatch(/Individuele Bridge Hub/i);
      expect(frHtml).toContain('Bienvenue sur MyBridge');
      expect(frHtml).toContain(
        'Votre table de bridge personnelle pour vous entraîner, jouer des tournois et analyser chaque donne.'
      );
      expect(frHtml).toContain(
        'Choisissez comment commencer ci-dessous : lancez directement une donne libre avec votre système d&#x27;enchères, participez à un tournoi complet ou reprenez votre dernière donne.'
      );
      expect(frHtml).toContain('Donne libre / Entraînement');
      expect(frHtml).toContain('Tournois &amp; Compétition');
      expect(frHtml).toContain('Reprendre votre partie');
      expect(frHtml).toContain('Soutenir ce projet passion (Ko-fi)');
      expect(frHtml).toContain('À propos de MyBridge &amp; Crédits');
    });

    it('toont de knop "Open Biedanalyse" op Kaart 3 alleen wanneer Developer-modus actief is', () => {
      // Speler-modus ('off') -> geen Biedanalyse-knop op Kaart 3
      const spelerHtml = renderToStaticMarkup(
        <StartHub
          onStartVrijSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenInspectorMetSpel={() => {}}
          onOpenGeschiedenis={() => {}}
          onHervatTafel={() => {}}
          heeftLopendSpel={true}
        />
      );
      expect(spelerHtml).not.toContain('data-testid="start-hub-verder-btn"');
      expect(spelerHtml).not.toContain('Open Biedanalyse');
      expect(spelerHtml).not.toContain('Bidding Inspector');
      expect(spelerHtml).toContain('data-testid="start-hub-hervat-spel-btn"');
      expect(spelerHtml).toContain('data-testid="start-hub-geschiedenis-btn"');

      // Trainer-modus ('trainer') -> ook geen Biedanalyse-knop op Kaart 3
      const trainerPrefs = { ...DEFAULT_PREFERENCES, inspectieModus: 'trainer' as const };
      savePreferences(trainerPrefs);
      userPreferencesStore.werkVoorkeurenBij(trainerPrefs);

      const trainerHtml = renderToStaticMarkup(
        <StartHub
          onStartVrijSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenInspectorMetSpel={() => {}}
          onOpenGeschiedenis={() => {}}
        />
      );
      expect(trainerHtml).not.toContain('data-testid="start-hub-verder-btn"');
      expect(trainerHtml).not.toContain('Open Biedanalyse');
      expect(trainerHtml).not.toContain('Bidding Inspector');

      // Developer-modus ('developer') -> toont wél de Open Biedanalyse-knop
      const devPrefs = { ...DEFAULT_PREFERENCES, inspectieModus: 'developer' as const };
      savePreferences(devPrefs);
      userPreferencesStore.werkVoorkeurenBij(devPrefs);

      const devHtml = renderToStaticMarkup(
        <StartHub
          onStartVrijSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenInspectorMetSpel={() => {}}
          onOpenGeschiedenis={() => {}}
        />
      );
      expect(devHtml).toContain('data-testid="start-hub-verder-btn"');
      expect(devHtml).toContain('Open Biedanalyse');
      expect(devHtml).not.toContain('Bidding Inspector');
    });
  });

  describe('2. "Over MyBridge & Credits" herontwerp (NL / EN / FR) zonder WBF Laws en zonder 3-talige herhaling', () => {
    it('toont in NL de 4 sterke punten en C.C. Wei / Ko Vijn credits uitsluitend in het Nederlands zonder WBF Law-nummers of technische code-termen', () => {
      stelActieveTaalIn('nl');
      const nlOverHtml = renderToStaticMarkup(<App initieleTab="over" />);

      expect(nlOverHtml).toContain('Over MyBridge &amp; Credits');
      expect(nlOverHtml).toContain('Flexibele Biedsystemen &amp; Conventies');
      expect(nlOverHtml).toContain('Slimme Analyse &amp; Beste Resultaat (DDS)');
      expect(nlOverHtml).toContain('Echte Toernooi-ervaring &amp; Eigen Bestanden');
      expect(nlOverHtml).toContain('Privacyvriendelijk &amp; Onafhankelijk');
      expect(nlOverHtml).toContain('C.C. Wei');
      expect(nlOverHtml).toContain('Ko Vijn');
      expect(nlOverHtml).toContain('Ontwikkeling &amp; Idee - Dick Smits');
      expect(nlOverHtml).toContain(
        'MyBridge is ontworpen en gebouwd als persoonlijk hobbyproject uit passie voor het bridgespel — voor iedereen die rustig wil oefenen, toernooien wil spelen en zijn bied- en speelplan wil verdiepen.'
      );
      expect(nlOverHtml).toContain(
        'MyBridge is een onafhankelijk, advertentievrij hobbyproject van een enthousiaste bridger. Vind je de app nuttig? Dan wordt een kleine bijdrage zeer gewaardeerd.'
      );

      // Geen WBF Law-nummers of technisch jargon
      expect(nlOverHtml).not.toMatch(/WBF\s+Law/i);
      expect(nlOverHtml).not.toMatch(/Law\s+2|Law\s+6E4|Law\s+44|Law\s+78|Law\s+80/i);
      expect(nlOverHtml).not.toMatch(/TypeScript\s+engine/i);
      expect(nlOverHtml).not.toMatch(/React\s+frontend/i);
      expect(nlOverHtml).not.toMatch(/alpha-beta\s+pruning/i);
      expect(nlOverHtml).not.toMatch(/tests\s+groen/i);

      // Geen drietalige herhaling (EN: / FR: in de NL weergave)
      expect(nlOverHtml).not.toContain('Inspired by the Precision Club system');
      expect(nlOverHtml).not.toContain('Inspiré du système Trèfle Précision');
    });

    it('wisselt het volledige Over-scherm en de Credits mee naar Engels (EN) en Frans (FR) zonder teksten uit andere talen', () => {
      // EN
      stelActieveTaalIn('en');
      const enOverHtml = renderToStaticMarkup(<App initieleTab="over" />);

      expect(enOverHtml).toContain('About MyBridge &amp; Credits');
      expect(enOverHtml).toContain('Flexible Bidding Systems &amp; Conventions');
      expect(enOverHtml).toContain('Smart Analysis &amp; Best Result (DDS)');
      expect(enOverHtml).toContain('True Tournament Experience &amp; Own Files');
      expect(enOverHtml).toContain('Privacy-Friendly &amp; Independent');
      expect(enOverHtml).toContain('Credits &amp; Sources');
      expect(enOverHtml).toContain('C.C. Wei');
      expect(enOverHtml).toContain('Ko Vijn');
      expect(enOverHtml).toContain('Development &amp; Concept - Dick Smits');
      expect(enOverHtml).toContain(
        'MyBridge was designed and built as a personal hobby project out of a passion for bridge — for anyone who wants to practice at their own pace, play tournaments, and deepen their bidding and card play.'
      );
      expect(enOverHtml).toContain(
        'MyBridge is an independent, ad-free hobby project by an enthusiastic bridge player. Find the app useful? A small contribution is greatly appreciated.'
      );
      expect(enOverHtml).not.toMatch(/WBF\s+Law\s+\d|Law\s+2|Law\s+6E4|Law\s+44|Law\s+78|Law\s+80/i);
      expect(enOverHtml).not.toContain('Geïnspireerd op het Precision Club-systeem');
      expect(enOverHtml).not.toContain('Inspiré du système Trèfle Précision');

      // FR
      stelActieveTaalIn('fr');
      const frOverHtml = renderToStaticMarkup(<App initieleTab="over" />);

      expect(frOverHtml).toContain('À propos de MyBridge &amp; Crédits');
      expect(frOverHtml).toContain('Systèmes d&#x27;enchères &amp; Conventions flexibles');
      expect(frOverHtml).toContain('Analyse intelligente &amp; Meilleur résultat (DDS)');
      expect(frOverHtml).toContain('Expérience de tournoi &amp; Vos propres fichiers');
      expect(frOverHtml).toContain('Respectueux de la vie privée &amp; Indépendant');
      expect(frOverHtml).toContain('Crédits &amp; Sources');
      expect(frOverHtml).toContain('C.C. Wei');
      expect(frOverHtml).toContain('Ko Vijn');
      expect(frOverHtml).toContain('Développement &amp; Conception - Dick Smits');
      expect(frOverHtml).toContain(
        'MyBridge a été conçu et développé comme un projet personnel par passion pour le bridge — pour tous ceux qui souhaitent s&#x27;entraîner à leur rythme, jouer des tournois et approfondir leurs enchères et leur jeu de la carte.'
      );
      expect(frOverHtml).toContain(
        'MyBridge est un projet personnel et sans publicité, réalisé par un passionné de bridge. Vous trouvez l&#x27;application utile ? Une petite contribution est très appréciée.'
      );
      expect(frOverHtml).not.toMatch(/WBF\s+Law\s+\d|Law\s+2|Law\s+6E4|Law\s+44|Law\s+78|Law\s+80/i);
      expect(frOverHtml).not.toContain('Geïnspireerd op het Precision Club-systeem');
      expect(frOverHtml).not.toContain('Inspired by the Precision Club system');
    });
  });
});
