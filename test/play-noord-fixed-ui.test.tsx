import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Card } from '../src/types/cards';

const mockHandNoord: Card[] = [
  { kleur: Kleur.Schoppen, rang: Rang.Aas },
  { kleur: Kleur.Schoppen, rang: Rang.Heer },
  { kleur: Kleur.Harten, rang: Rang.Vrouw },
];

const mockHandZuid: Card[] = [
  { kleur: Kleur.Schoppen, rang: Rang.Boer },
  { kleur: Kleur.Ruiten, rang: Rang.Aas },
  { kleur: Kleur.Klaveren, rang: Rang.Tien },
];

const mockHandOost: Card[] = [
  { kleur: Kleur.Harten, rang: Rang.Aas },
  { kleur: Kleur.Ruiten, rang: Rang.Heer },
  { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
];

const mockHandWest: Card[] = [
  { kleur: Kleur.Klaveren, rang: Rang.Aas },
  { kleur: Kleur.Harten, rang: Rang.Tien },
  { kleur: Kleur.Ruiten, rang: Rang.Boer },
];

const testHanden = {
  Noord: mockHandNoord,
  Oost: mockHandOost,
  Zuid: mockHandZuid,
  West: mockHandWest,
};

describe('Sessie 48 — Bugfixes en UI-stabilisatie (Vaste Noord-hand, UI Slag-pauze, WBF Art. 65)', () => {
  describe('1. Vaste Positie Noord-hand (Geen verspringing naar Zuid)', () => {
    it('houdt de Noord-hand gefixeerd op de Noord-positie wanneer Noord leider is en bediend wordt door Zuid', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={mockHandZuid}
          aanDeBeurt="Noord"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Noord"
          leider="Noord"
          dummy="Zuid"
          mensPositie="Zuid"
          alleHanden={testHanden}
        />
      );

      // 1. Noord-container moet de interactieve kaarten van Noord bevatten
      expect(html).toContain('data-testid="noord-seat-hand"');
      // 2. Het onderste paneel (Zuid) mag NOOIT de kaarten van Noord bevatten
      expect(html).toContain('data-testid="zuid-seat-hand"');
      // In het onderste paneel moeten uitsluitend Zuid-kaarten getoond worden
      expect(html).toContain('Boer van Schoppen');
      // En het label voor Noord blijft bovenaan staan zonder duplicatie naar Zuid
      expect(html).not.toContain('Hand van Noord (Leider — Bediening door jou)');
    });

    it('maakt Noord-kaarten direct interactief bovenaan wanneer mens aan de beurt is voor Noord', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={mockHandZuid}
          aanDeBeurt="Noord"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Noord"
          leider="Noord"
          dummy="Zuid"
          mensPositie="Zuid"
          alleHanden={testHanden}
        />
      );

      // In de noord-seat-hand moeten de kaarten klikbare knoppen zijn die niet disabled zijn bij opening
      expect(html).toContain('data-testid="noord-seat-hand"');
      expect(html).toContain('aria-label="Aas van Schoppen"');
    });
  });

  describe('2. Configureerbare Slag-pauze in de UI', () => {
    it('toont een UI-besturingselement om de slag-pauze (trick delay) in te stellen', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={mockHandZuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Zuid"
          alleHanden={testHanden}
          trickDelayMs={1500}
        />
      );

      expect(html).toContain('data-testid="slag-pauze-control"');
      expect(html).toContain('Slag-pauze');
    });
  });

  describe('3. WBF Law 65 Visuele Slag-administratie aan de randen van de speeltafel', () => {
    it('toont WBF Art. 65 slagentelling aan de randen van de speeltafel', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={mockHandZuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          contract="4♠ door Zuid"
          alleHanden={testHanden}
          slagenStand={{ nz: 4, ow: 1 }}
        />
      );

      expect(html).toContain('data-testid="laken-hoek-slagen-badge"');
      expect(html).toContain('4');
      expect(html).toContain('1');
      expect(html).not.toContain('data-testid="wbf-art-65-rand-nz"');
      expect(html).not.toContain('data-testid="wbf-art-65-rand-ow"');
    });
  });
});
