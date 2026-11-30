import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { I18nProvider } from '../src/i18n';
import { Header } from '../src/ui/Header';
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
  berekenIdealeKaartBreedte,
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

const VOLTOOIDE_VEILING_2S_Z: Bid[] = [
  { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
  { type: BodType.Pas },
  { type: BodType.Pas },
  { type: BodType.Pas },
];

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

describe('Sessie 263 — Speeltafel afronden (Rustige Balken, Speler-profiel, Verhoudingen & Mobiel)', () => {
  beforeEach(() => {
    savePreferences({ ...DEFAULT_PREFERENCES, playerName: '', inspectieModus: 'off' });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      playerName: '',
      inspectieModus: 'off',
    });
    setDevBiddingTraceEnabled(false);
  });

  describe('1. Één compact spel-, contract- en kwetsbaarheidsblok linksboven op de tafel', () => {
    it('combineert spelnummer, kwetsbaarheid en contract+leider in één rustig vakje linksboven op alle 5 viewports en verwijdert de dubbele pil uit de donkere balk', () => {
      const handen = maakTestHanden();

      for (const vp of VIJF_VIEWPORTS) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={handen}
              initialBiedingen={VOLTOOIDE_VEILING_2S_Z}
              initialBiedingBevestigd={true}
              gever="Zuid"
              boardNumber={4}
              vulnerability="All"
              viewportOverride={{ width: vp.width, height: vp.height }}
            />
          </I18nProvider>
        );

        const topbarBlok =
          html.split('data-testid="speeltafel-compact-topbar"')[1]?.split('data-testid="speeltafel-laken"')[0] ?? '';
        const lakenBlok = html.split('data-testid="speeltafel-laken"')[1] ?? '';

        // Geen dubbele contractpil of spelnummer meer in de donkere knopbalk
        expect(topbarBlok, vp.naam).not.toContain('data-testid="topbar-contract-badge"');
        expect(topbarBlok, vp.naam).toContain('data-testid="speeltafel-terug-btn"');

        // Wel één gecombineerd blok linksboven op de tafel met #4, Allen kwetsbaar en 2♠ Z
        const tafelBadge =
          lakenBlok.split('data-testid="speeltafel-spel-kwetsbaarheid"')[1]?.split('data-testid="laken-hoek-slagen-badge"')[0] ?? '';
        expect(tafelBadge, vp.naam).toContain('#4');
        expect(tafelBadge, vp.naam).toContain('Allen kwetsbaar');
        expect(tafelBadge, vp.naam).toContain('2♠ Z');
      }
    });

    it('formatteert het gecombineerde tafelblok volledig meertalig in NL, EN en FR', () => {
      const handen = maakTestHanden();
      const talen = [
        { taal: 'nl' as const, kwets: 'NZ kwetsbaar', contract: '1SA W' },
        { taal: 'en' as const, kwets: 'NS Vul', contract: '1NT W' },
        { taal: 'fr' as const, kwets: 'NS vulnérables', contract: '1SA O' },
      ];

      for (const { taal, kwets, contract } of talen) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <GameTable
              initialHanden={handen}
              initialBiedingen={VOLTOOIDE_VEILING_1SA_W}
              initialBiedingBevestigd={true}
              gever="West"
              boardNumber={4}
              vulnerability="NS"
              viewportOverride={{ width: 1440, height: 900 }}
            />
          </I18nProvider>
        );

        const lakenBlok = html.split('data-testid="speeltafel-laken"')[1] ?? '';
        const tafelBadge =
          lakenBlok.split('data-testid="speeltafel-spel-kwetsbaarheid"')[1]?.split('data-testid="laken-hoek-slagen-badge"')[0] ?? '';
        expect(tafelBadge).toContain('#4');
        expect(tafelBadge).toContain(kwets);
        expect(tafelBadge).toContain(contract);
      }
    });
  });

  describe('2. Schone donkere balk (geen Laatste slag / Biedverloop), geen DEV Trace in Speler-profiel & rustige Desktop-header', () => {
    it('verwijdert Laatste slag en Biedverloop uit de donkere balk tijdens het spelen op Desktop en Mobile Portrait', () => {
      const handen = maakTestHanden();

      for (const vp of [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={handen}
              initialBiedingen={VOLTOOIDE_VEILING_2S_Z}
              initialBiedingBevestigd={true}
              gever="Zuid"
              boardNumber={4}
              vulnerability="All"
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        const topbarBlok =
          html.split('data-testid="speeltafel-compact-topbar"')[1]?.split('data-testid="speeltafel-laken"')[0] ?? '';

        expect(topbarBlok).not.toContain('data-testid="toggle-laatste-slag-btn"');
        expect(topbarBlok).not.toContain('data-testid="topbar-biedverloop-btn"');
        expect(topbarBlok).toContain('data-testid="claim-btn"');
        expect(topbarBlok).not.toContain('data-testid="topbar-systeemkaart-btn"');
        expect(topbarBlok).toContain('data-testid="speeltafel-tandwiel-btn"');
        expect(html).toContain('data-testid="tegenstander-systeemkaart-trigger-west"');
      }
    });

    it('verbergt zowel de Trace-knop als de onderste zwarte DEV Trace-balk volledig in het Speler-profiel (ook als devBiddingTraceEnabled actief is)', () => {
      const handen = maakTestHanden();
      savePreferences({ ...DEFAULT_PREFERENCES, inspectieModus: 'off' });
      userPreferencesStore.werkVoorkeurenBij({ ...DEFAULT_PREFERENCES, inspectieModus: 'off' });
      setDevBiddingTraceEnabled(true);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={VOLTOOIDE_VEILING_2S_Z}
            initialBiedingBevestigd={true}
            gever="Zuid"
            boardNumber={4}
            vulnerability="All"
            viewportOverride={{ width: 1440, height: 900 }}
          />
        </I18nProvider>
      );

      expect(html).not.toContain('data-testid="bidding-and-playplan-trace-btn"');
      expect(html).not.toContain('data-testid="bidding-trace-panel"');
      expect(html).not.toContain('DEV</span>');
    });

    it('verbergt Over & Spelregels en Importeer Spel in de witte Desktop-header tijdens actief spelen (ook via actieveTab="speeltafel")', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <Header
            actieveTab="speeltafel"
            onTabWissel={() => {}}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
          />
        </I18nProvider>
      );

      expect(html).not.toContain('data-testid="nav-info-over-btn"');
      expect(html).not.toContain('data-testid="global-import-btn"');
      expect(html).toContain('Nieuwe Deal');
    });
  });

  describe('3. Beurt-indicatie uitsluitend op actieve speler & rustige Claim-knop', () => {
    it('licht alleen het windlabel van de speler die daadwerkelijk aan de beurt is goud op, en laat alle windlabels gedempt bij een voltooide 4-kaartsslag', () => {
      const handen = maakTestHanden();
      const voltooideSlag = [
        { speler: 'West', kaart: handen.West[0] },
        { speler: 'Noord', kaart: handen.Noord[0] },
        { speler: 'Oost', kaart: handen.Oost[0] },
        { speler: 'Zuid', kaart: handen.Zuid[0] },
      ];

      const htmlVoltooideSlag = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={voltooideSlag}
            handSpeler={handen.Zuid.slice(1)}
            aanDeBeurt="Noord"
            onSpeelKaart={() => {}}
            alleHanden={{
              Noord: handen.Noord.slice(1),
              Oost: handen.Oost.slice(1),
              Zuid: handen.Zuid.slice(1),
              West: handen.West.slice(1),
            }}
            contract="2♠ door Zuid"
            contractKort="2♠ Z"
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

      // Bij een voltooide slag mag géén enkel windlabel een gouden tekst of zichtbaar goud puntje tonen
      for (const seat of ['noord', 'oost', 'zuid', 'west']) {
        const seatSpan =
          htmlVoltooideSlag.match(
            new RegExp(`<span[^>]*data-testid="seat-beurt-indicator-${seat}"[^>]*>`)
          )?.[0] ?? '';
        expect(seatSpan, seat).toContain('opacity-0');
        expect(seatSpan, seat).not.toContain('opacity-100');
      }
      expect(htmlVoltooideSlag).not.toContain('text-amber-300 font-bold');
    });

    it('geeft Claim ook in standalone PlayTable dezelfde rustige donkere slate-stijl (nooit felgeel/amber)', () => {
      const handen = maakTestHanden();
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={handen}
            contract="2♠ door Zuid"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            onClaimClick={() => {}}
            renderedInsideGameTable={false}
            isMobielOfTablet={false}
            containerBreedtePx={1440}
            containerHoogtePx={900}
          />
        </I18nProvider>
      );

      const claimBtn = html.match(/<button[^>]*data-testid="claim-btn"[^>]*>/)?.[0] ?? '';
      expect(claimBtn).toContain('bg-slate-800');
      expect(claimBtn).not.toContain('bg-amber-600');
    });
  });

  describe('4. Royale kaartverhoudingen (Desktop & Mobile Portrait) zonder overflow', () => {
    it('rendert royale kaarten op Desktop (>= 88×125px) en Mobile Portrait (>= 56×80px) zonder overflow en gelijk voor Noord, Zuid en centrale slag', () => {
      const handen = maakTestHanden();

      // Desktop (1440×900)
      const htmlDesktop = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={handen}
            contract="2♠ door Zuid"
            contractKort="2♠ Z"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            renderedInsideGameTable={true}
            isMobielOfTablet={false}
            containerBreedtePx={1440}
            containerHoogtePx={900}
          />
        </I18nProvider>
      );
      const desktopZuidBlok = htmlDesktop.split('data-testid="zuid-seat-hand"')[1] ?? '';
      const desktopDim = desktopZuidBlok.match(/width:(\d+)px;height:(\d+)px/);
      expect(desktopDim).not.toBeNull();
      expect(Number(desktopDim![1])).toBeGreaterThanOrEqual(88);
      expect(Number(desktopDim![2])).toBeGreaterThanOrEqual(125);

      // Mobile Portrait (390×844)
      const htmlMobiel = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={handen}
            contract="2♠ door Zuid"
            contractKort="2♠ Z"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            renderedInsideGameTable={true}
            isMobielOfTablet={true}
            containerBreedtePx={390}
            containerHoogtePx={844}
          />
        </I18nProvider>
      );
      const mobielZuidBlok = htmlMobiel.split('data-testid="zuid-seat-hand"')[1] ?? '';
      const mobielSlagBlok =
        htmlMobiel.split('data-testid="windroos-slag"')[1]?.split('data-testid="zuid-seat-hand"')[0] ?? '';
      const mobielZuidDim = mobielZuidBlok.match(/width:(\d+)px;height:(\d+)px/);
      const mobielSlagSlot = mobielSlagBlok.split('data-windrichting="Noord"')[1] ?? '';
      const mobielSlagDim = mobielSlagSlot.match(/width:(\d+)px;height:(\d+)px/);
      expect(mobielZuidDim).not.toBeNull();
      expect(mobielSlagDim).not.toBeNull();
      expect(Number(mobielZuidDim![1])).toBeGreaterThanOrEqual(56);
      expect(Number(mobielZuidDim![2])).toBeGreaterThanOrEqual(80);
      expect(mobielSlagDim![1]).toBe(mobielZuidDim![1]);
      expect(mobielSlagDim![2]).toBe(mobielZuidDim![2]);

      // Wiskundige check: 13 kaarten + 4 kleurgroepen op 390px zonder overflow
      const basisMobiel = berekenIdealeKaartBreedte(390, false, 844);
      const waaierMobiel = berekenGegroepeerdeHandWaaier(372, 13, 4, basisMobiel, 4);
      expect(waaierMobiel.totaleRijBreedtePx).toBeLessThanOrEqual(372);
      expect(waaierMobiel.cardWidthPx).toBeGreaterThanOrEqual(56);
    });
  });

  describe('5. Documentatie & sessieversie (Grondregel B8/B17)', () => {
    it('documenteert de afgeronde Speeltafel in docs/ui-standaard.md en zet versie op Alpha 0.263', () => {
      const uiStandaard = fs.readFileSync(
        path.resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('2♠ Z');
      expect(uiStandaard).toContain('Laatste slag');
      expect(APP_SESSION).toBeGreaterThanOrEqual(263);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });
});
