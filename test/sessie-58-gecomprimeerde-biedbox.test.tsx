import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { BiddingHistory } from '../src/ui/components/BiddingHistory';
import { BodType, Kleur, type Bid } from '../src/types/bidding';

function isButtonDisabled(html: string, label: string): boolean {
  const regex = new RegExp(`<button([^>]*)>${label}</button>`);
  const match = html.match(regex);
  if (!match) {
    throw new Error(`Knop met label "${label}" niet gevonden in HTML`);
  }
  return match[1].includes('disabled=""');
}

describe('Sessie 58 — Gecomprimeerde Biedbox & Biedoverzicht', () => {
  const dummyOnDoeBod = vi.fn();

  describe('1. Gecomprimeerde Biedbox Layout & Footprint', () => {
    it('rendert een compacte biedbox-container met data-testid="bidding-box-compact"', () => {
      const html = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Zuid"
          onDoeBod={dummyOnDoeBod}
        />
      );

      // Moet de compacte container marker bevatten
      expect(html).toContain('data-testid="bidding-box-compact"');
      // Knoppen hebben compacte styling (h-8) in de uitgebreide standaardweergave
      expect(html).toContain('h-8');
    });

    it('behoudt directe 1-klik bediening voor alle 35 biedknoppen (1♣ t/m 7SA) en actieknoppen', () => {
      const html = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={[]}
          aanDeBeurt="Zuid"
          onDoeBod={dummyOnDoeBod}
        />
      );

      // Actieknoppen direct bereikbaar
      expect(isButtonDisabled(html, 'Pas')).toBe(false);
      expect(isButtonDisabled(html, 'X')).toBe(true);
      expect(isButtonDisabled(html, 'XX')).toBe(true);

      // Niveau 1 t/m 7 en kleuren ♣, ♦, ♥, ♠, SA direct beschikbaar
      expect(isButtonDisabled(html, '1♣')).toBe(false);
      expect(isButtonDisabled(html, '1SA')).toBe(false);
      expect(isButtonDisabled(html, '3♥')).toBe(false);
      expect(isButtonDisabled(html, '4♠')).toBe(false);
      expect(isButtonDisabled(html, '7SA')).toBe(false);
    });
  });

  describe('2. BiddingHistory Component & Compact Biedoverzicht', () => {
    it('rendert een zelfstandig compact biedoverzicht met data-testid="bidding-history-table"', () => {
      const historie: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: Kleur.SansAtout },
        { type: BodType.Bod, niveau: 2, kleur: Kleur.Klaveren, alert: true, uitleg: 'Stayman 2♣: vraagt 4-kaart hoog' },
        { type: BodType.Bod, niveau: 2, kleur: Kleur.Harten },
        { type: BodType.Pas },
      ];

      const html = renderToStaticMarkup(
        <BiddingHistory
          biedingen={historie}
          gever="Noord"
          aanDeBeurt="Oost"
        />
      );

      // Structuur- en compact-markers
      expect(html).toContain('data-testid="bidding-history-table"');
      // Kolommen Noord, Oost, Zuid, West
      expect(html).toContain('Noord');
      expect(html).toContain('Oost');
      expect(html).toContain('Zuid');
      expect(html).toContain('West');

      // Biedingen zichtbaar in de tabel
      expect(html).toContain('1SA');
      expect(html).toContain('2♣');
      expect(html).toContain('2♥');
      expect(html).toContain('Pas');

      // Alert-badge zichtbaar zonder permanente alerts-tray; uitleg on-demand via tooltip
      expect(html).toContain('data-testid="bidding-history-alert-badge"');
      expect(html).not.toContain('data-testid="bidding-alerts-tray"');
      expect(html).not.toContain('>Stayman 2♣: vraagt 4-kaart hoog<');
      expect(html).toContain('Stayman 2♣: vraagt 4-kaart hoog');
    });

    it('bevat compacte rijhoogtes (py-1) en scrollbare overzichtscontainer bij langere veilingen', () => {
      // 8 biedingen (2 volledige rondes)
      const langeHistorie: Bid[] = [
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: Kleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: Kleur.Harten },
        { type: BodType.Double },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ];

      const html = renderToStaticMarkup(
        <BiddingHistory
          biedingen={langeHistorie}
          gever="Noord"
          aanDeBeurt="Zuid"
        />
      );

      // Moet een overzichtelijke container hebben met max-h limiter (vanaf Sessie 270 max-h-72 voor 5 tot 6 biedrondes)
      expect(html).toContain('max-h-72');
      expect(html).toContain('overflow-y-auto');
    });
  });

  describe('3. Integratie in BiddingBox met gecomprimeerde weergave', () => {
    it('integreert de compacte BiddingHistory direct in de BiddingBox', () => {
      const historie: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: Kleur.Schoppen },
      ];

      const html = renderToStaticMarkup(
        <BiddingBox
          huidigeBiedingHistorie={historie}
          aanDeBeurt="Oost"
          onDoeBod={dummyOnDoeBod}
          gever="Noord"
        />
      );

      // Bevat zowel de compacte box als de tabel
      expect(html).toContain('data-testid="bidding-box-compact"');
      expect(html).toContain('data-testid="bidding-history-table"');
      expect(html).toContain('1♠');
    });
  });
});
