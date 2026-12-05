import { describe, it, expect } from 'vitest';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import {
  berekenExacteDoubleDummySlagen,
  evalueerClaim,
  type ClaimVerzoek,
} from '../src/engine/bridge/claimEngine';
import { berekenExactePartieleDds } from '../src/engine/exactPartialDds';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';

const BOARD5_PBN =
  'N:AKQT52.AKT6.K.AQ 64.QJ93.A84.K862 J973.54.97632.94 8.872.QJT5.JT753';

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
  slagen: Array<{
    spelerVolgorde: [Speler, Speler, Speler, Speler];
    kaarten: [string, string, string, string];
  }>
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
        throw new Error(`Kaart ${slag.kaarten[i]} niet gevonden in hand van ${speler}`);
      }
      resterend[speler].splice(idx, 1);
    }
  }

  return resterend;
}

describe('Sessie 309 (na alpha v0.302.0) — DDS / Claim-regressie na slag 5 in 4♠ (Bord 5)', () => {
  const startDeal = parseDealFromPbn(BOARD5_PBN);

  // Slagen uit PBN (telkens met de klok mee vanaf slaguitkomer):
  // Slag 1 (Oost komt uit): HQ H4 H2 HK -> Noord wint (NS=1, EW=0)
  // Slag 2 (Noord):         SA S4 S3 S8 -> Noord wint (NS=2, EW=0)
  // Slag 3 (Noord):         S2 S6 SJ DT -> Zuid wint (NS=3, EW=0; alle vijandige troeven weg)
  // Slag 4 (Zuid):          C9 C3 CQ CK -> Oost wint (NS=3, EW=1)
  // Slag 5 (Oost):          D4 D2 DJ DK -> Noord wint (NS=4, EW=1)
  // Slag 6 (Noord):         CA C2 C4 C7 -> Noord wint (NS=5, EW=1)
  // Slag 7 (Noord):         HA H3 H5 H8 -> Noord wint (NS=6, EW=1)
  const slag1 = {
    spelerVolgorde: ['east', 'south', 'west', 'north'] as [Speler, Speler, Speler, Speler],
    kaarten: ['HQ', 'H4', 'H2', 'HK'] as [string, string, string, string],
  };
  const slag2 = {
    spelerVolgorde: ['north', 'east', 'south', 'west'] as [Speler, Speler, Speler, Speler],
    kaarten: ['SA', 'S4', 'S3', 'S8'] as [string, string, string, string],
  };
  const slag3 = {
    spelerVolgorde: ['north', 'east', 'south', 'west'] as [Speler, Speler, Speler, Speler],
    kaarten: ['S2', 'S6', 'SJ', 'DT'] as [string, string, string, string],
  };
  const slag4 = {
    spelerVolgorde: ['south', 'west', 'north', 'east'] as [Speler, Speler, Speler, Speler],
    kaarten: ['C9', 'C3', 'CQ', 'CK'] as [string, string, string, string],
  };
  const slag5 = {
    spelerVolgorde: ['east', 'south', 'west', 'north'] as [Speler, Speler, Speler, Speler],
    kaarten: ['D4', 'D2', 'DJ', 'DK'] as [string, string, string, string],
  };
  const slag6 = {
    spelerVolgorde: ['north', 'east', 'south', 'west'] as [Speler, Speler, Speler, Speler],
    kaarten: ['CA', 'C2', 'C4', 'C7'] as [string, string, string, string],
  };
  const slag7 = {
    spelerVolgorde: ['north', 'east', 'south', 'west'] as [Speler, Speler, Speler, Speler],
    kaarten: ['HA', 'H3', 'H5', 'H8'] as [string, string, string, string],
  };

  it('1. Exacte PBN na slag 5 (8 slagen te gaan, 0 vijandige troeven): claim van 8 slagen (totaal 12) wordt direct goedgekeurd in NL/EN/FR', () => {
    const dealNaSlag5 = verwijderGespeeldeSlagen(startDeal, [
      slag1,
      slag2,
      slag3,
      slag4,
      slag5,
    ]);

    expect(dealNaSlag5.north).toHaveLength(8);
    expect(dealNaSlag5.east.filter((c) => c.kleur === Kleur.Schoppen)).toHaveLength(0);
    expect(dealNaSlag5.west.filter((c) => c.kleur === Kleur.Schoppen)).toHaveLength(0);

    // Mens speelt als Zuid (dummy) en bedient Noord/Zuid — claim vanuit zowel south als north moet direct slagen
    for (const claimendeSpeler of ['south', 'north'] as const) {
      const verzoek: ClaimVerzoek = {
        claimendeSpeler,
        geclaimdeSlagen: 8,
        reedsBehaaldeSlagen: { ns: 4, ew: 1 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: dealNaSlag5,
      };

      const t0 = performance.now();
      const resNl = evalueerClaim({ ...verzoek, taal: 'nl' });
      const duurMs = performance.now() - t0;

      expect(duurMs).toBeLessThan(100);
      expect(resNl.isGoedgekeurd).toBe(true);
      expect(resNl.reden).toBe('watertight_claim');
      expect(resNl.geaccepteerdeSlagen).toBe(8);
      expect(resNl.ddsGarandeertSlagen).toBe(8);
      expect(resNl.eindSlagenNs).toBe(12);
      expect(resNl.eindSlagenEw).toBe(1);
      expect(resNl.toelichting).toContain('Claim goedgekeurd');

      const resEn = evalueerClaim({ ...verzoek, taal: 'en' });
      expect(resEn.isGoedgekeurd).toBe(true);
      expect(resEn.toelichting).toContain('Claim approved');

      const resFr = evalueerClaim({ ...verzoek, taal: 'fr' });
      expect(resFr.isGoedgekeurd).toBe(true);
      expect(resFr.toelichting).toContain('Tablée acceptée');
    }
  });

  it('2. Na slag 6 (R = 7) en slag 7 (R = 6) wordt de claim eveneens direct goedgekeurd binnen < 100 ms', () => {
    const dealNaSlag6 = verwijderGespeeldeSlagen(startDeal, [
      slag1,
      slag2,
      slag3,
      slag4,
      slag5,
      slag6,
    ]);
    const res6 = evalueerClaim({
      claimendeSpeler: 'south',
      geclaimdeSlagen: 7,
      reedsBehaaldeSlagen: { ns: 5, ew: 1 },
      troef: Kleur.Schoppen,
      aanZet: 'north',
      resterendeHanden: dealNaSlag6,
    });
    expect(res6.isGoedgekeurd).toBe(true);
    expect(res6.eindSlagenNs).toBe(12);
    expect(res6.eindSlagenEw).toBe(1);

    const dealNaSlag7 = verwijderGespeeldeSlagen(startDeal, [
      slag1,
      slag2,
      slag3,
      slag4,
      slag5,
      slag6,
      slag7,
    ]);
    const res7 = evalueerClaim({
      claimendeSpeler: 'south',
      geclaimdeSlagen: 6,
      reedsBehaaldeSlagen: { ns: 6, ew: 1 },
      troef: Kleur.Schoppen,
      aanZet: 'north',
      resterendeHanden: dealNaSlag7,
    });
    expect(res7.isGoedgekeurd).toBe(true);
    expect(res7.eindSlagenNs).toBe(12);
    expect(res7.eindSlagenEw).toBe(1);
  });

  it('3. Directe partiële DDS-solver (berekenExactePartieleDds & berekenExacteDoubleDummySlagen) lost slag 5 exact op als 8 slagen binnen standaard budget', () => {
    const dealNaSlag5 = verwijderGespeeldeSlagen(startDeal, [
      slag1,
      slag2,
      slag3,
      slag4,
      slag5,
    ]);

    const t0 = performance.now();
    const dds = berekenExactePartieleDds({
      deal: dealNaSlag5,
      troef: Kleur.Schoppen,
      aanZet: 'north',
      maxNodes: 40_000,
    });
    const duurMs = performance.now() - t0;

    expect(duurMs).toBeLessThan(100);
    expect(dds).not.toBeNull();
    expect(dds?.nsSlagen).toBe(8);
    expect(dds?.ewSlagen).toBe(0);
    expect(dds?.resterendeSlagen).toBe(8);

    const exact = berekenExacteDoubleDummySlagen(
      dealNaSlag5,
      Kleur.Schoppen,
      'north',
      { maxSteps: 40_000, maxDurationMs: 80 }
    );
    expect(exact).toBe(8);
  });

  it('4. Guardrail: onterechte claim wordt nog steeds afgewezen als dummy de hartens niet kan introeven (geen renonce) of als de 8e slag van een verborgen snit afhangt', () => {
    // Variant A: Zuid heeft 3 harten (♥5 4 3) i.p.v. 1 harten — Noord kan ♥10 en ♥6 niet in dummy introeven,
    // dus Oost maakt ♥B en een tweede hartenslag (max 6 slagen voor NS).
    const geenRenonceDeal: Deal = {
      north: [
        parseKaartCode('SK'),
        parseKaartCode('SQ'),
        parseKaartCode('ST'),
        parseKaartCode('S5'),
        parseKaartCode('HA'),
        parseKaartCode('HT'),
        parseKaartCode('H6'),
        parseKaartCode('CA'),
      ],
      east: [
        parseKaartCode('HJ'),
        parseKaartCode('H9'),
        parseKaartCode('DA'),
        parseKaartCode('D8'),
        parseKaartCode('D7'),
        parseKaartCode('C8'),
        parseKaartCode('C6'),
        parseKaartCode('C2'),
      ],
      south: [
        parseKaartCode('S9'),
        parseKaartCode('S7'),
        parseKaartCode('H5'),
        parseKaartCode('H4'),
        parseKaartCode('H3'),
        parseKaartCode('D9'),
        parseKaartCode('D6'),
        parseKaartCode('C4'),
      ],
      west: [
        parseKaartCode('H8'),
        parseKaartCode('H7'),
        parseKaartCode('DQ'),
        parseKaartCode('D5'),
        parseKaartCode('CJ'),
        parseKaartCode('CT'),
        parseKaartCode('C7'),
        parseKaartCode('C5'),
      ],
    };

    const teHoog = evalueerClaim({
      claimendeSpeler: 'south',
      geclaimdeSlagen: 8,
      reedsBehaaldeSlagen: { ns: 4, ew: 1 },
      troef: Kleur.Schoppen,
      aanZet: 'north',
      resterendeHanden: geenRenonceDeal,
    });
    expect(teHoog.isGoedgekeurd).toBe(false);
    expect(teHoog.reden).toBe('insufficient_tricks');

    // 6 slagen (♠K Q T 5 + ♥A + ♣A) is daarentegen wel 100% gegarandeerd
    const veilig6 = evalueerClaim({
      claimendeSpeler: 'south',
      geclaimdeSlagen: 6,
      reedsBehaaldeSlagen: { ns: 4, ew: 1 },
      troef: Kleur.Schoppen,
      aanZet: 'north',
      resterendeHanden: geenRenonceDeal,
    });
    expect(veilig6.isGoedgekeurd).toBe(true);
    expect(veilig6.geaccepteerdeSlagen).toBe(6);

    // Variant B (Anti-Glazen-Bol met 0 vijandige troeven):
    // Noord heeft ♠AK ♥32 ♦A ♣2, Zuid heeft ♠76 ♥AQ ♦2 ♣3, Oost heeft ♥K9 ♦KQ ♣AK, West heeft ♥87 ♦JT ♣QJ.
    // 6 slagen hangt af van de ♥-snit op Oost -> claim van 6 moet afgewezen blijven, claim van 5 goedgekeurd.
    const snitZonderVijandTroef: Deal = {
      north: [
        parseKaartCode('SA'),
        parseKaartCode('SK'),
        parseKaartCode('H3'),
        parseKaartCode('H2'),
        parseKaartCode('DA'),
        parseKaartCode('C2'),
      ],
      south: [
        parseKaartCode('S7'),
        parseKaartCode('S6'),
        parseKaartCode('HA'),
        parseKaartCode('HQ'),
        parseKaartCode('D2'),
        parseKaartCode('C3'),
      ],
      east: [
        parseKaartCode('HK'),
        parseKaartCode('H9'),
        parseKaartCode('DK'),
        parseKaartCode('DQ'),
        parseKaartCode('CA'),
        parseKaartCode('CK'),
      ],
      west: [
        parseKaartCode('H8'),
        parseKaartCode('H7'),
        parseKaartCode('DJ'),
        parseKaartCode('DT'),
        parseKaartCode('CQ'),
        parseKaartCode('CJ'),
      ],
    };

    const glazenBolAfgewezen = evalueerClaim({
      claimendeSpeler: 'north',
      geclaimdeSlagen: 6,
      reedsBehaaldeSlagen: { ns: 5, ew: 2 },
      troef: Kleur.Schoppen,
      aanZet: 'north',
      resterendeHanden: snitZonderVijandTroef,
    });
    expect(glazenBolAfgewezen.isGoedgekeurd).toBe(false);
    expect(glazenBolAfgewezen.reden).toBe('insufficient_tricks');
  });
});
