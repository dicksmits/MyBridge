import { describe, it, expect } from 'vitest';
import { exportCompletedGameNaarPbn, importeerVanPbn } from '../src/engine/pbn';
import type { CompletedGame } from '../src/types/gameHistory';
import { Kleur, Rang } from '../src/types/cards';
import { BodType } from '../src/types/bidding';

describe('Sessie 80 — Volwaardige PBN Export vanaf de Kaartentafel', () => {
  it('1) exportCompletedGameNaarPbn genereert een volwaardige PBN met [Deal], [Auction] en [Play]', () => {
    const game: CompletedGame = {
      id: 'game-sessie-80',
      timestamp: Date.UTC(2026, 10, 8),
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
      contractString: '4♠',
      leider: 'Noord',
      tricksMade: 10,
      score: 420,
      isRondgepast: false,
      deal: {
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
      },
      biedverloop: [
        { type: BodType.Bod, niveau: 1, kleur: Kleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: Kleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 4, kleur: Kleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      slagen: [
        {
          slagNummer: 1,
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

    const pbnOutput = exportCompletedGameNaarPbn(game);

    expect(pbnOutput).toContain('[Event "MyBridge Game"]');
    expect(pbnOutput).toContain('[Board "1"]');
    expect(pbnOutput).toContain('[Dealer "N"]');
    expect(pbnOutput).toContain('[Vulnerable "None"]');
    expect(pbnOutput).toContain('[Contract "4S"]');
    expect(pbnOutput).toContain('[Declarer "N"]');
    expect(pbnOutput).toContain('[Result "10"]');
    expect(pbnOutput).toContain('[Deal "N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]');
    expect(pbnOutput).toContain('[Auction "N"]');
    expect(pbnOutput).toContain('1S Pass 2S Pass');
    expect(pbnOutput).toContain('4S Pass Pass Pass');
    expect(pbnOutput).toContain('[Play "E"]');
    expect(pbnOutput).toContain('HA H5 H2 H8');
    expect(pbnOutput).toContain('HK H6 H3 SJ');

    // Round trip check
    const importedState = importeerVanPbn(pbnOutput);
    expect(importedState.contract).toBe('4S');
    expect(importedState.declarer).toBe('N');
    expect(importedState.bids).toEqual(['1S', 'Pass', '2S', 'Pass', '4S', 'Pass', 'Pass', 'Pass']);
    expect(importedState.play?.leader).toBe('E');
    expect(importedState.play?.lines).toEqual(['HA H5 H2 H8', 'HK H6 H3 SJ']);
  });
});
