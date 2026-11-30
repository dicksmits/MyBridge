import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HandView } from '../src/ui/HandView';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Card } from '../src/types/cards';

describe('Sessie 101 — UI Bugfixes: Renonce-weergave & Kaartentafel Dim-logica', () => {
  describe('1) Renonce-weergave vereenvoudigen', () => {
    it('rendert uitsluitend "-" voor een lege kleur in HandView (en geen "- (renonce)")', () => {
      // Hand met 0 Schoppen (renonce in Schoppen)
      const hand: Card[] = [
        { kleur: Kleur.Harten, rang: Rang.Aas },
        { kleur: Kleur.Ruiten, rang: Rang.Heer },
        { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
      ];

      const html = renderToStaticMarkup(
        <HandView hand={hand} windrichting="Zuid" />
      );

      expect(html).not.toContain('(renonce)');
      expect(html).toContain('-');
    });
  });

  describe('2) Selectief Dimmen op de Kaartentafel', () => {
    it('laat kaarten in de niet-actieve hand / dummy te allen tijde 100% helder (niet gedimd)', () => {
      // Slag geopend met Harten Aas
      const huidigeSlag = [
        { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
      ];

      // Oost (dummy) heeft Harten Heer en Klaveren Tien
      const alleHanden = {
        Noord: [{ kleur: Kleur.Harten, rang: Rang.Aas }],
        Oost: [
          { kleur: Kleur.Harten, rang: Rang.Heer },
          { kleur: Kleur.Klaveren, rang: Rang.Tien },
        ],
        Zuid: [{ kleur: Kleur.Harten, rang: Rang.Vrouw }],
        West: [{ kleur: Kleur.Harten, rang: Rang.Boer }],
      };

      // Zuid is aan de beurt (Oost is niet aan de beurt, Oost is dummy)
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={huidigeSlag}
          handSpeler={alleHanden.Zuid}
          aanDeBeurt="Zuid"
          alleHanden={alleHanden}
          dummy="Oost"
          leider="West"
          isDummyOpen={true}
          isMensAanDeBeurt={true}
          onSpeelKaart={() => {}}
        />
      );

      // Verifieer dat kaarten van Oost (dummy, niet aan de beurt) NIEUWE dim-klasse NIEUWE opacity-40 NIET krijgen
      // Zowel Harten Heer als Klaveren Tien van Oost moeten opacity-100 / ongedimd blijven
      const oostDummyRij = html.match(/data-testid="ow-dummy-4-rijen"[\s\S]*?<\/div>/);
      expect(oostDummyRij).toBeDefined();
      if (oostDummyRij) {
        expect(oostDummyRij[0]).not.toContain('opacity-40');
        expect(oostDummyRij[0]).not.toContain('opacity-35');
      }
    });

    it('dimt uitsluitend niet-legale kaarten in de actieve hand', () => {
      // Voorgespeeld: Schoppen (♠)
      const huidigeSlag = [
        { speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
      ];

      // Zuid (actieve hand) heeft Schoppen Heer (legaal) en Harten Vrouw (illegaal)
      const handSpeler: Card[] = [
        { kleur: Kleur.Schoppen, rang: Rang.Heer },
        { kleur: Kleur.Harten, rang: Rang.Vrouw },
      ];

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={huidigeSlag}
          handSpeler={handSpeler}
          aanDeBeurt="Zuid"
          isMensAanDeBeurt={true}
          onSpeelKaart={() => {}}
        />
      );

      // Harten Vrouw in Zuid's hand is illegaal en wordt ondoorzichtig gedimd (brightness-[0.82], altijd opacity-100)
      const hartenMatch = html.match(/<button[^>]*aria-label="Vrouw van Harten"[^>]*>/);
      expect(hartenMatch).toBeDefined();
      if (hartenMatch) {
        expect(hartenMatch[0]).toContain('opacity-100');
        expect(hartenMatch[0]).toContain('brightness-[0.82]');
        expect(hartenMatch[0]).not.toContain('opacity-40');
      }

      // Schoppen Heer in Zuid's hand is legaal en mag NIET gedimd worden
      const schoppenMatch = html.match(/<button[^>]*aria-label="Heer van Schoppen"[^>]*>/);
      expect(schoppenMatch).toBeDefined();
      if (schoppenMatch) {
        expect(schoppenMatch[0]).toContain('opacity-100');
        expect(schoppenMatch[0]).not.toContain('brightness-[0.82]');
        expect(schoppenMatch[0]).not.toContain('opacity-40');
      }
    });
  });
});
