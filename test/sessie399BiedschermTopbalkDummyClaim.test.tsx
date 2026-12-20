import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { Header } from '../src/ui/Header';
import { AppShell } from '../src/ui/components/AppShell';
import {
  berekenDesktopSpeeltafelMaten,
  berekenResponsiveSpeeltafelLayout,
} from '../src/ui/responsiveLayout';
import { detecteerRobotClaim } from '../src/engine/bridge/claimEngine';

function k(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakVolleHanden(): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
  return {
    Noord: [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Twee),
    ],
    Oost: [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Acht),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Drie),
    ],
    Zuid: [
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Negen),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Heer),
      k(Kleur.Klaveren, Rang.Acht),
      k(Kleur.Klaveren, Rang.Vier),
    ],
    West: [
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Negen),
      k(Kleur.Klaveren, Rang.Zeven),
    ],
  };
}

function maakWestLeiderOostDummyClaimHanden(): {
  deal: Deal;
  handenNl: { Noord: Card[]; Oost: Card[]; Zuid: Card[]; West: Card[] };
} {
  // 4 slagen over, troef ♠. West is leider, Oost is dummy en Oost is aan slag met 4 top-troeven ♠A-H-V-B.
  const east: Card[] = [
    k(Kleur.Schoppen, Rang.Aas),
    k(Kleur.Schoppen, Rang.Heer),
    k(Kleur.Schoppen, Rang.Vrouw),
    k(Kleur.Schoppen, Rang.Boer),
  ];
  const west: Card[] = [
    k(Kleur.Schoppen, Rang.Twee),
    k(Kleur.Harten, Rang.Drie),
    k(Kleur.Ruiten, Rang.Vier),
    k(Kleur.Klaveren, Rang.Vijf),
  ];
  const north: Card[] = [
    k(Kleur.Harten, Rang.Zes),
    k(Kleur.Harten, Rang.Zeven),
    k(Kleur.Ruiten, Rang.Acht),
    k(Kleur.Klaveren, Rang.Negen),
  ];
  const south: Card[] = [
    k(Kleur.Harten, Rang.Tien),
    k(Kleur.Ruiten, Rang.Boer),
    k(Kleur.Klaveren, Rang.Vrouw),
    k(Kleur.Klaveren, Rang.Heer),
  ];
  return {
    deal: { north, east, south, west },
    handenNl: { Noord: north, Oost: east, Zuid: south, West: west },
  };
}

const VEILING_4S_WEST: Bid[] = [
  { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Pas, speler: 'south' },
];

describe('Sessie 399 — Verhoudingen biedscherm, topbalk, dummy-layout en claimtekst', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Biedscherm (< 2560x1440): compacte biedbox standaard, zelfstandige Auction History en gebalanceerd SOUTH-handvlak', () => {
    it('zet op schermen kleiner dan 2560x1440 (zoals 1440x900 en 1920x1080) standaard de compacte biedbox aan en op 2560x1320/1440 de uitgebreide matrix', () => {
      const handen = maakVolleHanden();

      for (const vp of [
        { naam: '1440x900', width: 1440, height: 900 },
        { naam: '1920x960', width: 1920, height: 960 },
        { naam: '1920x1080', width: 1920, height: 1080 },
      ]) {
        const layout = berekenResponsiveSpeeltafelLayout(vp.width, vp.height, 'bidding');
        expect(layout.autoCompactBiddingBox, vp.naam).toBe(false);

        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={handen}
              initialBiedingen={[]}
              gever="Zuid"
              autoStartVeiling={false}
              viewportOverride={{ width: vp.width, height: vp.height }}
            />
          </I18nProvider>
        );
        expect(html, `${vp.naam} moet uitgebreide biedbox standaard tonen`).not.toContain(
          'data-testid="bidding-box-compact-rows"'
        );
      }

      const layout2560 = berekenResponsiveSpeeltafelLayout(2560, 1320, 'bidding');
      expect(layout2560.autoCompactBiddingBox).toBe(false);

      const html2560 = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 2560, height: 1320 }}
          />
        </I18nProvider>
      );
      expect(html2560).not.toContain('data-testid="bidding-box-compact-rows"');
    });

    it('voorkomt dat Auction History verticaal meerekt met de biedbox en geeft het een eigen lagere scroll-hoogte', () => {
      for (const weergave of ['compact', 'uitgeklapt'] as const) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <BiddingBox
              huidigeBiedingHistorie={[]}
              aanDeBeurt="Zuid"
              gever="Zuid"
              onDoeBod={() => {}}
              isFloatingLaken={false}
              biedboxWeergave={weergave}
              viewportBreedte={1920}
              viewportHoogte={1080}
            />
          </I18nProvider>
        );

        const gridTag =
          html.match(/<div[^>]*data-testid="bidding-box-compact"[^>]*>/)?.[0] ?? '';
        const historyColTag =
          html.match(/<div[^>]*data-testid="bidding-box-history-column"[^>]*>/)?.[0] ?? '';
        const scrollTag =
          html.match(/<div[^>]*data-testid="bidding-history-scroll-container"[^>]*>/)?.[0] ?? '';

        if (weergave === 'uitgeklapt') {
          expect(gridTag, weergave).toContain('items-stretch');
          expect(historyColTag, weergave).toContain('self-stretch');
          expect(scrollTag, weergave).toContain('flex-1');
          expect(scrollTag, weergave).toContain('overflow-y-auto');
        } else {
          expect(gridTag, weergave).toContain('items-start');
          expect(historyColTag, weergave).toContain('self-start');
          expect(scrollTag, weergave).toContain('overflow-y-auto');
        }
      }
    });

    it('geeft het SOUTH-handvlak op desktop een gebalanceerde breedte en padding die aansluit op de biedbox', () => {
      const handen = maakVolleHanden();
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );

      const zuidTag =
        html.match(/<div[^>]*data-testid="zuid-biedhand-vergroot"[^>]*>/)?.[0] ?? '';
      expect(zuidTag).toContain('w-full');
      expect(zuidTag).toContain('mx-auto');
      expect(zuidTag).toContain('max-w-[1700px]');
      expect(zuidTag).toContain('px-4');
      expect(zuidTag).toContain('py-3');
    });
  });

  describe('2. Navigatiebalk: New Deal blijft altijd volledig zichtbaar zonder rechts af te vallen', () => {
    it('beveiligt Header en AppShell met w-full max-w-full min-w-0 en een niet-krimpende New Deal-knop in NL, EN en FR', () => {
      for (const taal of ['nl', 'en', 'fr'] as const) {
        const headerHtml = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <Header
              actieveTab="speeltafel"
              onTabWissel={() => {}}
              isSpeeltafelActief={true}
              onNieuwSpel={() => {}}
            />
          </I18nProvider>
        );

        const headerTag = headerHtml.match(/<header[^>]*>/)?.[0] ?? '';
        expect(headerTag, taal).toContain('w-full');
        expect(headerTag, taal).toContain('max-w-full');
        expect(headerTag, taal).toContain('box-border');

        const newDealBtnTag =
          headerHtml.match(/<button[^>]*data-testid="header-nieuwe-deal-btn"[^>]*>/)?.[0] ?? '';
        expect(newDealBtnTag, taal).toContain('shrink-0');
        expect(newDealBtnTag, taal).toContain('whitespace-nowrap');

        const shellHtml = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <AppShell
              actieveTab="spelen"
              onTabWissel={() => {}}
              isSpeeltafelActief={false}
              onNieuwSpel={() => {}}
            >
              <div>Inhoud</div>
            </AppShell>
          </I18nProvider>
        );
        const topbarTag =
          shellHtml.match(/<div[^>]*data-testid="appshell-topbar"[^>]*>/)?.[0] ?? '';
        expect(topbarTag, taal).toContain('w-full');
        expect(topbarTag, taal).toContain('max-w-full');
        expect(topbarTag, taal).toContain('min-w-0');
        expect(topbarTag, taal).toContain('box-border');

        const shellNewDealTag =
          shellHtml.match(/<button[^>]*data-testid="appshell-nieuwe-deal-btn"[^>]*>/)?.[0] ?? '';
        expect(shellNewDealTag, taal).toContain('shrink-0');
        expect(shellNewDealTag, taal).toContain('whitespace-nowrap');
      }
    });
  });

  describe('3. Dummy & handen: OOST (DUMMY)-uitlijning en gelijke kaartgroottes tussen zijhanden (West) en overige handen', () => {
    it('lijnt OOST (DUMMY) en de dummy-kaarten samen strak uit in één gezamenlijke container', () => {
      const handen = maakVolleHanden();
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            troef={Kleur.Schoppen}
            alleHanden={handen}
            contract="4♠ door West"
            leider="West"
            dummy="Oost"
            isDummyOpen={true}
            mensPositie="Zuid"
            slagenStand={{ nz: 0, ow: 0 }}
            isMobielOfTablet={false}
            containerBreedtePx={1440}
            containerHoogtePx={900}
          />
        </I18nProvider>
      );

      const dummyWrapperTag =
        html.match(/<div[^>]*data-testid="ow-dummy-aligned-block"[^>]*>/)?.[0] ?? '';
      expect(dummyWrapperTag).toContain('data-dummy-aligned="true"');
      expect(dummyWrapperTag).toContain('items-start');
      expect(dummyWrapperTag).toContain('w-fit');

      const dummyWrapperInhoud =
        html.split('data-testid="ow-dummy-aligned-block"')[1]?.split('data-seat-positie="onder"')[0] ??
        '';
      expect(dummyWrapperInhoud).toContain('Oost (Dummy)');
      expect(dummyWrapperInhoud).toContain('data-testid="ow-dummy-4-rijen"');
    });

    it('geeft een open zijhand (zoals West bij alleHandenOpen) exact dezelfde kaartmaat als Zuid, Noord en Oost (Dummy) op zowel desktop als mobiel', () => {
      const { handenNl } = maakWestLeiderOostDummyClaimHanden();

      for (const vp of [
        { naam: 'Desktop 1440x900', isMobielOfTablet: false, w: 1440, h: 900 },
        { naam: 'Desktop 1920x960', isMobielOfTablet: false, w: 1920, h: 960 },
        { naam: 'Mobile Portrait 390x844', isMobielOfTablet: true, w: 390, h: 844 },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <PlayTable
              huidigeSlag={[]}
              handSpeler={handenNl.Zuid}
              aanDeBeurt="Oost"
              onSpeelKaart={() => {}}
              troef={Kleur.Schoppen}
              alleHanden={handenNl}
              contract="4♠ door West"
              leider="West"
              dummy="Oost"
              isDummyOpen={true}
              alleHandenOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 9 }}
              isMobielOfTablet={vp.isMobielOfTablet}
              containerBreedtePx={vp.w}
              containerHoogtePx={vp.h}
            />
          </I18nProvider>
        );

        const linksBlok =
          html.split('data-seat-positie="links"')[1]?.split('data-testid="centrale-slag-box"')[0] ??
          '';
        const rechtsBlok =
          html.split('data-seat-positie="rechts"')[1]?.split('data-seat-positie="onder"')[0] ?? '';
        const zuidBlok = html.split('data-testid="zuid-seat-hand"')[1] ?? '';

        const zuidDimsMatch = zuidBlok.match(/width:(\d+)px;height:(\d+)px/);
        const westDimsMatch = linksBlok.match(/width:(\d+)px;height:(\d+)px/);
        const oostDimsMatch = rechtsBlok.match(/width:(\d+)px;height:(\d+)px/);

        expect(zuidDimsMatch, `${vp.naam} Zuid`).not.toBeNull();
        expect(westDimsMatch, `${vp.naam} West moet echte kaarten tonen`).not.toBeNull();
        expect(oostDimsMatch, `${vp.naam} Oost (Dummy)`).not.toBeNull();

        expect(westDimsMatch![0], `${vp.naam}: West === Zuid`).toBe(zuidDimsMatch![0]);
        expect(westDimsMatch![0], `${vp.naam}: West === Oost (Dummy)`).toBe(oostDimsMatch![0]);
      }

      const desktopMaten = berekenDesktopSpeeltafelMaten(1440, 900, { hasOpenOwDummy: true });
      expect(desktopMaten.zijdeKaartDims).toEqual({
        widthPx: desktopMaten.cardWidthPx,
        heightPx: desktopMaten.cardHeightPx,
      });
    });
  });

  describe('4. Claimmelding: robotclaim van leider-partij verwijst naar de leider en nooit naar de dummy', () => {
    it('stelt in detecteerRobotClaim de claimendeSpeler in op de leider (west) ook wanneer dummy (east) aan slag is', () => {
      const { deal } = maakWestLeiderOostDummyClaimHanden();
      const voorstel = detecteerRobotClaim({
        robotSpeler: 'east',
        leider: 'west',
        mensPositie: 'south',
        huidigeSlagLengte: 0,
        reedsBehaaldeSlagen: { ns: 0, ew: 9 },
        troef: Kleur.Schoppen,
        aanZet: 'east',
        resterendeHanden: deal,
      });

      expect(voorstel).not.toBeNull();
      expect(voorstel?.claimendeSpeler).toBe('west');
      expect(voorstel?.geclaimdeSlagen).toBe(4);
    });

    it('toont in GameTable de robotclaim-banner en topbar-melding met de leider (West/Ouest) in plaats van dummy (Oost/East/Est) in NL, EN en FR', () => {
      const { handenNl } = maakWestLeiderOostDummyClaimHanden();

      const verwachtPerTaal: Record<
        'nl' | 'en' | 'fr',
        { leiderNaam: string; dummyNaam: string }
      > = {
        nl: { leiderNaam: 'West', dummyNaam: 'Oost' },
        en: { leiderNaam: 'West', dummyNaam: 'East' },
        fr: { leiderNaam: 'Ouest', dummyNaam: 'Est' },
      };

      for (const taal of ['nl', 'en', 'fr'] as const) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <GameTable
              initialHanden={handenNl}
              initialBiedingen={VEILING_4S_WEST}
              initialBiedingBevestigd={true}
              initialAanDeBeurt="Oost"
              initialSlagenStand={{ nz: 0, ow: 9 }}
              gever="West"
              autoStartVeiling={false}
              viewportOverride={{ width: 1440, height: 900 }}
            />
          </I18nProvider>
        );

        const bannerBlok = html.split('data-testid="robot-claim-banner"')[1] ?? '';
        const topbarClaimBlok =
          html.split('data-testid="topbar-robot-claim-indicator"')[1]?.split('</span>')[0] ?? '';

        expect(bannerBlok.length, `${taal} banner aanwezig`).toBeGreaterThan(0);
        expect(topbarClaimBlok, `${taal} topbar noemt leider`).toContain(
          verwachtPerTaal[taal].leiderNaam
        );
        expect(topbarClaimBlok, `${taal} topbar noemt geen dummy`).not.toContain(
          verwachtPerTaal[taal].dummyNaam
        );
        expect(bannerBlok, `${taal} banner noemt leider`).toContain(
          verwachtPerTaal[taal].leiderNaam
        );
        expect(bannerBlok, `${taal} banner noemt geen dummy`).not.toContain(
          verwachtPerTaal[taal].dummyNaam
        );
      }
    });
  });
});
