import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlayTable } from '../src/ui/components/PlayTable';
import { GameTable as UiGameTable } from '../src/ui/components/GameTable';
import { MensSpeler } from '../src/engine/players/humanPlayer';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';

function createHand(kleur: Kleur): Card[] {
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

const testDeal: Deal = {
  north: createHand(Kleur.Schoppen),
  east: createHand(Kleur.Harten),
  south: createHand(Kleur.Ruiten),
  west: createHand(Kleur.Klaveren),
};

const testHanden = {
  Noord: testDeal.north,
  Oost: testDeal.east,
  Zuid: testDeal.south,
  West: testDeal.west,
};

function isCardDisabled(html: string, ariaLabel: string): boolean {
  const escaped = ariaLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`<button([^>]*)aria-label="${escaped}"([^>]*)>`);
  const match = html.match(regex);
  if (!match) {
    throw new Error(`Kaart met label "${ariaLabel}" niet gevonden in HTML`);
  }
  const attributes = match[1] + match[2];
  return attributes.includes('disabled=""');
}

describe('Sessie 44 — Koppeling van de Speelfase en Hand-weergave aan de UI', () => {
  describe('1. Visuele Hand- en Dummy-weergave (Law 41D & 44)', () => {
    it('toont duidelijke markering voor Leider en Dummy op de speeltafel', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="West"
          onSpeelKaart={() => {}}
          leider="Zuid"
          dummy="Noord"
          contract="1SA door Zuid"
        />
      );

      // Controleer dat de rollen 'Leider' en 'Dummy' expliciet zichtbaar zijn
      expect(html).toContain('Leider');
      expect(html).toContain('Dummy');
    });

    it('opent de dummy op tafel zodra de openingsuitkomst is gedaan conform Law 41D', () => {
      // Slag heeft 1 kaart: de openingsuitkomst door West
      const slagNaUitkomst: { speler: string; kaart: Card }[] = [
        {
          speler: 'West',
          kaart: { kleur: Kleur.Klaveren, rang: Rang.Tien },
        },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={slagNaUitkomst}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Noord"
          onSpeelKaart={() => {}}
          leider="Zuid"
          dummy="Noord"
          alleHanden={testHanden}
          contract="3SA door Zuid"
        />
      );

      // Dummy is Noord, na openingsuitkomst moet dummy open liggen (Law 41D) met rustig label "Dummy" zonder "(Open tafel)"
      expect(html).toContain('Dummy');
      expect(html).not.toContain('Open tafel');
      expect(html).toContain('Aas van Schoppen');
    });

    it('markeert de actieve speler aan zet duidelijk in de UI', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Oost}
          aanDeBeurt="Oost"
          onSpeelKaart={() => {}}
          contract="4♠ door Noord"
        />
      );

      expect(html).toContain('Aan de beurt: <strong>Oost</strong>');
      const oostDot = html.match(/<span[^>]*data-testid="seat-beurt-indicator-oost"[^>]*>/)?.[0] ?? '';
      expect(oostDot).toContain('opacity-100');
    });
  });

  describe('2. Afhandeling Kaartkeuze & Wet van Kleur Bekennen (Law 44C)', () => {
    it('schakelt niet-gevraagde kaarten uit als de speler kan bekennen', () => {
      // Voorgespeeld: Harten Aas
      const huidigeSlag = [
        {
          speler: 'Noord',
          kaart: { kleur: Kleur.Harten, rang: Rang.Aas },
        },
      ];

      // Hand heeft zowel Harten als Schoppen
      const gemengdeHand: Card[] = [
        { kleur: Kleur.Harten, rang: Rang.Vrouw },
        { kleur: Kleur.Schoppen, rang: Rang.Heer },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={huidigeSlag}
          handSpeler={gemengdeHand}
          aanDeBeurt="Oost"
          onSpeelKaart={() => {}}
        />
      );

      // Harten Vrouw bekent kleur -> actief
      expect(isCardDisabled(html, 'Vrouw van Harten')).toBe(false);
      // Schoppen Heer verzaakt terwijl men harten heeft -> disabled conform Law 44C
      expect(isCardDisabled(html, 'Heer van Schoppen')).toBe(true);
    });

    it('koppelt de kaartkeuze aan de belofte van MensSpeler via ontvangKaart', async () => {
      const mensZuid = new MensSpeler('mens-zuid', 'Mens Zuid', 'south');
      const teSpelenKaart: Card = { kleur: Kleur.Ruiten, rang: Rang.Aas };

      // Engine vraagt mens om een speelkaart
      let gespeeldeKaart: Card | null = null;
      const kaartPromise = mensZuid
        .kiesSpeelKaart([], [teSpelenKaart])
        .then((k) => {
          gespeeldeKaart = k;
        });

      expect(mensZuid.isAanDeBeurt).toBe(true);
      expect(mensZuid.actieveLegaleKaarten).toHaveLength(1);

      // Simuleer gebruikersklik op de kaart
      mensZuid.ontvangKaart(teSpelenKaart);
      await kaartPromise;

      expect(gespeeldeKaart).toEqual(teSpelenKaart);
      expect(mensZuid.isAanDeBeurt).toBe(false);
    });

    it('weigert illegale kaartkeuzes bij ontvangKaart conform Law 44/45', () => {
      const mensZuid = new MensSpeler('mens-zuid', 'Mens Zuid', 'south');
      const legaleKaart: Card = { kleur: Kleur.Harten, rang: Rang.Aas };
      const illegaleKaart: Card = { kleur: Kleur.Schoppen, rang: Rang.Twee };

      mensZuid.kiesSpeelKaart([], [legaleKaart]);

      expect(() => {
        mensZuid.ontvangKaart(illegaleKaart);
      }).toThrow(/Geen legale kaart/);
    });
  });

  describe('3. Slag- en Kaartweergave in het centrum (Law 44E/F)', () => {
    it('toont alle gespeelde kaarten met spelersaanduiding in het centrum van de tafel', () => {
      const huidigeSlag: { speler: string; kaart: Card }[] = [
        { speler: 'West', kaart: { kleur: Kleur.Klaveren, rang: Rang.Heer } },
        { speler: 'Noord', kaart: { kleur: Kleur.Klaveren, rang: Rang.Aas } },
        { speler: 'Oost', kaart: { kleur: Kleur.Klaveren, rang: Rang.Twee } },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={huidigeSlag}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
        />
      );

      expect(html).toContain('data-testid="windroos-slag"');
      expect(html).toContain('West');
      expect(html).toContain('Noord');
      expect(html).toContain('Oost');
      expect(html).toContain('Heer van Klaveren');
      expect(html).toContain('Aas van Klaveren');
    });

    it('toont de slagwinnaar zodra 4 kaarten gespeeld zijn', () => {
      const voltooideSlag: { speler: string; kaart: Card }[] = [
        { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
        { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Vrouw } },
        { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Heer } },
        { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={voltooideSlag}
          handSpeler={[]}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
        />
      );

      expect(html).toContain('Zuid wint de slag');
      expect(html).toContain('hoogste voorgespeelde kleur');
    });
  });

  describe('4. Integratie GameTable en automatische Robot afspel-pipeline', () => {
    it('start de speelfase na een voltooid contract en koppelt acties aan MensSpeler', async () => {
      const contractBiedingen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ];

      const html = renderToStaticMarkup(
        <UiGameTable
          initialHanden={testHanden}
          initialBiedingen={contractBiedingen}
          gever="Noord"
          mensPositie="Zuid"
          initialBiedingBevestigd={true}
        />
      );

      // Contract 1♠ door Noord is voltooid -> weergave moet in de speelfase staan met gecombineerd tafelblok en windroos
      expect(html).toContain('data-testid="windroos-slag"');
      expect(html).toContain('1♠ N');
      expect(html).toContain('data-testid="speeltafel-contract-kort"');
      expect(html).toContain('data-testid="tegenstander-systeemkaart-trigger-west"');
    });
  });
});
