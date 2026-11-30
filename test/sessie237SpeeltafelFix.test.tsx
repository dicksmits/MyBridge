import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';

function maakHand(kleur: Kleur): Card[] {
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
  Noord: maakHand(Kleur.Schoppen),
  Oost: maakHand(Kleur.Harten),
  Zuid: maakHand(Kleur.Ruiten),
  West: maakHand(Kleur.Klaveren),
};

const veiling4HZuid: Bid[] = [
  { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
];

const veiling3SaGedoubleerdOost: Bid[] = [
  { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'east' },
  { type: BodType.Double, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
];

const rondpasVeiling: Bid[] = [
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Pas, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
];

describe('Sessie 237 — Speeltafel: Claim-knop, Enkele Slagenteller zonder Overlap & Biedbevestiging (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Bevestiging na het einde van het bieden (niet direct doorschieten naar afspelen)', () => {
    it('houdt het biedscherm vast na 3 opeenvolgende passen en toont eindcontract, leider, uitkomer en meertalige Start-knop (NL/EN/FR)', () => {
      const verwachtingen = [
        {
          taal: 'nl' as const,
          contract: '4♥ door Zuid',
          leider: 'Leider: Zuid',
          uitkomer: 'Uitkomst: West',
          knop: 'Start afspelen',
        },
        {
          taal: 'en' as const,
          contract: '4♥ by South',
          leider: 'Declarer: South',
          uitkomer: 'Opening lead: West',
          knop: 'Start play',
        },
        {
          taal: 'fr' as const,
          contract: '4♥ par Sud',
          leider: 'Déclarant : Sud',
          uitkomer: 'Entame : Ouest',
          knop: 'Commencer le jeu',
        },
      ];

      for (const vp of [
        { width: 1440, height: 900 },
        { width: 768, height: 1024 },
        { width: 390, height: 844 },
      ]) {
        for (const v of verwachtingen) {
          stelActieveTaalIn(v.taal);
          const html = renderToStaticMarkup(
            <I18nProvider initieleTaal={v.taal}>
              <GameTable
                initialHanden={testHanden}
                initialBiedingen={veiling4HZuid}
                gever="Zuid"
                mensPositie="Zuid"
                autoStartVeiling={false}
                viewportOverride={vp}
              />
            </I18nProvider>
          );

          // Mag NIET automatisch naar PlayTable doorschieten
          expect(html).not.toContain('data-testid="centrale-slag-box"');

          // Wel bevestigingskaart met eindcontract, leider, uitkomer en Start-knop
          expect(html).toContain('data-testid="bieding-eindcontract-bevestiging"');
          expect(html).toContain('data-testid="bevestig-start-afspelen-btn"');
          expect(html).toContain(v.contract);
          expect(html).toContain(v.leider);
          expect(html).toContain(v.uitkomer);
          expect(html).toContain(v.knop);
        }
      }
    });

    it('toont gedoubleerde eindcontracten helder in NL/EN/FR en behoudt rondpas-overzicht bij 4x Pas', () => {
      const talen = [
        { taal: 'nl' as const, contract: '3SA', doublet: 'gedoubleerd', door: 'Oost' },
        { taal: 'en' as const, contract: '3NT', doublet: 'doubled', door: 'East' },
        { taal: 'fr' as const, contract: '3SA', doublet: 'contré', door: 'Est' },
      ];

      for (const item of talen) {
        stelActieveTaalIn(item.taal);
        const htmlDbl = renderToStaticMarkup(
          <I18nProvider initieleTaal={item.taal}>
            <GameTable
              initialHanden={testHanden}
              initialBiedingen={veiling3SaGedoubleerdOost}
              gever="Oost"
              mensPositie="Zuid"
              autoStartVeiling={false}
            />
          </I18nProvider>
        );
        expect(htmlDbl).toContain('data-testid="bevestig-start-afspelen-btn"');
        expect(htmlDbl).toContain(item.contract);
        expect(htmlDbl).toContain(item.doublet);
        expect(htmlDbl).toContain(item.door);
      }

      // Rondpas (4x Pas) blijft rondpas-overzicht zonder bevestigingsknop
      stelActieveTaalIn('nl');
      const htmlRondpas = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={rondpasVeiling}
            gever="Noord"
            autoStartVeiling={false}
          />
        </I18nProvider>
      );
      expect(htmlRondpas).not.toContain('data-testid="bevestig-start-afspelen-btn"');
      expect(htmlRondpas).toContain('Rondgepast');
    });
  });

  describe('2. Claim-knop betrouwbaar zichtbaar op Desktop, iPad (L&P) en Smartphone + geblokkeerd bij halve slag', () => {
    it('toont een actieve claim-btn op Desktop, iPad Portrait, iPad Landscape en Smartphone wanneer geen onafgeronde slag loopt', () => {
      const viewports = [
        { width: 1440, height: 900 },
        { width: 768, height: 1024 },
        { width: 1024, height: 768 },
        { width: 390, height: 844 },
        { width: 844, height: 390 },
      ];

      for (const vp of viewports) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={testHanden}
              initialBiedingen={veiling4HZuid}
              gever="Zuid"
              mensPositie="Zuid"
              autoStartVeiling={false}
              initialBiedingBevestigd={true}
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="centrale-slag-box"');
        const claimMatches = html.match(/data-testid="claim-btn"/g) ?? [];
        expect(claimMatches).toHaveLength(1);
        const btnTag = html.match(/<button[^>]*data-testid="claim-btn"[^>]*>/)?.[0] ?? '';
        expect(btnTag).not.toContain('disabled=""');
        expect(btnTag).not.toMatch(/\bdisabled(?:\s|>|=)/);
      }
    });

    it('blokkeert de Claim-knop tijdens een lopende onafgeronde slag (1..3 kaarten op tafel)', () => {
      const halveSlag = [
        { speler: 'West', kaart: { kleur: Kleur.Klaveren, rang: Rang.Aas } },
        { speler: 'Noord', kaart: { kleur: Kleur.Klaveren, rang: Rang.Twee } },
      ];

      for (const vp of [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={testHanden}
              initialBiedingen={veiling4HZuid}
              gever="Zuid"
              mensPositie="Zuid"
              autoStartVeiling={false}
              initialBiedingBevestigd={true}
              initialHuidigeSlag={halveSlag}
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        const btnTag = html.match(/<button[^>]*data-testid="claim-btn"[^>]*>/)?.[0] ?? '';
        expect(btnTag).toBeTruthy();
        expect(btnTag).toMatch(/\bdisabled(?:\s|>|=)/);
      }
    });
  });

  describe('3. Enkele slagenteller & niet-overlappende vakverdeling op Desktop, Tablet en Smartphone', () => {
    it('rendert op Desktop precies één slagenteller en één contract-indicator zonder overlappende absolute hoek/rand-badges', () => {
      const htmlDesktop = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="West"
            onSpeelKaart={() => {}}
            alleHanden={testHanden}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            slagenStand={{ nz: 3, ow: 2 }}
            onClaimClick={() => {}}
            isMobielOfTablet={false}
          />
        </I18nProvider>
      );

      // Slechts één slagenteller: laken-hoek-slagen-badge (sinds Sessie 239 uniform op Desktop en Mobiel/Tablet)
      expect(htmlDesktop).toContain('data-testid="laken-hoek-slagen-badge"');
      expect(htmlDesktop).not.toContain('data-testid="wbf-art-65-slagen"');
      expect(htmlDesktop).not.toContain('data-testid="wbf-art-65-rand-ow"');
      expect(htmlDesktop).not.toContain('data-testid="wbf-art-65-rand-nz"');
      expect(htmlDesktop).not.toContain('Slagenteller:');
      expect(htmlDesktop).not.toContain('data-testid="laken-hoek-contract-badge"');

      // Kwetsbaarheidsbadge zit niet meer absolute over Noord heen
      const kwetsWrapper =
        htmlDesktop.match(/<div[^>]*class="[^"]*"[^>]*>\s*<div[^>]*data-testid="speeltafel-spel-kwetsbaarheid"/)?.[0] ?? '';
      expect(kwetsWrapper).not.toContain('sm:absolute');
    });

    it('rendert op Mobiel & Tablet (portrait en landscape) precies één slagenteller, één contract-badge en geen absolute overlays over handen', () => {
      for (const vp of [
        { width: 390, height: 844 },
        { width: 768, height: 1024 },
        { width: 1024, height: 768 },
        { width: 844, height: 390 },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={testHanden}
              initialBiedingen={veiling4HZuid}
              gever="Zuid"
              mensPositie="Zuid"
              initialSlagenStand={{ nz: 4, ow: 1 }}
              autoStartVeiling={false}
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        // Eén contract-indicator (gecombineerd linksboven op het laken), niet dubbel in de topbar
        expect(html.match(/data-testid="speeltafel-contract-kort"/g) ?? []).toHaveLength(1);
        expect(html).not.toContain('data-testid="topbar-contract-badge"');
        expect(html).not.toContain('data-testid="laken-hoek-contract-badge"');

        // Eén slagenteller (in normale flow bovenaan het laken, niet absolute bottom-2)
        expect(html.match(/data-testid="laken-hoek-slagen-badge"/g) ?? []).toHaveLength(1);
        expect(html).not.toContain('data-testid="wbf-art-65-slagen"');
        expect(html).not.toContain('data-testid="wbf-art-65-rand-ow"');
        expect(html).not.toContain('data-testid="wbf-art-65-rand-nz"');

        const slagenBadgeTag =
          html.match(/<div[^>]*data-testid="laken-hoek-slagen-badge"[^>]*>/)?.[0] ?? '';
        expect(slagenBadgeTag).not.toContain('absolute');
      }
    });
  });
});
