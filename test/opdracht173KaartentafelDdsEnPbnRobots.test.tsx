import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardTable } from '../src/ui/BoardTable';
import {
  AnalyseTrickTable,
  type TrickPlaySelection,
} from '../src/ui/components/AnalyseTrickTable';
import {
  exportCompletedGameNaarPbn,
  exportNaarPbn,
  importeerVanPbn,
} from '../src/engine/pbn';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import { resetAnalyse, setReplayCursor } from '../src/store/analyseStore';
import type { CompletedGame } from '../src/types/gameHistory';
import { Kleur, Rang, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';

function maakTestDeal(): Deal {
  return {
    north: [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
      { kleur: Kleur.Schoppen, rang: Rang.Boer },
      { kleur: Kleur.Harten, rang: Rang.Tien },
      { kleur: Kleur.Harten, rang: Rang.Negen },
      { kleur: Kleur.Harten, rang: Rang.Acht },
      { kleur: Kleur.Ruiten, rang: Rang.Zeven },
      { kleur: Kleur.Ruiten, rang: Rang.Zes },
      { kleur: Kleur.Ruiten, rang: Rang.Vijf },
      { kleur: Kleur.Klaveren, rang: Rang.Vier },
      { kleur: Kleur.Klaveren, rang: Rang.Drie },
      { kleur: Kleur.Klaveren, rang: Rang.Twee },
    ],
    east: [
      { kleur: Kleur.Schoppen, rang: Rang.Tien },
      { kleur: Kleur.Schoppen, rang: Rang.Negen },
      { kleur: Kleur.Schoppen, rang: Rang.Acht },
      { kleur: Kleur.Harten, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Harten, rang: Rang.Boer },
      { kleur: Kleur.Ruiten, rang: Rang.Vier },
      { kleur: Kleur.Ruiten, rang: Rang.Drie },
      { kleur: Kleur.Ruiten, rang: Rang.Twee },
      { kleur: Kleur.Klaveren, rang: Rang.Zeven },
      { kleur: Kleur.Klaveren, rang: Rang.Zes },
      { kleur: Kleur.Klaveren, rang: Rang.Vijf },
    ],
    south: [
      { kleur: Kleur.Schoppen, rang: Rang.Zeven },
      { kleur: Kleur.Schoppen, rang: Rang.Zes },
      { kleur: Kleur.Schoppen, rang: Rang.Vijf },
      { kleur: Kleur.Harten, rang: Rang.Zeven },
      { kleur: Kleur.Harten, rang: Rang.Zes },
      { kleur: Kleur.Harten, rang: Rang.Vijf },
      { kleur: Kleur.Ruiten, rang: Rang.Aas },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
      { kleur: Kleur.Ruiten, rang: Rang.Boer },
      { kleur: Kleur.Klaveren, rang: Rang.Tien },
      { kleur: Kleur.Klaveren, rang: Rang.Negen },
      { kleur: Kleur.Klaveren, rang: Rang.Acht },
    ],
    west: [
      { kleur: Kleur.Schoppen, rang: Rang.Vier },
      { kleur: Kleur.Schoppen, rang: Rang.Drie },
      { kleur: Kleur.Schoppen, rang: Rang.Twee },
      { kleur: Kleur.Harten, rang: Rang.Vier },
      { kleur: Kleur.Harten, rang: Rang.Drie },
      { kleur: Kleur.Harten, rang: Rang.Twee },
      { kleur: Kleur.Ruiten, rang: Rang.Tien },
      { kleur: Kleur.Ruiten, rang: Rang.Negen },
      { kleur: Kleur.Ruiten, rang: Rang.Acht },
      { kleur: Kleur.Klaveren, rang: Rang.Aas },
      { kleur: Kleur.Klaveren, rang: Rang.Heer },
      { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
      { kleur: Kleur.Klaveren, rang: Rang.Boer },
    ],
  };
}

function maakTestCompletedGame(): CompletedGame {
  const deal = maakTestDeal();
  return {
    id: 'game-opdracht-173',
    timestamp: Date.UTC(2026, 10, 18),
    boardNumber: 1,
    gever: 'Noord',
    vulnerability: 'None',
    contract: {
      bod: { bieder: 'north', niveau: 4, kleur: 'spades' },
      declarer: 'north',
      isDouble: false,
      isRedouble: false,
      level: 4,
      suit: 'spades',
    },
    contractString: '4♠ door Noord',
    leider: 'Noord',
    tricksMade: 10,
    score: 420,
    isRondgepast: false,
    deal,
    biedverloop: [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    slagen: [
      {
        slagNummer: 1,
        uitkomst: 'Oost',
        leadKleur: Kleur.Harten,
        troefKleur: Kleur.Schoppen,
        winnaar: 'Oost',
        kaarten: [
          { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
          { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Vijf } },
          { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
          { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Acht } },
        ],
      },
      {
        slagNummer: 2,
        uitkomst: 'Oost',
        leadKleur: Kleur.Harten,
        troefKleur: Kleur.Schoppen,
        winnaar: 'Noord',
        kaarten: [
          { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Heer } },
          { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Zes } },
          { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Drie } },
          { speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Boer } },
        ],
      },
    ],
  };
}

describe('Opdracht 173 — Kaartentafel Slagenverloop, DDS-Labels & PBN Robot-Tags', () => {
  beforeEach(() => {
    clearGameHistory();
    resetAnalyse();
  });

  describe('1. Overzichtelijk Slagenverloop op de Kaartentafel', () => {
    it('toont een rustig 5-koloms overzicht (#, N, O, Z, W) zonder aparte Uitkomer/Winnaar-kolommen en markeert uitkomer en winnaar direct op de kaartcellen', () => {
      const game = maakTestCompletedGame();
      const onSelectPlay = vi.fn<(sel: TrickPlaySelection) => void>();

      const html = renderToStaticMarkup(
        <AnalyseTrickTable
          slagen={game.slagen}
          kaartSet="set1-2color"
          onSelectPlay={onSelectPlay}
        />
      );

      expect(html).toContain('data-testid="analyse-trick-table"');
      // Vaste 5-koloms kop (# | N | O | Z | W), geen losse Uitkomer/Winnaar kolommen
      expect(html).toContain('>#<');
      expect(html).toContain('>N<');
      expect(html).toContain('>O<');
      expect(html).toContain('>Z<');
      expect(html).toContain('>W<');
      expect(html).not.toContain('>Uitkomer<');
      expect(html).not.toContain('>Winnaar<');

      // Slag 1 & 2 zijn klikbaar via het slagnummer en markeren uitkomst + winnaar op de kaartcel zelf
      expect(html).toContain('data-testid="trick-jump-btn-1"');
      expect(html).toContain('data-testid="trick-jump-btn-2"');
      expect(html).toContain('data-uitkomst="true"');
      expect(html).toContain('data-winnaar="true"');
      expect(html).toContain('♥');
      expect(html).toContain('♠');
    });
  });

  describe('2. Duidelijkere DDS-Labels & Naspelen op de Kaartentafel', () => {
    it('toont heldere Nederlandse DDS-labels met het contractniveau direct achter het aantal slagen op dezelfde regel en verbeterde naspeelbesturing', () => {
      const game = maakTestCompletedGame();
      addCompletedGame(game);
      setActiveGameId(game.id);
      setReplayCursor(4); // Slag 1 voltooid

      const html = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);

      // Verbeterde naspeelbesturing
      expect(html).toContain('Eerste slag');
      expect(html).toContain('Vorige');
      expect(html).toContain('Volgende');
      expect(html).toContain('Laatste slag');
      expect(html).toContain('Slag 1 van 2');
      expect(html).toContain('Aan de beurt');

      // Verduidelijkte Nederlandse DDS-labels en horizontale weergave (slagen + contract erachter, niet eronder)
      expect(html).toContain('data-testid="dds-optimaal-contract-sectie"');
      expect(html).toContain('Optimaal contract (Par-contract)');
      expect(html).toContain('Speelsoort');
      expect(html).toContain('Te behalen slagen');
      expect(html).toContain('Contractniveau');
      expect(html).toContain('Noord-Zuid optimum:');
      expect(html).toContain('Oost-West optimum:');
      expect(html).toContain('inline-flex items-baseline justify-center gap-0.5 whitespace-nowrap');
      expect(html).not.toContain('inline-flex flex-col items-center leading-tight');
    });
  });

  describe('3. PBN-Export Verrijken met Robot-Spelers', () => {
    it('legt in exportCompletedGameNaarPbn voor alle 4 windrichtingen mens vs AI-robot vast in spelersnamen, [Site "MyBridge"] en [Note "..."]', () => {
      const game = maakTestCompletedGame();
      const pbn = exportCompletedGameNaarPbn(game);

      expect(pbn).toContain('[Site "MyBridge"]');
      expect(pbn).toContain('[North "MyBridge Bot (N)"]');
      expect(pbn).toContain('[East "MyBridge Bot (O)"]');
      expect(pbn).toContain('[South "Speler (Z)"]');
      expect(pbn).toContain('[West "MyBridge Bot (W)"]');
      expect(pbn).toContain('[Note "');
      expect(pbn).toContain('MyBridge Bot (O)');

      const imported = importeerVanPbn(pbn);
      expect(imported.site).toBe('MyBridge');
      expect(imported.players?.north).toBe('MyBridge Bot (N)');
      expect(imported.players?.east).toBe('MyBridge Bot (O)');
      expect(imported.players?.south).toBe('Speler (Z)');
      expect(imported.players?.west).toBe('MyBridge Bot (W)');
      expect(imported.notes?.some((n) => n.includes('MyBridge Bot'))).toBe(true);
    });

    it('ondersteunt aangepaste mensPositie of expliciete spelersnamen en [Note] tags in exportNaarPbn', () => {
      const gameNoordMens: CompletedGame = {
        ...maakTestCompletedGame(),
        mensPositie: 'Noord',
      };
      const pbnNoord = exportCompletedGameNaarPbn(gameNoordMens);
      expect(pbnNoord).toContain('[North "Speler (N)"]');
      expect(pbnNoord).toContain('[South "MyBridge Bot (Z)"]');

      const customStatePbn = exportNaarPbn({
        deal: maakTestDeal(),
        site: 'MyBridge',
        players: {
          north: 'MyBridge Bot (N)',
          east: 'MyBridge Bot (O)',
          south: 'Jan Jansen (Z)',
          west: 'MyBridge Bot (W)',
        },
        notes: ['Spelers: N/O/W = AI-robot, Z = Mens'],
      });
      expect(customStatePbn).toContain('[South "Jan Jansen (Z)"]');
      expect(customStatePbn).toContain('[Note "Spelers: N/O/W = AI-robot, Z = Mens"]');
    });
  });
});
