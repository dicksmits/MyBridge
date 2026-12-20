import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { Header } from '../src/ui/Header';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable, SpelKwetsbaarheidBadge } from '../src/ui/components/PlayTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { berekenDesktopSpeeltafelMaten } from '../src/ui/responsiveLayout';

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

const VOLTOOIDE_NZ_BIEDINGEN: Bid[] = [
  { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Pas, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
];

describe('Sessie 403 — Desktop-UI verhoudingen en overflow op 1920x1080 (biedscherm & speeltafel)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Horizontale overflow-beveiliging in Header, App, sub-balk en HUD (NL/EN/FR)', () => {
    it('voorkomt in App en Header dat xl:overflow-visible horizontale clipping opheft en beveiligt Nieuwe deal', () => {
      const appHtml = renderToStaticMarkup(
        <App initieleTab="speeltafel" initieleSpeelModus="tafel" />
      );
      expect(appHtml).toContain('xl:overflow-y-visible xl:overflow-x-clip');
      expect(appHtml).toContain('min-[1800px]:max-w-[1820px]');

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
        expect(headerTag, taal).toContain('overflow-x-clip');

        const navTag = headerHtml.match(/<nav[^>]*>/)?.[0] ?? '';
        expect(navTag, taal).toContain('flex-initial');
        expect(navTag, taal).toContain('overflow-hidden');

        const newDealTag =
          headerHtml.match(/<button[^>]*data-testid="header-nieuwe-deal-btn"[^>]*>/)?.[0] ?? '';
        expect(newDealTag, taal).toContain('shrink-0');
      }
    });

    it('maakt de linker terugknop in speeltafel-compact-topbar en SpelKwetsbaarheidBadge op het laken krimpbaar zodat Hint en NZ: 0 | OW: 0 nooit afsnijden', () => {
      const handen = maakVolleHanden();

      for (const taal of ['nl', 'en', 'fr'] as const) {
        const gameHtml = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <GameTable
              initialHanden={handen}
              initialBiedingen={[]}
              gever="Zuid"
              autoStartVeiling={false}
              viewportOverride={{ width: 1920, height: 1080 }}
            />
          </I18nProvider>
        );

        const topbarTag =
          gameHtml.match(/<div[^>]*data-testid="speeltafel-compact-topbar"[^>]*>/)?.[0] ?? '';
        expect(topbarTag, taal).toContain('overflow-x-clip');

        const topbarSectie =
          gameHtml.split('data-testid="speeltafel-compact-topbar"')[1] ?? '';
        const terugWrapperTag =
          topbarSectie.match(/<div[^>]*>[^<]*<button[^>]*data-testid="speeltafel-terug-btn"/)?.[0] ??
          '';
        expect(terugWrapperTag, taal).toContain('min-w-0');
        expect(terugWrapperTag, taal).toContain('shrink');
        expect(terugWrapperTag, taal).not.toContain('shrink-0');

        const hintTag =
          gameHtml.match(/<button[^>]*data-testid="learning-hint-btn"[^>]*>/)?.[0] ?? '';
        expect(hintTag, taal).toContain('shrink-0');
      }

      const badgeHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <SpelKwetsbaarheidBadge
            boardNumber={12}
            vulnerability="All"
            contractKort="4♠XX Z"
            spelerLijnBadge="NZ"
          />
        </I18nProvider>
      );
      const badgeTag =
        badgeHtml.match(/<div[^>]*data-testid="speeltafel-spel-kwetsbaarheid"[^>]*>/)?.[0] ?? '';
      expect(badgeTag).toContain('min-w-0');
      expect(badgeTag).toContain('shrink');
      expect(badgeTag).not.toContain('shrink-0');
    });
  });

  describe('2. Biedscherm 1920x1080: compactere Veilinghistorie en voller ZUID-handvlak', () => {
    it('begrenst de hoogte van Veilinghistorie op desktop compacter zonder lege witte onderruimte', () => {
      const compactHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            gever="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={false}
            biedboxWeergave="compact"
            viewportBreedte={1920}
            viewportHoogte={1080}
          />
        </I18nProvider>
      );
      const compactScrollTag =
        compactHtml.match(
          /<div[^>]*data-testid="bidding-history-scroll-container"[^>]*>/
        )?.[0] ?? '';
      expect(compactScrollTag).toContain('xl:h-[116px]');
      expect(compactScrollTag).toContain('xl:max-h-[120px]');
      expect(compactScrollTag).toContain('overflow-y-auto');

      const uitgeklaptHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            gever="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={false}
            biedboxWeergave="uitgeklapt"
            viewportBreedte={1920}
            viewportHoogte={1080}
          />
        </I18nProvider>
      );
      const uitgeklaptScrollTag =
        uitgeklaptHtml.match(
          /<div[^>]*data-testid="bidding-history-scroll-container"[^>]*>/
        )?.[0] ?? '';
      expect(uitgeklaptScrollTag).toContain('flex-1');
      expect(uitgeklaptScrollTag).toContain('overflow-y-auto');
      expect(uitgeklaptScrollTag).not.toContain('!h-36');
      expect(uitgeklaptScrollTag).not.toContain('!max-h-40');
    });

    it('benut op 1920x1080 een groter deel van de breedte voor de ZUID-biedhand en grotere biedkaarten', () => {
      const maten1920 = berekenDesktopSpeeltafelMaten(1920, 1080);
      expect(maten1920.beschikbareHandBreedtePx).toBeGreaterThanOrEqual(1400);
      expect(maten1920.biddingCardWidthPx).toBeGreaterThanOrEqual(106);
      expect(maten1920.biddingCardHeightPx).toBeGreaterThanOrEqual(165);

      const handen = maakVolleHanden();
      const biedHtml = renderToStaticMarkup(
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
        biedHtml.match(/<div[^>]*data-testid="zuid-biedhand-vergroot"[^>]*>/)?.[0] ?? '';
      expect(zuidTag).toContain('max-w-[1700px]');
      expect(biedHtml).toContain(
        `width:${maten1920.biddingCardWidthPx}px;height:${maten1920.biddingCardHeightPx}px`
      );
    });
  });

  describe('3. Speeltafel 1920x1080: ruimere NOORD/ZUID-kaarten en dichterbij geplaatste WEST/OOST-posities', () => {
    it('schaalt speeltafelkaarten op 1920x1080 ruimer binnen de viewport met behoud van 1440x900 en OW-dummy-grenzen', () => {
      const maten1920 = berekenDesktopSpeeltafelMaten(1920, 1080);
      expect(maten1920.cardWidthPx).toBeGreaterThanOrEqual(100);
      expect(maten1920.cardHeightPx).toBeGreaterThanOrEqual(156);
      expect(maten1920.geschatteTotaleHoogtePx).toBeLessThanOrEqual(1080);

      const maten1440 = berekenDesktopSpeeltafelMaten(1440, 900);
      expect(maten1440.cardWidthPx).toBe(82);
      expect(maten1440.cardHeightPx).toBe(128);

      const matenOwDummy = berekenDesktopSpeeltafelMaten(1920, 1040, {
        hasOpenOwDummy: true,
      });
      expect(matenOwDummy.cardHeightPx).toBeLessThan(128);
      expect(matenOwDummy.geschatteTotaleHoogtePx).toBeLessThanOrEqual(1040);
    });

    it('verruimt de innerlijke speeltafelbreedte, brengt WEST en OOST naar het midden en schaalt dichte zijhanden mee', () => {
      const handen = maakVolleHanden();
      const maten1920 = berekenDesktopSpeeltafelMaten(1920, 1080);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            renderedInsideGameTable={true}
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            troef={Kleur.Harten}
            alleHanden={handen}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            slagenStand={{ nz: 0, ow: 0 }}
            isMobielOfTablet={false}
            containerBreedtePx={1920}
            containerHoogtePx={1080}
          />
        </I18nProvider>
      );

      expect(html).toContain('min-[2100px]:max-w-[1880px]');
      expect(html).toContain(
        `width:${maten1920.cardWidthPx}px;height:${maten1920.cardHeightPx}px`
      );

      const linksTag = html.match(/<div[^>]*data-seat-positie="links"[^>]*>/)?.[0] ?? '';
      const rechtsTag = html.match(/<div[^>]*data-seat-positie="rechts"[^>]*>/)?.[0] ?? '';
      expect(linksTag).toContain('md:items-end');
      expect(rechtsTag).toContain('md:items-start');

      // Dichte zijhanden op ruime 1920x1080 desktop schalen proportioneel groter mee
      const westStapel =
        html.split('data-testid="gesloten-hand-stapel-west"')[1]?.split('data-testid="centrale-slag-box"')[0] ??
        '';
      expect(westStapel).not.toContain('width:39px;height:60px');
      expect(westStapel).toContain(
        `width:${maten1920.geslotenKaartDims.widthPx}px;height:${maten1920.geslotenKaartDims.heightPx}px`
      );

      // Bieden -> spelen overgang via GameTable gebruikt dezelfde geschaalde speelmaten
      const gamePlayHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={VOLTOOIDE_NZ_BIEDINGEN}
            gever="Zuid"
            autoStartVeiling={false}
            initialBiedingBevestigd={true}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );
      expect(gamePlayHtml).toContain(
        `width:${maten1920.cardWidthPx}px;height:${maten1920.cardHeightPx}px`
      );
    });
  });

  describe('4. Stabiele breedte en begrensde hoogte bij overgang Bieden -> Eindcontract (FINAL CONTRACT)', () => {
    it('houdt de containerbreedte van Eindcontract identiek aan BiddingBox op 1920x1080 en 2560x1320 en begrenst Auction History + Alerts & Conventions', () => {
      const handen = maakVolleHanden();
      const gealerteerdeVeiling: Bid[] = [
        {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.Harten,
          speler: 'south',
        },
        {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Klaveren,
          speler: 'west',
          alert: true,
          uitleg: 'Michaels cuebid: minstens 5-5 schoppen en een lage kleur',
        },
        {
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Harten,
          speler: 'north',
          alert: true,
          uitleg: 'Preëmptieve steun met korte kleur',
        },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];

      // 1920x1080: tijdens bieden (compacte weergave -> max-w-3xl xl:max-w-4xl) vs Eindcontract
      const bied1920Html = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <GameTable
            initialHanden={handen}
            initialBiedingen={gealerteerdeVeiling.slice(0, 3)}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );
      const eindcontract1920Html = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <GameTable
            initialHanden={handen}
            initialBiedingen={gealerteerdeVeiling}
            gever="Zuid"
            autoStartVeiling={false}
            initialBiedingBevestigd={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );

      const biedBoxTag =
        bied1920Html.match(/<div[^>]*data-testid="bidding-box-compact"[^>]*>/)?.[0] ?? '';
      const eindcontractTag =
        eindcontract1920Html.match(
          /<div[^>]*data-testid="bieding-eindcontract-bevestiging"[^>]*>/
        )?.[0] ?? '';
      expect(biedBoxTag).toContain('max-w-[940px] xl:max-w-[980px] 2xl:max-w-[1000px] mx-auto');
      expect(eindcontractTag).toContain('max-w-[940px] xl:max-w-[980px] 2xl:max-w-[1000px] mx-auto');
      expect(eindcontractTag).toContain('items-stretch');

      // Auction History + Alerts & Conventions in Eindcontract houden dezelfde begrensde hoogte en scroll
      const eindHistScrollTag =
        eindcontract1920Html.match(
          /<div[^>]*data-testid="bidding-history-scroll-container"[^>]*>/
        )?.[0] ?? '';
      expect(eindHistScrollTag).toContain('overflow-y-auto');

      // Gealerteerde biedingen behouden de !-markering zonder blijvende alert-tray onder de veilinghistorie
      expect(eindcontract1920Html).toContain('data-testid="bidding-history-alert-badge"');
      expect(eindcontract1920Html).not.toContain('data-testid="bidding-alerts-tray"');

      // 2560x1320 (uitgeklapt -> max-w-5xl xl:max-w-6xl): ook daar identieke breedte
      const eindcontract2560Html = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <GameTable
            initialHanden={handen}
            initialBiedingen={gealerteerdeVeiling}
            gever="Zuid"
            autoStartVeiling={false}
            initialBiedingBevestigd={false}
            viewportOverride={{ width: 2560, height: 1320 }}
          />
        </I18nProvider>
      );
      const eindcontract2560Tag =
        eindcontract2560Html.match(
          /<div[^>]*data-testid="bieding-eindcontract-bevestiging"[^>]*>/
        )?.[0] ?? '';
      expect(eindcontract2560Tag).toContain('max-w-[940px] xl:max-w-[980px] 2xl:max-w-[1000px] mx-auto');
    });
  });
});

