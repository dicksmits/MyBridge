import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { BodType, Kleur, type Bieding } from '../src/types/bidding';

function isButtonDisabled(html: string, label: string): boolean {
  const regex = new RegExp(`<button([^>]*)>${label}</button>`);
  const match = html.match(regex);
  if (!match) {
    throw new Error(`Knop met label "${label}" niet gevonden in HTML`);
  }
  return match[1].includes('disabled=""');
}

describe('Sessie 29 — Interactieve Biedbox (Bidding Box & Veiling-UI)', () => {
  const dummyOnDoeBod = () => {};

  describe('Randgeval 1 — Biedbox in beginstand', () => {
    it('toont alle niveaus (1 t/m 7) en alle kleuren (♣, ♦, ♥, ♠, SA) als ingeschakeld bij lege veiling', () => {
      const html = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Noord"
          onDoeBod={dummyOnDoeBod}
        />
      );

      // Controleer aanwezigheid van kaartsymbolen
      expect(html).toContain('♣');
      expect(html).toContain('♦');
      expect(html).toContain('♥');
      expect(html).toContain('♠');
      expect(html).toContain('SA');

      // Pass moet beschikbaar zijn
      expect(html).toContain('Pas');
      expect(isButtonDisabled(html, 'Pas')).toBe(false);

      // 1♣ t/m 7SA moeten beschikbaar zijn (niet disabled)
      expect(isButtonDisabled(html, '1♣')).toBe(false);
      expect(isButtonDisabled(html, '1SA')).toBe(false);
      expect(isButtonDisabled(html, '7SA')).toBe(false);

      // Double (X) en Redouble (XX) mogen in beginstand NIET legaal zijn (dus disabled)
      expect(isButtonDisabled(html, 'X')).toBe(true);
      expect(isButtonDisabled(html, 'XX')).toBe(true);
    });
  });

  describe('Randgeval 2 — Na een bod van tegenstander (bijv. 1♠)', () => {
    it('schakelt biedingen van 1♣ t/m 1♠ uit en houdt 1SA en 2♣ en hoger ingeschakeld', () => {
      // Tegenstander heeft 1♠ geboden
      const historie: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: Kleur.Schoppen },
      ];

      const html = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={historie}
          aanDeBeurt="Oost"
          onDoeBod={dummyOnDoeBod}
        />
      );

      // 1♣, 1♦, 1♥, 1♠ moeten uitgeschakeld (disabled) zijn
      expect(isButtonDisabled(html, '1♣')).toBe(true);
      expect(isButtonDisabled(html, '1♦')).toBe(true);
      expect(isButtonDisabled(html, '1♥')).toBe(true);
      expect(isButtonDisabled(html, '1♠')).toBe(true);

      // 1SA (hoger dan 1♠ volgens Law 18E) en 2♣ moeten NIET disabled zijn
      expect(isButtonDisabled(html, '1SA')).toBe(false);
      expect(isButtonDisabled(html, '2♣')).toBe(false);
      expect(isButtonDisabled(html, '7SA')).toBe(false);

      // Double (X) is nu legaal (tegenstander heeft geboden) -> niet disabled
      expect(isButtonDisabled(html, 'X')).toBe(false);

      // Redouble (XX) is nog niet legaal (er is nog niet gedoubleerd) -> wel disabled
      expect(isButtonDisabled(html, 'XX')).toBe(true);
    });

    it('schakelt Redouble in nadat een tegenstander heeft gedoubleerd', () => {
      // 1♠ door Noord, Double door Oost, nu is Zuid aan de beurt
      const historie: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: Kleur.Schoppen },
        { type: BodType.Double },
      ];

      const html = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={historie}
          aanDeBeurt="Zuid"
          onDoeBod={dummyOnDoeBod}
        />
      );

      // Double (X) is niet opnieuw mogelijk
      expect(isButtonDisabled(html, 'X')).toBe(true);

      // Redouble (XX) is nu legaal (partner van 1♠ mag tegenstanders double redoubleren)
      expect(isButtonDisabled(html, 'XX')).toBe(false);
    });
  });

  describe('Randgeval 3 — Symbolen en Veilinghistorie (Punt 3)', () => {
    it('toont veilingkolommen voor Noord, Oost, Zuid, West en toont de gedane biedingen', () => {
      const historie: Bieding[] = [
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: Kleur.Harten },
        { type: BodType.Double },
      ];

      const html = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={historie}
          aanDeBeurt="West"
          onDoeBod={dummyOnDoeBod}
        />
      );

      // Kolomkoppen van veiling
      expect(html).toContain('Noord');
      expect(html).toContain('Oost');
      expect(html).toContain('Zuid');
      expect(html).toContain('West');

      // Veilingverloop moet de getoonde biedingen bevatten
      expect(html).toContain('Pas');
      expect(html).toContain('1♥');
      expect(html).toContain('X');
    });
  });
});
