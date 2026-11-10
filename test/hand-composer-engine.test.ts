import { describe, expect, it } from 'vitest';
import { Kleur, Rang, Speler } from '../src/types/cards';
import { berekenHcp, berekenKleurlengtes } from '../src/engine/evaluator';
import {
  generateHand,
  generateDeal,
  type ComposerConstraints,
} from '../src/engine/composer/handComposerEngine';

describe('Sessie 90 — Hand & Scenario Composer Constraint Solver', () => {
  it('1) Hand met gefixeerde sleutelkaarten bevat deze kaarten in de juiste hand', () => {
    const constraints: ComposerConstraints = {
      fixedCards: [
        { player: 'south', card: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
        { player: 'south', card: { kleur: Kleur.Harten, rang: Rang.Heer } },
        { player: 'north', card: { kleur: Kleur.Ruiten, rang: Rang.Aas } },
      ],
    };

    const deal = generateHand(constraints);

    // Zuid moet ♠A en ♥H bevatten
    const southSpades = deal.south.some(
      (k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Aas
    );
    const southHearts = deal.south.some(
      (k) => k.kleur === Kleur.Harten && k.rang === Rang.Heer
    );
    expect(southSpades).toBe(true);
    expect(southHearts).toBe(true);

    // Noord moet ♦A bevatten
    const northDiamonds = deal.north.some(
      (k) => k.kleur === Kleur.Ruiten && k.rang === Rang.Aas
    );
    expect(northDiamonds).toBe(true);
  });

  it('2) Gegenereerde HCP-totalen en kleurverdelingen vallen binnen ingestelde marges', () => {
    const constraints: ComposerConstraints = {
      players: {
        south: {
          hcpRange: { min: 12, max: 14 },
          suitLength: {
            [Kleur.Harten]: { min: 5, max: 6 },
            [Kleur.Ruiten]: { min: 4, max: 5 },
          },
        },
        north: {
          hcpRange: { min: 18, max: 19 },
        },
      },
    };

    const deal = generateHand(constraints);

    // Evalueer Zuid
    const southHcp = berekenHcp(deal.south);
    const southLengths = berekenKleurlengtes(deal.south);

    expect(southHcp).toBeGreaterThanOrEqual(12);
    expect(southHcp).toBeLessThanOrEqual(14);
    expect(southLengths[Kleur.Harten]).toBeGreaterThanOrEqual(5);
    expect(southLengths[Kleur.Harten]).toBeLessThanOrEqual(6);
    expect(southLengths[Kleur.Ruiten]).toBeGreaterThanOrEqual(4);
    expect(southLengths[Kleur.Ruiten]).toBeLessThanOrEqual(5);

    // Evalueer Noord
    const northHcp = berekenHcp(deal.north);
    expect(northHcp).toBeGreaterThanOrEqual(18);
    expect(northHcp).toBeLessThanOrEqual(19);
  });

  it('3) Het gegenereerde spel vormt altijd exact 52 unieke kaarten zonder duplicaten', () => {
    const constraints: ComposerConstraints = {
      players: {
        south: { hcpRange: { min: 12, max: 14 } },
        east: { hcpRange: { min: 6, max: 10 } },
      },
    };

    const deal = generateDeal(constraints);

    const meespelers: Speler[] = ['north', 'south', 'east', 'west'];
    const allCards = meespelers.flatMap((p) => deal[p]);

    // Elke hand heeft 13 kaarten
    meespelers.forEach((p) => {
      expect(deal[p].length).toBe(13);
    });

    // Totaal 52 kaarten
    expect(allCards.length).toBe(52);

    // Alle kaarten uniek (geen duplicaten op basis van kleur + rang)
    const cardIds = new Set(allCards.map((k) => `${k.kleur}-${k.rang}`));
    expect(cardIds.size).toBe(52);
  });

  it('4) Ondersteunt string-notatie voor gefixeerde kaarten (bijv. AS, KH)', () => {
    const constraints: ComposerConstraints = {
      fixedCards: [
        { player: 'south', card: 'AS' }, // Ace of Spades
        { player: 'south', card: 'KH' }, // King of Hearts
      ],
    };

    const deal = generateHand(constraints);

    const hasAceSpades = deal.south.some(
      (k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Aas
    );
    const hasKingHearts = deal.south.some(
      (k) => k.kleur === Kleur.Harten && k.rang === Rang.Heer
    );

    expect(hasAceSpades).toBe(true);
    expect(hasKingHearts).toBe(true);
  });
});
