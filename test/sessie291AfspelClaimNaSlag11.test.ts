import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  detecteerRobotClaim,
  evalueerClaim,
} from '../src/engine/bridge/claimEngine';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import type { SlagVoltooid } from '../src/engine/table/gameTable';

const PBN_PATH = path.resolve(
  __dirname,
  'ai-regressie/afspel/003-claim-nog-1-slag-na-slag-11.pbn'
);

const SUIT_MAP: Record<string, Kleur> = {
  S: Kleur.Schoppen,
  H: Kleur.Harten,
  D: Kleur.Ruiten,
  C: Kleur.Klaveren,
};

const RANK_MAP: Record<string, Rang> = {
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

const RANG_WAARDE: Record<Rang, number> = {
  [Rang.Aas]: 14,
  [Rang.Heer]: 13,
  [Rang.Vrouw]: 12,
  [Rang.Boer]: 11,
  [Rang.Tien]: 10,
  [Rang.Negen]: 9,
  [Rang.Acht]: 8,
  [Rang.Zeven]: 7,
  [Rang.Zes]: 6,
  [Rang.Vijf]: 5,
  [Rang.Vier]: 4,
  [Rang.Drie]: 3,
  [Rang.Twee]: 2,
};

const NEXT_SPELER: Record<Speler, Speler> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

const SEAT_MAP: Record<string, Speler> = {
  N: 'north',
  E: 'east',
  S: 'south',
  W: 'west',
};

function parseHand(handStr: string): Kaart[] {
  const [s, h, d, c] = handStr.split('.');
  const out: Kaart[] = [];
  for (const [str, kleur] of [
    [s, Kleur.Schoppen],
    [h, Kleur.Harten],
    [d, Kleur.Ruiten],
    [c, Kleur.Klaveren],
  ] as const) {
    for (const ch of str) {
      const rang = RANK_MAP[ch];
      if (!rang) throw new Error(`Onbekende rang '${ch}' in hand '${handStr}'`);
      out.push({ kleur, rang });
    }
  }
  return out;
}

function parsePbnDeal(pbn: string): Deal {
  const match = pbn.match(/\[Deal\s+"([NESW]):([^"]+)"\]/);
  if (!match) throw new Error('Deal tag ontbreekt in PBN');
  const startSeat = SEAT_MAP[match[1]];
  const parts = match[2].trim().split(/\s+/);
  const deal = {} as Record<Speler, Kaart[]>;
  let seat = startSeat;
  for (const part of parts) {
    deal[seat] = parseHand(part);
    seat = NEXT_SPELER[seat];
  }
  return deal;
}

function parsePbnPlay(pbn: string): { openingLeader: Speler; tricks: string[][] } {
  const playHeader = pbn.match(/\[Play\s+"([NESW])"\]/);
  if (!playHeader) throw new Error('Play tag ontbreekt in PBN');
  const openingLeader = SEAT_MAP[playHeader[1]];
  const afterPlay = pbn.slice((playHeader.index ?? 0) + playHeader[0].length);
  const lines = afterPlay
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('['));
  const tricks: string[][] = [];
  for (const line of lines) {
    if (line.startsWith('*') || line.startsWith('{')) break;
    const tokens = line.split(/\s+/);
    if (tokens.length === 4) tricks.push(tokens);
  }
  return { openingLeader, tricks };
}

function replayTricks(
  deal: Deal,
  openingLeader: Speler,
  tricks: string[][],
  troef: Kleur,
  aantalSlagen: number
): {
  resterendeHanden: Deal;
  aanZet: Speler;
  slagenStand: { ns: number; ew: number };
  gespeeldeSlagen: SlagVoltooid[];
} {
  const handen: Record<Speler, Kaart[]> = {
    north: [...deal.north],
    east: [...deal.east],
    south: [...deal.south],
    west: [...deal.west],
  };
  let leader = openingLeader;
  let ns = 0;
  let ew = 0;
  const gespeeldeSlagen: SlagVoltooid[] = [];

  for (let t = 0; t < aantalSlagen; t++) {
    let speler = leader;
    const kaarten: Array<{ speler: Speler; kaart: Kaart }> = [];
    for (const code of tricks[t]) {
      const kleur = SUIT_MAP[code[0]];
      const rang = RANK_MAP[code[1]];
      const idx = handen[speler].findIndex((c) => c.kleur === kleur && c.rang === rang);
      if (idx === -1) {
        throw new Error(`Slag ${t + 1}: ${speler} bezit kaart ${code} niet`);
      }
      const [gespeeld] = handen[speler].splice(idx, 1);
      kaarten.push({ speler, kaart: gespeeld });
      speler = NEXT_SPELER[speler];
    }

    let beste = kaarten[0];
    const leadKleur = beste.kaart.kleur;
    for (let i = 1; i < kaarten.length; i++) {
      const cand = kaarten[i];
      const besteTroef = beste.kaart.kleur === troef;
      const candTroef = cand.kaart.kleur === troef;
      if (candTroef && !besteTroef) {
        beste = cand;
      } else if (candTroef && besteTroef && RANG_WAARDE[cand.kaart.rang] > RANG_WAARDE[beste.kaart.rang]) {
        beste = cand;
      } else if (
        !besteTroef &&
        cand.kaart.kleur === leadKleur &&
        RANG_WAARDE[cand.kaart.rang] > RANG_WAARDE[beste.kaart.rang]
      ) {
        beste = cand;
      }
    }

    gespeeldeSlagen.push({
      bieders: {
        north: kaarten.find((k) => k.speler === 'north')?.kaart ?? null,
        east: kaarten.find((k) => k.speler === 'east')?.kaart ?? null,
        south: kaarten.find((k) => k.speler === 'south')?.kaart ?? null,
        west: kaarten.find((k) => k.speler === 'west')?.kaart ?? null,
      },
      kaarten,
      uitkomer: leader,
      voorgespeeldeKleur: leadKleur,
      troef,
      winnaar: beste.speler,
      winnendeKaart: beste.kaart,
      reden: beste.kaart.kleur === troef ? 'hoogste_troef' : 'hoogste_voorgespeelde_kleur',
    });

    leader = beste.speler;
    if (leader === 'north' || leader === 'south') ns++;
    else ew++;
  }

  return {
    resterendeHanden: handen,
    aanZet: leader,
    slagenStand: { ns, ew },
    gespeeldeSlagen,
  };
}

describe('Sessie 291 — Claim-begrenzing na slag 11 & vrije winnaar vóór introeven (afspel/003)', () => {
  const pbnContent = fs.readFileSync(PBN_PATH, 'utf8');
  const volledigeDeal = parsePbnDeal(pbnContent);
  const { openingLeader, tricks } = parsePbnPlay(pbnContent);

  it('1. detecteerRobotClaim geeft null na slag 11 (R = 2) en na slag 12 (R = 1) op afspel/003', () => {
    const naSlag11 = replayTricks(volledigeDeal, openingLeader, tricks, Kleur.Schoppen, 11);
    expect(naSlag11.aanZet).toBe('east');
    expect(naSlag11.slagenStand).toEqual({ ns: 3, ew: 8 });
    expect(naSlag11.resterendeHanden.east).toHaveLength(2);

    const claimNa11 = detecteerRobotClaim({
      robotSpeler: 'east',
      leider: 'east',
      mensPositie: 'south',
      huidigeSlagLengte: 0,
      reedsBehaaldeSlagen: naSlag11.slagenStand,
      troef: Kleur.Schoppen,
      aanZet: naSlag11.aanZet,
      resterendeHanden: naSlag11.resterendeHanden,
    });

    // Geen automatische robot-claim meer voor de laatste 2 slagen (R < 3)
    expect(claimNa11).toBeNull();

    const naSlag12 = replayTricks(volledigeDeal, openingLeader, tricks, Kleur.Schoppen, 12);
    expect(naSlag12.resterendeHanden.west).toHaveLength(1);
    const claimNa12 = detecteerRobotClaim({
      robotSpeler: naSlag12.aanZet,
      leider: 'east',
      mensPositie: 'south',
      huidigeSlagLengte: 0,
      reedsBehaaldeSlagen: naSlag12.slagenStand,
      troef: Kleur.Schoppen,
      aanZet: naSlag12.aanZet,
      resterendeHanden: naSlag12.resterendeHanden,
    });
    expect(claimNa12).toBeNull();
  });

  it('2. evalueerClaim op het eindspel (R = 2 en R = 1) keurt een waterdichte claim van 2 goed en begrenst altijd op <= R en <= gegarandeerde slagen', () => {
    const naSlag11 = replayTricks(volledigeDeal, openingLeader, tricks, Kleur.Schoppen, 11);

    // Handmatige/geëvalueerde claim van 2 slagen op dat punt is waterdicht (♦H + ♠A)
    const geldig2 = evalueerClaim({
      claimendeSpeler: 'east',
      geclaimdeSlagen: 2,
      reedsBehaaldeSlagen: naSlag11.slagenStand,
      troef: Kleur.Schoppen,
      aanZet: 'east',
      resterendeHanden: naSlag11.resterendeHanden,
    });
    expect(geldig2.isGoedgekeurd).toBe(true);
    expect(geldig2.geaccepteerdeSlagen).toBe(2);
    expect(geldig2.ddsGarandeertSlagen).toBe(2);
    expect(geldig2.eindSlagenNs).toBe(3);
    expect(geldig2.eindSlagenEw).toBe(10);

    // Meer claimen dan resterende slagen (3 > R=2) wordt altijd afgewezen in NL, EN en FR
    for (const taal of ['nl', 'en', 'fr'] as const) {
      const teVeel = evalueerClaim({
        claimendeSpeler: 'east',
        geclaimdeSlagen: 3,
        reedsBehaaldeSlagen: naSlag11.slagenStand,
        troef: Kleur.Schoppen,
        aanZet: 'east',
        resterendeHanden: naSlag11.resterendeHanden,
        taal,
      });
      expect(teVeel.isGoedgekeurd).toBe(false);
      expect(teVeel.geaccepteerdeSlagen).toBe(0);
      expect(teVeel.reden).toBe('insufficient_tricks');
    }

    // Eindspel met R = 2 waarin ♦A nog bij NZ zit -> maximaal 1 slag zeker, claim 2 wordt afgewezen
    const maarEenZeker: Deal = {
      north: [
        { kleur: Kleur.Ruiten, rang: Rang.Aas },
        { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
      ],
      east: [
        { kleur: Kleur.Ruiten, rang: Rang.Heer },
        { kleur: Kleur.Ruiten, rang: Rang.Zes },
      ],
      south: [
        { kleur: Kleur.Ruiten, rang: Rang.Acht },
        { kleur: Kleur.Klaveren, rang: Rang.Aas },
      ],
      west: [
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        { kleur: Kleur.Klaveren, rang: Rang.Heer },
      ],
    };
    const overClaim = evalueerClaim({
      claimendeSpeler: 'east',
      geclaimdeSlagen: 2,
      reedsBehaaldeSlagen: { ns: 3, ew: 8 },
      troef: Kleur.Schoppen,
      aanZet: 'east',
      resterendeHanden: maarEenZeker,
    });
    expect(overClaim.isGoedgekeurd).toBe(false);
    expect(overClaim.ddsGarandeertSlagen).toBeLessThanOrEqual(1);
    expect(overClaim.geaccepteerdeSlagen).toBe(0);

    const veilige1 = evalueerClaim({
      claimendeSpeler: 'east',
      geclaimdeSlagen: 1,
      reedsBehaaldeSlagen: { ns: 3, ew: 8 },
      troef: Kleur.Schoppen,
      aanZet: 'east',
      resterendeHanden: maarEenZeker,
    });
    expect(veilige1.isGoedgekeurd).toBe(true);
    expect(veilige1.geaccepteerdeSlagen).toBe(1);
  });

  it('3. Guardrail: detecteerRobotClaim blijft werken bij R = 3 met waterdichte topkaarten', () => {
    const dealR3: Deal = {
      east: [
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        { kleur: Kleur.Schoppen, rang: Rang.Heer },
        { kleur: Kleur.Ruiten, rang: Rang.Aas },
      ],
      west: [
        { kleur: Kleur.Klaveren, rang: Rang.Twee },
        { kleur: Kleur.Klaveren, rang: Rang.Drie },
        { kleur: Kleur.Klaveren, rang: Rang.Vier },
      ],
      north: [
        { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
        { kleur: Kleur.Harten, rang: Rang.Heer },
        { kleur: Kleur.Ruiten, rang: Rang.Heer },
      ],
      south: [
        { kleur: Kleur.Schoppen, rang: Rang.Boer },
        { kleur: Kleur.Harten, rang: Rang.Vrouw },
        { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
      ],
    };
    const claimR3 = detecteerRobotClaim({
      robotSpeler: 'east',
      leider: 'east',
      mensPositie: 'south',
      huidigeSlagLengte: 0,
      reedsBehaaldeSlagen: { ns: 3, ew: 7 },
      troef: 'sans_atout',
      aanZet: 'east',
      resterendeHanden: dealR3,
    });
    expect(claimR3).not.toBeNull();
    expect(claimR3?.geclaimdeSlagen).toBe(3);
  });

  it('4. Afspeel-AI (DEC_RUFF_IN_SHORT_HAND) incasseert op slag 12 eerst vrije winnaar ♦H i.p.v. kleine ♦6', async () => {
    const naSlag11 = replayTricks(volledigeDeal, openingLeader, tricks, Kleur.Schoppen, 11);
    const eastBot = new RobotSpeler('e', 'O', 'east', {
      hand: [...naSlag11.resterendeHanden.east],
      thinkingDelayMs: 0,
    });

    const keuze = await eastBot.kiesSpeelKaart([], [...naSlag11.resterendeHanden.east], {
      troef: Kleur.Schoppen,
      positie: 'east',
      deal: volledigeDeal,
      huidigeSlagSpelers: [],
      gespeeldeSlagen: naSlag11.gespeeldeSlagen,
      dummy: [...naSlag11.resterendeHanden.west],
      dummyPositie: 'west',
      leiderPositie: 'east',
      biedverloop: [],
      contract: '4♠',
      trickNumber: 12,
    });

    expect(keuze).toEqual({ kleur: Kleur.Ruiten, rang: Rang.Heer });
  });

  it('5. Guardrail afspeel-AI: als ♦A nog uit is (♦H geen vrije winnaar), speelt leider wel kleine ♦6 om in te troeven', async () => {
    const eastBot = new RobotSpeler('e', 'O', 'east', {
      hand: [
        { kleur: Kleur.Ruiten, rang: Rang.Heer },
        { kleur: Kleur.Ruiten, rang: Rang.Zes },
      ],
      thinkingDelayMs: 0,
    });

    // Geen ♦A in gespeeldeSlagen -> ♦H is NIET vrij; kleine ♦6 moet worden gespeeld om in dummy in te troeven
    const keuze = await eastBot.kiesSpeelKaart(
      [],
      [
        { kleur: Kleur.Ruiten, rang: Rang.Heer },
        { kleur: Kleur.Ruiten, rang: Rang.Zes },
      ],
      {
        troef: Kleur.Schoppen,
        positie: 'east',
        huidigeSlagSpelers: [],
        gespeeldeSlagen: [],
        dummy: [
          { kleur: Kleur.Schoppen, rang: Rang.Aas },
          { kleur: Kleur.Klaveren, rang: Rang.Heer },
        ],
        dummyPositie: 'west',
        leiderPositie: 'east',
        biedverloop: [],
        contract: '4♠',
        trickNumber: 12,
      }
    );

    expect(keuze).toEqual({ kleur: Kleur.Ruiten, rang: Rang.Zes });
  });
});
