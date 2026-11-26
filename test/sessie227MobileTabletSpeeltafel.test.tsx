import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid, type FinalContract } from '../src/types/bidding';
import {
  berekenResponsiveSpeeltafelLayout,
  valideerViewportGeometrie,
  berekenEnkeleRijKaartWaaier,
  SESSIE_227_MOBIELE_VIEWPORTS,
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
  {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Harten,
    speler: 'east',
    alert: true,
    uitleg: 'Natuurlijk volgbod 6+ harten (10-15 HCP)',
  },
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

describe('Sessie 227 — Mobiele & Tablet Speeltafel UI: 100dvh, Enkele Kaartwaaier & Zwevende Biedbox (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. Compacte Topbalk (~42px) & Transparante Hoek-badges op het groene laken (Contract/Leider rechtsboven, Slagenteller Wij/Zij linksonder) in NL, EN en FR', () => {
    const verwachtingen = [
      {
        taal: 'nl' as const,
        slagenTekst: 'Wij: 7 / Zij: 4',
        contractTekst: '3SA · N',
        laatsteSlagTekst: 'Laatste slag',
        biedverloopTekst: 'Biedverloop',
      },
      {
        taal: 'en' as const,
        slagenTekst: 'We: 7 / They: 4',
        contractTekst: '3NT · N',
        laatsteSlagTekst: 'Last trick',
        biedverloopTekst: 'Auction',
      },
      {
        taal: 'fr' as const,
        slagenTekst: 'Nous: 7 / Eux: 4',
        contractTekst: '3SA · N',
        laatsteSlagTekst: 'Dernière levée',
        biedverloopTekst: 'Enchères',
      },
    ];

    for (const item of verwachtingen) {
      stelActieveTaalIn(item.taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={item.taal}>
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={afgerondeVeiling3SaNoord}
            gever="Noord"
            initialSlagenStand={{ nz: 7, ow: 4 }}
            vulnerability="NS"
            autoStartVeiling={false}
            viewportOverride={{ width: 390, height: 844 }}
          />
        </I18nProvider>
      );

      // Slanke topbalk (~42px) met terugknop, Hint/Undo, Laatste slag, Biedverloop en tandwiel-menu
      expect(html).toContain('data-testid="speeltafel-compact-topbar"');
      expect(html).toContain('data-testid="speeltafel-terug-btn"');
      expect(html).toContain('data-testid="topbar-biedverloop-btn"');
      expect(html).toContain('data-testid="speeltafel-tandwiel-btn"');
      expect(html).toContain('data-testid="speeltafel-tandwiel-menu"');

      // Enkele Contract & Leider badge in de topbar (geen dubbele laken-hoek-contract-badge)
      expect(html).toContain('data-testid="topbar-contract-badge"');
      expect(html).not.toContain('data-testid="laken-hoek-contract-badge"');
      expect(html).toContain(item.contractTekst);

      // Enkele Slagenteller op het laken (Wij: X / Zij: Y · We: X / They: Y · Nous: X / Eux: Y)
      expect(html).toContain('data-testid="laken-hoek-slagen-badge"');
      expect(html).toContain(item.slagenTekst);
      expect(html).toContain(item.laatsteSlagTekst);
      expect(html).toContain(item.biedverloopTekst);
    }
  });

  it('2. Enkele Horizontale Kaartwaaier (flex-nowrap, 1 rij voor Noord & Zuid), dynamische overlap (1..13 kaarten), 2-tiks translateY(-14px) selectie en compacte West/Oost zijbadges', () => {
    for (const breedte of [350, 390, 720, 844, 1000]) {
      for (let aantal = 1; aantal <= 13; aantal++) {
        const waaier = berekenEnkeleRijKaartWaaier(breedte, aantal, 48);
        // Past altijd op 1 enkele rij binnen de containerbreedte
        expect(waaier.totaleRijBreedtePx).toBeLessThanOrEqual(breedte);
        // Linkerbovenhoek (rang + kleursymbool) blijft scherp leesbaar en aantikbaar
        expect(waaier.zichtbareHoekBreedtePx).toBeGreaterThanOrEqual(18);
      }
    }

    const geselecteerdeKaart: Card = { kleur: Kleur.Ruiten, rang: Rang.Aas };
    const html = renderToStaticMarkup(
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
          containerBreedtePx={390}
          initialSelectedKaart={geselecteerdeKaart}
        />
      </I18nProvider>
    );

    // Noord en Zuid op 1 rij (flex-nowrap)
    expect(html).toContain('data-single-row-fan="true"');
    expect(html).toContain('flex-nowrap');
    // Geselecteerde kaart schuift omhoog met translateY(-14px)
    expect(html).toContain('translateY(-14px)');
    expect(html).toContain('data-selected-lift="true"');
    // West en Oost als compacte zijstroken naast het centrale slagveld
    expect(html).toContain('data-compact-side-seat="links"');
    expect(html).toContain('data-compact-side-seat="rechts"');
  });

  it('3. Zwevende Biedbox + 4-koloms Veilinghistorie midden op het laken tussen Noord en Zuid + klikbare tegenstander-boduitleg popover in NL, EN en FR', () => {
    for (const taal of ['nl', 'en', 'fr'] as const) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={[
              { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
              {
                type: BodType.Bod,
                niveau: 2,
                kleur: BiedKleur.Harten,
                speler: 'east',
                alert: true,
                uitleg:
                  taal === 'en'
                    ? 'Natural 2H overcall (6+ hearts, 10-15 HCP)'
                    : taal === 'fr'
                      ? 'Intervention naturelle à 2C (6+ cœurs, 10-15 H)'
                      : 'Natuurlijk 2H volgbod (6+ harten, 10-15 HCP)',
              },
            ]}
            gever="Noord"
            autoStartVeiling={false}
            viewportOverride={{ width: 390, height: 844 }}
          />
        </I18nProvider>
      );

      // Noord bovenaan, Zwevende Biedbox in het midden van het laken, Zuid-kaartwaaier onderaan
      expect(html).toContain('data-testid="bidding-laken-noord-hand"');
      expect(html).toContain('data-testid="floating-laken-bidding-box"');
      expect(html).toContain('data-testid="zuid-biedhand-vergroot"');

      const posNoord = html.indexOf('data-testid="bidding-laken-noord-hand"');
      const posBiedbox = html.indexOf('data-testid="floating-laken-bidding-box"');
      const posZuid = html.indexOf('data-testid="zuid-biedhand-vergroot"');
      expect(posNoord).toBeGreaterThan(-1);
      expect(posBiedbox).toBeGreaterThan(posNoord);
      expect(posZuid).toBeGreaterThan(posBiedbox);

      // Tegenstander-bod popover in BiddingBox toont publieke systeemuitleg zonder tegenstanderkaarten
      const htmlPopover = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <BiddingBox
            huidigeBiedingHistorie={[
              { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
              {
                type: BodType.Bod,
                niveau: 2,
                kleur: BiedKleur.Harten,
                speler: 'east',
                alert: true,
                uitleg:
                  taal === 'en'
                    ? 'Natural 2H overcall (6+ hearts, 10-15 HCP)'
                    : taal === 'fr'
                      ? 'Intervention naturelle à 2C (6+ cœurs, 10-15 H)'
                      : 'Natuurlijk 2H volgbod (6+ harten, 10-15 HCP)',
              },
            ]}
            aanDeBeurt="Zuid"
            gever="Noord"
            onDoeBod={() => {}}
            isFloatingLaken={true}
            initialSelectedOpponentBidIndex={1}
            tegenstandersSysteemNaam="NBB Standaard Hoog"
          />
        </I18nProvider>
      );

      expect(htmlPopover).toContain('data-testid="opponent-bid-uitleg-popover"');
      expect(htmlPopover).toContain('NBB Standaard Hoog');
    }
  });

  it('4. Eindscore & Analyse-overlay midden op het laken met alle 4 de handen open langs de randen + directe knoppen voor Volgend Spel en Analyse / Double-Dummy', () => {
    for (const taal of ['nl', 'en', 'fr'] as const) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={afgerondeVeiling3SaNoord}
            gever="Noord"
            initialFinalContract={finalContract3Sa}
            initialSlagenStand={{ nz: 10, ow: 3 }}
            autoStartVeiling={false}
            onBekijkAnalyse={() => {}}
            viewportOverride={{ width: 390, height: 844 }}
          />
        </I18nProvider>
      );

      // Alle 4 handen open langs de randen + gecentreerde Einduitslag & Scorekaart overlay op het laken
      expect(html).toContain('data-testid="eindscore-laken-open-handen"');
      expect(html).toContain('data-testid="laken-eindscore-overlay"');
      expect(html).toContain('data-testid="eindscore-volgend-spel-btn"');
      expect(html).toContain('data-testid="eindscore-analyse-dds-btn"');
    }
  });

  it('5. Geautomatiseerde Viewport-tests: Smartphone Portrait (390×844, 412×915), Smartphone Landscape (844×390, 915×412) en Tablet Landscape (1024×768) tijdens bieden, spelen én eindscore zonder verticale scroll of overlap', () => {
    expect(SESSIE_227_MOBIELE_VIEWPORTS).toEqual([
      { naam: 'Smartphone Portrait (390×844)', width: 390, height: 844 },
      { naam: 'Smartphone Portrait (412×915)', width: 412, height: 915 },
      { naam: 'Smartphone Landscape (844×390)', width: 844, height: 390 },
      { naam: 'Smartphone Landscape (915×412)', width: 915, height: 412 },
      { naam: 'Tablet Landscape (1024×768)', width: 1024, height: 768 },
    ]);

    for (const vp of SESSIE_227_MOBIELE_VIEWPORTS) {
      for (const fase of ['bidding', 'playing', 'scored'] as const) {
        const layout = berekenResponsiveSpeeltafelLayout(vp.width, vp.height, fase);
        const validatie = valideerViewportGeometrie(layout);

        // Nul verticale scroll op de speeltafel (scrollHeight <= clientHeight / innerHeight)
        expect(layout.scrollHeight).toBeLessThanOrEqual(layout.clientHeight);
        expect(validatie.geenVerticaleScroll).toBe(true);

        // Noord, Zuid (in 1 rij) en Biedbox / slagveld / eindscore volledig binnen de viewport zonder overlap
        expect(validatie.binnenViewport).toBe(true);
        expect(validatie.geenOverlap).toBe(true);
        expect(validatie.fouten).toEqual([]);
        expect(layout.isMobielOfTablet).toBe(true);
        expect(layout.singleRowCardFan).toBe(true);
      }
    }
  });
});
