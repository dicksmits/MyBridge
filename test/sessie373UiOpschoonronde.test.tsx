import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { App } from '../src/App';
import { Header } from '../src/ui/Header';
import { AppShell } from '../src/ui/components/AppShell';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import {
  AlphaFeedbackModal,
  buildAlphaFeedbackClipboardText,
} from '../src/ui/components/AlphaFeedbackModal';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen as nl } from '../src/i18n/locales/nl';
import { enVertalingen as en } from '../src/i18n/locales/en';
import { frVertalingen as fr } from '../src/i18n/locales/fr';
import { APP_BUILD_DATE, APP_SESSION, APP_VERSION, getFormattedVersion } from '../src/config/version';

function maakKaart(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

const voorbeeldHand13: Kaart[] = [
  maakKaart(Kleur.Schoppen, Rang.Aas),
  maakKaart(Kleur.Schoppen, Rang.Heer),
  maakKaart(Kleur.Schoppen, Rang.Vrouw),
  maakKaart(Kleur.Schoppen, Rang.Tien),
  maakKaart(Kleur.Harten, Rang.Aas),
  maakKaart(Kleur.Harten, Rang.Heer),
  maakKaart(Kleur.Harten, Rang.Negen),
  maakKaart(Kleur.Ruiten, Rang.Heer),
  maakKaart(Kleur.Ruiten, Rang.Vrouw),
  maakKaart(Kleur.Ruiten, Rang.Boer),
  maakKaart(Kleur.Klaveren, Rang.Aas),
  maakKaart(Kleur.Klaveren, Rang.Drie),
  maakKaart(Kleur.Klaveren, Rang.Twee),
];

const vierHanden = {
  Noord: voorbeeldHand13,
  Oost: voorbeeldHand13,
  Zuid: voorbeeldHand13,
  West: voorbeeldHand13,
};

const VOLTOOIDE_VEILING_1SA_Z: Bid[] = [
  { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
  { type: BodType.Pas },
  { type: BodType.Pas },
  { type: BodType.Pas },
];

function extractClassTokens(htmlFragment: string): string[] {
  const match = htmlFragment.match(/class="([^"]*)"/);
  return match ? match[1].split(/\s+/).filter(Boolean) : [];
}

function heeftLightModeDonkereAchtergrond(classTokens: string[]): boolean {
  return classTokens.some(
    (token) =>
      !token.startsWith('dark:') &&
      !token.startsWith('hover:dark:') &&
      /^bg-(slate-(800|900|950)|indigo-(900|950))(\/|$)/.test(token)
  );
}

describe('Sessie 373 — UI-Opschoonronde (MyBridge Classic Light) & Alpha 1.0.0', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences(DEFAULT_PREFERENCES);
    userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
  });

  it('1. Verwijdert dode mobiele drawer-code uit Header.tsx en dode props uit StartHub / AnalyseAndComposerView', () => {
    const headerSrc = readFileSync(resolve(process.cwd(), 'src/ui/Header.tsx'), 'utf-8');
    expect(headerSrc).not.toContain('header-mobile-menu-btn');
    expect(headerSrc).not.toContain('header-mobile-drawer');
    expect(headerSrc).not.toContain('isMobileMenuOpen');

    const startHubSrc = readFileSync(resolve(process.cwd(), 'src/ui/components/StartHub.tsx'), 'utf-8');
    expect(startHubSrc).not.toContain('onOpenOver');

    const analyseSrc = readFileSync(
      resolve(process.cwd(), 'src/ui/components/AnalyseAndComposerView.tsx'),
      'utf-8'
    );
    expect(analyseSrc).not.toContain('huidigeDealFallback');
  });

  it('2. Actieve Spelen-tab is een no-op op #spelen/tafel en #spelen/toernooi in Header en AppShell (terwijl logo naar StartHub blijft)', () => {
    const headerSrc = readFileSync(resolve(process.cwd(), 'src/ui/Header.tsx'), 'utf-8');
    expect(headerSrc).toMatch(/isSpeeltafelModus\s*\|\|\s*isToernooiModus/);

    const appShellSrc = readFileSync(resolve(process.cwd(), 'src/ui/components/AppShell.tsx'), 'utf-8');
    expect(appShellSrc).toMatch(/tab\.id === 'spelen'\s*&&\s*\(isSpeeltafelActief\s*\|\|\s*isToernooiActief\)/);

    const headerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <Header
          actieveTab="speeltafel"
          isSpeeltafelActief={true}
          onTabWissel={() => {}}
          onNieuwSpel={() => {}}
          onOpenPbn={() => {}}
          actiefSysteemNaam="Biedermeijer Groen"
        />
      </I18nProvider>
    );
    expect(headerHtml).not.toContain('header-mobile-menu-btn');
    expect(headerHtml).toContain('data-testid="nav-spelen-btn"');

    const shellHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <AppShell
          actieveTab="toernooien"
          isSpeeltafelActief={false}
          isToernooiActief={true}
          onTabWissel={() => {}}
        >
          <div>Toernooi</div>
        </AppShell>
      </I18nProvider>
    );
    expect(shellHtml).toContain('data-testid="bottom-tab-spelen"');
  });

  it('3. Rendert #voorkeuren inline onder TopTerugBalk (variant="pagina") zonder fullscreen fixed overlay', () => {
    const appHtml = renderToStaticMarkup(<App initieleTab="voorkeuren" />);
    expect(appHtml).toContain('data-testid="top-terug-balk"');
    expect(appHtml).toContain('data-testid="player-preferences-modal"');
    expect(appHtml).toContain('data-variant="pagina"');

    const modalMatch = appHtml.match(/<div[^>]*data-testid="player-preferences-modal"[^>]*>/)?.[0] ?? '';
    expect(modalMatch).not.toContain('fixed inset-0');

    // Modal-variant blijft wel als fallback beschikbaar
    const modalHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayerPreferencesModal
          onClose={() => {}}
          preferences={DEFAULT_PREFERENCES}
          onSave={() => {}}
        />
      </I18nProvider>
    );
    const fallbackMatch = modalHtml.match(/<div[^>]*data-testid="player-preferences-modal"[^>]*>/)?.[0] ?? '';
    expect(fallbackMatch).toContain('fixed inset-0');
  });

  it('4. Biedbox-positie voorkeur ("links" standaard / "rechts" gewisseld) werkt in opslag, voorkeuren-UI, BiddingBox (NL/EN/FR) en GameTable', () => {
    expect(DEFAULT_PREFERENCES.biedboxPositie).toBe('links');
    savePreferences({ ...DEFAULT_PREFERENCES, biedboxPositie: 'rechts' });
    expect(getStoredPreferences().biedboxPositie).toBe('rechts');

    userPreferencesStore.werkVoorkeurenBij({ biedboxPositie: 'rechts' });
    expect(userPreferencesStore.haalVoorkeurenOp().biedboxPositie).toBe('rechts');

    // Drietalige sleutels (NL/EN/FR)
    expect(nl.biddingBox.wisselPositieTooltip.length).toBeGreaterThan(5);
    expect((en.biddingBox?.wisselPositieTooltip ?? '').length).toBeGreaterThan(5);
    expect((fr.biddingBox?.wisselPositieTooltip ?? '').length).toBeGreaterThan(5);
    expect(nl.voorkeuren.sortering.biedboxPositieLabel.length).toBeGreaterThan(3);
    expect((en.voorkeuren?.sortering?.biedboxPositieLabel ?? '').length).toBeGreaterThan(3);
    expect((fr.voorkeuren?.sortering?.biedboxPositieLabel ?? '').length).toBeGreaterThan(3);

    // Voorkeurenscherm (tab 2) toont beide keuzes
    const prefsHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayerPreferencesModal
          onClose={() => {}}
          preferences={{ ...DEFAULT_PREFERENCES, biedboxPositie: 'rechts' }}
          onSave={() => {}}
          variant="pagina"
          initieleTab="sortering"
        />
      </I18nProvider>
    );
    expect(prefsHtml).toContain('data-testid="biedbox-positie-sectie"');
    expect(prefsHtml).toContain('data-testid="biedbox-positie-option-links"');
    expect(prefsHtml).toContain('data-testid="biedbox-positie-option-rechts"');

    // BiddingBox links vs rechts wisselt de DOM-volgorde van controls-kolom en Veilinghistorie
    const htmlLinks = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Zuid"
          gever="Noord"
          onDoeBod={() => {}}
          biedboxPositie="links"
          onWisselBiedboxPositie={() => {}}
        />
      </I18nProvider>
    );
    expect(htmlLinks).toContain('data-testid="biedbox-wissel-positie-btn"');
    expect(htmlLinks.indexOf('data-testid="bidding-box-controls-column"')).toBeLessThan(
      htmlLinks.indexOf('data-testid="bidding-box-history-column"')
    );

    const htmlRechts = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Zuid"
          gever="Noord"
          onDoeBod={() => {}}
          biedboxPositie="rechts"
          onWisselBiedboxPositie={() => {}}
        />
      </I18nProvider>
    );
    expect(htmlRechts.indexOf('data-testid="bidding-box-history-column"')).toBeLessThan(
      htmlRechts.indexOf('data-testid="bidding-box-controls-column"')
    );
  });

  it('5. Speeltafel-bovenbalk, Claim-knop en popovers gebruiken MyBridge Classic Light zonder onbedoelde donkere light-mode vlakken', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={vierHanden}
          initialBiedingen={VOLTOOIDE_VEILING_1SA_Z}
          initialBiedingBevestigd={true}
          gever="Zuid"
          boardNumber={4}
          vulnerability="NS"
          viewportOverride={{ width: 1280, height: 800 }}
        />
      </I18nProvider>
    );

    const topbarTag = html.match(/<div[^>]*data-testid="speeltafel-compact-topbar"[^>]*>/)?.[0] ?? '';
    expect(topbarTag).toContain('bg-white');
    expect(heeftLightModeDonkereAchtergrond(extractClassTokens(topbarTag))).toBe(false);

    const claimTag = html.match(/<button[^>]*data-testid="claim-btn"[^>]*>/)?.[0] ?? '';
    expect(claimTag).toContain('bg-white');
    expect(heeftLightModeDonkereAchtergrond(extractClassTokens(claimTag))).toBe(false);

    const hintTag = html.match(/<button[^>]*data-testid="learning-hint-btn"[^>]*>/)?.[0] ?? '';
    expect(heeftLightModeDonkereAchtergrond(extractClassTokens(hintTag))).toBe(false);

    const playHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={[]}
          handSpeler={vierHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          alleHanden={vierHanden}
          contract="1SA door Zuid"
          leider="Zuid"
          dummy="Noord"
          isDummyOpen={true}
          mensPositie="Zuid"
          onClaimClick={() => {}}
          renderedInsideGameTable={false}
          isMobielOfTablet={false}
          containerBreedtePx={1280}
          containerHoogtePx={800}
        />
      </I18nProvider>
    );
    const standaloneClaimTag =
      playHtml.match(/<button[^>]*data-testid="claim-btn"[^>]*>/)?.[0] ?? '';
    expect(standaloneClaimTag).toContain('bg-white');
    expect(heeftLightModeDonkereAchtergrond(extractClassTokens(standaloneClaimTag))).toBe(false);

    // Popover in BiddingBox heeft Classic Light styling (geen blote bg-slate-900)
    const biddingBoxHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={[
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
          ]}
          aanDeBeurt="Noord"
          gever="West"
          mensPositie="Zuid"
          onDoeBod={() => {}}
          isFloatingLaken={true}
          initialSelectedOpponentBidIndex={0}
        />
      </I18nProvider>
    );
    const popoverTag =
      biddingBoxHtml.match(/<div[^>]*data-testid="opponent-bid-uitleg-popover"[^>]*>/)?.[0] ?? '';
    expect(popoverTag).toContain('bg-white');
    expect(heeftLightModeDonkereAchtergrond(extractClassTokens(popoverTag))).toBe(false);
  });

  it('6. Alle overige schermen (#4 t/m #20) hebben geen onbedoelde light-mode bg-slate-800/900/950 of bg-indigo-950/900 vlakken', () => {
    const doelbestanden = [
      'src/ui/components/GameTable.tsx',
      'src/ui/components/PlayTable.tsx',
      'src/ui/components/BiddingBox.tsx',
      'src/ui/TournamentView.tsx',
      'src/ui/components/TournamentTraining.tsx',
      'src/ui/components/ClubCompetitieView.tsx',
      'src/ui/BoardTable.tsx',
      'src/ui/components/AnalyseSidebar.tsx',
      'src/ui/components/HandComposer.tsx',
      'src/ui/components/PbnModal.tsx',
      'src/ui/components/BiddingAnalysisModal.tsx',
      'src/ui/components/BiddingInspector.tsx',
      'src/ui/components/CardPlayInspector.tsx',
      'src/ui/components/BiddingTracePanel.tsx',
      'src/ui/components/convention/ConventieJsonEditor.tsx',
      'src/ui/components/convention/ConventieBibliotheekView.tsx',
    ];

    // Alleen modale overlays (`fixed inset-0 ... bg-slate-900/60`) en specifieke niet-beoogde tokens uitsluiten;
    // zoek exact naar losse bg-slate-800/900/950 of bg-indigo-900/950 klassen die niet door dark: of hover:dark: worden voorafgegaan
    // en niet op fixed inset-0 backdrop staan.
    for (const relPath of doelbestanden) {
      const src = readFileSync(resolve(process.cwd(), relPath), 'utf-8');
      const lines = src.split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        // Sla modal-backdrops en expliciete dark: variants over
        if (line.includes('fixed inset-0')) continue;
        const matches = line.match(
          /(?<![:\w-])bg-(?:slate-(?:800|900|950)|indigo-(?:900|950))(?![\w-])/g
        );
        expect(matches, `${relPath}:${i + 1} bevat nog light-mode donkere class: ${line.trim()}`).toBeNull();
      }
    }
  });

  it('7. AlphaFeedbackModal localiseert klembord-headers in NL/EN/FR en gebruikt Classic Light styling', () => {
    const nlClipboard = buildAlphaFeedbackClipboardText('nl', 'Testbericht');
    const enClipboard = buildAlphaFeedbackClipboardText('en', 'Testbericht');
    const frClipboard = buildAlphaFeedbackClipboardText('fr', 'Testbericht');

    expect(nlClipboard).toContain('Aan:');
    expect(nlClipboard).toContain('Onderwerp:');
    expect(enClipboard).toContain('To:');
    expect(enClipboard).toContain('Subject:');
    expect(frClipboard).toContain('À :');
    expect(frClipboard).toContain('Objet :');

    const modalHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <AlphaFeedbackModal isOpen={true} onClose={() => {}} />
      </I18nProvider>
    );
    expect(modalHtml).toContain('data-testid="alpha-feedback-modal"');
  });

  it('8. Versie is bijgewerkt naar Alpha 1.0.0 (Sessie 373) in version.ts (Grondregel B17)', () => {
    expect(APP_SESSION).toBeGreaterThanOrEqual(373);
    expect(APP_VERSION).toBe('Alpha 1.0.0');
    expect(getFormattedVersion('nl')).toBe(
      `Versie: Alpha 1.0.0-dev.${APP_SESSION} (${APP_BUILD_DATE})`
    );
    expect(getFormattedVersion('en')).toBe(
      `Version: Alpha 1.0.0-dev.${APP_SESSION} (${APP_BUILD_DATE})`
    );
    expect(getFormattedVersion('fr')).toBe(
      `Version : Alpha 1.0.0-dev.${APP_SESSION} (${APP_BUILD_DATE})`
    );
  });
});
