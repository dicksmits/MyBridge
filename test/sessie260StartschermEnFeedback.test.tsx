import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { StartHub } from '../src/ui/components/StartHub';
import {
  AlphaFeedbackModal,
  ALPHA_FEEDBACK_EMAIL,
  bouwAlphaFeedbackBericht,
  bouwAlphaFeedbackMailtoUrl,
  bouwAlphaFeedbackOnderwerp,
  verzamelAlphaFeedbackContext,
} from '../src/ui/components/AlphaFeedbackModal';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { clearGameHistory } from '../src/store/gameHistoryStore';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

describe('Sessie 260 — Strak Startscherm, Schone Bovenbalk & Alphatester-feedback (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences(DEFAULT_PREFERENCES);
    userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
    clearGameHistory();
  });

  it('1. Bovenbalk op het Startscherm is schoon op Desktop en Tablet/Mobile: alleen MyBridge-logo en hoofdnavigatie, geen Importeer Spel, Nieuwe Deal of mobiel i-icoon', () => {
    const appHtml = renderToStaticMarkup(<App initieleTab="spelen" />);

    // Desktop header aanwezig met MyBridge-logo en 4 hoofdnavigatie-items
    const desktopHeaderBlok =
      appHtml.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';
    expect(desktopHeaderBlok).toContain('MyBridge');
    expect(desktopHeaderBlok).toContain('data-testid="nav-spelen-btn"');
    expect(desktopHeaderBlok).toContain('data-testid="nav-analyse-btn"');
    expect(desktopHeaderBlok).toContain('data-testid="nav-biedsystemen-btn"');
    expect(desktopHeaderBlok).toContain('data-testid="nav-voorkeuren-btn"');

    // Geen spel-specifieke knoppen of dubbele Over/status-knoppen in Desktop Header op startscherm
    expect(desktopHeaderBlok).not.toContain('data-testid="global-import-btn"');
    expect(desktopHeaderBlok).not.toContain('Importeer Spel');
    expect(desktopHeaderBlok).not.toContain('Nieuwe Deal');
    expect(desktopHeaderBlok).not.toContain('data-testid="nav-info-over-btn"');
    expect(desktopHeaderBlok).not.toContain('data-testid="nav-active-system-pill"');
    expect(desktopHeaderBlok).not.toContain('data-testid="nav-wedstrijdregels-toggle"');

    // Tablet/Mobile AppShell topbar is rustig: alleen MyBridge-logo, geen i-icoon, geen import-icoon, geen Nieuwe Deal
    const appShellTopbar =
      appHtml.match(/<div[^>]*data-testid="appshell-topbar"[\s\S]*?<\/div>\s*<div/)?.[0] ?? '';
    expect(appShellTopbar).toContain('MyBridge');
    expect(appShellTopbar).not.toContain('Importeer Spel');
    expect(appShellTopbar).not.toContain('Nieuwe Deal');
    expect(appShellTopbar).not.toContain('Over &amp; Spelregels');

    // Bottom Tab Bar behoudt de 4 hoofdnavigatie-items op mobiel/tablet
    expect(appHtml).toContain('data-testid="bottom-tab-spelen"');
    expect(appHtml).toContain('data-testid="bottom-tab-analyse"');
    expect(appHtml).toContain('data-testid="bottom-tab-biedsysteem"');
    expect(appHtml).toContain('data-testid="bottom-tab-voorkeuren"');
  });

  it('2. Geen dubbele Over- of Ko-fi-vermeldingen: Over & Spelregels, Feedback (Alpha) en Ko-fi staan eenmalig in de zichtbare voettekst', () => {
    const appHtml = renderToStaticMarkup(<App initieleTab="spelen" />);

    // Geen dubbele links onder de kaarten in StartHub
    expect(appHtml).not.toContain('data-testid="start-hub-over-credits-btn"');

    // Exact één Ko-fi link op het startscherm (in de voettekst)
    const kofiMatches = appHtml.match(/data-testid="kofi-support-link"/g) ?? [];
    expect(kofiMatches).toHaveLength(1);

    // Exact één Over MyBridge & Credits knop op het startscherm (in de voettekst)
    const overFooterMatches = appHtml.match(/data-testid="footer-over-btn"/g) ?? [];
    expect(overFooterMatches).toHaveLength(1);
    const overLabelMatches = appHtml.match(/Over MyBridge &amp; Credits/g) ?? [];
    expect(overLabelMatches).toHaveLength(1);

    // Exact één Feedback (Alpha) knop in de voettekst
    const feedbackMatches = appHtml.match(/data-testid="alpha-feedback-trigger-btn"/g) ?? [];
    expect(feedbackMatches).toHaveLength(1);
    expect(appHtml).toContain('Feedback (Alpha)');

    // Voettekst is niet verborgen op tablet/mobiel (geen hidden xl:block om de footer heen)
    expect(appHtml).not.toContain('class="hidden xl:block mt-auto"><footer');
  });

  it('3. Compacte eenregelige introductiebalk & bondige teksten op de 3 actiekaarten met niet-afbrekende knoplabels (NL / EN / FR)', () => {
    // Activeer developer-modus om ook de Biedanalyse-knop op Kaart 3 te verifiëren
    const devPrefs = { ...DEFAULT_PREFERENCES, inspectieModus: 'developer' as const };
    savePreferences(devPrefs);
    userPreferencesStore.werkVoorkeurenBij(devPrefs);

    const nlHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <StartHub
          onStartVrijSpel={() => {}}
          onImporteerSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenInspectorMetSpel={() => {}}
          onOpenHandwerkplaats={() => {}}
          onOpenGeschiedenis={() => {}}
          aantalGeschiedenisSpellen={27}
          onHervatTafel={() => {}}
          heeftLopendSpel={true}
        />
      </I18nProvider>
    );

    // Compacte introductiebalk zonder lange tweede welkomstalinea
    expect(nlHtml).toContain('data-testid="start-hub-hero-banner"');
    expect(nlHtml).toContain('MyBridge');
    expect(nlHtml).toContain('Oefen, speel toernooien en analyseer elk spel.');
    expect(nlHtml).not.toContain('Kies hieronder hoe je wilt beginnen');
    expect(nlHtml).not.toContain('Welkom bij MyBridge');

    // Bondige kaartteksten & knoplabels
    expect(nlHtml).toContain('Vrij Spel');
    expect(nlHtml).toContain('Speel direct een los spel volgens jouw gekozen biedsysteem.');
    expect(nlHtml).toContain('Start Vrij Spel');
    expect(nlHtml).toContain('Importeer spel / spellen');

    expect(nlHtml).toContain('Toernooien &amp; Competitie');
    expect(nlHtml).toContain('Speel zittingen (Mitchell, Howell, Simultaan) met MP- of IMP-telling.');
    expect(nlHtml).toContain('Toernooien (tegen bots)');

    expect(nlHtml).toContain('Verder, Geschiedenis &amp; Spellen');
    expect(nlHtml).toContain('Hervat je spel, bekijk je geschiedenis of maak en bewerk eigen spellen.');
    expect(nlHtml).toContain('Hervat Spel');
    expect(nlHtml).toContain('Geschiedenis (27)');
    expect(nlHtml).toContain('Spellen maken &amp; bewerken');

    // Alle actieknoppen gebruiken whitespace-nowrap zodat labels op Tablet Portrait nooit over 2 regels afbreken
    for (const testId of [
      'start-hub-vrij-spel-btn',
      'start-hub-importeer-btn',
      'start-hub-toernooi-btn',
      'start-hub-hervat-spel-btn',
      'start-hub-geschiedenis-btn',
      'start-hub-handwerkplaats-btn',
    ]) {
      const btnMatch = nlHtml.match(new RegExp(`<button[^>]*data-testid="${testId}"[^>]*>`))?.[0] ?? '';
      expect(btnMatch).toContain('whitespace-nowrap');
    }

    // EN vertalingen
    stelActieveTaalIn('en');
    const enHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <StartHub
          onStartVrijSpel={() => {}}
          onImporteerSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenInspectorMetSpel={() => {}}
          onOpenHandwerkplaats={() => {}}
          onOpenGeschiedenis={() => {}}
          aantalGeschiedenisSpellen={27}
          onHervatTafel={() => {}}
          heeftLopendSpel={true}
        />
      </I18nProvider>
    );
    expect(enHtml).toContain('Practice, play tournaments, and analyze every deal.');
    expect(enHtml).toContain('Start Free Play');
    expect(enHtml).toContain('Import deal / deals');
    expect(enHtml).toContain('Tournaments (vs bots)');
    expect(enHtml).toContain('Resume Game');
    expect(enHtml).toContain('History (27)');
    expect(enHtml).toContain('Create &amp; edit deals');

    // FR vertalingen
    stelActieveTaalIn('fr');
    const frHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <StartHub
          onStartVrijSpel={() => {}}
          onImporteerSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenInspectorMetSpel={() => {}}
          onOpenHandwerkplaats={() => {}}
          onOpenGeschiedenis={() => {}}
          aantalGeschiedenisSpellen={27}
          onHervatTafel={() => {}}
          heeftLopendSpel={true}
        />
      </I18nProvider>
    );
    expect(frHtml).toContain('Entraînez-vous, jouez des tournois et analysez chaque donne.');
    expect(frHtml).toContain('Lancer une donne');
    expect(frHtml).toContain('Importer donne / donnes');
    expect(frHtml).toContain('Tournois (contre bots)');
    expect(frHtml).toContain('Reprendre');
    expect(frHtml).toContain('Historique (27)');
    expect(frHtml).toContain('Créer &amp; modifier des donnes');
  });

  it('4. Alphatester-feedbackformulier genereert geldige mailto-link naar mybridge@toughnet.net met onderwerp [MyBridge Alpha] <Categorie>, technische context en Kopieer bericht (NL / EN / FR)', () => {
    expect(ALPHA_FEEDBACK_EMAIL).toBe('mybridge@toughnet.net');

    const ctx = verzamelAlphaFeedbackContext({
      route: '#spelen',
      viewport: '1280×800',
      systeemNaam: 'Biedermeijer Groen',
      profiel: 'Speler',
      versie: APP_VERSION,
      taal: 'nl',
    });

    const onderwerp = bouwAlphaFeedbackOnderwerp('UI / Lay-out');
    expect(onderwerp).toBe('[MyBridge Alpha] UI / Lay-out');

    const bericht = bouwAlphaFeedbackBericht({
      categorieLabel: 'UI / Lay-out',
      omschrijving: 'Knop op tablet springt mooi op één regel.',
      afzender: 'Dick (tester@example.com)',
      context: ctx,
      taal: 'nl',
    });
    expect(bericht).toContain('UI / Lay-out');
    expect(bericht).toContain('Knop op tablet springt mooi op één regel.');
    expect(bericht).toContain('Dick (tester@example.com)');
    expect(bericht).toContain('#spelen');
    expect(bericht).toContain('1280×800');
    expect(bericht).toContain('Biedermeijer Groen');
    expect(bericht).toContain('Speler');
    expect(bericht).toContain(APP_VERSION);

    const mailtoUrl = bouwAlphaFeedbackMailtoUrl({
      categorieLabel: 'Bug / Fout',
      omschrijving: 'Testmelding',
      context: ctx,
      taal: 'nl',
    });
    expect(mailtoUrl.startsWith('mailto:mybridge@toughnet.net?subject=')).toBe(true);
    expect(decodeURIComponent(mailtoUrl)).toContain('[MyBridge Alpha] Bug / Fout');
    expect(decodeURIComponent(mailtoUrl)).toContain('#spelen');
    expect(decodeURIComponent(mailtoUrl)).toContain('1280×800');

    // Render AlphaFeedbackModal in NL, EN en FR
    for (const cfg of [
      {
        taal: 'nl' as const,
        cat: 'Bug / Fout',
        cat2: 'UI / Lay-out',
        cat3: 'Biedmotor / Spel',
        cat4: 'Suggestie',
        verstuur: 'Verstuur feedback',
        kopieer: 'Kopieer bericht',
      },
      {
        taal: 'en' as const,
        cat: 'Bug / Error',
        cat2: 'UI / Layout',
        cat3: 'Bidding Engine / Play',
        cat4: 'Suggestion',
        verstuur: 'Send feedback',
        kopieer: 'Copy message',
      },
      {
        taal: 'fr' as const,
        cat: 'Bug / Erreur',
        cat2: 'UI / Mise en page',
        cat3: 'Moteur d&#x27;enchères / Jeu',
        cat4: 'Suggestion',
        verstuur: 'Envoyer le retour',
        kopieer: 'Copier le message',
      },
    ]) {
      stelActieveTaalIn(cfg.taal);
      const modalHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={cfg.taal}>
          <AlphaFeedbackModal
            isOpen={true}
            onClose={() => {}}
            contextOverride={{
              route: '#spelen',
              viewport: '390×844',
              systeemNaam: 'Biedermeijer Groen',
              profiel: 'Speler',
              versie: APP_VERSION,
              taal: cfg.taal,
            }}
          />
        </I18nProvider>
      );

      expect(modalHtml).toContain('data-testid="alpha-feedback-modal"');
      expect(modalHtml).toContain('data-testid="alpha-feedback-category"');
      expect(modalHtml).toContain('data-testid="alpha-feedback-description"');
      expect(modalHtml).toContain('data-testid="alpha-feedback-sender"');
      expect(modalHtml).toContain('data-testid="alpha-feedback-context"');
      expect(modalHtml).toContain('data-testid="alpha-feedback-send-btn"');
      expect(modalHtml).toContain('data-testid="alpha-feedback-copy-btn"');
      expect(modalHtml).toContain('mailto:mybridge@toughnet.net?subject=');
      expect(modalHtml).toContain('mybridge@toughnet.net');
      expect(modalHtml).toContain(cfg.cat);
      expect(modalHtml).toContain(cfg.cat2);
      expect(modalHtml).toContain(cfg.cat3);
      expect(modalHtml).toContain(cfg.cat4);
      expect(modalHtml).toContain(cfg.verstuur);
      expect(modalHtml).toContain(cfg.kopieer);
      expect(modalHtml).toContain('390×844');
    }
  });

  it('5. Responsive layout: Mobile Portrait verbergt groot groen kaarticoon en Mobile Landscape zet 3 actiekaarten compact naast elkaar (3 kolommen)', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <StartHub
          onStartVrijSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenInspectorMetSpel={() => {}}
          onOpenGeschiedenis={() => {}}
          aantalGeschiedenisSpellen={12}
          onHervatTafel={() => {}}
          heeftLopendSpel={true}
        />
      </I18nProvider>
    );

    // Groot groen kaarticoon verborgen op Mobile Portrait (hidden sm:flex)
    const logoSlotTag = html.match(/<div[^>]*data-testid="start-hub-logo-slot"[^>]*>/)?.[0] ?? '';
    expect(logoSlotTag).toContain('hidden');
    expect(logoSlotTag).toContain('sm:flex');

    // 3-koloms grid op Desktop/Tablet én Mobile Landscape
    const cardsGridTag = html.match(/<div[^>]*data-testid="start-hub-cards-grid"[^>]*>/)?.[0] ?? '';
    expect(cardsGridTag).toContain('md:grid-cols-3');
    expect(cardsGridTag).toContain('[@media(orientation:landscape)_and_(max-height:520px)]:grid-cols-3');
  });

  it('6. Versienummer is minimaal Alpha 0.260 (B17)', () => {
    expect(APP_SESSION).toBeGreaterThanOrEqual(260);
    expect(APP_VERSION).toBe('Alpha 1.2.0');
  });

  it('7. Polish 260B: geen dubbele MyBridge-titel onder lg, geen truncate op Mobile Landscape, flex-1/mt-auto voettekstuitlijning en pb-24 onderaan op Mobile Portrait', () => {
    const appHtml = renderToStaticMarkup(<App initieleTab="spelen" />);

    // 1) Titel & slogan in introductiekaart verborgen onder lg (hidden lg:flex), zonder truncate-afkapping
    const brandBlok =
      appHtml.match(/<div[^>]*data-testid="start-hub-intro-brand"[^>]*>/)?.[0] ?? '';
    expect(brandBlok).toContain('hidden');
    expect(brandBlok).toContain('lg:flex');

    const heroBanner =
      appHtml.match(/<div[^>]*data-testid="start-hub-hero-banner"[\s\S]*?<\/div>\s*<div[^>]*data-testid="start-hub-cards-grid"/)?.[0] ?? '';
    expect(heroBanner).not.toContain('truncate');

    // 2) Hoofdcontainer en AppShell-content gebruiken flex-1 flex-col, voettekst gebruikt mt-auto
    const appShellHtml = appHtml.match(/<div[^>]*data-testid="appshell-container"[\s\S]*/)?.[0] ?? '';
    expect(appShellHtml).toContain('flex-1 min-h-0 flex flex-col pb-[calc(54px+env(safe-area-inset-bottom,0px))]');

    const startHubTag =
      appHtml.match(/<div[^>]*data-testid="start-hub-container"[^>]*>/)?.[0] ?? '';
    expect(startHubTag).toContain('flex-1');
    expect(startHubTag).toContain('flex-col');

    const mainTag = appHtml.match(/<main[^>]*>/)?.[0] ?? '';
    expect(mainTag).toContain('flex-1');
    expect(mainTag).toContain('flex');
    expect(mainTag).toContain('flex-col');

    const footerTag = appHtml.match(/<footer[^>]*data-testid="app-footer"[^>]*>/)?.[0] ?? '';
    expect(footerTag).toContain('mt-auto');

    // 3) Mobile Portrait onderste marge pb-24 boven vaste tabbalk
    expect(startHubTag).toContain('pb-24');
  });
});
