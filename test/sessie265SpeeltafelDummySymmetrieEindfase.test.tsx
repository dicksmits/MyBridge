import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { PlayTable, BOT_SYSTEEMKAART_TEKSTEN } from '../src/ui/components/PlayTable';
import { GameTable } from '../src/ui/components/GameTable';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function maakKaart(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

const VOLLE_ZUID_HAND: Card[] = [
  maakKaart(Kleur.Schoppen, Rang.Aas),
  maakKaart(Kleur.Schoppen, Rang.Heer),
  maakKaart(Kleur.Schoppen, Rang.Vrouw),
  maakKaart(Kleur.Schoppen, Rang.Negen),
  maakKaart(Kleur.Harten, Rang.Aas),
  maakKaart(Kleur.Harten, Rang.Boer),
  maakKaart(Kleur.Harten, Rang.Vijf),
  maakKaart(Kleur.Ruiten, Rang.Heer),
  maakKaart(Kleur.Ruiten, Rang.Tien),
  maakKaart(Kleur.Ruiten, Rang.Vier),
  maakKaart(Kleur.Klaveren, Rang.Aas),
  maakKaart(Kleur.Klaveren, Rang.Acht),
  maakKaart(Kleur.Klaveren, Rang.Drie),
];

const VOLLE_WEST_DUMMY: Card[] = [
  maakKaart(Kleur.Schoppen, Rang.Boer),
  maakKaart(Kleur.Schoppen, Rang.Tien),
  maakKaart(Kleur.Schoppen, Rang.Acht),
  maakKaart(Kleur.Schoppen, Rang.Twee),
  maakKaart(Kleur.Harten, Rang.Heer),
  maakKaart(Kleur.Harten, Rang.Vrouw),
  maakKaart(Kleur.Harten, Rang.Zeven),
  maakKaart(Kleur.Ruiten, Rang.Aas),
  maakKaart(Kleur.Ruiten, Rang.Vrouw),
  maakKaart(Kleur.Ruiten, Rang.Zes),
  maakKaart(Kleur.Klaveren, Rang.Heer),
  maakKaart(Kleur.Klaveren, Rang.Vrouw),
  maakKaart(Kleur.Klaveren, Rang.Twee),
];

const VOLLE_NOORD_HAND: Card[] = [
  maakKaart(Kleur.Schoppen, Rang.Zeven),
  maakKaart(Kleur.Schoppen, Rang.Zes),
  maakKaart(Kleur.Schoppen, Rang.Vijf),
  maakKaart(Kleur.Harten, Rang.Tien),
  maakKaart(Kleur.Harten, Rang.Negen),
  maakKaart(Kleur.Harten, Rang.Acht),
  maakKaart(Kleur.Ruiten, Rang.Boer),
  maakKaart(Kleur.Ruiten, Rang.Negen),
  maakKaart(Kleur.Ruiten, Rang.Acht),
  maakKaart(Kleur.Ruiten, Rang.Zeven),
  maakKaart(Kleur.Klaveren, Rang.Boer),
  maakKaart(Kleur.Klaveren, Rang.Tien),
  maakKaart(Kleur.Klaveren, Rang.Negen),
];

const VOLLE_OOST_HAND: Card[] = [
  maakKaart(Kleur.Schoppen, Rang.Vier),
  maakKaart(Kleur.Schoppen, Rang.Drie),
  maakKaart(Kleur.Harten, Rang.Zes),
  maakKaart(Kleur.Harten, Rang.Vier),
  maakKaart(Kleur.Harten, Rang.Drie),
  maakKaart(Kleur.Harten, Rang.Twee),
  maakKaart(Kleur.Ruiten, Rang.Vijf),
  maakKaart(Kleur.Ruiten, Rang.Drie),
  maakKaart(Kleur.Ruiten, Rang.Twee),
  maakKaart(Kleur.Klaveren, Rang.Zeven),
  maakKaart(Kleur.Klaveren, Rang.Zes),
  maakKaart(Kleur.Klaveren, Rang.Vijf),
  maakKaart(Kleur.Klaveren, Rang.Vier),
];

const TWEE_SLAGEN_VOOR_EIND_DUMMY: Card[] = [
  maakKaart(Kleur.Schoppen, Rang.Aas),
  maakKaart(Kleur.Harten, Rang.Heer),
];

const TWEE_SLAGEN_VOOR_EIND_ZUID: Card[] = [
  maakKaart(Kleur.Schoppen, Rang.Heer),
  maakKaart(Kleur.Ruiten, Rang.Tien),
];

const TEST_HANDEN = {
  Noord: VOLLE_NOORD_HAND,
  Oost: VOLLE_OOST_HAND,
  Zuid: VOLLE_ZUID_HAND,
  West: VOLLE_WEST_DUMMY,
};

const VOLTOOIDE_VEILING_2S_Z: Bid[] = [
  { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
  { type: BodType.Pas },
  { type: BodType.Pas },
  { type: BodType.Pas },
];

describe('Sessie 265 — Speeltafel: Dummy zonder Kleursymbolen, Symmetrie & Eindfase', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Dummy zonder kleursymbolen & vaste maat (ook 2 slagen voor het eind)', () => {
    it('toont bij OW-dummy geen kleursymbolen of streepjes naast rijen en behoudt identieke kaartmaat als Zuid (90x128px desktop) bij 13 én bij 2 kaarten', () => {
      const renderMetDummy = (westKaarten: Card[], zuidKaarten: Card[]) =>
        renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <PlayTable
              huidigeSlag={[]}
              handSpeler={zuidKaarten}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              troef={Kleur.Schoppen}
              alleHanden={{
                Noord: VOLLE_NOORD_HAND.slice(0, zuidKaarten.length),
                Oost: VOLLE_OOST_HAND.slice(0, zuidKaarten.length),
                Zuid: zuidKaarten,
                West: westKaarten,
              }}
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

      const html13 = renderMetDummy(VOLLE_WEST_DUMMY, VOLLE_ZUID_HAND);
      const html2 = renderMetDummy(TWEE_SLAGEN_VOOR_EIND_DUMMY, TWEE_SLAGEN_VOOR_EIND_ZUID);

      for (const html of [html13, html2]) {
        const dummyBlok =
          html.split('data-testid="ow-dummy-4-rijen"')[1]?.split('data-testid="centrale-slag-box"')[0] ??
          '';
        expect(dummyBlok.length).toBeGreaterThan(0);

        // Geen kleine kleursymbolen of streepjes naast de dummy-rijen (buiten de speelkaarten zelf)
        const dummyZonderKaarten = dummyBlok.replace(/<button[\s\S]*?<\/button>/g, '');
        expect(dummyZonderKaarten).not.toMatch(/>[♠♥♦♣]</);
        expect(dummyZonderKaarten).not.toMatch(/>[-—]</);

        // Alle 4 Law 41D rijen aanwezig met vaste maat gelijk aan Zuid (90x128px op Desktop)
        for (const kleurNaam of ['Schoppen', 'Harten', 'Ruiten', 'Klaveren']) {
          expect(dummyBlok).toContain(`data-testid="ow-dummy-rij-${kleurNaam}"`);
        }
        expect(dummyBlok).toContain('height:128px');
        expect(dummyBlok).toContain('min-width:90px');

        // Kaarten in dummy hebben exact dezelfde 90x128px kaartmaat en zijn 100% ondoorzichtig
        expect(dummyBlok).toContain('width:90px;height:128px');
        expect(dummyBlok).toContain('opacity-100');
        expect(dummyBlok).not.toContain('opacity-40');
      }
    });

    it('geeft OW-dummy op Mobile Portrait (390x844) exact dezelfde kaartmaat als Zuid (ook met 2 kaarten over)', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={TWEE_SLAGEN_VOOR_EIND_ZUID}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            troef={Kleur.Harten}
            alleHanden={{
              Noord: VOLLE_NOORD_HAND.slice(0, 2),
              Oost: VOLLE_OOST_HAND.slice(0, 2),
              Zuid: TWEE_SLAGEN_VOOR_EIND_ZUID,
              West: TWEE_SLAGEN_VOOR_EIND_DUMMY,
            }}
            contract="4♥ door Oost"
            leider="Oost"
            dummy="West"
            isDummyOpen={true}
            mensPositie="Zuid"
            slagenStand={{ nz: 5, ow: 6 }}
            isMobielOfTablet={true}
            containerBreedtePx={390}
            containerHoogtePx={844}
          />
        </I18nProvider>
      );

      const dummyBlok =
        html.split('data-testid="ow-dummy-4-rijen"')[1]?.split('data-testid="centrale-slag-box"')[0] ??
        '';
      const zuidBlok = html.split('data-testid="zuid-seat-hand"')[1] ?? '';

      const zuidKaartMatch = zuidBlok.match(/width:(\d+)px;height:(\d+)px/);
      expect(zuidKaartMatch).not.toBeNull();
      const [, zuidW, zuidH] = zuidKaartMatch!;

      expect(dummyBlok).toContain(`width:${zuidW}px;height:${zuidH}px`);
      expect(dummyBlok).toContain(`height:${zuidH}px`);
      const dummyZonderKaarten = dummyBlok.replace(/<button[\s\S]*?<\/button>/g, '');
      expect(dummyZonderKaarten).not.toMatch(/>[♠♥♦♣]</);
      expect(dummyZonderKaarten).not.toMatch(/>[-—]</);
    });
  });

  describe('2. Symmetrische tafelbalans rond het middenvierkant', () => {
    it('lijnt WEST (links) en OOST (rechts) symmetrisch uit met gelijke kolomverdeling en verticale uitlijning op Desktop, Tablet en Mobile', () => {
      const viewports = [
        { naam: 'Desktop', isMobielOfTablet: false, w: 1280, h: 800 },
        { naam: 'Mobile Portrait', isMobielOfTablet: true, w: 390, h: 844 },
        { naam: 'Tablet Portrait', isMobielOfTablet: true, w: 768, h: 1024 },
      ];

      for (const vp of viewports) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <PlayTable
              huidigeSlag={[]}
              handSpeler={VOLLE_ZUID_HAND}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              alleHanden={TEST_HANDEN}
              contract="3SA door Zuid"
              leider="Zuid"
              dummy="Noord"
              isDummyOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
              isMobielOfTablet={vp.isMobielOfTablet}
              containerBreedtePx={vp.w}
              containerHoogtePx={vp.h}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="midden-symmetrie-grid"');
        const linksTag = html.match(/<div[^>]*data-seat-positie="links"[^>]*>/)?.[0] ?? '';
        const rechtsTag = html.match(/<div[^>]*data-seat-positie="rechts"[^>]*>/)?.[0] ?? '';
        expect(linksTag).toContain('w-full');
        expect(rechtsTag).toContain('w-full');
        expect(linksTag).toContain('pb-8');
        expect(rechtsTag).toContain('pb-8');
      }
    });
  });

  describe('3. Systeemkaart als interactieve tooltip/popover bij tegenstanders (NL / EN / FR)', () => {
    it('verwijdert de losse Systeemkaart-knop uit de donkere topbalk en uit de standalone PlayTable HUD', () => {
      const htmlGameTable = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={TEST_HANDEN}
            initialBiedingen={VOLTOOIDE_VEILING_2S_Z}
            initialBiedingBevestigd={true}
            gever="Zuid"
            boardNumber={4}
            vulnerability="All"
            viewportOverride={{ width: 1440, height: 900 }}
          />
        </I18nProvider>
      );
      expect(htmlGameTable).not.toContain('data-testid="topbar-systeemkaart-btn"');

      const htmlPlayTable = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={VOLLE_ZUID_HAND}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={TEST_HANDEN}
            contract="3SA door Zuid"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            slagenStand={{ nz: 0, ow: 0 }}
          />
        </I18nProvider>
      );
      expect(htmlPlayTable).not.toContain('data-testid="topbar-systeemkaart-btn"');
    });

    it('maakt WEST en OOST interactief (hover + klik/tap) met de gelokaliseerde bot-systeemkaart in NL, EN en FR zonder layout-shift', () => {
      const talen: Array<{ taal: 'nl' | 'en' | 'fr'; verwachtTitel: string }> = [
        { taal: 'nl', verwachtTitel: BOT_SYSTEEMKAART_TEKSTEN.nl.knopLabel },
        { taal: 'en', verwachtTitel: BOT_SYSTEEMKAART_TEKSTEN.en.knopLabel },
        { taal: 'fr', verwachtTitel: BOT_SYSTEEMKAART_TEKSTEN.fr.knopLabel },
      ];

      for (const { taal, verwachtTitel } of talen) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <PlayTable
              huidigeSlag={[]}
              handSpeler={VOLLE_ZUID_HAND}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              alleHanden={TEST_HANDEN}
              contract="3SA door Zuid"
              leider="Zuid"
              dummy="Noord"
              isDummyOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="tegenstander-systeemkaart-trigger-west"');
        expect(html).toContain('data-testid="tegenstander-systeemkaart-trigger-oost"');
        expect(html).toContain('data-testid="bot-systeemkaart-popover-west"');
        expect(html).toContain('data-testid="bot-systeemkaart-popover-oost"');
        expect(html).toContain('aria-expanded="false"');

        const westPopover =
          html.split('data-testid="bot-systeemkaart-popover-west"')[1]?.split('data-testid="centrale-slag-box"')[0] ??
          '';
        const oostPopover = html.split('data-testid="bot-systeemkaart-popover-oost"')[1] ?? '';

        expect(westPopover).toContain('absolute');
        expect(westPopover).toContain('group-hover:opacity-100');
        expect(westPopover).toContain(verwachtTitel);
        expect(oostPopover).toContain('absolute');
        expect(oostPopover).toContain('group-hover:opacity-100');
        expect(oostPopover).toContain(verwachtTitel);
      }
    });
  });

  describe('4. Schone eindfase zonder "Geen kaarten meer in hand"', () => {
    it('toont nergens "Geen kaarten meer in hand" (NL/EN/FR) bij lege handen en behoudt vaste handhoogte (Zero Layout Shift)', () => {
      const verbodenTeksten = [
        'Geen kaarten meer in hand',
        'No cards left in hand',
        'Plus aucune carte en main',
      ];

      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <PlayTable
              huidigeSlag={[
                { speler: 'Noord', kaart: maakKaart(Kleur.Schoppen, Rang.Aas) },
                { speler: 'Oost', kaart: maakKaart(Kleur.Schoppen, Rang.Vier) },
                { speler: 'Zuid', kaart: maakKaart(Kleur.Schoppen, Rang.Negen) },
                { speler: 'West', kaart: maakKaart(Kleur.Schoppen, Rang.Twee) },
              ]}
              handSpeler={[]}
              aanDeBeurt="Noord"
              onSpeelKaart={() => {}}
              alleHanden={{
                Noord: [],
                Oost: [],
                Zuid: [],
                West: [],
              }}
              contract="3SA door Zuid"
              leider="Zuid"
              dummy="Noord"
              isDummyOpen={true}
              isLaatsteSlagVoltooid={true}
              onBekijkResultaat={() => {}}
              mensPositie="Zuid"
              slagenStand={{ nz: 9, ow: 4 }}
              isMobielOfTablet={false}
            />
          </I18nProvider>
        );

        for (const verboden of verbodenTeksten) {
          expect(html).not.toContain(verboden);
        }

        // Vaste handhoogtes blijven behouden (128 + 12 = 140px op Desktop) voor Zero Layout Shift
        const noordBlok =
          html.split('data-testid="noord-seat-hand"')[1]?.split('data-testid="midden-symmetrie-grid"')[0] ??
          '';
        const zuidBlok = html.split('data-testid="zuid-seat-hand"')[1] ?? '';
        expect(noordBlok).toContain('height:140px');
        expect(zuidBlok).toContain('height:140px');

        // Bekijk resultaat knop staat onder windroos-slag, nooit binnen windroos-slag over de kaarten
        const windroosBlok =
          html.split('data-testid="windroos-slag"')[1]?.split('data-testid="centrale-slag-actiestrook"')[0] ??
          '';
        expect(windroosBlok).not.toContain('centrale-bekijk-resultaat-btn');
        expect(html).toContain('data-testid="centrale-bekijk-resultaat-btn"');

        // Bij 0 kaarten (laatste slag) geen vage 0-teller of opacity-20 spookkader bij tegenstanders, wel vaste containermaat (Zero Layout Shift)
        expect(html).not.toContain('data-testid="gesloten-hand-teller-west"');
        expect(html).not.toContain('data-testid="gesloten-hand-teller-oost"');
        const westStapel =
          html.split('data-testid="gesloten-hand-stapel-west"')[1]?.split('data-testid="bot-systeemkaart-popover-west"')[0] ??
          '';
        const oostStapel =
          html.split('data-testid="gesloten-hand-stapel-oost"')[1]?.split('data-testid="bot-systeemkaart-popover-oost"')[0] ??
          '';
        expect(westStapel).toContain('width:56px;height:64px');
        expect(oostStapel).toContain('width:56px;height:64px');
        expect(westStapel).not.toContain('opacity-20');
        expect(oostStapel).not.toContain('opacity-20');
      }
    });
  });

  describe('5. Documentatie & sessieversie (Grondregel B8 & B17)', () => {
    it('documenteert de Sessie 265 afspraken in docs/ui-standaard.md en zet versie op Alpha 0.265', () => {
      const uiStandaard = fs.readFileSync(
        path.resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf8'
      );
      expect(uiStandaard).toContain('zonder kleursymbolen');
      expect(uiStandaard).toContain('symmetrisch');
      expect(uiStandaard).toContain('popover');
      expect(uiStandaard).toContain('Geen kaarten meer in hand');
      expect(APP_SESSION).toBeGreaterThanOrEqual(265);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });
});
