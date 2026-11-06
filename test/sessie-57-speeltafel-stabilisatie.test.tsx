import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';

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

const testDeal: Deal = {
  north: maakTestHand(Kleur.Schoppen),
  east: maakTestHand(Kleur.Harten),
  south: maakTestHand(Kleur.Ruiten),
  west: maakTestHand(Kleur.Klaveren),
};

const testHanden = {
  Noord: testDeal.north,
  Oost: testDeal.east,
  Zuid: testDeal.south,
  West: testDeal.west,
};

describe('Sessie 57 — Speeltafel Stabilisatie, Groene Kaarttafel & Ruis Verminderen', () => {
  describe('1. De Groene Kaarttafel (Traditioneel Viltgroen)', () => {
    it('gebruikt een rustige klassieke viltgroene achtergrond (#246637) in plaats van hard zwart', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          alleHanden={testHanden}
          contract="4♠ door Zuid"
        />
      );

      // Moet traditionele viltgroene achtergrondklasse bevatten (#246637)
      expect(html).toContain('bg-[#246637]');
      // Mag geen harde zwarte achtergrondklasse bg-slate-900 op de speeltafelarena hebben
      expect(html).not.toContain('bg-slate-900 border border-slate-800 shadow-xl overflow-hidden min-h-[460px]');
    });
  });

  describe('2. Vastzetten van de Zuid-hand & Permanente Windroos', () => {
    it('toont altijd de windroos-container (w-56 h-56), zelfs wanneer huidigeSlag leeg is (geen inzakken)', () => {
      const htmlLeeg = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="West"
          onSpeelKaart={() => {}}
          alleHanden={testHanden}
          contract="4♠ door Zuid"
        />
      );

      // Zelfs bij lege slag moet de windroos-slag aanwezig zijn om layout-shifts te voorkomen
      expect(htmlLeeg).toContain('data-testid="windroos-slag"');
    });

    it('bevat geen verspringende WBF Law 44C balk onder de hand van Zuid bij voorgespeelde kaarten', () => {
      // Slag met 1 kaart: voorgespeelde kleur is Klaveren
      const slagMetKaart = [
        { speler: 'West', kaart: { kleur: Kleur.Klaveren, rang: Rang.Heer } },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={slagMetKaart}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          alleHanden={testHanden}
          contract="4♠ door Zuid"
        />
      );

      // Mag geen verspringende extra tekststrook "WBF Law 44C: kleur bekennen verplicht" tonen onder Zuid
      expect(html).not.toContain('WBF Law 44C: kleur bekennen verplicht');
    });

    it('handhaaft een vaste centrale slaghoogte en toont winnaar binnen de centrale box zonder tussenliggende verspringing', () => {
      const vierKaartenSlag = [
        { speler: 'West', kaart: { kleur: Kleur.Schoppen, rang: Rang.Twee } },
        { speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
        { speler: 'Oost', kaart: { kleur: Kleur.Schoppen, rang: Rang.Vier } },
        { speler: 'Zuid', kaart: { kleur: Kleur.Schoppen, rang: Rang.Drie } },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={vierKaartenSlag}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Zuid"
          alleHanden={testHanden}
          onVolgendeSlag={() => {}}
        />
      );

      // Winnaar en knop zijn aanwezig
      expect(html).toContain('Noord wint de slag');
      expect(html).toContain('Volgende Slag');
      // Centrale slag-container heeft een vaste hoogtecontainer om de Zuid-hand rotsvast te houden
      expect(html).toContain('data-testid="centrale-slag-box"');
    });
  });

  describe('3. Opschonen van Ruis & WBF Meldingen', () => {
    it('verwijdert overtollige WBF pop-up labels en redundante tekstregels bij de spelersposities', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Noord"
          onSpeelKaart={() => {}}
          contract="4♠ door Zuid"
          leider="Zuid"
          dummy="Noord"
          alleHanden={testHanden}
        />
      );

      // Geen storende WBF Law 45A pop-up labels
      expect(html).not.toContain('WBF Law 45A');
      // Geen dubbele prompts zoals "Speel vanuit Noord (klik op een kaart van Noord hierboven)"
      expect(html).not.toContain('klik op een kaart van Noord hierboven');
      // Geen dubbele titel "Hand van Zuid (Dummy)" of "Hand van Zuid (Jouw hand)" boven de kaarten
      expect(html).not.toContain('Hand van Zuid (Dummy)');
      expect(html).not.toContain('Hand van Zuid (Jouw hand)');
    });
  });
});
