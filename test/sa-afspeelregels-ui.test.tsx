import { describe, it, expect } from 'vitest';
import { analyseerSASpeelplan } from '../src/engine/saSpeelplan';
import { getCardPlayRuleCatalog } from '../src/engine/play/cardPlayRuleCatalog';
import { Kleur, Rang, type Kaart } from '../src/types/cards';

describe('Sessie 120 — Afspeelregels UI & SA-Speelplan NBB Groen 9', () => {
  it('retourneert gestructureerde regelNaam en toelichting in saSpeelplan', () => {
    const leiderHand: Kaart[] = [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Aas },
      { kleur: Kleur.Klaveren, rang: Rang.Aas },
    ];
    const dummyHand: Kaart[] = [
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Klaveren, rang: Rang.Heer },
    ];

    const result = analyseerSASpeelplan({
      leiderHand,
      dummyHand,
      contractNiveau: 3,
      uitkomstKleur: Kleur.Schoppen,
      gespeeldeSlagenAantal: 0,
    });

    expect(result.regelNaam).toBeDefined();
    expect(result.toelichting).toBeDefined();
    expect(typeof result.regelNaam).toBe('string');
    expect(typeof result.toelichting).toBe('string');
  });

  it('bevat NBB Groen 9 SA-afspeelregels in de CardPlayRuleCatalog', () => {
    const catalog = getCardPlayRuleCatalog();
    const saRule = catalog.find((r) => r.id === 'DEC_HOLD_UP' || r.id === 'DEC_SA_PLAN' || r.id === 'DEC_DEVELOP_LONG_SUIT');
    expect(saRule).toBeDefined();
  });
});
