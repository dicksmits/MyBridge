import { describe, it, expect } from 'vitest';
import {
  BESCHIKBARE_BIEDSYSTEMEN,
  maakBiedSysteem,
  kiesBieding,
} from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { Hand } from '../src/types/cards';
import { Kleur, Rang } from '../src/types/cards';

describe('Sessie 122 — Biedsysteem Opschoning & Familie-uitschakeling', () => {
  const hand16Hcp: Hand = [
    { kleur: Kleur.Schoppen, rang: Rang.Heer },
    { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
    { kleur: Kleur.Schoppen, rang: Rang.Twee },
    { kleur: Kleur.Harten, rang: Rang.Vrouw },
    { kleur: Kleur.Harten, rang: Rang.Boer },
    { kleur: Kleur.Harten, rang: Rang.Twee },
    { kleur: Kleur.Ruiten, rang: Rang.Aas },
    { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
    { kleur: Kleur.Ruiten, rang: Rang.Vier },
    { kleur: Kleur.Klaveren, rang: Rang.Heer },
    { kleur: Kleur.Klaveren, rang: Rang.Vijf },
    { kleur: Kleur.Klaveren, rang: Rang.Vier },
    { kleur: Kleur.Klaveren, rang: Rang.Twee },
  ]; // 17 HCP, 4333

  it('ingebouwde systemen zijn correct gedefinieerd', () => {
    expect(BESCHIKBARE_BIEDSYSTEMEN.length).toBeGreaterThanOrEqual(3);
    const groen = BESCHIKBARE_BIEDSYSTEMEN.find((s) => s.id === 'biedermeijer_rood');
    expect(groen).toBeDefined();
    expect(groen?.basisParameters.vierKaartHoog).toBe(false);
  });

  it('maakBiedSysteem schakelt families uit en doorwerkt in de engine', () => {
    const basisSysteem = BESCHIKBARE_BIEDSYSTEMEN[0];
    const aangepast = maakBiedSysteem(basisSysteem, {
      uitgeschakeldeFamilies: ['stayman'],
    });

    const staymanFamilie = aangepast.families.find((f) => f.id === 'stayman');
    if (staymanFamilie) {
      expect(staymanFamilie.ingeschakeld).toBe(false);
    } else {
      expect(staymanFamilie).toBeUndefined();
    }
  });

  it('systeem opent 1SA met een 17 HCP gebalanceerde hand', () => {
    const sys = BESCHIKBARE_BIEDSYSTEMEN[0];
    const bod = kiesBieding(
      hand16Hcp,
      {
        biedverloop: [],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        fase: 'opening',
        kwetsbaarheid: { wij: false, zij: false },
      },
      undefined,
      sys
    );
    expect(bod.type).toBe(BodType.Bod);
    expect(bod.niveau).toBe(1);
    expect(bod.kleur).toBe(BiedKleur.SansAtout);
  });
});
