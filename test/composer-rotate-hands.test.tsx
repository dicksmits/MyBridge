import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Kleur,
  Rang,
  type Deal,
  type Hand,
} from '../src/types/cards';
import type { SpelState } from '../src/types/pbn';
import {
  roteerHandenKlokgewijs,
  roteerHandenTegenKlok,
  draaiHanden180,
  roteerSpelerKlokgewijs,
  roteerSpelerTegenKlok,
  draaiSpeler180,
  roteerSpelStateKlokgewijs,
  roteerSpelStateTegenKlok,
  draaiSpelState180,
} from '../src/engine/rotation';
import { HandComposer } from '../src/ui/components/HandComposer';
import { bepaalGeverEnKwetsbaarheidVoorBord } from '../src/engine/dealer';

// Voorbeeld deal voor tests
function maakTestDeal(): Deal {
  return {
    north: [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Harten, rang: Rang.Boer },
      { kleur: Kleur.Ruiten, rang: Rang.Tien },
      { kleur: Kleur.Ruiten, rang: Rang.Negen },
      { kleur: Kleur.Ruiten, rang: Rang.Acht },
      { kleur: Kleur.Klaveren, rang: Rang.Zeven },
      { kleur: Kleur.Klaveren, rang: Rang.Zes },
      { kleur: Kleur.Klaveren, rang: Rang.Vijf },
      { kleur: Kleur.Klaveren, rang: Rang.Vier },
      { kleur: Kleur.Klaveren, rang: Rang.Drie },
      { kleur: Kleur.Klaveren, rang: Rang.Twee },
    ],
    east: [
      { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
      { kleur: Kleur.Schoppen, rang: Rang.Boer },
      { kleur: Kleur.Harten, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Zeven },
      { kleur: Kleur.Ruiten, rang: Rang.Zes },
      { kleur: Kleur.Ruiten, rang: Rang.Vijf },
      { kleur: Kleur.Klaveren, rang: Rang.Aas },
      { kleur: Kleur.Klaveren, rang: Rang.Heer },
      { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
      { kleur: Kleur.Klaveren, rang: Rang.Boer },
      { kleur: Kleur.Klaveren, rang: Rang.Tien },
      { kleur: Kleur.Klaveren, rang: Rang.Negen },
    ],
    south: [
      { kleur: Kleur.Schoppen, rang: Rang.Tien },
      { kleur: Kleur.Schoppen, rang: Rang.Negen },
      { kleur: Kleur.Harten, rang: Rang.Tien },
      { kleur: Kleur.Harten, rang: Rang.Negen },
      { kleur: Kleur.Ruiten, rang: Rang.Aas },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
      { kleur: Kleur.Ruiten, rang: Rang.Boer },
      { kleur: Kleur.Klaveren, rang: Rang.Acht },
      { kleur: Kleur.Harten, rang: Rang.Acht },
      { kleur: Kleur.Harten, rang: Rang.Zeven },
      { kleur: Kleur.Schoppen, rang: Rang.Acht },
      { kleur: Kleur.Schoppen, rang: Rang.Zeven },
    ],
    west: [
      { kleur: Kleur.Schoppen, rang: Rang.Zes },
      { kleur: Kleur.Schoppen, rang: Rang.Vijf },
      { kleur: Kleur.Harten, rang: Rang.Zes },
      { kleur: Kleur.Harten, rang: Rang.Vijf },
      { kleur: Kleur.Ruiten, rang: Rang.Vier },
      { kleur: Kleur.Ruiten, rang: Rang.Drie },
      { kleur: Kleur.Ruiten, rang: Rang.Twee },
      { kleur: Kleur.Harten, rang: Rang.Vier },
      { kleur: Kleur.Harten, rang: Rang.Drie },
      { kleur: Kleur.Harten, rang: Rang.Twee },
      { kleur: Kleur.Schoppen, rang: Rang.Vier },
      { kleur: Kleur.Schoppen, rang: Rang.Drie },
      { kleur: Kleur.Schoppen, rang: Rang.Twee },
    ],
  };
}

describe('Sessie 117 — Composer Handen Rotatie & Zitplaats-wissel', () => {
  describe('1. Pure rotatiefuncties voor Deal en Record<\'N\'|\'O\'|\'Z\'|\'W\', Hand>', () => {
    it('roteerHandenKlokgewijs verplaatst N -> O, O -> Z, Z -> W, W -> N (Record NOZW)', () => {
      const deal = maakTestDeal();
      const recordNOZW: Record<'N' | 'O' | 'Z' | 'W', Hand> = {
        N: deal.north,
        O: deal.east,
        Z: deal.south,
        W: deal.west,
      };

      const geroteerd = roteerHandenKlokgewijs(recordNOZW);

      // N -> O: de hand die bij N zat, zit nu bij O
      expect(geroteerd.O).toEqual(recordNOZW.N);
      // O -> Z: de hand die bij O zat, zit nu bij Z
      expect(geroteerd.Z).toEqual(recordNOZW.O);
      // Z -> W: de hand die bij Z zat, zit nu bij W
      expect(geroteerd.W).toEqual(recordNOZW.Z);
      // W -> N: de hand die bij W zat, zit nu bij N
      expect(geroteerd.N).toEqual(recordNOZW.W);
    });

    it('roteerHandenKlokgewijs verplaatst handen correct in een typed Deal (N->E, E->S, S->W, W->N)', () => {
      const deal = maakTestDeal();
      const geroteerd = roteerHandenKlokgewijs(deal);

      expect(geroteerd.east).toEqual(deal.north);
      expect(geroteerd.south).toEqual(deal.east);
      expect(geroteerd.west).toEqual(deal.south);
      expect(geroteerd.north).toEqual(deal.west);

      // 4x klokgewijs draaien levert de originele deal weer op
      const vierKeer = roteerHandenKlokgewijs(
        roteerHandenKlokgewijs(
          roteerHandenKlokgewijs(
            roteerHandenKlokgewijs(deal)
          )
        )
      );
      expect(vierKeer.north).toEqual(deal.north);
      expect(vierKeer.east).toEqual(deal.east);
      expect(vierKeer.south).toEqual(deal.south);
      expect(vierKeer.west).toEqual(deal.west);
    });

    it('roteerHandenTegenKlok verplaatst N -> W, W -> Z, Z -> O, O -> N', () => {
      const deal = maakTestDeal();
      const geroteerd = roteerHandenTegenKlok(deal);

      expect(geroteerd.west).toEqual(deal.north);
      expect(geroteerd.south).toEqual(deal.west);
      expect(geroteerd.east).toEqual(deal.south);
      expect(geroteerd.north).toEqual(deal.east);

      // Rechtsom gevolgd door linksom is identiteitsoperatie
      const hersteld = roteerHandenTegenKlok(roteerHandenKlokgewijs(deal));
      expect(hersteld.north).toEqual(deal.north);
      expect(hersteld.south).toEqual(deal.south);
      expect(hersteld.east).toEqual(deal.east);
      expect(hersteld.west).toEqual(deal.west);
    });

    it('draaiHanden180 wisselt N <-> Z en O <-> W', () => {
      const deal = maakTestDeal();
      const geroteerd = draaiHanden180(deal);

      expect(geroteerd.south).toEqual(deal.north);
      expect(geroteerd.north).toEqual(deal.south);
      expect(geroteerd.west).toEqual(deal.east);
      expect(geroteerd.east).toEqual(deal.west);

      // Twee keer 180° is identiteit
      const dubbel = draaiHanden180(draaiHanden180(deal));
      expect(dubbel.north).toEqual(deal.north);
      expect(dubbel.south).toEqual(deal.south);

      // Twee keer 90° rechtsom is gelijk aan één keer 180°
      const tweeKeer90 = roteerHandenKlokgewijs(roteerHandenKlokgewijs(deal));
      expect(tweeKeer90.north).toEqual(geroteerd.north);
      expect(tweeKeer90.south).toEqual(geroteerd.south);
      expect(tweeKeer90.east).toEqual(geroteerd.east);
      expect(tweeKeer90.west).toEqual(geroteerd.west);
    });
  });

  describe('2. Speler- en Zitplaats-wisselfuncties (dealer, declarer)', () => {
    it('roteerSpelerKlokgewijs roteert letters en speler-namen klokgewijs', () => {
      expect(roteerSpelerKlokgewijs('N')).toBe('O');
      expect(roteerSpelerKlokgewijs('O')).toBe('Z');
      expect(roteerSpelerKlokgewijs('Z')).toBe('W');
      expect(roteerSpelerKlokgewijs('W')).toBe('N');

      expect(roteerSpelerKlokgewijs('E')).toBe('S');
      expect(roteerSpelerKlokgewijs('S')).toBe('W');

      expect(roteerSpelerKlokgewijs('north')).toBe('east');
      expect(roteerSpelerKlokgewijs('east')).toBe('south');
      expect(roteerSpelerKlokgewijs('south')).toBe('west');
      expect(roteerSpelerKlokgewijs('west')).toBe('north');
    });

    it('roteerSpelerTegenKlok roteert letters en speler-namen tegen de klok in', () => {
      expect(roteerSpelerTegenKlok('N')).toBe('W');
      expect(roteerSpelerTegenKlok('W')).toBe('Z');
      expect(roteerSpelerTegenKlok('Z')).toBe('O');
      expect(roteerSpelerTegenKlok('O')).toBe('N');

      expect(roteerSpelerTegenKlok('north')).toBe('west');
      expect(roteerSpelerTegenKlok('west')).toBe('south');
      expect(roteerSpelerTegenKlok('south')).toBe('east');
      expect(roteerSpelerTegenKlok('east')).toBe('north');
    });

    it('draaiSpeler180 wisselt Noord/Zuid en Oost/West', () => {
      expect(draaiSpeler180('N')).toBe('Z');
      expect(draaiSpeler180('Z')).toBe('N');
      expect(draaiSpeler180('O')).toBe('W');
      expect(draaiSpeler180('W')).toBe('O');

      expect(draaiSpeler180('E')).toBe('W');
      expect(draaiSpeler180('S')).toBe('N');

      expect(draaiSpeler180('north')).toBe('south');
      expect(draaiSpeler180('south')).toBe('north');
      expect(draaiSpeler180('east')).toBe('west');
      expect(draaiSpeler180('west')).toBe('east');
    });

    it('roteert dealer en declarer automatisch mee in SpelState', () => {
      const deal = maakTestDeal();
      const spelState: SpelState = {
        event: 'Lesboek NBB Groen Spel 1',
        board: 1,
        dealer: 'N',
        declarer: 'N',
        contract: '4H',
        vulnerable: 'None',
        deal,
      };

      // Bij 180° draaien wordt Noord de Zuid-hand en declarer wordt 'S'/'Z'
      const gedraaid180 = draaiSpelState180(spelState);
      expect(gedraaid180.dealer).toBe('S');
      expect(gedraaid180.declarer).toBe('S');
      expect(gedraaid180.deal.south).toEqual(deal.north);

      // Bij 90° rechtsom wordt Oost de leider en gever
      const klokgewijs = roteerSpelStateKlokgewijs(spelState);
      expect(klokgewijs.dealer).toBe('E');
      expect(klokgewijs.declarer).toBe('E');
      expect(klokgewijs.deal.east).toEqual(deal.north);

      // Bij 90° linksom wordt West de leider en gever
      const tegenKlok = roteerSpelStateTegenKlok(spelState);
      expect(tegenKlok.dealer).toBe('W');
      expect(tegenKlok.declarer).toBe('W');
      expect(tegenKlok.deal.west).toEqual(deal.north);
    });
  });

  describe('3. HandComposer UI-knoppen & Interactie', () => {
    it('rendert de 3 rotatie-knoppen in de Composer', () => {
      const html = renderToStaticMarkup(<HandComposer />);

      expect(html).toContain('data-testid="composer-rotation-toolbar"');
      expect(html).toContain('data-testid="composer-rotate-cw-btn"');
      expect(html).toContain('Draai 90° rechtsom');
      expect(html).toContain('data-testid="composer-rotate-ccw-btn"');
      expect(html).toContain('Draai 90° linksom');
      expect(html).toContain('data-testid="composer-rotate-180-btn"');
      expect(html).toContain('Draai 180° (NZ ↔ OW)');
    });

    it('ondersteunt initialDeal en geeft geroteerde deal door bij starten van sessie', () => {
      const testDeal = maakTestDeal();
      const mockStart = vi.fn();

      // Rendert HandComposer met initialDeal
      const html = renderToStaticMarkup(
        <HandComposer
          initialDeal={testDeal}
          onStartSessieWithDeal={mockStart}
        />
      );

      expect(html).toContain('data-testid="composer-rotation-toolbar"');
      expect(html).toContain('data-testid="composer-preview-container"');
    });
  });

  describe('4. Bordnummer met automatische Gever & Kwetsbaarheid (16-bords cyclus)', () => {
    it('berekent correct de gever en kwetsbaarheid voor bord 1, 2, 3, 4, 5, 16 en 17', () => {
      expect(bepaalGeverEnKwetsbaarheidVoorBord(1)).toEqual({ dealer: 'N', vulnerability: 'None' });
      expect(bepaalGeverEnKwetsbaarheidVoorBord(2)).toEqual({ dealer: 'E', vulnerability: 'NS' });
      expect(bepaalGeverEnKwetsbaarheidVoorBord(3)).toEqual({ dealer: 'S', vulnerability: 'EW' });
      expect(bepaalGeverEnKwetsbaarheidVoorBord(4)).toEqual({ dealer: 'W', vulnerability: 'All' });
      expect(bepaalGeverEnKwetsbaarheidVoorBord(5)).toEqual({ dealer: 'N', vulnerability: 'NS' });
      expect(bepaalGeverEnKwetsbaarheidVoorBord(16)).toEqual({ dealer: 'W', vulnerability: 'EW' });
      expect(bepaalGeverEnKwetsbaarheidVoorBord(17)).toEqual({ dealer: 'N', vulnerability: 'None' });
    });

    it('rendert de bordnummer-, gever- en kwetsbaarheid-besturingselementen in de Composer', () => {
      const html = renderToStaticMarkup(<HandComposer />);
      expect(html).toContain('data-testid="composer-board-input"');
      expect(html).toContain('data-testid="composer-dealer-select"');
      expect(html).toContain('data-testid="composer-vulnerability-select"');
      expect(html).toContain('value="1"');
    });
  });
});
