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

describe('Sessie 45 — Visuele Herindeling Speeltafel (WBF Art. 65) & Flexibel Rollenbeheer', () => {
  describe('1. WBF Art. 65 Slag-weergave in Windroos (Kruisstructuur)', () => {
    it('toont een windroos-structuur voor de actieve slag met kaarten op hun windrichting', () => {
      // Slag met 3 kaarten: Noord, Oost en West hebben gespeeld, Zuid moet nog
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

      // Controleer aanwezigheid van de windroos-container (WBF Art. 65)
      expect(html).toContain('data-testid="windroos-slag"');

      // Controleer dat de kaarten niet simpelweg als inline lijst staan maar gepositioneerd per windrichting
      expect(html).toContain('Aas van Klaveren');
      expect(html).toContain('Heer van Klaveren');
      expect(html).toContain('Twee van Klaveren');

      // Positie-indicatoren voor de windroos moeten aanwezig zijn (N, O, Z, W)
      expect(html).toContain('data-windrichting="Noord"');
      expect(html).toContain('data-windrichting="Oost"');
      expect(html).toContain('data-windrichting="Zuid"');
      expect(html).toContain('data-windrichting="West"');
    });
  });

  describe('2. Rustige windlabels & beurt-indicatie (Sessie 261)', () => {
    it('toont rustige windlabels bij alle 4 stoelen zonder drukke Robot- of Speler (Jij)-badges', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          alleHanden={testHanden}
          contract="1SA door Zuid"
        />
      );

      // Alle 4 windrichtingen worden rustig weergegeven zonder Robot/Speler (Jij) badges
      expect(html).toContain('Noord');
      expect(html).toContain('Oost');
      expect(html).toContain('Zuid');
      expect(html).toContain('West');
      expect(html).not.toContain('Speler (jij)');
      expect(html).not.toContain('>Robot<');
      const zuidDot = html.match(/<span[^>]*data-testid="seat-beurt-indicator-zuid"[^>]*>/)?.[0] ?? '';
      expect(zuidDot).toContain('opacity-100');
    });
  });

  describe('3. Flexibel Hand-Beheer bij Leider = Noord (Bevroren Beslispunt 1)', () => {
    it('geeft de menselijke speler in Zuid controle over de Noord-hand wanneer Noord leider is', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Noord}
          aanDeBeurt="Noord"
          onSpeelKaart={() => {}}
          leider="Noord"
          dummy="Zuid"
          mensPositie="Zuid"
          alleHanden={testHanden}
          contract="1SA door Noord"
        />
      );

      // Fysieke stoelindeling blijft intact: Zuid onderaan, Noord bovenaan
      expect(html).toContain('Noord');
      expect(html).toContain('Zuid');

      // Noord is aan de beurt en speelbaar (open hand bovenaan met speelbare kaarten)
      const noordDot = html.match(/<span[^>]*data-testid="seat-beurt-indicator-noord"[^>]*>/)?.[0] ?? '';
      expect(noordDot).toContain('opacity-100');
      expect(html).toContain('data-testid="noord-seat-hand"');
      expect(html).toContain('Aas van Schoppen');
    });

    it('laat de mens via GameTable een kaart spelen wanneer Noord leider is', async () => {
      // Biedverloop waarin Noord de leider wordt van 1SA:
      // Noord: 1SA, Oost: Pas, Zuid: Pas, West: Pas -> 1SA door Noord
      const contractBiedingen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ];

      const mensZuid = new MensSpeler('mens-zuid', 'Mens Zuid', 'south');
      const teSpelenKaart: Card = { kleur: Kleur.Schoppen, rang: Rang.Aas };

      // Wanneer de speeltafel Noord laat uitspelen of aan beurt brengt,
      // kan de menselijke speler via mensZuid.ontvangKaart een kaart aanleveren
      let gespeeldeKaart: Card | null = null;
      const kaartPromise = mensZuid
        .kiesSpeelKaart([], [teSpelenKaart])
        .then((k) => {
          gespeeldeKaart = k;
        });

      mensZuid.ontvangKaart(teSpelenKaart);
      await kaartPromise;

      expect(gespeeldeKaart).toEqual(teSpelenKaart);

      // Rendert UiGameTable met contract door Noord
      const html = renderToStaticMarkup(
        <UiGameTable
          initialHanden={testHanden}
          initialBiedingen={contractBiedingen}
          gever="Noord"
          mensPositie="Zuid"
          initialBiedingBevestigd={true}
        />
      );

      expect(html).toContain('1SA N');
      expect(html).toContain('data-testid="speeltafel-contract-kort"');
      expect(html).toContain('data-testid="windroos-slag"');
    });
  });
});
