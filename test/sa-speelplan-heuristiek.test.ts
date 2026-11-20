import { describe, it, expect } from 'vitest';
import { analyseerSASpeelplan } from '../src/engine/saSpeelplan';
import { Kleur, Rang, type Kaart } from '../src/types/cards';

describe('Sessie 119 — Robot Afspel-Heuristieken: SA-Speelplan', () => {
  it('telt vaste slagen en kiest de juiste werkkleur in 3SA', () => {
    const leiderHand: Kaart[] = [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Zes },
      { kleur: Kleur.Schoppen, rang: Rang.Vier },
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Zeven },
      { kleur: Kleur.Ruiten, rang: Rang.Aas },
      { kleur: Kleur.Ruiten, rang: Rang.Vijf },
      { kleur: Kleur.Ruiten, rang: Rang.Vier },
      { kleur: Kleur.Ruiten, rang: Rang.Twee },
      { kleur: Kleur.Klaveren, rang: Rang.Aas },
      { kleur: Kleur.Klaveren, rang: Rang.Heer },
      { kleur: Kleur.Klaveren, rang: Rang.Acht },
      { kleur: Kleur.Klaveren, rang: Rang.Drie },
    ];

    const dummyHand: Kaart[] = [
      { kleur: Kleur.Schoppen, rang: Rang.Acht },
      { kleur: Kleur.Schoppen, rang: Rang.Zeven },
      { kleur: Kleur.Harten, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Negen },
      { kleur: Kleur.Harten, rang: Rang.Acht },
      { kleur: Kleur.Harten, rang: Rang.Twee },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Zeven },
      { kleur: Kleur.Ruiten, rang: Rang.Drie },
      { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
      { kleur: Kleur.Klaveren, rang: Rang.Negen },
      { kleur: Kleur.Klaveren, rang: Rang.Zes },
      { kleur: Kleur.Klaveren, rang: Rang.Vier },
    ];

    const plan = analyseerSASpeelplan({
      leiderHand,
      dummyHand,
      contractNiveau: 3,
      uitkomstKleur: Kleur.Schoppen,
      gespeeldeSlagenAantal: 0,
    });

    expect(plan.benodigdeSlagen).toBe(9);
    expect(plan.vasteSlagen).toBeGreaterThanOrEqual(5);
    expect(plan.tekort).toBeGreaterThan(0);
    expect(plan.moetOphouden).toBe(true);
    expect(plan.werkkleur).toBeDefined();
    expect(plan.aanbevolenActie).toContain('Ontwikkel werkkleur');
  });

  it('telt een resterende ♣V-B-10 als 3 vaste slagen nadat ♣A en ♣H al gespeeld zijn (tekort === 0 in 3SA)', () => {
    const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });
    const leiderHand: Kaart[] = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Klaveren, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Vier),
    ];
    const dummyHand: Kaart[] = [
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Twee),
    ];
    const gespeeldeKaarten: Kaart[] = [
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Heer),
    ];

    const plan = analyseerSASpeelplan({
      leiderHand,
      dummyHand,
      contractNiveau: 3,
      gespeeldeSlagenAantal: 2,
      gespeeldeKaarten,
    });

    // ♠AH (2) + ♥AH (2) + ♦AH (2) + ♣VB10 (3 vrijgespeeld) = 9 vaste slagen -> tekort = 0
    expect(plan.vasteSlagen).toBe(9);
    expect(plan.tekort).toBe(0);
    expect(plan.regelNaam).toBe('Oogsten (Vaste slagen incasseren)');
  });

  it('telt vrijgespeelde lengteslagen (♦7-6) als vaste slagen zodra alle 11 overige ruiten gespeeld zijn', () => {
    const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });
    const leiderHand: Kaart[] = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Heer),
      k(Kleur.Klaveren, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Zes),
    ];
    const dummyHand: Kaart[] = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Ruiten, Rang.Vier),
    ];

    // Alle overige 10 ruiten (13 - 2 - 1 = 10) zijn al gespeeld -> ♦7 en ♦6 zijn zekere lengteslagen
    const gespeeldeKaarten: Kaart[] = [
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Twee),
    ];

    const plan = analyseerSASpeelplan({
      leiderHand,
      dummyHand,
      contractNiveau: 3,
      gespeeldeSlagenAantal: 3,
      gespeeldeKaarten,
    });

    // ♠AH (2) + ♥AH (2) + ♣AHV (3) + ♦7-6 (2 lengteslagen) = 9 vaste slagen -> tekort = 0
    expect(plan.vasteSlagen).toBe(9);
    expect(plan.tekort).toBe(0);
  });
});
