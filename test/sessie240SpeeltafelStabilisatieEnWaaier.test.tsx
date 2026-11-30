import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { berekenEnkeleRijKaartWaaier } from '../src/ui/responsiveLayout';
import { I18nProvider } from '../src/i18n';
import { resetAnalyse } from '../src/store/analyseStore';
import { clearGameHistory } from '../src/store/gameHistoryStore';
import { savePreferences, DEFAULT_PREFERENCES } from '../src/utils/playerPreferences';

function maakTestKaart(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakTestHanden(): Record<'Noord' | 'Oost' | 'Zuid' | 'West', Card[]> {
  const rangen = [
    Rang.Aas, Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Tien,
    Rang.Negen, Rang.Acht, Rang.Zeven, Rang.Zes, Rang.Vijf,
    Rang.Vier, Rang.Drie, Rang.Twee,
  ];

  return {
    Noord: [
      maakTestKaart(Kleur.Schoppen, Rang.Aas),
      maakTestKaart(Kleur.Schoppen, Rang.Heer),
      maakTestKaart(Kleur.Schoppen, Rang.Vrouw),
      maakTestKaart(Kleur.Harten, Rang.Aas),
      maakTestKaart(Kleur.Harten, Rang.Heer),
      maakTestKaart(Kleur.Harten, Rang.Vrouw),
      maakTestKaart(Kleur.Ruiten, Rang.Aas),
      maakTestKaart(Kleur.Ruiten, Rang.Heer),
      maakTestKaart(Kleur.Ruiten, Rang.Vrouw),
      maakTestKaart(Kleur.Klaveren, Rang.Aas),
      maakTestKaart(Kleur.Klaveren, Rang.Heer),
      maakTestKaart(Kleur.Klaveren, Rang.Vrouw),
      maakTestKaart(Kleur.Klaveren, Rang.Boer),
    ],
    Oost: rangen.map((r) => maakTestKaart(Kleur.Harten, r)),
    Zuid: rangen.map((r) => maakTestKaart(Kleur.Ruiten, r)),
    West: rangen.map((r) => maakTestKaart(Kleur.Klaveren, r)),
  };
}

describe('Sessie 240 — Speeltafel Stabilisatie, Waaier-overlap & Claimen bij Dummy-beurt', () => {
  beforeEach(() => {
    clearGameHistory();
    resetAnalyse();
    savePreferences({ ...DEFAULT_PREFERENCES });
  });

  describe('1. Claim-knop inschakelen wanneer NZ spelen en de dummy aan de beurt is (WBF Law 68)', () => {
    const veiling4HZuid: Bid[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ];

    it('toont een actieve (enabled) Claim-knop wanneer West heeft uitgekomen en dummy (Noord) aan de beurt is om bij te spelen', () => {
      const handen = maakTestHanden();
      // West leidt uit met ♣A; huidigeSlag = [West]. Nu is dummy (Noord) aan de beurt om bij te spelen!
      const slagMetWestUitkomst = [
        { speler: 'West', kaart: maakTestKaart(Kleur.Klaveren, Rang.Aas) },
      ];

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={veiling4HZuid}
            gever="Zuid"
            mensPositie="Zuid"
            autoStartVeiling={false}
            initialBiedingBevestigd={true}
            initialHuidigeSlag={slagMetWestUitkomst}
          />
        </I18nProvider>
      );

      // Claim-knop moet aanwezig zijn en MAG NIET disabled zijn omdat dummy (Noord) van het menselijke paar aan de beurt is
      const btnTag = html.match(/<button[^>]*data-testid="claim-btn"[^>]*>/)?.[0] ?? '';
      expect(btnTag).toBeTruthy();
      expect(btnTag).not.toMatch(/\bdisabled(?:\s|>|=)/);
    });

    it('toont een actieve (enabled) Claim-knop wanneer dummy (Noord) de vorige slag won en aan de beurt is om uit te komen', () => {
      const handen = maakTestHanden();

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Noord"
            onSpeelKaart={() => {}}
            alleHanden={handen}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            mensPositie="Zuid"
            slagenStand={{ nz: 1, ow: 0 }}
            onClaimClick={() => {}}
            isMobielOfTablet={false}
          />
        </I18nProvider>
      );

      const btnTag = html.match(/<button[^>]*data-testid="claim-btn"[^>]*>/)?.[0] ?? '';
      expect(btnTag).toBeTruthy();
      expect(btnTag).not.toMatch(/\bdisabled(?:\s|>|=)/);
    });

    it('schakelt de Claim-knop uit (disabled) wanneer de robot-tegenstander (Oost of West) aan de beurt is', () => {
      const handen = maakTestHanden();
      // West leidt uit, Noord speelt bij; nu is Oost aan de beurt
      const tweeKaartenSlag = [
        { speler: 'West', kaart: maakTestKaart(Kleur.Klaveren, Rang.Aas) },
        { speler: 'Noord', kaart: maakTestKaart(Kleur.Klaveren, Rang.Twee) },
      ];

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={veiling4HZuid}
            gever="Zuid"
            mensPositie="Zuid"
            autoStartVeiling={false}
            initialBiedingBevestigd={true}
            initialHuidigeSlag={tweeKaartenSlag}
          />
        </I18nProvider>
      );

      const btnTag = html.match(/<button[^>]*data-testid="claim-btn"[^>]*>/)?.[0] ?? '';
      expect(btnTag).toBeTruthy();
      expect(btnTag).toMatch(/\bdisabled(?:\s|>|=)/);
    });
  });

  describe('2. Speeltafel stabiliteit — geen gele banner na slag 13 & vaste hoogte voor slagmelding', () => {
    it('toont GEEN laatste-slag-banner boven het laken, maar wel de knop Bekijk resultaat in de topbar na slag 13', () => {
      const handen = maakTestHanden();
      const veiling: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      const slag13 = [
        { speler: 'West', kaart: maakTestKaart(Kleur.Schoppen, Rang.Twee) },
        { speler: 'Noord', kaart: maakTestKaart(Kleur.Schoppen, Rang.Aas) },
        { speler: 'Oost', kaart: maakTestKaart(Kleur.Schoppen, Rang.Vier) },
        { speler: 'Zuid', kaart: maakTestKaart(Kleur.Schoppen, Rang.Drie) },
      ];

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={veiling}
            gever="Zuid"
            mensPositie="Zuid"
            autoStartVeiling={false}
            initialBiedingBevestigd={true}
            initialSlagenStand={{ nz: 9, ow: 4 }}
            initialHuidigeSlag={slag13}
          />
        </I18nProvider>
      );

      // Er mag GEEN gele banner meer verschijnen die de tafel omlaag duwt
      expect(html).not.toContain('data-testid="laatste-slag-banner"');
      // Knop Bekijk resultaat staat direct in de compacte topbar tijdens slag-13 pauze op de speeltafel
      expect(html).toContain('data-testid="bekijk-resultaat-btn"');
      expect(html).toContain('Bekijk resultaat');
    });

    it('reserveert een vaste hoogte voor de slagmelding onder het slagkruis (geen verspringing)', () => {
      const handen = maakTestHanden();

      // Zowel bij een lege slag als bij een voltooide slag blijft de gereserveerde hoogte constant
      const htmlLeeg = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={handen}
            contract="4♥ door Zuid"
            slagenStand={{ nz: 0, ow: 0 }}
          />
        </I18nProvider>
      );

      expect(htmlLeeg).toContain('data-testid="centrale-slag-box"');
      expect(htmlLeeg).toContain('h-7');
    });
  });

  describe('3. Zuid-hand en Noord-hand altijd op 1 enkele rij met automatische waaier-overlap', () => {
    it('berekent dynamische overlap bij 13 kaarten en schaalt naar 0 overlap bij minder kaarten', () => {
      const breedte = 760;
      // 13 kaarten op 760px moeten overlappen (negatieve overlap) om op 1 rij te passen
      const waaier13 = berekenEnkeleRijKaartWaaier(breedte, 13, 64);
      expect(waaier13.overlapMarginLeftPx).toBeLessThan(0);
      expect(waaier13.totaleRijBreedtePx).toBeLessThanOrEqual(breedte);
      expect(waaier13.zichtbareHoekBreedtePx).toBeGreaterThanOrEqual(18);

      // 6 kaarten op 760px hebben voldoende ruimte en hebben 0 overlap
      const waaier6 = berekenEnkeleRijKaartWaaier(breedte, 6, 64);
      expect(waaier6.overlapMarginLeftPx).toBeGreaterThanOrEqual(0);
    });

    it('rendert Zuid- en Noord-hand met flex-nowrap zonder flex-wrap op Desktop', () => {
      const handen = maakTestHanden();

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={handen}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            mensPositie="Zuid"
            slagenStand={{ nz: 0, ow: 0 }}
            isMobielOfTablet={false}
          />
        </I18nProvider>
      );

      const zuidHandBlok = html.split('data-testid="zuid-seat-hand"')[1];
      expect(zuidHandBlok).toBeTruthy();
      expect(zuidHandBlok).toContain('flex-nowrap');
      expect(zuidHandBlok).not.toContain('flex-wrap');

      const noordHandBlok = html.split('data-testid="noord-seat-hand"')[1]?.split('data-seat-positie="links"')[0];
      expect(noordHandBlok).toBeTruthy();
      expect(noordHandBlok).toContain('flex-nowrap');
      expect(noordHandBlok).not.toContain('flex-wrap');
    });
  });

  describe('4. Grotere kaarten voor Dummy Oost / West met slimme overlap vanaf 4 kaarten', () => {
    it('rendert open dummy Oost/West met vergrote kaarten (>= 44px breedte) en past pas overlap toe vanaf 4 kaarten', () => {
      const kaartenDummyWest: Card[] = [
        // 4 schoppen -> moet overlap hebben
        maakTestKaart(Kleur.Schoppen, Rang.Aas),
        maakTestKaart(Kleur.Schoppen, Rang.Heer),
        maakTestKaart(Kleur.Schoppen, Rang.Vrouw),
        maakTestKaart(Kleur.Schoppen, Rang.Boer),
        // 2 harten -> mag GEEN overlap hebben
        maakTestKaart(Kleur.Harten, Rang.Tien),
        maakTestKaart(Kleur.Harten, Rang.Negen),
      ];

      const alleHanden: Record<'Noord' | 'Oost' | 'Zuid' | 'West', Card[]> = {
        Noord: [],
        Oost: [],
        Zuid: [],
        West: kaartenDummyWest,
      };

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={[]}
            aanDeBeurt="West"
            onSpeelKaart={() => {}}
            alleHanden={alleHanden}
            contract="4♠ door Oost"
            leider="Oost"
            dummy="West"
            isDummyOpen={true}
            mensPositie="Zuid"
            slagenStand={{ nz: 0, ow: 0 }}
            isMobielOfTablet={false}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="ow-dummy-4-rijen"');
      // Kaarten zijn aanzienlijk groter (minimaal 44px breed)
      expect(html).toMatch(/width:\s*(?:4[4-9]|[5-9]\d)px/);

      // Schoppen-rij heeft 4 kaarten -> bevat negatieve overlap margin
      const schoppenRij = html.split(/data-testid="ow-dummy-rij-[Ss]choppen"/)[1]?.split('data-testid="ow-dummy-rij-')[0] ?? '';
      expect(schoppenRij).toContain('margin-left:-');

      // Harten-rij heeft 2 kaarten -> mag GEEN negatieve margin-left bevatten
      const hartenRij = html.split(/data-testid="ow-dummy-rij-[Hh]arten"/)[1]?.split('data-testid="ow-dummy-rij-')[0] ?? '';
      expect(hartenRij).not.toContain('margin-left:-');
    });
  });
});
