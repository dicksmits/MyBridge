import { describe, it, expect } from 'vitest';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import {
  berekenExacteDoubleDummySlagen,
  evalueerClaim,
  type ClaimVerzoek,
} from '../src/engine/bridge/claimEngine';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';

const BOARD4_PBN =
  'N:AKQJ653.AK.87.K2 .J76.AKT532.J985 T974.T852.QJ.643 82.Q943.964.AQT7';

const RANG_CHAR_MAP: Record<string, Rang> = {
  A: Rang.Aas,
  K: Rang.Heer,
  Q: Rang.Vrouw,
  J: Rang.Boer,
  T: Rang.Tien,
  '9': Rang.Negen,
  '8': Rang.Acht,
  '7': Rang.Zeven,
  '6': Rang.Zes,
  '5': Rang.Vijf,
  '4': Rang.Vier,
  '3': Rang.Drie,
  '2': Rang.Twee,
};

const KLEUR_CHAR_MAP: Record<string, Kleur> = {
  S: Kleur.Schoppen,
  H: Kleur.Harten,
  D: Kleur.Ruiten,
  C: Kleur.Klaveren,
};

function parseKaartCode(code: string): Kaart {
  const kleur = KLEUR_CHAR_MAP[code[0]];
  const rang = RANG_CHAR_MAP[code[1]];
  if (!kleur || !rang) {
    throw new Error(`Ongeldige kaartcode: ${code}`);
  }
  return { kleur, rang };
}

function normaliseerRang(r: Rang | string): string {
  return r === Rang.Tien || r === 'T' ? 'T' : r;
}

function verwijderGespeeldeSlagen(
  basisDeal: Deal,
  slagen: Array<{ spelerVolgorde: [Speler, Speler, Speler, Speler]; kaarten: [string, string, string, string] }>
): Deal {
  const resterend: Deal = {
    north: [...basisDeal.north],
    east: [...basisDeal.east],
    south: [...basisDeal.south],
    west: [...basisDeal.west],
  };

  for (const slag of slagen) {
    for (let i = 0; i < 4; i++) {
      const speler = slag.spelerVolgorde[i];
      const kaart = parseKaartCode(slag.kaarten[i]);
      const idx = resterend[speler].findIndex(
        (c) =>
          c.kleur === kaart.kleur &&
          normaliseerRang(c.rang) === normaliseerRang(kaart.rang)
      );
      if (idx === -1) {
        throw new Error(
          `Kaart ${slag.kaarten[i]} niet gevonden in hand van ${speler}`
        );
      }
      resterend[speler].splice(idx, 1);
    }
  }

  return resterend;
}

describe('Opdracht 190 — DDS Claim-Arbiter Loop Fix & Regressietest Board 4', () => {
  const startDeal = parseDealFromPbn(BOARD4_PBN);

  const slag1 = {
    spelerVolgorde: ['east', 'south', 'west', 'north'] as [Speler, Speler, Speler, Speler],
    kaarten: ['DA', 'DJ', 'D4', 'D7'] as [string, string, string, string],
  };
  const slag2 = {
    spelerVolgorde: ['east', 'south', 'west', 'north'] as [Speler, Speler, Speler, Speler],
    kaarten: ['C5', 'C3', 'CA', 'C2'] as [string, string, string, string],
  };
  const slag3 = {
    spelerVolgorde: ['west', 'north', 'east', 'south'] as [Speler, Speler, Speler, Speler],
    kaarten: ['HQ', 'HK', 'H6', 'H2'] as [string, string, string, string],
  };
  const slag4 = {
    spelerVolgorde: ['north', 'east', 'south', 'west'] as [Speler, Speler, Speler, Speler],
    kaarten: ['SA', 'DT', 'S4', 'S2'] as [string, string, string, string],
  };
  const slag5 = {
    spelerVolgorde: ['north', 'east', 'south', 'west'] as [Speler, Speler, Speler, Speler],
    kaarten: ['SK', 'H7', 'S7', 'S8'] as [string, string, string, string],
  };
  const slag6 = {
    spelerVolgorde: ['north', 'east', 'south', 'west'] as [Speler, Speler, Speler, Speler],
    kaarten: ['CK', 'C8', 'C4', 'C7'] as [string, string, string, string],
  };
  const slag7 = {
    spelerVolgorde: ['north', 'east', 'south', 'west'] as [Speler, Speler, Speler, Speler],
    kaarten: ['HA', 'HJ', 'H5', 'H3'] as [string, string, string, string],
  };

  it('Moment 1: Direct na slag 3 (10 slagen te gaan, 7 gelijkwaardige troeven) accepteert 9 slagen opeisen + 1 afstaan binnen < 100 ms zonder loop', () => {
    const resterendeHanden = verwijderGespeeldeSlagen(startDeal, [slag1, slag2, slag3]);
    expect(resterendeHanden.north).toHaveLength(10);

    const verzoek: ClaimVerzoek = {
      claimendeSpeler: 'north',
      geclaimdeSlagen: 9,
      reedsBehaaldeSlagen: { ns: 1, ew: 2 },
      troef: Kleur.Schoppen,
      aanZet: 'north',
      resterendeHanden,
    };

    const t0 = performance.now();
    const res = evalueerClaim(verzoek);
    const duurMs = performance.now() - t0;

    expect(duurMs).toBeLessThan(100);
    expect(res.isGoedgekeurd).toBe(true);
    expect(res.reden).toBe('watertight_claim');
    expect(res.geaccepteerdeSlagen).toBe(9);
    expect(res.ddsGarandeertSlagen).toBeGreaterThanOrEqual(9);
    expect(res.eindSlagenNs).toBe(10);
    expect(res.eindSlagenEw).toBe(3);
  });

  it('Moment 2: Na slag 7 (6 slagen te gaan) accepteert 5 slagen opeisen + 1 afstaan binnen < 100 ms zonder loop', () => {
    const resterendeHanden = verwijderGespeeldeSlagen(startDeal, [
      slag1,
      slag2,
      slag3,
      slag4,
      slag5,
      slag6,
      slag7,
    ]);
    expect(resterendeHanden.north).toHaveLength(6);

    const verzoek: ClaimVerzoek = {
      claimendeSpeler: 'north',
      geclaimdeSlagen: 5,
      reedsBehaaldeSlagen: { ns: 5, ew: 2 },
      troef: Kleur.Schoppen,
      aanZet: 'north',
      resterendeHanden,
    };

    const t0 = performance.now();
    const res = evalueerClaim(verzoek);
    const duurMs = performance.now() - t0;

    expect(duurMs).toBeLessThan(100);
    expect(res.isGoedgekeurd).toBe(true);
    expect(res.reden).toBe('watertight_claim');
    expect(res.geaccepteerdeSlagen).toBe(5);
    expect(res.ddsGarandeertSlagen).toBeGreaterThanOrEqual(5);
    expect(res.eindSlagenNs).toBe(10);
    expect(res.eindSlagenEw).toBe(3);
  });

  it('wijst een te hoge claim op Moment 2 wanneer Oost aan slag is (6 geclaimd terwijl Oost ♦K incasseert) direct af binnen < 100 ms', () => {
    const resterendeHanden = verwijderGespeeldeSlagen(startDeal, [
      slag1,
      slag2,
      slag3,
      slag4,
      slag5,
      slag6,
      slag7,
    ]);

    const t0 = performance.now();
    const res = evalueerClaim({
      claimendeSpeler: 'north',
      geclaimdeSlagen: 6,
      reedsBehaaldeSlagen: { ns: 5, ew: 2 },
      troef: Kleur.Schoppen,
      aanZet: 'east',
      resterendeHanden,
    });
    const duurMs = performance.now() - t0;

    expect(duurMs).toBeLessThan(100);
    expect(res.isGoedgekeurd).toBe(false);
    expect(res.reden).toBe('insufficient_tricks');
    expect(res.ddsGarandeertSlagen).toBe(5);
  });

  it('beveiligt berekenExacteDoubleDummySlagen en evalueerClaim met harde maxSteps guardrail zodat geen enkele positie vastloopt', () => {
    const resterendeMoment2 = verwijderGespeeldeSlagen(startDeal, [
      slag1,
      slag2,
      slag3,
      slag4,
      slag5,
      slag6,
      slag7,
    ]);
    const resterendeMoment1 = verwijderGespeeldeSlagen(startDeal, [slag1, slag2, slag3]);

    const t0 = performance.now();
    const slagenMoment2 = berekenExacteDoubleDummySlagen(
      resterendeMoment2,
      Kleur.Schoppen,
      'north',
      { maxSteps: 40_000, maxDurationMs: 80 }
    );
    const duurMoment2Ms = performance.now() - t0;

    expect(duurMoment2Ms).toBeLessThan(100);
    expect(slagenMoment2).toBe(6);

    // Zelfs met extreem lage maxSteps breekt de zoeklus onmiddellijk af zonder hangen of onterechte goedkeuring
    const t1 = performance.now();
    const afgebroken = evalueerClaim({
      claimendeSpeler: 'north',
      geclaimdeSlagen: 10,
      reedsBehaaldeSlagen: { ns: 1, ew: 2 },
      troef: Kleur.Schoppen,
      aanZet: 'north',
      resterendeHanden: resterendeMoment1,
      maxSteps: 5,
      maxDurationMs: 20,
    });
    const duurGuardrailMs = performance.now() - t1;

    expect(duurGuardrailMs).toBeLessThan(50);
    expect(afgebroken.isGoedgekeurd).toBe(false);
    expect(afgebroken.reden).toBe('insufficient_tricks');
  });
});
