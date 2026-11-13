import { describe, it, expect } from 'vitest';
import { genereerMultiplexNbb93Schema } from '../src/engine/multiplex-nbb93-movements';
import { verwerkParenToernooi } from '../src/engine/pair-tournament-orchestration';
import type { ParenToernooiInput, RondeInvoerUitslag } from '../src/types/pair-tournament-orchestration';

describe('Sessie 118 — NBB \'93 Multiplex Loopschema\'s (8, 10, 12, 14, 16 paren)', () => {
  const groepGroottes = [8, 10, 12, 14, 16];

  for (const aantalParen of groepGroottes) {
    it(`genereert een valide schema voor ${aantalParen} paren (6 ronden)`, () => {
      const schema = genereerMultiplexNbb93Schema(aantalParen);
      expect(schema).toHaveLength(6);

      for (const ronde of schema) {
        expect(ronde.rondeNummer).toBeGreaterThanOrEqual(1);
        expect(ronde.tafels.length).toBeGreaterThan(0);
        for (const tafel of ronde.tafels) {
          if (tafel.isDoorgeeftafel || tafel.isDoorgeefTafel) {
            expect(tafel.tafelNummer).toBeGreaterThanOrEqual(1);
          } else {
            expect(tafel.nsPaar).toBeDefined();
            expect(tafel.nsPaar!).toBeGreaterThanOrEqual(1);
            expect(tafel.nsPaar!).toBeLessThanOrEqual(aantalParen);
            expect(tafel.ewPaar).toBeDefined();
            expect(tafel.ewPaar!).toBeGreaterThanOrEqual(1);
            expect(tafel.ewPaar!).toBeLessThanOrEqual(aantalParen);
            expect(tafel.nsPaar).not.toBe(tafel.ewPaar);
            expect(['A', 'B', 'C', 'D', 'E', 'F']).toContain(tafel.serieLetter);
            expect(tafel.spelSetNummer).toBeGreaterThanOrEqual(1);
            expect(tafel.spelSetNummer).toBeLessThanOrEqual(6);
          }
        }
      }
    });
  }

  it('verwerkt een compleet Multiplex NBB \'93 toernooi voor 8 paren end-to-end', () => {
    const schema = genereerMultiplexNbb93Schema(8);
    const uitslagen: RondeInvoerUitslag[] = [];

    for (const ronde of schema) {
      for (const tafel of ronde.tafels) {
        uitslagen.push({
          rondeNummer: ronde.rondeNummer,
          tafelNummer: tafel.tafelNummer,
          scoreNs: 120 * tafel.tafelNummer + ronde.rondeNummer * 10,
        });
      }
    }

    const input: ParenToernooiInput = {
      bewegingType: 'multiplex-nbb-93',
      aantalTafels: 4, // 8 paren / 2
      uitslagenPerRonde: uitslagen,
    };

    const eindstand = verwerkParenToernooi(input);
    expect(eindstand).toHaveLength(8);
    expect(eindstand[0].ranglijstPositie).toBe(1);
  });
});
