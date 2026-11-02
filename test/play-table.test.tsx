import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Card } from '../src/types/cards';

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

describe('Sessie 30 — De Interactieve Speeltafel (Play Table & Slagenspel)', () => {
  const dummyOnSpeelKaart = () => {};

  describe('Randgeval 1 — Kleur bekennen validatie (WBF Law 44C & 44D)', () => {
    it('schakelt niet-gevraagde kleuren uit als de speler wel kleur kan bekennen', () => {
      // Voorgespeelde kaart in huidige slag is Schoppen (♠)
      const huidigeSlag: { speler: string; kaart: Card }[] = [
        {
          speler: 'Noord',
          kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas },
        },
      ];

      // Hand van speler bevat Schoppen Heer én Harten Vrouw
      const handSpeler: Card[] = [
        { kleur: Kleur.Schoppen, rang: Rang.Heer },
        { kleur: Kleur.Harten, rang: Rang.Vrouw },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={huidigeSlag}
          handSpeler={handSpeler}
          aanDeBeurt="Oost"
          onSpeelKaart={dummyOnSpeelKaart}
        />
      );

      // Schoppen Heer is legaal (bekennen) -> niet disabled
      expect(isCardDisabled(html, 'Heer van Schoppen')).toBe(false);

      // Harten Vrouw is NIET legaal (moet kleur bekennen) -> wel disabled
      expect(isCardDisabled(html, 'Vrouw van Harten')).toBe(true);
    });

    it('staat elke kaart toe wanneer de speler niet kan bekennen (renonce)', () => {
      // Voorgespeeld: Schoppen (♠)
      const huidigeSlag: { speler: string; kaart: Card }[] = [
        {
          speler: 'Noord',
          kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas },
        },
      ];

      // Hand bevat géén Schoppen (alleen Harten en Klaveren)
      const handSpeler: Card[] = [
        { kleur: Kleur.Harten, rang: Rang.Heer },
        { kleur: Kleur.Klaveren, rang: Rang.Tien },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={huidigeSlag}
          handSpeler={handSpeler}
          aanDeBeurt="Oost"
          onSpeelKaart={dummyOnSpeelKaart}
        />
      );

      // Beide kaarten zijn nu legaal conform Law 44D
      expect(isCardDisabled(html, 'Heer van Harten')).toBe(false);
      expect(isCardDisabled(html, 'Tien van Klaveren')).toBe(false);
    });
  });

  describe('Randgeval 2 — Slag voltooien (4 kaarten gespeeld)', () => {
    it('bepaalt de winnaar van de slag via de pure engine en toont de uitslag', () => {
      // Slag met 4 kaarten: Noord leidt met ♠10, Oost ♠V, Zuid ♠A, West ♠7 (geen troef)
      const voltooideSlag: { speler: string; kaart: Card }[] = [
        { speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Tien } },
        { speler: 'Oost', kaart: { kleur: Kleur.Schoppen, rang: Rang.Vrouw } },
        { speler: 'Zuid', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
        { speler: 'West', kaart: { kleur: Kleur.Schoppen, rang: Rang.Zeven } },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={voltooideSlag}
          handSpeler={[]}
          aanDeBeurt="Zuid"
          onSpeelKaart={dummyOnSpeelKaart}
          slagenStand={{ nz: 1, ow: 0 }}
        />
      );

      // Zuid heeft de hoogste kaart in de voorgespeelde kleur (Aas van Schoppen)
      expect(html).toContain('Zuid wint de slag');
      expect(html).toContain('NZ: 1');
      expect(html).toContain('OW: 0');
    });

    it('honoreert troefkaart als hoogste kaart conform Law 44E', () => {
      // Voorgespeeld: Harten (♥), maar Zuid troeft in met Schoppen (♠)
      const voltooideSlag: { speler: string; kaart: Card }[] = [
        { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
        { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Heer } },
        { speler: 'Zuid', kaart: { kleur: Kleur.Schoppen, rang: Rang.Twee } }, // Troef ♠2
        { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Vrouw } },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={voltooideSlag}
          handSpeler={[]}
          aanDeBeurt="Zuid"
          troef={Kleur.Schoppen}
          onSpeelKaart={dummyOnSpeelKaart}
        />
      );

      // Zuid wint met troef (introeven)
      expect(html).toContain('Zuid wint de slag');
      expect(html).toContain('introeven');
    });
  });

  describe('Randgeval 3 — Asset & Jargon check (Punt 2 & 3)', () => {
    it('toont alle vier de windrichtingen, kaartsymbolen en contractinfo', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[
            { kleur: Kleur.Schoppen, rang: Rang.Aas },
            { kleur: Kleur.Harten, rang: Rang.Heer },
            { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
            { kleur: Kleur.Klaveren, rang: Rang.Boer },
          ]}
          aanDeBeurt="Zuid"
          contract="4♠ door Zuid"
          onSpeelKaart={dummyOnSpeelKaart}
        />
      );

      // Controleer windrichtingen
      expect(html).toContain('Noord');
      expect(html).toContain('Oost');
      expect(html).toContain('Zuid');
      expect(html).toContain('West');

      // Controleer symbolen en termen
      expect(html).toContain('♠');
      expect(html).toContain('♥');
      expect(html).toContain('♦');
      expect(html).toContain('♣');
      expect(html).toContain('4♠ door Zuid');
    });
  });

  describe('Sessie 31 — Fix Dubbele Kaarten & State Sync in PlayTable', () => {
    it('filtert kaarten in de actieve slag automatisch weg uit alleHanden van de spelers', () => {
      // Noord heeft ♠A gespeeld in de actieve slag
      const huidigeSlag: { speler: string; kaart: Card }[] = [
        {
          speler: 'Noord',
          kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas },
        },
      ];

      // alleHanden bevat voor Noord nog ♠A en ♠H
      const alleHanden = {
        Noord: [
          { kleur: Kleur.Schoppen, rang: Rang.Aas },
          { kleur: Kleur.Schoppen, rang: Rang.Heer },
        ],
        Oost: [{ kleur: Kleur.Harten, rang: Rang.Vrouw }],
        Zuid: [{ kleur: Kleur.Ruiten, rang: Rang.Boer }],
        West: [{ kleur: Kleur.Klaveren, rang: Rang.Tien }],
      };

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={huidigeSlag}
          handSpeler={[]}
          aanDeBeurt="Oost"
          alleHanden={alleHanden}
          onSpeelKaart={dummyOnSpeelKaart}
        />
      );

      // Aas van Schoppen mag exact één keer in de hele HTML voorkomen (in de slag, niet in Noord's hand)
      const aasMatches = html.match(/aria-label="Aas van Schoppen"/g);
      expect(aasMatches?.length).toBe(1);

      // Heer van Schoppen zit wél nog in de hand van Noord
      const heerMatches = html.match(/aria-label="Heer van Schoppen"/g);
      expect(heerMatches?.length).toBe(1);
    });

    it('filtert kaarten in de actieve slag automatisch weg uit handSpeler', () => {
      // Zuid heeft ♠A gespeeld in de actieve slag
      const huidigeSlag: { speler: string; kaart: Card }[] = [
        {
          speler: 'Zuid',
          kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas },
        },
      ];

      // handSpeler bevat nog ♠A en ♠H
      const handSpeler: Card[] = [
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        { kleur: Kleur.Schoppen, rang: Rang.Heer },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={huidigeSlag}
          handSpeler={handSpeler}
          aanDeBeurt="West"
          onSpeelKaart={dummyOnSpeelKaart}
        />
      );

      // Aas van Schoppen mag slechts 1x voorkomen (in de actieve slag, niet dubbel in Zuid's hand)
      const aasMatches = html.match(/aria-label="Aas van Schoppen"/g);
      expect(aasMatches?.length).toBe(1);

      // Heer van Schoppen is niet gespeeld en is zichtbaar
      const heerMatches = html.match(/aria-label="Heer van Schoppen"/g);
      expect(heerMatches?.length).toBe(1);
    });

    it('handhaaft de Uniekheidsinvariante: geen enkele kaart komt meer dan 1x voor over de hele tafel', () => {
      // Slag bevat 2 kaarten
      const huidigeSlag: { speler: string; kaart: Card }[] = [
        { speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
        { speler: 'Oost', kaart: { kleur: Kleur.Schoppen, rang: Rang.Heer } },
      ];

      // Spelerhanden bevatten per abuis dezelfde kaarten plus extra kaarten
      const alleHanden = {
        Noord: [
          { kleur: Kleur.Schoppen, rang: Rang.Aas },
          { kleur: Kleur.Harten, rang: Rang.Twee },
        ],
        Oost: [
          { kleur: Kleur.Schoppen, rang: Rang.Heer },
          { kleur: Kleur.Ruiten, rang: Rang.Drie },
        ],
        Zuid: [{ kleur: Kleur.Klaveren, rang: Rang.Vier }],
        West: [{ kleur: Kleur.Schoppen, rang: Rang.Twee }],
      };

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={huidigeSlag}
          handSpeler={alleHanden.Zuid}
          aanDeBeurt="Zuid"
          alleHanden={alleHanden}
          onSpeelKaart={dummyOnSpeelKaart}
        />
      );

      const alleLabels = [
        'Aas van Schoppen',
        'Heer van Schoppen',
        'Twee van Harten',
        'Drie van Ruiten',
        'Vier van Klaveren',
        'Twee van Schoppen',
      ];

      for (const label of alleLabels) {
        const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const matches = html.match(new RegExp(`aria-label="${escaped}"`, 'g'));
        expect(matches?.length).toBe(1);
      }
    });
  });
});
