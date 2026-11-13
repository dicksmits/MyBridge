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
});
