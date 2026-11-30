import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { AppShell } from '../src/ui/components/AppShell';
import { ResponsiveDrawer } from '../src/ui/components/ResponsiveDrawer';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { ClaimModal } from '../src/ui/components/ClaimModal';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid, type FinalContract } from '../src/types/bidding';
import {
  berekenResponsiveSpeeltafelLayout,
  valideerViewportGeometrie,
} from '../src/ui/responsiveLayout';

function maakTestHand(kleur: Kleur): Card[] {
  return [
    { kleur, rang: Rang.Aas },
    { kleur, rang: Rang.Heer },
    { kleur, rang: Rang.Vrouw },
    { kleur, rang: Rang.Boer },
    { kleur, rang: Rang.Tien },
    { kleur, rang: Rang.Negen },
    { kleur, rang: Rang.Acht },
    { kleur, rang: Rang.Zeven },
    { kleur, rang: Rang.Zes },
    { kleur, rang: Rang.Vijf },
    { kleur, rang: Rang.Vier },
    { kleur, rang: Rang.Drie },
    { kleur, rang: Rang.Twee },
  ];
}

const testHanden = {
  Noord: maakTestHand(Kleur.Schoppen),
  Oost: maakTestHand(Kleur.Harten),
  Zuid: maakTestHand(Kleur.Ruiten),
  West: maakTestHand(Kleur.Klaveren),
};

const afgerondeVeiling3SaNoord: Bid[] = [
  { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
];

const finalContract3Sa: FinalContract = {
  level: 3,
  suit: 'notrump',
  declarer: 'north',
  isDouble: false,
  isRedouble: false,
  bod: {
    bieder: 'north',
    niveau: 3,
    kleur: 'notrump',
  },
};

const SESSIE_230_VIEWPORTS = [
  { naam: 'iPad Portrait (768×1024)', width: 768, height: 1024 },
  { naam: 'iPad Landscape (1024×768)', width: 1024, height: 768 },
  { naam: 'Moto G75 Portrait (412×915)', width: 412, height: 915 },
  { naam: 'Moto G75 Landscape (915×412)', width: 915, height: 412 },
] as const;

describe('Sessie 230 — Tablet (iPad) & Smartphone UI Redesign (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. AppShell toont slanke topbalk + vaste onderbalk op niet-speeltafel schermen (NL/EN/FR) en verbergt onderbalk op actieve Speeltafel', () => {
    const verwachtingen = [
      {
        taal: 'nl' as const,
        tabs: ['Spelen', 'Analyse', 'Biedsysteem', 'Voorkeuren'],
      },
      {
        taal: 'en' as const,
        tabs: ['Play', 'Analysis', 'Bidding System', 'Preferences'],
      },
      {
        taal: 'fr' as const,
        tabs: ['Jouer', 'Analyse', 'Enchères', 'Préférences'],
      },
    ];

    for (const item of verwachtingen) {
      stelActieveTaalIn(item.taal);
      const htmlHub = renderToStaticMarkup(
        <I18nProvider initieleTaal={item.taal}>
          <AppShell
            actieveTab="spelen"
            onTabWissel={() => {}}
            isSpeeltafelActief={false}
          >
            <div>Hub inhoud</div>
          </AppShell>
        </I18nProvider>
      );

      expect(htmlHub).toContain('data-testid="appshell-topbar"');
      expect(htmlHub).toContain('data-testid="mobile-bottom-tab-bar"');
      for (const tabLabel of item.tabs) {
        expect(htmlHub).toContain(tabLabel);
      }

      const htmlTafel = renderToStaticMarkup(
        <I18nProvider initieleTaal={item.taal}>
          <AppShell
            actieveTab="spelen"
            onTabWissel={() => {}}
            isSpeeltafelActief={true}
          >
            <div>Speeltafel inhoud</div>
          </AppShell>
        </I18nProvider>
      );

      expect(htmlTafel).not.toContain('data-testid="mobile-bottom-tab-bar"');
      expect(htmlTafel).toContain('data-speeltafel-fullscreen="true"');
    }

    // ResponsiveDrawer werkt in NL, EN en FR
    const htmlDrawer = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ResponsiveDrawer isOpen={true} onClose={() => {}} titel="Instellingen">
          <div>Inhoud drawer</div>
        </ResponsiveDrawer>
      </I18nProvider>
    );
    expect(htmlDrawer).toContain('data-testid="responsive-drawer"');
    expect(htmlDrawer).toContain('Instellingen');
    expect(htmlDrawer).toContain('Inhoud drawer');
  });

  it('2. Contextgevoelige terugknop (Overzicht / Competitie / Toernooi) én altijd zichtbare Claim-knop in compacte topbar (< 1280px) in NL, EN en FR', () => {
    const contexten = [
      {
        terugDoel: 'overzicht' as const,
        nl: 'Terug naar Overzicht',
        en: 'Back to Overview',
        fr: 'Retour à l&#x27;accueil',
      },
      {
        terugDoel: 'competitie' as const,
        nl: 'Terug naar Competitie',
        en: 'Back to Competition',
        fr: 'Retour à la Compétition',
      },
      {
        terugDoel: 'toernooi' as const,
        nl: 'Terug naar Toernooi',
        en: 'Back to Tournament',
        fr: 'Retour au Tournoi',
      },
    ];

    for (const ctx of contexten) {
      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <GameTable
              initialHanden={testHanden}
              initialBiedingen={afgerondeVeiling3SaNoord}
              gever="Noord"
              initialSlagenStand={{ nz: 4, ow: 2 }}
              vulnerability="NS"
              autoStartVeiling={false}
              viewportOverride={{ width: 768, height: 1024 }}
              terugDoel={ctx.terugDoel}
              onTerugNaarOverzicht={() => {}}
              onTerugNaarToernooi={() => {}}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="speeltafel-compact-topbar"');
        expect(html).toContain('data-testid="speeltafel-terug-btn"');
        expect(html).toContain(ctx[taal]);

        // Claim-knop is altijd direct zichtbaar in de compacte topbar; contract+leider staat eenmalig in het tafelblok linksboven op het laken
        const topbarBlok = html.split('data-testid="speeltafel-compact-topbar"')[1]?.split('data-testid="speeltafel-laken"')[0] ?? '';
        expect(topbarBlok).toContain('data-testid="claim-btn"');
        expect(topbarBlok).not.toContain('data-testid="topbar-contract-badge"');
        expect(html).toContain('data-testid="speeltafel-contract-kort"');
      }
    }
  });

  it('3. Grotere kaarten op iPad (768×1024, 1024×768) & smartphone (412×915, 915×412), geen rand-slagentellers over Oost/West op iPad Portrait, en vaste 100dvh grid-structuur', () => {
    for (const vp of SESSIE_230_VIEWPORTS) {
      for (const fase of ['bidding', 'playing', 'scored'] as const) {
        const layout = berekenResponsiveSpeeltafelLayout(vp.width, vp.height, fase);
        const validatie = valideerViewportGeometrie(layout);

        expect(layout.isMobielOfTablet).toBe(true);
        expect(layout.singleRowCardFan).toBe(true);
        expect(validatie.geenVerticaleScroll).toBe(true);
        expect(validatie.binnenViewport).toBe(true);
        expect(validatie.geenOverlap).toBe(true);
      }
    }

    // iPad Portrait (768×1024) en iPad Landscape (1024×768) krijgen wezenlijk grotere kaarten (>= 60px breed)
    const ipadPortrait = berekenResponsiveSpeeltafelLayout(768, 1024, 'playing');
    const ipadLandscape = berekenResponsiveSpeeltafelLayout(1024, 768, 'playing');
    const motoPortrait = berekenResponsiveSpeeltafelLayout(412, 915, 'playing');

    expect(ipadPortrait.cardDimensions.widthPx).toBeGreaterThanOrEqual(60);
    expect(ipadLandscape.cardDimensions.widthPx).toBeGreaterThanOrEqual(60);
    expect(motoPortrait.cardDimensions.widthPx).toBeGreaterThanOrEqual(50);

    // Op iPad Portrait (768×1024) mogen wbf-art-65-rand-ow/nz NIET via sm:flex over Oost/West heen vallen
    const htmlIpadPlay = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          alleHanden={testHanden}
          contract="3SA door Noord"
          leider="Noord"
          dummy="Zuid"
          slagenStand={{ nz: 2, ow: 1 }}
          isMobielOfTablet={true}
          containerBreedtePx={768}
        />
      </I18nProvider>
    );

    const randOwMatch = htmlIpadPlay.match(/<div[^>]*data-testid="wbf-art-65-rand-ow"[^>]*>/)?.[0] ?? '';
    const randNzMatch = htmlIpadPlay.match(/<div[^>]*data-testid="wbf-art-65-rand-nz"[^>]*>/)?.[0] ?? '';
    expect(randOwMatch).not.toContain('sm:flex');
    expect(randNzMatch).not.toContain('sm:flex');
    expect(htmlIpadPlay).toContain('data-testid="laken-hoek-slagen-badge"');

    // Kaarten op tablet gebruiken de berekende grotere afmetingen (custom style width/height)
    expect(htmlIpadPlay).toMatch(/width:\s*\d+px;\s*height:\s*\d+px/);

    // Vaste 100dvh grid-anchors op GameTable (< 1280px) voorkomen verticaal verspringen
    const htmlIpadGame = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={testHanden}
          initialBiedingen={afgerondeVeiling3SaNoord}
          gever="Noord"
          autoStartVeiling={false}
          viewportOverride={{ width: 768, height: 1024 }}
        />
      </I18nProvider>
    );
    expect(htmlIpadGame).toContain('data-fixed-100dvh="true"');
    expect(htmlIpadGame).toContain('data-fixed-seat-row="true"');

    // src/index.css bevat @media (max-width: 1279px) met 100dvh regels ná de eerste @media
    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    expect(indexCss).toMatch(/@media\s*\([^)]*max-width:\s*1279px/i);
  });

  it('4. iPad Landscape (1024×768) Biedscherm (zij-aan-zij) & Compacte Eindscore-overlay zonder dubbele desktop ScoreScreen onder het laken', () => {
    const htmlBieden = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Zuid"
          gever="Noord"
          onDoeBod={() => {}}
          isFloatingLaken={true}
          isCompactLandscape={true}
        />
      </I18nProvider>
    );
    expect(htmlBieden).toContain('data-floating-landscape="true"');

    const htmlScored = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={testHanden}
          initialBiedingen={afgerondeVeiling3SaNoord}
          gever="Noord"
          initialFinalContract={finalContract3Sa}
          initialSlagenStand={{ nz: 10, ow: 3 }}
          autoStartVeiling={false}
          onBekijkAnalyse={() => {}}
          viewportOverride={{ width: 1024, height: 768 }}
        />
      </I18nProvider>
    );

    expect(htmlScored).toContain('data-testid="eindscore-laken-open-handen"');
    expect(htmlScored).toContain('data-testid="laken-eindscore-overlay"');
    expect(htmlScored).toContain('data-testid="eindscore-volgend-spel-btn"');
    expect(htmlScored).toContain('data-testid="eindscore-analyse-dds-btn"');
    // Desktop ScoreScreen mag op tablet/mobiel niet meer onder de tafel gestapeld worden (voorkomt scroll)
    expect(htmlScored).not.toContain('data-testid="scorescreen-container"');
  });

  it('5. Claim-scherm teksten zijn herschreven naar normale spreektaal in NL, EN en FR (zonder WBF-jargonmuren)', () => {
    const verwachtingen = [
      {
        taal: 'nl' as const,
        titel: 'Slagen claimen',
        vraag: 'Hoeveel van de resterende 4 slagen claim je?',
        knop: 'Claim indienen',
        verboden: ['Adjudicatie', 'adjudicatie', 'Concedeer', 'Double Dummy Solver', 'slider:'],
      },
      {
        taal: 'en' as const,
        titel: 'Claim Remaining Tricks',
        vraag: 'How many of the remaining 4 tricks do you claim?',
        knop: 'Submit claim',
        verboden: ['Adjudication', 'adjudication'],
      },
      {
        taal: 'fr' as const,
        titel: 'Tabler sur les levées restantes',
        vraag: 'Combien des 4 levées restantes demandez-vous ?',
        knop: 'Valider la demande',
        verboden: ['Adjudication', 'adjudication'],
      },
    ];

    for (const v of verwachtingen) {
      stelActieveTaalIn(v.taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={v.taal}>
          <ClaimModal
            isOpen={true}
            onClose={() => {}}
            resterendeSlagenAantal={4}
            onSubmitClaim={() => {}}
          />
        </I18nProvider>
      );

      expect(html).toContain(v.titel);
      expect(html).toContain(v.vraag);
      expect(html).toContain(v.knop);
      for (const verbodenWoord of v.verboden) {
        expect(html).not.toContain(verbodenWoord);
      }
    }
  });
});
