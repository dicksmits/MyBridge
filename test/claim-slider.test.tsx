import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ClaimModal, berekenResterendeSlagen } from '../src/ui/components/ClaimModal';

describe('Sessie 97 — Dynamische Claim-Slider & Restrictie aan de Kaartentafel', () => {
  describe('1. berekenResterendeSlagen (Pure Engine/State berekening)', () => {
    it('geeft 13 resterende slagen bij de start van het spel (0 gespeeld)', () => {
      expect(berekenResterendeSlagen(0)).toBe(13);
      expect(berekenResterendeSlagen({ nz: 0, ow: 0 })).toBe(13);
    });

    it('geeft 4 resterende slagen na 9 gespeelde slagen (bijv. 5 NZ en 4 OW)', () => {
      expect(berekenResterendeSlagen(9)).toBe(4);
      expect(berekenResterendeSlagen({ nz: 5, ow: 4 })).toBe(4);
    });

    it('geeft 1 resterende slag na 12 gespeelde slagen', () => {
      expect(berekenResterendeSlagen(12)).toBe(1);
      expect(berekenResterendeSlagen({ nz: 7, ow: 5 })).toBe(1);
    });

    it('geeft 0 resterende slagen wanneer alle 13 slagen gespeeld zijn', () => {
      expect(berekenResterendeSlagen(13)).toBe(0);
      expect(berekenResterendeSlagen({ nz: 7, ow: 6 })).toBe(0);
    });

    it('begrenst waarden buiten het bereik [0, 13] veilig', () => {
      expect(berekenResterendeSlagen(-2)).toBe(13);
      expect(berekenResterendeSlagen(15)).toBe(0);
    });
  });

  describe('2. ClaimModal Component — Dynamische Slider & Kaartentafel Restrictie', () => {
    const dummyOnSubmit = () => {};
    const dummyOnClose = () => {};

    it('rendert niets wanneer isOpen false is', () => {
      const html = renderToStaticMarkup(
        <ClaimModal
          isOpen={false}
          onClose={dummyOnClose}
          resterendeSlagenAantal={4}
          onSubmitClaim={dummyOnSubmit}
        />
      );
      expect(html).toBe('');
    });

    it('stelt de slider-limieten en teksten dynamisch in op 4 resterende slagen (na 9 gespeelde slagen)', () => {
      const html = renderToStaticMarkup(
        <ClaimModal
          isOpen={true}
          onClose={dummyOnClose}
          resterendeSlagenAantal={4}
          onSubmitClaim={dummyOnSubmit}
          claimendeSpelerNaam="Zuid (Jij)"
        />
      );

      // Verifieer slider range: min=0 en max=4 (niet langer hardcoded 13)
      expect(html).toContain('min="0"');
      expect(html).toContain('max="4"');
      expect(html).toContain('data-testid="claim-slider"');

      // Verifieer dynamische UI-tekst (Sessie 230 spreektaal zonder jargon)
      expect(html).toContain('Hoeveel van de resterende 4 slagen claim je?');
      expect(html).toContain('4 van de 4');
      expect(html).toContain('4 (Alles)');
      expect(html).toContain('0 (Afstaan)');

      // Verifieer duidelijke contexttermen (Sessie 267: zonder losse gele Speeltafel-badge)
      expect(html).not.toContain('Speeltafel');
      expect(html).toContain('Slagen claimen');
      expect(html).toContain('Automatische controle');
      expect(html).toContain('resterende slagen');

      // Verifieer symbolen: ♠, ♥, ♦, ♣, SA
      expect(html).toContain('♠');
      expect(html).toContain('♥');
      expect(html).toContain('♦');
      expect(html).toContain('♣');
      expect(html).toContain('SA');
    });

    it('stelt slider in op max 13 bij het begin van het spel', () => {
      const html = renderToStaticMarkup(
        <ClaimModal
          isOpen={true}
          onClose={dummyOnClose}
          resterendeSlagenAantal={13}
          onSubmitClaim={dummyOnSubmit}
        />
      );

      expect(html).toContain('max="13"');
      expect(html).toContain('Hoeveel van de resterende 13 slagen claim je?');
      expect(html).toContain('13 van de 13');
      expect(html).toContain('13 (Alles)');
    });

    it('stelt slider in op max 1 bij slag 13 (nog 1 slag te gaan)', () => {
      const html = renderToStaticMarkup(
        <ClaimModal
          isOpen={true}
          onClose={dummyOnClose}
          resterendeSlagenAantal={1}
          onSubmitClaim={dummyOnSubmit}
        />
      );

      expect(html).toContain('max="1"');
      expect(html).toContain('Hoeveel van de resterende 1 slagen claim je?');
      expect(html).toContain('1 van de 1');
      expect(html).toContain('1 (Alles)');
    });
  });
});
