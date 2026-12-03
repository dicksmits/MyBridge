import { describe, it, expect } from 'vitest';
import { GameTable as EngineGameTable, type SlagVoltooid } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { detecteerRobotClaim } from '../src/engine/bridge/claimEngine';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import type { Denominatie } from '../src/types/double-dummy';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function kaartSleutel(kaart: Kaart): string {
  return `${kaart.kleur}:${kaart.rang}`;
}

const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const ALLE_RANGEN: readonly Rang[] = [
  Rang.Aas,
  Rang.Heer,
  Rang.Vrouw,
  Rang.Boer,
  Rang.Tien,
  Rang.Negen,
  Rang.Acht,
  Rang.Zeven,
  Rang.Zes,
  Rang.Vijf,
  Rang.Vier,
  Rang.Drie,
  Rang.Twee,
];

/**
 * Vult een partiële eindspelstand (R kaarten per speler) deterministisch aan tot een
 * geldige 52-kaarten deal + (13 - R) reeds gespeelde slagen zodat EngineGameTable en
 * RobotSpeler exact de normale spelflow doorlopen.
 */
function bouwVolledigEindspelContext(opties: {
  resterendeHanden: Deal;
  troef?: Kleur;
  reedsBehaaldNs: number;
  reedsBehaaldEw: number;
}): {
  volledigeDeal: Deal;
  gespeeldeSlagen: SlagVoltooid[];
} {
  const { resterendeHanden, troef, reedsBehaaldNs, reedsBehaaldEw } = opties;
  const R = resterendeHanden.north.length;
  const aantalGespeeld = 13 - R;
  expect(reedsBehaaldNs + reedsBehaaldEw).toBe(aantalGespeeld);

  const gebruikt = new Set<string>();
  for (const sp of ['north', 'east', 'south', 'west'] as const) {
    for (const c of resterendeHanden[sp]) {
      gebruikt.add(kaartSleutel(c));
    }
  }

  const overig: Kaart[] = [];
  for (const kleur of ALLE_KLEUREN) {
    for (const rang of ALLE_RANGEN) {
      const c = k(kleur, rang);
      if (!gebruikt.has(kaartSleutel(c))) {
        overig.push(c);
      }
    }
  }

  expect(overig.length).toBe(aantalGespeeld * 4);

  const volledigeDeal: Deal = {
    north: [...resterendeHanden.north],
    east: [...resterendeHanden.east],
    south: [...resterendeHanden.south],
    west: [...resterendeHanden.west],
  };

  const gespeeldeSlagen: SlagVoltooid[] = [];
  for (let i = 0; i < aantalGespeeld; i++) {
    const kn = overig[i * 4];
    const ke = overig[i * 4 + 1];
    const ks = overig[i * 4 + 2];
    const kw = overig[i * 4 + 3];
    volledigeDeal.north.push(kn);
    volledigeDeal.east.push(ke);
    volledigeDeal.south.push(ks);
    volledigeDeal.west.push(kw);

    const winnaar: Speler = i < reedsBehaaldNs ? 'south' : 'east';
    const winnendeKaart = winnaar === 'south' ? ks : ke;
    gespeeldeSlagen.push({
      bieders: { north: kn, east: ke, south: ks, west: kw },
      kaarten: [
        { speler: 'north', kaart: kn },
        { speler: 'east', kaart: ke },
        { speler: 'south', kaart: ks },
        { speler: 'west', kaart: kw },
      ],
      uitkomer: 'north',
      voorgespeeldeKleur: kn.kleur,
      troef,
      winnaar,
      winnendeKaart,
      reden: 'hoogste_voorgespeelde_kleur',
    });
  }

  return { volledigeDeal, gespeeldeSlagen };
}

async function speelEindspelMetGeweigerdeClaim(opties: {
  resterendeHanden: Deal;
  contractSuit: 'spades' | 'hearts' | 'diamonds' | 'clubs' | 'notrump';
  contractLevel: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  leider: Speler;
  dummy: Speler;
  aanZet: Speler;
  reedsBehaaldNs: number;
  reedsBehaaldEw: number;
}): Promise<{
  slagenNs: number;
  slagenEw: number;
  claimGedetecteerd: boolean;
  gekozenTraces: Array<{ speler: Speler; ruleId?: string }>;
}> {
  const troefMap: Readonly<Record<typeof opties.contractSuit, Kleur | undefined>> = {
    spades: Kleur.Schoppen,
    hearts: Kleur.Harten,
    diamonds: Kleur.Ruiten,
    clubs: Kleur.Klaveren,
    notrump: undefined,
  };
  const denomMap: Readonly<Record<typeof opties.contractSuit, Denominatie>> = {
    spades: Kleur.Schoppen,
    hearts: Kleur.Harten,
    diamonds: Kleur.Ruiten,
    clubs: Kleur.Klaveren,
    notrump: 'sans_atout',
  };

  const troef = troefMap[opties.contractSuit];
  const { volledigeDeal, gespeeldeSlagen } = bouwVolledigEindspelContext({
    resterendeHanden: opties.resterendeHanden,
    troef,
    reedsBehaaldNs: opties.reedsBehaaldNs,
    reedsBehaaldEw: opties.reedsBehaaldEw,
  });

  // Verifieer eerst dat de claim 100% terecht wordt gedetecteerd
  const claimVoorstel = detecteerRobotClaim({
    robotSpeler: opties.aanZet,
    leider: opties.leider,
    mensPositie: 'south',
    huidigeSlagLengte: 0,
    reedsBehaaldeSlagen: { ns: opties.reedsBehaaldNs, ew: opties.reedsBehaaldEw },
    troef: denomMap[opties.contractSuit],
    aanZet: opties.aanZet,
    resterendeHanden: opties.resterendeHanden,
  });

  let claimAfgewezen = false;
  const gekozenTraces: Array<{ speler: Speler; ruleId?: string }> = [];

  const tafel = new EngineGameTable({
    dealer: 'north',
    deal: volledigeDeal,
    spelers: {
      north: new RobotSpeler('n', 'Noord', 'north', {
        hand: volledigeDeal.north,
        thinkingDelayMs: 0,
      }),
      east: new RobotSpeler('e', 'Oost', 'east', {
        hand: volledigeDeal.east,
        thinkingDelayMs: 0,
      }),
      south: new RobotSpeler('s', 'Zuid', 'south', {
        hand: volledigeDeal.south,
        thinkingDelayMs: 0,
      }),
      west: new RobotSpeler('w', 'West', 'west', {
        hand: volledigeDeal.west,
        thinkingDelayMs: 0,
      }),
    },
    events: {
      onVoorSlagStart: (_slagNr, aanBeurt, huidigeHanden) => {
        if (claimAfgewezen) return;
        const voorstel = detecteerRobotClaim({
          robotSpeler: aanBeurt,
          leider: opties.leider,
          mensPositie: 'south',
          huidigeSlagLengte: 0,
          reedsBehaaldeSlagen: { ns: tafel.slagenNs, ew: tafel.slagenEw },
          troef: denomMap[opties.contractSuit],
          aanZet: aanBeurt,
          resterendeHanden: huidigeHanden,
        });
        if (voorstel) {
          tafel.pauzeerVoorClaim();
          // Simuleer gebruiker die de terechte robotclaim weigert ("Weiger & speel uit")
          setTimeout(() => {
            claimAfgewezen = true;
            tafel.hervatNaClaimWeigering();
          }, 0);
        }
      },
      onKaartGespeeld: (speler, _kaart, trace) => {
        gekozenTraces.push({ speler, ruleId: trace?.matchedRuleId });
      },
    },
  });

  tafel.contract = {
    bod: { bieder: opties.leider, niveau: opties.contractLevel, kleur: opties.contractSuit },
    declarer: opties.leider,
    level: opties.contractLevel,
    suit: opties.contractSuit,
    isDouble: false,
    isRedouble: false,
  };
  tafel.leider = opties.leider;
  tafel.dummy = opties.dummy;

  await tafel.speelSpelfase({
    handen: opties.resterendeHanden,
    huidigeSlag: [],
    slagen: gespeeldeSlagen,
    slagenNs: opties.reedsBehaaldNs,
    slagenEw: opties.reedsBehaaldEw,
    huidigeAanBeurt: opties.aanZet,
  });

  return {
    slagenNs: tafel.slagenNs,
    slagenEw: tafel.slagenEw,
    claimGedetecteerd: claimVoorstel !== null,
    gekozenTraces,
  };
}

describe('Sessie 293 — Zorgvuldig uitspelen na geweigerde claim', () => {
  it('1. Robot-leider (Oost) in 3SA deblokkeert ♦H en haalt alle 4 resterende slagen na geweigerde claim (0 slagen voor tegenpartij)', async () => {
    // R = 4, stand NS 3 - EW 6. Oost moet ♦H deblokkeren en daarna ♦2 naar dummy's ♦A-V-B-10 spelen.
    // Onzorgvuldig spel (♣2 of eerst ♦2) geeft 2 tot 4 slagen cadeau aan Noord-Zuid!
    const resterendeHanden: Deal = {
      east: [
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ],
      west: [
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
      ],
      north: [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
      ],
      south: [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
      ],
    };

    const resultaat = await speelEindspelMetGeweigerdeClaim({
      resterendeHanden,
      contractSuit: 'notrump',
      contractLevel: 3,
      leider: 'east',
      dummy: 'west',
      aanZet: 'east',
      reedsBehaaldNs: 3,
      reedsBehaaldEw: 6,
    });

    expect(resultaat.claimGedetecteerd).toBe(true);
    expect(resultaat.slagenEw).toBe(10);
    expect(resultaat.slagenNs).toBe(3); // 0 extra slagen voor de tegenpartij
    expect(
      resultaat.gekozenTraces.some(
        (t) => (t.speler === 'east' || t.speler === 'west') && t.ruleId === 'CLAIM_REJECTED_EXACT_PLAYOUT'
      )
    ).toBe(true);
    expect(
      resultaat.gekozenTraces.some(
        (t) => (t.speler === 'north' || t.speler === 'south') && t.ruleId === 'CLAIM_REJECTED_EXACT_PLAYOUT'
      )
    ).toBe(false);
  });

  it('2. Robot-verdediger (West) tegen 4♥ trekt eerst ♥A voordat hij ♠A-H-V incasseert (0 slagen voor leider)', async () => {
    // R = 4, stand NS 6 - EW 3. Zuid heeft nog de laatste troef ♥2 en is renonce in ♠.
    // Als West ♠A speelt vóór ♥A, troeft Zuid in en incasseert ♦A-H en ♣H (3 slagen weggegeven!).
    const resterendeHanden: Deal = {
      west: [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
      ],
      east: [
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
      ],
      north: [
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
      ],
      south: [
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Heer),
      ],
    };

    const resultaat = await speelEindspelMetGeweigerdeClaim({
      resterendeHanden,
      contractSuit: 'hearts',
      contractLevel: 4,
      leider: 'south',
      dummy: 'north',
      aanZet: 'west',
      reedsBehaaldNs: 6,
      reedsBehaaldEw: 3,
    });

    expect(resultaat.claimGedetecteerd).toBe(true);
    expect(resultaat.slagenEw).toBe(7); // Alle 4 resterende slagen (3 + 4)
    expect(resultaat.slagenNs).toBe(6); // 0 extra slagen voor de leider
    expect(
      resultaat.gekozenTraces.some(
        (t) => (t.speler === 'west' || t.speler === 'east') && t.ruleId === 'CLAIM_REJECTED_EXACT_PLAYOUT'
      )
    ).toBe(true);
  });

  it('3. Robot-leider (Oost) in 4♠ trekt eerst alle vijandelijke troeven en incasseert daarna vrije zijkleuren zonder aftroever (5 resterende slagen)', async () => {
    // R = 5, stand NS 3 - EW 5. Noord heeft nog ♠4 en maar 1 harten (♥2).
    // Oost moet ♠A (en veilig met ♥A-H-V + ♠H) uitspelen zonder ♥ te laten aftroeven door ♠4!
    const resterendeHanden: Deal = {
      east: [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
      ],
      west: [
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ],
      north: [
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
      ],
      south: [
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
      ],
    };

    const resultaat = await speelEindspelMetGeweigerdeClaim({
      resterendeHanden,
      contractSuit: 'spades',
      contractLevel: 4,
      leider: 'east',
      dummy: 'west',
      aanZet: 'east',
      reedsBehaaldNs: 3,
      reedsBehaaldEw: 5,
    });

    expect(resultaat.claimGedetecteerd).toBe(true);
    expect(resultaat.slagenEw).toBe(10); // Alle 5 resterende slagen (5 + 5)
    expect(resultaat.slagenNs).toBe(3); // 0 extra slagen voor NS
  });

  it('4. Robot-leider (Oost) in 3SA steekt via ♦2 over naar dummy’s vrije ♦A-H-V-B i.p.v. een verliezende ♣ te spelen (0 slagen voor tegenpartij)', async () => {
    // R = 4, stand NS 3 - EW 6. Oost heeft geen masterkaart in eigen hand maar wel ♦2 naar dummy's ♦A-H-V-B.
    // Zonder nauwkeurige uitspellogica speelt de fallback een lage ♣ en geeft alle 4 slagen aan NS!
    const resterendeHanden: Deal = {
      east: [
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ],
      west: [
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
      ],
      north: [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
      ],
      south: [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
      ],
    };

    const resultaat = await speelEindspelMetGeweigerdeClaim({
      resterendeHanden,
      contractSuit: 'notrump',
      contractLevel: 3,
      leider: 'east',
      dummy: 'west',
      aanZet: 'east',
      reedsBehaaldNs: 3,
      reedsBehaaldEw: 6,
    });

    expect(resultaat.claimGedetecteerd).toBe(true);
    expect(resultaat.slagenEw).toBe(10); // Alle 4 resterende slagen (6 + 4)
    expect(resultaat.slagenNs).toBe(3); // 0 extra slagen voor NS
  });

  it('5. Robot-leider (Oost) in 4♠ speelt vrije troeven en steekt via ♠3 over naar dummy’s ♠V + ♣A-H i.p.v. ♥2 weg te geven (0 slagen voor NS)', async () => {
    // R = 5, stand NS 3 - EW 5, geen vijandelijke troeven meer.
    // Oost heeft ♠A-H-3 + ♥2-4; dummy (West) heeft ♠V + ♥3-5 + ♣A-H (geen renonce in ♥).
    // Zonder nauwkeurige uitspellogica vermijdt Laag-2 troef bij 0 vijandelijke troeven,
    // speelt ♥2 en geeft 2 slagen (♥A-H) cadeau aan Noord-Zuid!
    const resterendeHanden: Deal = {
      east: [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Vier),
      ],
      west: [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
      ],
      north: [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
      ],
      south: [
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
      ],
    };

    const resultaat = await speelEindspelMetGeweigerdeClaim({
      resterendeHanden,
      contractSuit: 'spades',
      contractLevel: 4,
      leider: 'east',
      dummy: 'west',
      aanZet: 'east',
      reedsBehaaldNs: 3,
      reedsBehaaldEw: 5,
    });

    expect(resultaat.claimGedetecteerd).toBe(true);
    expect(resultaat.slagenEw).toBe(10); // Alle 5 resterende slagen (5 + 5)
    expect(resultaat.slagenNs).toBe(3); // 0 extra slagen voor NS
  });

  it('6. Guardrail: zonder geweigerde claim wordt CLAIM_REJECTED_EXACT_PLAYOUT nooit gebruikt (en niet-claimende kant speelt regulier)', async () => {
    const resterendeHanden: Deal = {
      east: [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
      ],
      west: [
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ],
      north: [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Klaveren, Rang.Aas),
      ],
      south: [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Heer),
      ],
    };

    const { volledigeDeal, gespeeldeSlagen } = bouwVolledigEindspelContext({
      resterendeHanden,
      reedsBehaaldNs: 4,
      reedsBehaaldEw: 6,
    });

    const ruleIds: string[] = [];
    const tafel = new EngineGameTable({
      dealer: 'north',
      deal: volledigeDeal,
      spelers: {
        north: new RobotSpeler('n', 'Noord', 'north', { hand: volledigeDeal.north, thinkingDelayMs: 0 }),
        east: new RobotSpeler('e', 'Oost', 'east', { hand: volledigeDeal.east, thinkingDelayMs: 0 }),
        south: new RobotSpeler('s', 'Zuid', 'south', { hand: volledigeDeal.south, thinkingDelayMs: 0 }),
        west: new RobotSpeler('w', 'West', 'west', { hand: volledigeDeal.west, thinkingDelayMs: 0 }),
      },
      events: {
        onKaartGespeeld: (_sp, _kaart, trace) => {
          if (trace?.matchedRuleId) ruleIds.push(trace.matchedRuleId);
        },
      },
    });

    tafel.contract = {
      bod: { bieder: 'east', niveau: 3, kleur: 'notrump' },
      declarer: 'east',
      level: 3,
      suit: 'notrump',
      isDouble: false,
      isRedouble: false,
    };
    tafel.leider = 'east';
    tafel.dummy = 'west';

    await tafel.speelSpelfase({
      handen: resterendeHanden,
      huidigeSlag: [],
      slagen: gespeeldeSlagen,
      slagenNs: 4,
      slagenEw: 6,
      huidigeAanBeurt: 'east',
    });

    expect(ruleIds).not.toContain('CLAIM_REJECTED_EXACT_PLAYOUT');
  });
});
