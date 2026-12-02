import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Deal } from '../src/types/cards';
import {
  evalueerClaim,
  berekenGarandeerdeSlagen,
  berekenExacteDoubleDummySlagen,
  formatClaimToelichting,
  type ClaimVerzoek,
} from '../src/engine/bridge/claimEngine';

describe('Opdracht 278 (Stap 1) — Anti-"Glazen Bol" vangnet in evalueerClaim (Law 68A & Law 70)', () => {
  // Contract 2♠ door West, 6 resterende slagen, West aan zet.
  // West (♠AKQ ♦A ♥32) + Oost (♠76 ♦2 ♣2 ♥AQ) halen 6 slagen ALLEEN als de hartensnit op Noord (♥K9) zit.
  // Bij verwisselen van Noord en Zuid zit ♥K bij Zuid en zijn slechts 5 slagen gegarandeerd.
  const westSnitDeal: Deal = {
    west: [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
      { kleur: Kleur.Ruiten, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Drie },
      { kleur: Kleur.Harten, rang: Rang.Twee },
    ],
    east: [
      { kleur: Kleur.Schoppen, rang: Rang.Zeven },
      { kleur: Kleur.Schoppen, rang: Rang.Zes },
      { kleur: Kleur.Ruiten, rang: Rang.Twee },
      { kleur: Kleur.Klaveren, rang: Rang.Twee },
      { kleur: Kleur.Harten, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
    ],
    north: [
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Negen },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
      { kleur: Kleur.Klaveren, rang: Rang.Aas },
      { kleur: Kleur.Klaveren, rang: Rang.Heer },
    ],
    south: [
      { kleur: Kleur.Harten, rang: Rang.Acht },
      { kleur: Kleur.Harten, rang: Rang.Zeven },
      { kleur: Kleur.Ruiten, rang: Rang.Boer },
      { kleur: Kleur.Ruiten, rang: Rang.Tien },
      { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
      { kleur: Kleur.Klaveren, rang: Rang.Boer },
    ],
  };

  // Contract 3SA door Zuid, 4 resterende slagen, Zuid aan zet.
  // Zuid (♠A ♥A ♦32) + Noord (♠2 ♥2 ♦AQ) halen 4 slagen ALLEEN als ♦K bij West zit.
  // Bij verwisselen van Oost en West zit ♦K bij Oost en zijn slechts 3 slagen gegarandeerd.
  const zuidSnitDeal: Deal = {
    south: [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Aas },
      { kleur: Kleur.Ruiten, rang: Rang.Drie },
      { kleur: Kleur.Ruiten, rang: Rang.Twee },
    ],
    north: [
      { kleur: Kleur.Schoppen, rang: Rang.Twee },
      { kleur: Kleur.Harten, rang: Rang.Twee },
      { kleur: Kleur.Ruiten, rang: Rang.Aas },
      { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
    ],
    west: [
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Negen },
      { kleur: Kleur.Klaveren, rang: Rang.Aas },
      { kleur: Kleur.Klaveren, rang: Rang.Heer },
    ],
    east: [
      { kleur: Kleur.Ruiten, rang: Rang.Acht },
      { kleur: Kleur.Ruiten, rang: Rang.Zeven },
      { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
      { kleur: Kleur.Klaveren, rang: Rang.Boer },
    ],
  };

  it('1. wijst EW-claim op 6 slagen af wanneer de 6e slag afhangt van een verborgen snit (Glazen Bol) en keurt 5 slagen goed', () => {
    // Controleer eerst dat ruwe DDS op de originele verdeling wél 6 slagen ziet voor EW
    const ruwEw = berekenGarandeerdeSlagen(westSnitDeal, Kleur.Schoppen, 'EW', 'west');
    expect(ruwEw).toBe(6);

    const basisVerzoek: Omit<ClaimVerzoek, 'geclaimdeSlagen'> = {
      claimendeSpeler: 'west',
      reedsBehaaldeSlagen: { ns: 4, ew: 3 },
      troef: Kleur.Schoppen,
      aanZet: 'west',
      resterendeHanden: westSnitDeal,
    };

    // Verboden claim (6 slagen): moet worden afgewezen met ddsGarandeertSlagen === 5
    const verboden = evalueerClaim({ ...basisVerzoek, geclaimdeSlagen: 6, taal: 'nl' });
    expect(verboden.isGoedgekeurd).toBe(false);
    expect(verboden.reden).toBe('insufficient_tricks');
    expect(verboden.ddsGarandeertSlagen).toBe(5);
    expect(verboden.geaccepteerdeSlagen).toBe(0);
    expect(verboden.toelichting).toContain('Law 70');

    // Ook in EN en FR kloppen de vertalingen en aantallen
    const verbodenEn = evalueerClaim({ ...basisVerzoek, geclaimdeSlagen: 6, taal: 'en' });
    expect(verbodenEn.isGoedgekeurd).toBe(false);
    expect(verbodenEn.ddsGarandeertSlagen).toBe(5);
    expect(verbodenEn.toelichting).toContain('at most 5 tricks');

    const verbodenFr = evalueerClaim({ ...basisVerzoek, geclaimdeSlagen: 6, taal: 'fr' });
    expect(verbodenFr.isGoedgekeurd).toBe(false);
    expect(verbodenFr.ddsGarandeertSlagen).toBe(5);
    expect(verbodenFr.toelichting).toContain('au maximum 5 levées');

    // Verwachte veilige claim (5 slagen): moet worden goedgekeurd
    const veilig = evalueerClaim({ ...basisVerzoek, geclaimdeSlagen: 5, taal: 'nl' });
    expect(veilig.isGoedgekeurd).toBe(true);
    expect(veilig.reden).toBe('watertight_claim');
    expect(veilig.geaccepteerdeSlagen).toBe(5);
    expect(veilig.ddsGarandeertSlagen).toBe(5);
    expect(veilig.eindSlagenEw).toBe(8);
    expect(veilig.eindSlagenNs).toBe(5);
  });

  it('2. wijst NS-claim op 4 slagen af wanneer de 4e slag afhangt van een verborgen ruitensnit op West en keurt 3 slagen goed', () => {
    const ruwNs = berekenExacteDoubleDummySlagen(zuidSnitDeal, 'sans_atout', 'south');
    expect(ruwNs).toBe(4);

    const afgewezen = evalueerClaim({
      claimendeSpeler: 'south',
      geclaimdeSlagen: 4,
      reedsBehaaldeSlagen: { ns: 6, ew: 3 },
      troef: 'sans_atout',
      aanZet: 'south',
      resterendeHanden: zuidSnitDeal,
    });
    expect(afgewezen.isGoedgekeurd).toBe(false);
    expect(afgewezen.reden).toBe('insufficient_tricks');
    expect(afgewezen.ddsGarandeertSlagen).toBe(3);

    const goedgekeurd = evalueerClaim({
      claimendeSpeler: 'south',
      geclaimdeSlagen: 3,
      reedsBehaaldeSlagen: { ns: 6, ew: 3 },
      troef: 'sans_atout',
      aanZet: 'south',
      resterendeHanden: zuidSnitDeal,
    });
    expect(goedgekeurd.isGoedgekeurd).toBe(true);
    expect(goedgekeurd.reden).toBe('watertight_claim');
    expect(goedgekeurd.ddsGarandeertSlagen).toBe(3);
    expect(goedgekeurd.eindSlagenNs).toBe(9);
    expect(goedgekeurd.eindSlagenEw).toBe(4);
  });

  it('3. laat het snelle O(1) quick-tricks pad geen lengteslagen goedkeuren die leunen op een 2-2 zitsel bij de tegenpartij', () => {
    // Zuid: ♠AK98, Noord: ♠76 ♥32, Oost: ♠Q3 ♥AK, West: ♠J2 ♦AK (tegenpartij heeft ♠QJ32 in 2-2).
    // Zonder glazen bol kan Zuid niet weten dat ♠ 2-2 zit (bij 3-1 of 4-0 verliest Zuid ♠9 en ♠8).
    // Met maxSteps: 1 mag het O(1) quick-tricks pad NIET 4 topslagen goedkeuren!
    const splitDeal: Deal = {
      south: [
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        { kleur: Kleur.Schoppen, rang: Rang.Heer },
        { kleur: Kleur.Schoppen, rang: Rang.Negen },
        { kleur: Kleur.Schoppen, rang: Rang.Acht },
      ],
      north: [
        { kleur: Kleur.Schoppen, rang: Rang.Zeven },
        { kleur: Kleur.Schoppen, rang: Rang.Zes },
        { kleur: Kleur.Harten, rang: Rang.Drie },
        { kleur: Kleur.Harten, rang: Rang.Twee },
      ],
      east: [
        { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
        { kleur: Kleur.Schoppen, rang: Rang.Drie },
        { kleur: Kleur.Harten, rang: Rang.Aas },
        { kleur: Kleur.Harten, rang: Rang.Heer },
      ],
      west: [
        { kleur: Kleur.Schoppen, rang: Rang.Boer },
        { kleur: Kleur.Schoppen, rang: Rang.Twee },
        { kleur: Kleur.Ruiten, rang: Rang.Aas },
        { kleur: Kleur.Ruiten, rang: Rang.Heer },
      ],
    };

    // Met maxSteps: 1 mag alleen een onbetwistbare O(1)-topslag (2 slagen: ♠A, ♠K) slagen;
    // een claim op 4 slagen mag NIET door het O(1)-pad worden goedgekeurd.
    const tweeToppers = evalueerClaim({
      claimendeSpeler: 'south',
      geclaimdeSlagen: 2,
      reedsBehaaldeSlagen: { ns: 7, ew: 2 },
      troef: 'sans_atout',
      aanZet: 'south',
      resterendeHanden: splitDeal,
      maxSteps: 1,
    });
    expect(tweeToppers.isGoedgekeurd).toBe(true);
    expect(tweeToppers.ddsGarandeertSlagen).toBe(2);

    const vierOpSplit = evalueerClaim({
      claimendeSpeler: 'south',
      geclaimdeSlagen: 4,
      reedsBehaaldeSlagen: { ns: 7, ew: 2 },
      troef: 'sans_atout',
      aanZet: 'south',
      resterendeHanden: splitDeal,
      maxSteps: 1,
    });
    expect(vierOpSplit.isGoedgekeurd).toBe(false);
  });

  it('4. respecteert het totale rekenbudget (maxSteps & maxDurationMs) en behoudt formatClaimToelichting', () => {
    const t0 = performance.now();
    const res = evalueerClaim({
      claimendeSpeler: 'west',
      geclaimdeSlagen: 6,
      reedsBehaaldeSlagen: { ns: 4, ew: 3 },
      troef: Kleur.Schoppen,
      aanZet: 'west',
      resterendeHanden: westSnitDeal,
      maxSteps: 40_000,
      maxDurationMs: 80,
    });
    const duurMs = performance.now() - t0;

    expect(duurMs).toBeLessThan(100);
    expect(res.isGoedgekeurd).toBe(false);
    expect(formatClaimToelichting(res, 6, 'nl')).toBe(res.toelichting);
  });
});
