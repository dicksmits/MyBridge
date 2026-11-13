import { describe, it, expect } from 'vitest';
import { genereerMultiplexNbb93Schema } from '../src/engine/multiplex-nbb93-movements';
import { verwerkParenToernooi } from '../src/engine/pair-tournament-orchestration';
import type { ParenToernooiInput, RondeInvoerUitslag } from '../src/types/pair-tournament-orchestration';

describe('Sessie 118 — Multiplex NBB \'93 & Spelgroepen', () => {
  const groepGroottes = [8, 10, 12, 14, 16];

  for (const aantalParen of groepGroottes) {
    it(`genereert een valide schema voor ${aantalParen} paren inclusief doorgeeftafel en spelgroepen`, () => {
      const schema = genereerMultiplexNbb93Schema(aantalParen);
      expect(schema).toHaveLength(6);

      for (const ronde of schema) {
        expect(ronde.rondeNummer).toBeGreaterThanOrEqual(1);
        expect(ronde.tafels.length).toBeGreaterThan(0);
        for (const tafel of ronde.tafels) {
          if (tafel.isDoorgeeftafel) {
            expect(tafel.tafelNummer).toBeGreaterThanOrEqual(1);
          } else {
            expect(tafel.nsPaar).toBeGreaterThanOrEqual(1);
            expect(tafel.nsPaar).toBeLessThanOrEqual(aantalParen);
            expect(tafel.ewPaar).toBeGreaterThanOrEqual(1);
            expect(tafel.ewPaar).toBeLessThanOrEqual(aantalParen);
            expect(tafel.nsPaar).not.toBe(tafel.ewPaar);
            expect(['A', 'B', 'C', 'D', 'E', 'F']).toContain(tafel.serieLetter);
            expect(tafel.spelSetNummer).toBeGreaterThanOrEqual(1);
            expect(tafel.spelSetNummer).toBeLessThanOrEqual(6);
          }
        }
      }
    });
  }

  it('verwerkt een compleet Multiplex NBB \'93 toernooi voor 10 paren (inclusief doorgeeftafel overgeslagen)', () => {
    const schema = genereerMultiplexNbb93Schema(10);
    const uitslagen: RondeInvoerUitslag[] = [];

    for (const ronde of schema) {
      for (const tafel of ronde.tafels) {
        if (!tafel.isDoorgeeftafel) {
          uitslagen.push({
            rondeNummer: ronde.rondeNummer,
            tafelNummer: tafel.tafelNummer,
            scoreNs: 200 * tafel.tafelNummer + ronde.rondeNummer * 15,
          });
        }
      }
    }

    const input: ParenToernooiInput = {
      bewegingType: 'multiplex-nbb-93',
      aantalTafels: 5, // 10 paren / 2
      uitslagenPerRonde: uitslagen,
    };

    const eindstand = verwerkParenToernooi(input);
    expect(eindstand).toHaveLength(10);
    expect(eindstand[0].ranglijstPositie).toBe(1);
  });
});
