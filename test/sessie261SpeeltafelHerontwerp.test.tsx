import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { I18nProvider } from '../src/i18n';
import { Header } from '../src/ui/Header';
import { Card as CardComponent } from '../src/ui/Card';
import { ResponsiveDrawer } from '../src/ui/components/ResponsiveDrawer';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';
import {
  berekenGegroepeerdeHandWaaier,
  berekenDummyRijOverlap,
} from '../src/ui/responsiveLayout';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function maakKaart(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakTestHanden(): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  return {
    Noord: [
      maakKaart(Kleur.Schoppen, rangen[0]),
      maakKaart(Kleur.Schoppen, rangen[4]),
      maakKaart(Kleur.Schoppen, rangen[8]),
      maakKaart(Kleur.Harten, rangen[1]),
      maakKaart(Kleur.Harten, rangen[5]),
      maakKaart(Kleur.Harten, rangen[9]),
      maakKaart(Kleur.Ruiten, rangen[2]),
      maakKaart(Kleur.Ruiten, rangen[6]),
      maakKaart(Kleur.Ruiten, rangen[10]),
      maakKaart(Kleur.Ruiten, rangen[12]),
      maakKaart(Kleur.Klaveren, rangen[3]),
      maakKaart(Kleur.Klaveren, rangen[7]),
      maakKaart(Kleur.Klaveren, rangen[11]),
    ],
    Oost: [
      maakKaart(Kleur.Schoppen, rangen[1]),
      maakKaart(Kleur.Schoppen, rangen[5]),
      maakKaart(Kleur.Schoppen, rangen[9]),
      maakKaart(Kleur.Harten, rangen[2]),
      maakKaart(Kleur.Harten, rangen[6]),
      maakKaart(Kleur.Harten, rangen[10]),
      maakKaart(Kleur.Ruiten, rangen[3]),
      maakKaart(Kleur.Ruiten, rangen[7]),
      maakKaart(Kleur.Ruiten, rangen[11]),
      maakKaart(Kleur.Klaveren, rangen[0]),
      maakKaart(Kleur.Klaveren, rangen[4]),
      maakKaart(Kleur.Klaveren, rangen[8]),
      maakKaart(Kleur.Klaveren, rangen[12]),
    ],
    Zuid: [
      maakKaart(Kleur.Schoppen, rangen[2]),
      maakKaart(Kleur.Schoppen, rangen[6]),
      maakKaart(Kleur.Schoppen, rangen[10]),
      maakKaart(Kleur.Schoppen, rangen[12]),
      maakKaart(Kleur.Harten, rangen[0]),
      maakKaart(Kleur.Harten, rangen[4]),
      maakKaart(Kleur.Harten, rangen[8]),
      maakKaart(Kleur.Ruiten, rangen[1]),
      maakKaart(Kleur.Ruiten, rangen[5]),
      maakKaart(Kleur.Ruiten, rangen[9]),
      maakKaart(Kleur.Klaveren, rangen[2]),
      maakKaart(Kleur.Klaveren, rangen[6]),
      maakKaart(Kleur.Klaveren, rangen[10]),
    ],
    West: [
      maakKaart(Kleur.Schoppen, rangen[3]),
      maakKaart(Kleur.Schoppen, rangen[7]),
      maakKaart(Kleur.Schoppen, rangen[11]),
      maakKaart(Kleur.Harten, rangen[3]),
      maakKaart(Kleur.Harten, rangen[7]),
      maakKaart(Kleur.Harten, rangen[11]),
      maakKaart(Kleur.Harten, rangen[12]),
      maakKaart(Kleur.Ruiten, rangen[0]),
      maakKaart(Kleur.Ruiten, rangen[4]),
      maakKaart(Kleur.Ruiten, rangen[8]),
      maakKaart(Kleur.Klaveren, rangen[1]),
      maakKaart(Kleur.Klaveren, rangen[5]),
      maakKaart(Kleur.Klaveren, rangen[9]),
    ],
  };
}

const VOLTOOIDE_VEILING_1SA_W: Bid[] = [
  { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
  { type: BodType.Pas },
  { type: BodType.Pas },
  { type: BodType.Pas },
];

const VIJF_VIEWPORTS = [
  { naam: 'Desktop (1440×900)', width: 1440, height: 900, isMobielOfTablet: false },
  { naam: 'Tablet Portrait (768×1024)', width: 768, height: 1024, isMobielOfTablet: true },
  { naam: 'Tablet Landscape (1024×768)', width: 1024, height: 768, isMobielOfTablet: true },
  { naam: 'Mobile Portrait (390×844)', width: 390, height: 844, isMobielOfTablet: true },
  { naam: 'Mobile Landscape (844×390)', width: 844, height: 390, isMobielOfTablet: true },
] as const;

describe('Sessie 261 — Herontwerp Speeltafel (Desktop, Tablet & Mobile)', () => {
  beforeEach(() => {
    savePreferences({ ...DEFAULT_PREFERENCES, playerName: '' });
  });

  describe('1. Bovenbalk opschonen & geen overlappende knoppen', () => {
    it('verbergt SLAGENSPEL fase-pil, toont gecombineerd spel-/kwetsbaarheids-/contractblok op de tafel zonder dubbel spelnummer in topbar, en een on-demand Systeemkaart-knop in NL/EN/FR', () => {
      const handen = maakTestHanden();
      const talen = [
        {
          taal: 'nl' as const,
          faseSpelen: 'Slagenspel',
          contractVerwacht: '1SA W',
          systeemkaartLabel: 'Systeemkaart',
        },
        {
          taal: 'en' as const,
          faseSpelen: 'Card Play',
          contractVerwacht: '1NT W',
          systeemkaartLabel: 'System Card',
        },
        {
          taal: 'fr' as const,
          faseSpelen: 'Jeu de la carte',
          contractVerwacht: '1SA O',
          systeemkaartLabel: 'Carte de système',
        },
      ];

      for (const { taal, faseSpelen, contractVerwacht, systeemkaartLabel } of talen) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <GameTable
              initialHanden={handen}
              initialBiedingen={VOLTOOIDE_VEILING_1SA_W}
              initialBiedingBevestigd={true}
              gever="West"
              boardNumber={2}
              vulnerability="NS"
              viewportOverride={{ width: 1440, height: 900 }}
            />
          </I18nProvider>
        );

        const topbarBlok =
          html.split('data-testid="speeltafel-compact-topbar"')[1]?.split('data-testid="speeltafel-laken"')[0] ?? '';
        const lakenBlok = html.split('data-testid="speeltafel-laken"')[1] ?? '';

        // Geen overlappende fase-pil SLAGENSPEL en geen dubbele contractpil in de donkere balk (Sessie 263)
        expect(topbarBlok).not.toContain(faseSpelen);
        expect(topbarBlok).not.toContain('data-testid="topbar-contract-badge"');

        // Gecombineerd blok linksboven op de tafel met #2 en compact contract + leider zonder truncate
        const tafelBadge =
          lakenBlok.split('data-testid="speeltafel-spel-kwetsbaarheid"')[1]?.split('data-testid="laken-hoek-slagen-badge"')[0] ?? '';
        expect(tafelBadge).toContain('#2');
        expect(tafelBadge).toContain(contractVerwacht);
        expect(tafelBadge).not.toContain('truncate');
        // On-demand Systeemkaart verplaatst naar interactieve tegenstander-popover (Sessie 265)
        expect(topbarBlok).not.toContain('data-testid="topbar-systeemkaart-btn"');
        expect(lakenBlok).toContain('data-testid="tegenstander-systeemkaart-trigger-west"');
        expect(lakenBlok).toContain(systeemkaartLabel);
        // Permanente badge Bot-systeemkaart is van het groene tafelkleed gehaald
        expect(html).not.toContain('data-testid="bot-systeemkaart-standaard-hoog-btn"');
      }
    });

    it('voorkomt overlap op Mobile Portrait (390×844) en geeft Claim een rustige donkere stijl', () => {
      const handen = maakTestHanden();
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={VOLTOOIDE_VEILING_1SA_W}
            initialBiedingBevestigd={true}
            gever="West"
            boardNumber={2}
            vulnerability="NS"
            viewportOverride={{ width: 390, height: 844 }}
          />
        </I18nProvider>
      );

      const topbarBlok =
        html.split('data-testid="speeltafel-compact-topbar"')[1]?.split('data-testid="speeltafel-laken"')[0] ?? '';
      const lakenBlok = html.split('data-testid="speeltafel-laken"')[1] ?? '';

      expect(topbarBlok).not.toContain('data-testid="topbar-contract-badge"');
      expect(lakenBlok).toContain('#2');
      expect(lakenBlok).toContain('1SA W');

      // Claim-knop heeft rustige donkere stijl (geen felle amber achtergrond)
      const claimBtn = topbarBlok.match(/<button[^>]*data-testid="claim-btn"[^>]*>/)?.[0] ?? '';
      expect(claimBtn).toContain('bg-slate-800');
      expect(claimBtn).not.toContain('bg-amber-500');
      expect(topbarBlok).not.toContain('data-testid="topbar-systeemkaart-btn"');
      expect(lakenBlok).toContain('data-testid="tegenstander-systeemkaart-trigger-west"');
    });
  });

  describe('2. Rustige tafel-labels & subtiele beurt-indicatie', () => {
    it('toont "Dummy" zonder "(Open tafel)", verwijdert drukke badges en gebruikt subtiele gouden beurt-indicatie met opacity-0/100', () => {
      const deal = maakTestHanden();
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={deal.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={deal}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            slagenStand={{ nz: 2, ow: 1 }}
            renderedInsideGameTable={true}
            isMobielOfTablet={false}
            containerBreedtePx={1440}
            containerHoogtePx={900}
          />
        </I18nProvider>
      );

      // Dummy toont duidelijke windrichting + Dummy zonder (Open tafel)
      expect(html).toContain('Noord (Dummy)');
      expect(html).not.toContain('Open tafel');
      // Geen drukke badges achter spelernamen
      expect(html).not.toContain('(Aan de beurt)');
      expect(html).not.toContain('>Leider<');
      expect(html).not.toContain('>Robot<');
      expect(html).not.toContain('Speler (jij)');
      expect(html).not.toContain('Speler (Jij)');

      // Subtiele gouden beurt-indicatie: Zuid actief (opacity-100), overige stoelen opacity-0 (Zero Layout Shift)
      const zuidDot = html.match(/<span[^>]*data-testid="seat-beurt-indicator-zuid"[^>]*>/)?.[0] ?? '';
      const noordDot = html.match(/<span[^>]*data-testid="seat-beurt-indicator-noord"[^>]*>/)?.[0] ?? '';
      const westDot = html.match(/<span[^>]*data-testid="seat-beurt-indicator-west"[^>]*>/)?.[0] ?? '';
      const oostDot = html.match(/<span[^>]*data-testid="seat-beurt-indicator-oost"[^>]*>/)?.[0] ?? '';

      expect(zuidDot).toContain('opacity-100');
      expect(zuidDot).toContain('bg-amber-400');
      expect(noordDot).toContain('opacity-0');
      expect(westDot).toContain('opacity-0');
      expect(oostDot).toContain('opacity-0');
    });
  });

  describe('3. Betere verhoudingen, gelijke kaartmaat & compacte gesloten handen op alle 5 viewports', () => {
    it('geeft Zuid en Dummy gelijke ruime kaartmaten op alle 5 viewports en op Desktop groter dan 64×92', () => {
      const deal = maakTestHanden();

      for (const vp of VIJF_VIEWPORTS) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <PlayTable
              huidigeSlag={[]}
              handSpeler={deal.Zuid}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              alleHanden={deal}
              contract="3SA door Zuid"
              leider="Zuid"
              dummy="Noord"
              isDummyOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
              renderedInsideGameTable={true}
              isMobielOfTablet={vp.isMobielOfTablet}
              containerBreedtePx={vp.width}
              containerHoogtePx={vp.height}
            />
          </I18nProvider>
        );

        const noordBlok = html.split('data-testid="noord-seat-hand"')[1]?.split('data-seat-positie="links"')[0] ?? '';
        const zuidBlok = html.split('data-testid="zuid-seat-hand"')[1] ?? '';

        const noordDimMatch = noordBlok.match(/style="width:(\d+)px;height:(\d+)px"/);
        const zuidDimMatch = zuidBlok.match(/style="width:(\d+)px;height:(\d+)px"/);

        expect(noordDimMatch, `${vp.naam}: Dummy kaartmaat ontbreekt`).not.toBeNull();
        expect(zuidDimMatch, `${vp.naam}: Zuid kaartmaat ontbreekt`).not.toBeNull();

        const noordW = Number(noordDimMatch![1]);
        const noordH = Number(noordDimMatch![2]);
        const zuidW = Number(zuidDimMatch![1]);
        const zuidH = Number(zuidDimMatch![2]);

        // Gelijke kaartmaat voor Zuid en Dummy
        expect(noordW, `${vp.naam}: breedte Dummy != Zuid`).toBe(zuidW);
        expect(noordH, `${vp.naam}: hoogte Dummy != Zuid`).toBe(zuidH);

        // Op Desktop een slag groter dan de oude 64×92
        if (!vp.isMobielOfTablet) {
          expect(zuidW).toBeGreaterThanOrEqual(72);
          expect(zuidH).toBeGreaterThanOrEqual(102);
        }

        // Compacte gesloten kaartstapels met tabular-nums teller voor de twee dichte handen (West & Oost)
        expect(html).toContain('data-testid="gesloten-hand-stapel-west"');
        expect(html).toContain('data-testid="gesloten-hand-teller-west"');
        expect(html).toContain('data-testid="gesloten-hand-stapel-oost"');
        expect(html).toContain('data-testid="gesloten-hand-teller-oost"');

        // Geen 26 losse kaartruggen (13 + 13) meer voor de twee dichte handen
        const aantalDichteKaarten = (html.match(/data-testid="dichte-kaart"/g) ?? []).length;
        expect(aantalDichteKaarten, `${vp.naam}: te veel losse dichte kaarten`).toBeLessThanOrEqual(6);
      }
    });

    it('past Dummy 4 kleurrijen en Zuid-hand 100% binnen alle 5 viewports zonder afsnijden', () => {
      // Pure helper voor OW-Dummy rijen garandeert dat zelfs 7 kaarten binnen smalle zij-breedte passen
      const smalleOverlap = berekenDummyRijOverlap(140, 7, 46);
      const totaleBreedte = 46 + 6 * (46 + smalleOverlap);
      expect(totaleBreedte).toBeLessThanOrEqual(140);

      // Pure helper voor 13-kaarts gegroepeerde hand op Mobile Portrait (390px)
      const mobileWaaier = berekenGegroepeerdeHandWaaier(350, 13, 4, 52, 6);
      expect(mobileWaaier.totaleRijBreedtePx).toBeLessThanOrEqual(350);

      // Render OW-Dummy (West = Dummy, Oost = Leider) op alle 5 viewports
      const deal = maakTestHanden();
      for (const vp of VIJF_VIEWPORTS) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <PlayTable
              huidigeSlag={[]}
              handSpeler={deal.Zuid}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              alleHanden={deal}
              contract="1SA door Oost"
              leider="Oost"
              dummy="West"
              isDummyOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
              renderedInsideGameTable={true}
              isMobielOfTablet={vp.isMobielOfTablet}
              containerBreedtePx={vp.width}
              containerHoogtePx={vp.height}
            />
          </I18nProvider>
        );

        expect(html, `${vp.naam}: OW-Dummy 4 rijen ontbreken`).toContain('data-testid="ow-dummy-4-rijen"');
        // Oost (gesloten leider) gebruikt compacte gesloten stapel met teller
        expect(html, `${vp.naam}: Oost compacte stapel ontbreekt`).toContain('data-testid="gesloten-hand-stapel-oost"');
      }
    });
  });

  describe('4. Uniforme slagenteller & rustige slagwinnaar-indicatie (Zero Layout Shift)', () => {
    it('toont uniforme meertalige slagenteller (NZ: X | OW: Y, NS: X | EW: Y, NS: X | EO: Y) met tabular-nums op alle 5 viewports', () => {
      const deal = maakTestHanden();
      const gevallen = [
        { taal: 'nl' as const, verwacht: 'NZ: 3 | OW: 2' },
        { taal: 'en' as const, verwacht: 'NS: 3 | EW: 2' },
        { taal: 'fr' as const, verwacht: 'NS: 3 | EO: 2' },
      ];

      for (const { taal, verwacht } of gevallen) {
        for (const vp of VIJF_VIEWPORTS) {
          const html = renderToStaticMarkup(
            <I18nProvider initieleTaal={taal}>
              <PlayTable
                huidigeSlag={[]}
                handSpeler={deal.Zuid}
                aanDeBeurt="Zuid"
                onSpeelKaart={() => {}}
                alleHanden={deal}
                contract="3SA door Zuid"
                leider="Zuid"
                dummy="Noord"
                isDummyOpen={true}
                mensPositie="Zuid"
                slagenStand={{ nz: 3, ow: 2 }}
                renderedInsideGameTable={true}
                isMobielOfTablet={vp.isMobielOfTablet}
                containerBreedtePx={vp.width}
                containerHoogtePx={vp.height}
              />
            </I18nProvider>
          );

          const slagenBadge = html.match(/<div[^>]*data-testid="laken-hoek-slagen-badge"[^>]*>.*?<\/div>/)?.[0] ?? '';
          expect(slagenBadge, `${vp.naam} (${taal}): slagenteller ontbreekt`).toContain('tabular-nums');
          expect(slagenBadge, `${vp.naam} (${taal}): verwacht ${verwacht}`).toContain(verwacht);
          expect(slagenBadge).not.toContain('Wij:');
          expect(slagenBadge).not.toContain('We:');
          expect(slagenBadge).not.toContain('Nous:');
        }
      }
    });

    it('markeert de winnende slagkaart rustig met ring-2 ring-amber-400/75 zonder bg-amber doos en zonder translateY opwippen', () => {
      const deal = maakTestHanden();
      const volledigeSlag = [
        { speler: 'West', kaart: maakKaart(Kleur.Schoppen, Rang.Drie) },
        { speler: 'Noord', kaart: maakKaart(Kleur.Schoppen, Rang.Aas) },
        { speler: 'Oost', kaart: maakKaart(Kleur.Schoppen, Rang.Heer) },
        { speler: 'Zuid', kaart: maakKaart(Kleur.Schoppen, Rang.Vrouw) },
      ];

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={volledigeSlag}
            handSpeler={deal.Zuid}
            aanDeBeurt="Noord"
            onSpeelKaart={() => {}}
            alleHanden={deal}
            contract="3SA door Zuid"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            slagenStand={{ nz: 1, ow: 0 }}
            renderedInsideGameTable={true}
            isMobielOfTablet={false}
            containerBreedtePx={1440}
            containerHoogtePx={900}
          />
        </I18nProvider>
      );

      const windroosBlok = html.split('data-testid="windroos-slag"')[1]?.split('data-seat-positie="rechts"')[0] ?? '';
      // Winnende kaart (Noord) heeft rustige gouden ring zonder bg-amber doos en zonder -translate-y-1
      const winnaarSlot = windroosBlok.match(/<div[^>]*data-slag-winnaar="true"[^>]*>[\s\S]*?<\/button>\s*<\/div>/)?.[0] ?? '';
      expect(winnaarSlot).toContain('ring-2');
      expect(winnaarSlot).toContain('ring-amber-400/75');
      expect(winnaarSlot).not.toContain('bg-amber-400/20');
      expect(winnaarSlot).not.toContain('-translate-y-1');
      expect(winnaarSlot).not.toContain('translateY');
    });
  });

  describe('5. Documentatie & sessieversie', () => {
    it('documenteert de Speeltafel-standaard in docs/ui-standaard.md en zet versie op minimaal Alpha 0.261', () => {
      const uiStandaard = fs.readFileSync(
        path.resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Speeltafel');
      expect(uiStandaard).toContain('Systeemkaart');
      expect(uiStandaard).toContain('ring-2 ring-amber-400/75');
      expect(APP_SESSION).toBeGreaterThanOrEqual(261);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });

  describe('6. Polish Speeltafel (Vervolgopdracht 261: Header, 100% Ondoorzichtige Kaarten, Consistente Kaartmaat, Dummy-label & Compacte Instellingen)', () => {
    it('verbergt Over & Spelregels en Importeer Spel in de Desktop-header tijdens actief spelen', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <Header
            actieveTab="speeltafel"
            onTabWissel={() => {}}
            isSpeeltafelActief={true}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="nav-spelen-btn"');
      expect(html).toContain('data-testid="nav-analyse-btn"');
      expect(html).toContain('Nieuwe Deal');
      expect(html).not.toContain('data-testid="nav-info-over-btn"');
      expect(html).not.toContain('data-testid="global-import-btn"');
    });

    it('rendert alle speelkaarten 100% ondoorzichtig (bg-transparent border-0 p-0 opacity-100, nooit opacity-40 of bg-white), ook wanneer niet-speelbaar/dimmed', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <CardComponent
            kaart={maakKaart(Kleur.Schoppen, Rang.Aas)}
            disabled={true}
            dimmed={true}
          />
        </I18nProvider>
      );

      const btnTag = html.match(/<button\b[^>]*>/)?.[0] ?? '';
      expect(btnTag).toContain('bg-transparent');
      expect(btnTag).toContain('border-0');
      expect(btnTag).toContain('p-0');
      expect(btnTag).toContain('opacity-100');
      expect(btnTag).not.toContain('opacity-40');
      expect(btnTag).not.toContain('bg-white');
    });

    it('geeft het middenvierkant exact dezelfde kaartgrootte als Noord/Zuid op alle 5 viewports en vergroot Desktop-kaarten (>= 80×114)', () => {
      const deal = maakTestHanden();
      const slag = [{ speler: 'Noord', kaart: maakKaart(Kleur.Schoppen, Rang.Aas) }];

      for (const vp of VIJF_VIEWPORTS) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <PlayTable
              huidigeSlag={slag}
              handSpeler={deal.Zuid}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              alleHanden={deal}
              contract="3SA door Zuid"
              leider="Zuid"
              dummy="Noord"
              isDummyOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
              renderedInsideGameTable={true}
              isMobielOfTablet={vp.isMobielOfTablet}
              containerBreedtePx={vp.width}
              containerHoogtePx={vp.height}
            />
          </I18nProvider>
        );

        const noordBlok = html.split('data-testid="noord-seat-hand"')[1]?.split('data-seat-positie="links"')[0] ?? '';
        const windroosBlok = html.split('data-testid="windroos-slag"')[1]?.split('data-seat-positie="rechts"')[0] ?? '';
        const zuidBlok = html.split('data-testid="zuid-seat-hand"')[1] ?? '';

        const noordDim = noordBlok.match(/style="width:(\d+)px;height:(\d+)px"/);
        const slagSlotDim = windroosBlok.match(/data-windrichting="Noord"[^>]*style="width:(\d+)px;height:(\d+)px"/);
        const slagKaartDim = windroosBlok.match(/<button[^>]*style="width:(\d+)px;height:(\d+)px"/);
        const zuidDim = zuidBlok.match(/style="width:(\d+)px;height:(\d+)px"/);

        expect(noordDim, `${vp.naam}: Noord kaartmaat`).not.toBeNull();
        expect(slagSlotDim, `${vp.naam}: Slag-slot kaartmaat`).not.toBeNull();
        expect(slagKaartDim, `${vp.naam}: Slag-kaart maat`).not.toBeNull();
        expect(zuidDim, `${vp.naam}: Zuid kaartmaat`).not.toBeNull();

        expect(Number(slagSlotDim![1]), `${vp.naam}: slagSlotBreedte != handBreedte`).toBe(Number(zuidDim![1]));
        expect(Number(slagSlotDim![2]), `${vp.naam}: slagSlotHoogte != handHoogte`).toBe(Number(zuidDim![2]));
        expect(Number(slagKaartDim![1]), `${vp.naam}: slagKaartBreedte != handBreedte`).toBe(Number(zuidDim![1]));
        expect(Number(slagKaartDim![2]), `${vp.naam}: slagKaartHoogte != handHoogte`).toBe(Number(zuidDim![2]));
        expect(Number(noordDim![1]), `${vp.naam}: noordBreedte != zuidBreedte`).toBe(Number(zuidDim![1]));
        expect(Number(noordDim![2]), `${vp.naam}: noordHoogte != zuidHoogte`).toBe(Number(zuidDim![2]));

        if (!vp.isMobielOfTablet) {
          expect(Number(zuidDim![1])).toBeGreaterThanOrEqual(80);
          expect(Number(zuidDim![2])).toBeGreaterThanOrEqual(114);
        }
      }
    });

    it('toont ZUID (DUMMY) wanneer Noord leider is en meertalig in EN/FR', () => {
      const deal = maakTestHanden();
      const talen = [
        { taal: 'nl' as const, verwacht: 'Zuid (Dummy)' },
        { taal: 'en' as const, verwacht: 'South (Dummy)' },
        { taal: 'fr' as const, verwacht: 'Sud (Mort)' },
      ];

      for (const { taal, verwacht } of talen) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <PlayTable
              huidigeSlag={[]}
              handSpeler={deal.Zuid}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              alleHanden={deal}
              contract="2♠ door Noord"
              leider="Noord"
              dummy="Zuid"
              isDummyOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
              renderedInsideGameTable={true}
              isMobielOfTablet={false}
              containerBreedtePx={1440}
              containerHoogtePx={900}
            />
          </I18nProvider>
        );
        expect(html).toContain(verwacht);
      }
    });

    it('verbergt trace-knop en Biedverloop & Traces in Speler-profiel en maakt Tafel-instellingen compact (max-h-[85dvh])', () => {
      const spelerPrefs = {
        ...DEFAULT_PREFERENCES,
        inspectieModus: 'off' as const,
        analyseModus: 'developer' as const, // Zelfs bij oude analyseModus blijft Speler-profiel schoon
      };
      savePreferences(spelerPrefs);
      userPreferencesStore.werkVoorkeurenBij(spelerPrefs);
      setDevBiddingTraceEnabled(true);

      const drawerHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ResponsiveDrawer isOpen={true} onClose={() => {}} titel="Tafel-instellingen">
            <div>Inhoud</div>
          </ResponsiveDrawer>
        </I18nProvider>
      );
      expect(drawerHtml).toContain('max-h-[85dvh]');
      expect(drawerHtml).toContain('overflow-y-auto');

      const tableHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={maakTestHanden()}
            initialBiedingen={VOLTOOIDE_VEILING_1SA_W}
            initialBiedingBevestigd={true}
            initialTandwielOpen={true}
            gever="West"
            boardNumber={2}
            vulnerability="NS"
            viewportOverride={{ width: 844, height: 390 }}
          />
        </I18nProvider>
      );

      expect(tableHtml).not.toContain('data-testid="bidding-and-playplan-trace-btn"');
      expect(tableHtml).not.toContain('data-testid="tandwiel-biedverloop-traces-btn"');
      expect(tableHtml).toContain('data-testid="tandwiel-nieuw-spel-btn"');
      expect(tableHtml).toContain('sm:grid-cols-3');

      setDevBiddingTraceEnabled(false);
    });
  });
});
