import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { App, TopTerugBalk } from '../src/App';
import {
  bepaalNavigatieSneltoetsActie,
  bepaalTabWisselDoel,
  duwOpNavigatieStapel,
  formatTerugLabelVoorSnapshot,
  maakNavigatieSnapshot,
  popVanNavigatieStapel,
  synchroniseerNavigatieStapelNaExterneNavigatie,
  type NavigatieSnapshot,
} from '../src/utils/navigationHistory';

const require = createRequire(import.meta.url);
const electronMain = require('../electron/main.cjs') as {
  isBackAppCommand?: (command: string) => boolean;
};

const root = process.cwd();

describe('Sessie 285 — Brede scherm- & terugnavigatie in MyBridge (NL / EN / FR + Electron)', () => {
  afterEach(() => {
    stelActieveTaalIn('nl');
  });

  const snapHub = maakNavigatieSnapshot({
    actieveTab: 'spelen',
    speelModus: 'hub',
    analyseSubTab: 'kaartentafel',
    toernooiSubTab: 'training',
    bordActief: null,
  });
  const snapClub = maakNavigatieSnapshot({
    actieveTab: 'spelen',
    speelModus: 'toernooi',
    analyseSubTab: 'kaartentafel',
    toernooiSubTab: 'clubcompetitie',
    bordActief: null,
  });
  const snapSimulator = maakNavigatieSnapshot({
    actieveTab: 'spelen',
    speelModus: 'toernooi',
    analyseSubTab: 'kaartentafel',
    toernooiSubTab: 'simulator',
    bordActief: null,
  });
  const snapTafelClub = maakNavigatieSnapshot({
    actieveTab: 'spelen',
    speelModus: 'tafel',
    analyseSubTab: 'kaartentafel',
    toernooiSubTab: 'clubcompetitie',
    bordActief: 'club',
  });
  const snapAnalyse = maakNavigatieSnapshot({
    actieveTab: 'analyse',
    speelModus: 'tafel',
    analyseSubTab: 'kaartentafel',
    toernooiSubTab: 'clubcompetitie',
    bordActief: 'club',
  });
  const snapBiedsystemen = maakNavigatieSnapshot({
    actieveTab: 'biedsystemen',
    speelModus: 'hub',
    analyseSubTab: 'kaartentafel',
    toernooiSubTab: 'training',
    bordActief: null,
  });
  const snapVoorkeuren = maakNavigatieSnapshot({
    actieveTab: 'voorkeuren',
    speelModus: 'hub',
    analyseSubTab: 'kaartentafel',
    toernooiSubTab: 'training',
    bordActief: null,
  });
  const snapOver = maakNavigatieSnapshot({
    actieveTab: 'over',
    speelModus: 'hub',
    analyseSubTab: 'kaartentafel',
    toernooiSubTab: 'training',
    bordActief: null,
  });

  it('1. synchroniseert de navigatiestapel na popstate/hashchange zonder A -> B -> A teruglussen', () => {
    const stapel: NavigatieSnapshot[] = [snapHub, snapClub, snapTafelClub, snapAnalyse];

    // Browser-terug naar Speeltafel knipt stapel netjes terug tot Speeltafel
    const naTerugNaarTafel = synchroniseerNavigatieStapelNaExterneNavigatie(stapel, snapTafelClub);
    expect(naTerugNaarTafel).toEqual([snapHub, snapClub, snapTafelClub]);

    // Browser-terug naar Clubcompetitie knipt stapel terug tot Clubcompetitie
    const naTerugNaarClub = synchroniseerNavigatieStapelNaExterneNavigatie(
      naTerugNaarTafel,
      snapClub
    );
    expect(naTerugNaarClub).toEqual([snapHub, snapClub]);

    // Externe hash-navigatie naar nieuw scherm (Biedsystemen) voegt netjes toe
    const naNieuwScherm = synchroniseerNavigatieStapelNaExterneNavigatie(
      naTerugNaarClub,
      snapBiedsystemen
    );
    expect(naNieuwScherm).toEqual([snapHub, snapClub, snapBiedsystemen]);

    // Daarna terug vanaf Biedsystemen landt op Clubcompetitie en niet in een lus
    const terug = popVanNavigatieStapel(naNieuwScherm);
    expect(terug.wasFallback).toBe(false);
    expect(terug.doel).toEqual(snapClub);
  });

  it('2. bepaalt schone tab-wissels via topnavigatie: Spelen/logo gaat altijd naar Startscherm en wist actieve bordcontext, terwijl Analyse/Biedsysteem/Voorkeuren terugkeer naar actieve tafel behouden', () => {
    expect(bepaalTabWisselDoel('spelen')).toEqual({
      actieveTab: 'spelen',
      speelModus: 'hub',
      wisActieveBordContext: true,
    });

    expect(bepaalTabWisselDoel('toernooien')).toEqual({
      actieveTab: 'spelen',
      speelModus: 'toernooi',
      wisActieveBordContext: true,
    });

    expect(bepaalTabWisselDoel('speeltafel')).toEqual({
      actieveTab: 'spelen',
      speelModus: 'tafel',
      wisActieveBordContext: false,
    });

    expect(bepaalTabWisselDoel('analyse')).toEqual({
      actieveTab: 'analyse',
      wisActieveBordContext: false,
    });

    expect(bepaalTabWisselDoel('composer')).toEqual({
      actieveTab: 'analyse',
      analyseSubTab: 'composer',
      wisActieveBordContext: false,
    });

    expect(bepaalTabWisselDoel('kaartentafel')).toEqual({
      actieveTab: 'analyse',
      analyseSubTab: 'kaartentafel',
      wisActieveBordContext: false,
    });

    expect(bepaalTabWisselDoel('biedsystemen')).toEqual({
      actieveTab: 'biedsystemen',
      wisActieveBordContext: false,
    });

    expect(bepaalTabWisselDoel('voorkeuren')).toEqual({
      actieveTab: 'voorkeuren',
      wisActieveBordContext: false,
    });

    expect(bepaalTabWisselDoel('over')).toEqual({
      actieveTab: 'over',
      wisActieveBordContext: false,
    });
  });

  it('3. verwerkt sneltoetsen Alt+ArrowLeft, Meta+[ en Escape veilig zonder conflict met modals of invoervelden', () => {
    // Alt+ArrowLeft op subscherm zonder overlay of invoerveld -> terug
    expect(
      bepaalNavigatieSneltoetsActie({
        key: 'ArrowLeft',
        altKey: true,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        isInFormulierVeld: false,
        heeftOpenOverlay: false,
        opStartschermZonderGeschiedenis: false,
      })
    ).toBe('terug');

    // macOS Cmd+[ op subscherm -> terug
    expect(
      bepaalNavigatieSneltoetsActie({
        key: '[',
        altKey: false,
        ctrlKey: false,
        metaKey: true,
        shiftKey: false,
        isInFormulierVeld: false,
        heeftOpenOverlay: false,
        opStartschermZonderGeschiedenis: false,
      })
    ).toBe('terug');

    // Alt+ArrowLeft terwijl een modal/overlay open is -> geblokkeerd
    expect(
      bepaalNavigatieSneltoetsActie({
        key: 'ArrowLeft',
        altKey: true,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        isInFormulierVeld: false,
        heeftOpenOverlay: true,
        opStartschermZonderGeschiedenis: false,
      })
    ).toBe('geen');

    // Alt+ArrowLeft terwijl cursor in een formulierveld staat -> geblokkeerd
    expect(
      bepaalNavigatieSneltoetsActie({
        key: 'ArrowLeft',
        altKey: true,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        isInFormulierVeld: true,
        heeftOpenOverlay: false,
        opStartschermZonderGeschiedenis: false,
      })
    ).toBe('geen');

    // Alt+ArrowLeft op het Startscherm zonder geschiedenis -> geblokkeerd
    expect(
      bepaalNavigatieSneltoetsActie({
        key: 'ArrowLeft',
        altKey: true,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        isInFormulierVeld: false,
        heeftOpenOverlay: false,
        opStartschermZonderGeschiedenis: true,
      })
    ).toBe('geen');

    // Escape wanneer overlay open is -> sluit-overlay
    expect(
      bepaalNavigatieSneltoetsActie({
        key: 'Escape',
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        isInFormulierVeld: true,
        heeftOpenOverlay: true,
        opStartschermZonderGeschiedenis: false,
      })
    ).toBe('sluit-overlay');

    // Escape wanneer geen overlay open is -> geen
    expect(
      bepaalNavigatieSneltoetsActie({
        key: 'Escape',
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        isInFormulierVeld: false,
        heeftOpenOverlay: false,
        opStartschermZonderGeschiedenis: false,
      })
    ).toBe('geen');
  });

  it('4. ondersteunt volledige drietalige teruglabels (NL / EN / FR) inclusief Competitie Simulator, Over MyBridge, Biedsysteem en Voorkeuren', () => {
    expect(formatTerugLabelVoorSnapshot(snapSimulator, 'nl')).toBe('Terug naar Competitie Simulator');
    expect(formatTerugLabelVoorSnapshot(snapSimulator, 'en')).toBe('Back to Competition Simulator');
    expect(formatTerugLabelVoorSnapshot(snapSimulator, 'fr')).toBe(
      'Retour au simulateur de compétition'
    );

    expect(formatTerugLabelVoorSnapshot(snapOver, 'nl')).toBe('Terug naar Over MyBridge');
    expect(formatTerugLabelVoorSnapshot(snapOver, 'en')).toBe('Back to About MyBridge');
    expect(formatTerugLabelVoorSnapshot(snapOver, 'fr')).toBe('Retour à À propos de MyBridge');

    // Controleer volledige keten Startscherm -> Biedsystemen -> Voorkeuren -> terug -> terug -> fallback
    let stapel: NavigatieSnapshot[] = [snapHub];
    stapel = duwOpNavigatieStapel(stapel, snapBiedsystemen);
    stapel = duwOpNavigatieStapel(stapel, snapVoorkeuren);
    const stap1 = popVanNavigatieStapel(stapel);
    expect(stap1.doel).toEqual(snapBiedsystemen);
    const stap2 = popVanNavigatieStapel(stap1.volgendeStapel);
    expect(stap2.doel).toEqual(snapHub);
    const stap3 = popVanNavigatieStapel(stap2.volgendeStapel);
    expect(stap3.wasFallback).toBe(true);
    expect(stap3.doel).toEqual(snapHub);
  });

  it('5. toont een consistente TopTerugBalk op Biedsysteem en Voorkeuren in NL, EN en FR (en behoudt compacte Speeltafel zonder dubbele balk)', () => {
    const gevallen = [
      {
        taal: 'nl' as const,
        biedsysteemTitel: 'Biedsysteem',
        voorkeurenTitel: 'Voorkeuren',
        fallbackTerug: 'Terug naar Startscherm',
      },
      {
        taal: 'en' as const,
        biedsysteemTitel: 'Bidding System',
        voorkeurenTitel: 'Preferences',
        fallbackTerug: 'Back to Home',
      },
      {
        taal: 'fr' as const,
        biedsysteemTitel: 'Système d&#x27;enchères',
        voorkeurenTitel: 'Préférences',
        fallbackTerug: 'Retour à l&#x27;accueil',
      },
    ];

    for (const g of gevallen) {
      stelActieveTaalIn(g.taal);
      const biedHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={g.taal}>
          <TopTerugBalk modus="biedsystemen" onTerug={() => {}} vorigeSnapshot={null} />
        </I18nProvider>
      );
      expect(biedHtml).toContain('data-testid="top-terug-balk"');
      expect(biedHtml).toContain(g.biedsysteemTitel);
      expect(biedHtml).toContain(g.fallbackTerug);

      const voorkeurHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={g.taal}>
          <TopTerugBalk modus="voorkeuren" onTerug={() => {}} vorigeSnapshot={snapBiedsystemen} />
        </I18nProvider>
      );
      expect(voorkeurHtml).toContain('data-testid="top-terug-balk"');
      expect(voorkeurHtml).toContain(g.voorkeurenTitel);
      expect(voorkeurHtml).toContain(formatTerugLabelVoorSnapshot(snapBiedsystemen, g.taal));
    }

    stelActieveTaalIn('nl');
    const appBiedHtml = renderToStaticMarkup(<App initieleTab="biedsystemen" />);
    expect(appBiedHtml).toContain('data-testid="top-terug-balk"');
    expect(appBiedHtml).toContain('data-testid="terug-naar-start-hub-btn"');

    const appVoorkeurHtml = renderToStaticMarkup(<App initieleTab="voorkeuren" />);
    expect(appVoorkeurHtml).toContain('data-testid="top-terug-balk"');
    expect(appVoorkeurHtml).toContain('data-testid="terug-naar-start-hub-btn"');

    // Speeltafel blijft zonder extra TopTerugBalk (S239)
    const appTafelHtml = renderToStaticMarkup(
      <App initieleTab="spelen" initieleSpeelModus="tafel" />
    );
    expect(appTafelHtml).not.toContain('data-testid="top-terug-balk"');
  });

  it('6. koppelt Electron desktop-terugnavigatie (browser-backward & Navigatie-menu) en Escape-sluiting in PbnModal / ClaimModal / Header', () => {
    expect(typeof electronMain.isBackAppCommand).toBe('function');
    expect(electronMain.isBackAppCommand!('browser-backward')).toBe(true);
    expect(electronMain.isBackAppCommand!('browser-forward')).toBe(false);
    expect(electronMain.isBackAppCommand!('')).toBe(false);

    const mainSrc = fs.readFileSync(path.resolve(root, 'electron/main.cjs'), 'utf8');
    expect(mainSrc).toContain('app-command');
    expect(mainSrc).toContain('mybridge:navigate-back');
    expect(mainSrc).toContain('sandbox: true');
    expect(mainSrc).toContain('contextIsolation: true');
    expect(mainSrc).toContain('nodeIntegration: false');

    const pbnSrc = fs.readFileSync(path.resolve(root, 'src/ui/components/PbnModal.tsx'), 'utf8');
    expect(pbnSrc).toContain("event.key === 'Escape'");

    const claimSrc = fs.readFileSync(path.resolve(root, 'src/ui/components/ClaimModal.tsx'), 'utf8');
    expect(claimSrc).toContain("event.key === 'Escape'");

    const headerSrc = fs.readFileSync(path.resolve(root, 'src/ui/Header.tsx'), 'utf8');
    expect(headerSrc).toContain("event.key === 'Escape'");
  });
});
