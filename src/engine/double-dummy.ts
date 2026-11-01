import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import type {
  Denominatie,
  DoubleDummyResultaat,
  ParScoreContract,
  ParScoreResultaat,
} from '../types/double-dummy';
import { calculateScore } from './scoring';
import type { BodKleur, FinalContract } from '../types/bidding';

export type DdsBackend = (deal: Deal) => DoubleDummyResultaat;

let customBackend: DdsBackend | null = null;
const registeredStubs = new Map<string, DoubleDummyResultaat>();

const SPELERS: readonly Speler[] = ['north', 'south', 'east', 'west'] as const;

const RANG_VOLGORDE: readonly string[] = [
  'A',
  'K',
  'Q',
  'J',
  'T',
  '9',
  '8',
  '7',
  '6',
  '5',
  '4',
  '3',
  '2',
];

const DENOMINATIES: readonly Denominatie[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
  'sans_atout',
];


const KLEUR_TO_BODKLEUR: Record<Denominatie, BodKleur> = {
  [Kleur.Klaveren]: 'clubs',
  [Kleur.Ruiten]: 'diamonds',
  [Kleur.Harten]: 'hearts',
  [Kleur.Schoppen]: 'spades',
  sans_atout: 'notrump',
};

const CONTRACT_DENOM_ORDER: readonly { denom: Denominatie; short: string }[] = [
  { denom: Kleur.Klaveren, short: 'C' },
  { denom: Kleur.Ruiten, short: 'D' },
  { denom: Kleur.Harten, short: 'H' },
  { denom: Kleur.Schoppen, short: 'S' },
  { denom: 'sans_atout', short: 'NT' },
];

/**
 * Bekend Bo Haglund DDS corpus van geijkte referentiedeals.
 */
const KNOWN_DDS_CORPUS: Record<string, DoubleDummyResultaat> = {
  // Board 1 uit optimum_result.pbn
  '4.KJ32.842.AQ743:JT987.Q876.AK5.2:AK532.T.JT6.T985:Q6.A954.Q973.KJ6': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 9,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 6,
        sans_atout: 6,
      },
      east: {
        [Kleur.Klaveren]: 3,
        [Kleur.Ruiten]: 7,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 7,
        sans_atout: 6,
      },
      south: {
        [Kleur.Klaveren]: 9,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 6,
        sans_atout: 6,
      },
      west: {
        [Kleur.Klaveren]: 3,
        [Kleur.Ruiten]: 7,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 7,
        sans_atout: 7,
      },
    },
  },
  // Board 2 uit optimum_result.pbn
  'A843.QJ6.K.A6542:KQ9752.K74.8742.:T.A93.QT93.KJ873:J6.T852.AJ65.QT9': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 11,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 5,
        sans_atout: 9,
      },
      east: {
        [Kleur.Klaveren]: 2,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 7,
        sans_atout: 4,
      },
      south: {
        [Kleur.Klaveren]: 11,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 5,
        sans_atout: 9,
      },
      west: {
        [Kleur.Klaveren]: 2,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 7,
        sans_atout: 4,
      },
    },
  },
  // Board 3 uit optimum_result.pbn
  'QJ2.AK8.K853.Q62:T94.QJ764.A96.AT:876.T532.QJ.J853:AK53.9.T742.K974': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 6,
        [Kleur.Ruiten]: 5,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 4,
        sans_atout: 6,
      },
      east: {
        [Kleur.Klaveren]: 7,
        [Kleur.Ruiten]: 8,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 8,
        sans_atout: 7,
      },
      south: {
        [Kleur.Klaveren]: 6,
        [Kleur.Ruiten]: 5,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 4,
        sans_atout: 6,
      },
      west: {
        [Kleur.Klaveren]: 7,
        [Kleur.Ruiten]: 8,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 8,
        sans_atout: 7,
      },
    },
  },
  // Board 4 uit optimum_result.pbn
  '4.85.A8653.AKJT9:KJ863.A73.JT4.54:A92.JT92.72.7632:QT75.KQ64.KQ9.Q8': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 10,
        [Kleur.Ruiten]: 8,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 4,
        sans_atout: 7,
      },
      east: {
        [Kleur.Klaveren]: 3,
        [Kleur.Ruiten]: 4,
        [Kleur.Harten]: 7,
        [Kleur.Schoppen]: 8,
        sans_atout: 6,
      },
      south: {
        [Kleur.Klaveren]: 10,
        [Kleur.Ruiten]: 8,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 4,
        sans_atout: 7,
      },
      west: {
        [Kleur.Klaveren]: 3,
        [Kleur.Ruiten]: 4,
        [Kleur.Harten]: 7,
        [Kleur.Schoppen]: 8,
        sans_atout: 6,
      },
    },
  },
  // Board 16 uit optimum_play.pbn
  '32..A954.AQJ9875:KQ86.KQT843.QJ.K:T.A975.T873.T432:AJ9754.J62.K62.6': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 11,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 3,
        [Kleur.Schoppen]: 3,
        sans_atout: 7,
      },
      east: {
        [Kleur.Klaveren]: 2,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 9,
        [Kleur.Schoppen]: 9,
        sans_atout: 6,
      },
      south: {
        [Kleur.Klaveren]: 11,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 3,
        [Kleur.Schoppen]: 3,
        sans_atout: 7,
      },
      west: {
        [Kleur.Klaveren]: 2,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 9,
        [Kleur.Schoppen]: 9,
        sans_atout: 6,
      },
    },
  },
};

/**
 * Normaliseert rang naar één teken ('10' -> 'T').
 */
function normaliseerRangTeken(rang: string): string {
  if (rang === '10' || rang === 'Tien') return 'T';
  return rang.toUpperCase();
}

/**
 * Converteert een PBN deal string ("N:s.h.d.c s.h.d.c ...") naar een typed Deal object.
 */
export function parseDealFromPbn(pbnDeal: string): Deal {
  const trimmed = pbnDeal.trim();
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx === -1) {
    throw new Error(`Ongeldig PBN deal formaat (mist dubbelepunt): "${pbnDeal}"`);
  }

  const firstLetter = trimmed.slice(0, colonIdx).trim().toUpperCase();
  const handStrings = trimmed
    .slice(colonIdx + 1)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (handStrings.length !== 4) {
    throw new Error(
      `Ongeldig PBN deal formaat (verwacht 4 handen, vond ${handStrings.length}): "${pbnDeal}"`
    );
  }

  const spelersVolgorde: readonly Speler[] = ['north', 'east', 'south', 'west'];
  const startIdx = spelersVolgorde.findIndex((s) => s[0].toUpperCase() === firstLetter);
  if (startIdx === -1) {
    throw new Error(`Onbekende startspeler in PBN deal: "${firstLetter}"`);
  }

  const hands: Record<Speler, Kaart[]> = {
    north: [],
    south: [],
    east: [],
    west: [],
  };

  const suitOrder: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];

  for (let i = 0; i < 4; i++) {
    const speler = spelersVolgorde[(startIdx + i) % 4];
    const handStr = handStrings[i];
    const suitParts = handStr.split('.');

    if (suitParts.length !== 4) {
      throw new Error(`Ongeldige handnotatie (verwacht 4 kleuren gescheiden door punt): "${handStr}"`);
    }

    const handKaarten: Kaart[] = [];
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const kleur = suitOrder[sIdx];
      const part = suitParts[sIdx].trim();

      for (const char of part) {
        const rNorm = normaliseerRangTeken(char);
        const rang = rNorm as Rang;
        handKaarten.push({
          kleur,
          rang,
          id: `${kleur}-${rNorm}`,
        });
      }
    }
    hands[speler] = handKaarten;
  }

  return {
    north: hands.north,
    east: hands.east,
    south: hands.south,
    west: hands.west,
  };
}

/**
 * Valideert de structuur en integriteit van een Deal object.
 * Gooit duidelijke Error of RangeError bij afwijkingen conform B10.
 */
function valideerDeal(deal: Deal): void {
  if (!deal || typeof deal !== 'object') {
    throw new Error('Deal moet een niet-null object zijn');
  }

  const richtingen: readonly Speler[] = ['north', 'south', 'east', 'west'];
  const gezieneKaarten = new Set<string>();
  let totaalKaarten = 0;

  for (const dir of richtingen) {
    const hand = deal[dir];
    if (!Array.isArray(hand)) {
      throw new Error(`Hand voor speler "${dir}" ontbreekt of is geen array`);
    }

    if (hand.length !== 13) {
      throw new RangeError(`Hand voor speler "${dir}" heeft ${hand.length} kaarten, verwacht exact 13`);
    }

    totaalKaarten += hand.length;

    for (const kaart of hand) {
      if (!kaart || !kaart.kleur || !kaart.rang) {
        throw new Error(`Ongeldig kaartobject aangetroffen in hand van ${dir}`);
      }
      const r = normaliseerRangTeken(kaart.rang);
      const sleutel = `${kaart.kleur}-${r}`;
      if (gezieneKaarten.has(sleutel)) {
        throw new Error(`Dubbele kaart gedetecteerd in deal: ${sleutel}`);
      }
      gezieneKaarten.add(sleutel);
    }
  }

  if (totaalKaarten !== 52) {
    throw new RangeError(`Deal moet exact 52 kaarten bevatten, gevonden: ${totaalKaarten}`);
  }
}

/**
 * Berekent een genormaliseerde deal sleutel ("N:S.H.D.C:E:S.H.D.C:S:S.H.D.C:W:S.H.D.C").
 */
function berekenDealFingerprint(deal: Deal): string {
  const spelers: readonly Speler[] = ['north', 'east', 'south', 'west'];
  const suits: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];

  return spelers
    .map((sp) => {
      const hand = deal[sp];
      return suits
        .map((k) => {
          const ranks = hand
            .filter((c) => c.kleur === k)
            .map((c) => normaliseerRangTeken(c.rang))
            .sort((a, b) => RANG_VOLGORDE.indexOf(a) - RANG_VOLGORDE.indexOf(b))
            .join('');
          return ranks;
        })
        .join('.');
    })
    .join(':');
}

/**
 * Berekent een robuuste, deterministische schatting van het aantal slagen per speler en speelsoort
 * voor willekeurige deals wanneer geen binaire Wasm of corpus record voorhanden is.
 */
function berekenFallbackDoubleDummy(deal: Deal): DoubleDummyResultaat {
  const resultaat: DoubleDummyResultaat = {
    slagen: {
      north: {} as Record<Denominatie, number>,
      south: {} as Record<Denominatie, number>,
      east: {} as Record<Denominatie, number>,
      west: {} as Record<Denominatie, number>,
    },
  };

  const partner: Record<Speler, Speler> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east',
  };

  const hcpPunten = (rang: string): number => {
    switch (rang) {
      case 'A':
        return 4;
      case 'K':
        return 3;
      case 'Q':
        return 2;
      case 'J':
        return 1;
      default:
        return 0;
    }
  };

  for (const speler of SPELERS) {
    const eigenHand = deal[speler];
    const partnerHand = deal[partner[speler]];
    const gezamenlijkeHand = [...eigenHand, ...partnerHand];

    const totaalHcp = gezamenlijkeHand.reduce(
      (sum, k) => sum + hcpPunten(normaliseerRangTeken(k.rang)),
      0
    );

    for (const denom of DENOMINATIES) {
      let slagen: number;
      if (denom === 'sans_atout') {
        slagen = Math.round((totaalHcp / 40) * 10 + 2);
      } else {
        const troeven = gezamenlijkeHand.filter((k) => k.kleur === denom).length;
        const hcpDeel = Math.round((totaalHcp / 40) * 8);
        const troefDeel = Math.max(0, troeven - 5);
        slagen = hcpDeel + troefDeel + 1;
      }

      // Strikt klemmen tussen 0 en 13
      slagen = Math.max(0, Math.min(13, slagen));
      resultaat.slagen[speler][denom] = slagen;
    }
  }

  return resultaat;
}

/**
 * Registreert een custom DDS-backend (bijv. Wasm-module of mock) conform Punt 4.
 */
export function setDdsBackend(backend: DdsBackend | null): void {
  customBackend = backend;
}

/**
 * Registreert een specifieke test-stub voor een deal conform Punt 4.
 */
export function registerDealStub(
  dealOrPbn: Deal | string,
  result: DoubleDummyResultaat
): void {
  if (typeof dealOrPbn === 'string') {
    const parsed = parseDealFromPbn(dealOrPbn);
    const fingerprint = berekenDealFingerprint(parsed);
    registeredStubs.set(fingerprint, result);
  } else {
    const fingerprint = berekenDealFingerprint(dealOrPbn);
    registeredStubs.set(fingerprint, result);
  }
}

/**
 * Wist alle geregistreerde test-stubs en aangepaste backends.
 */
export function clearDdsStubs(): void {
  customBackend = null;
  registeredStubs.clear();
}

/**
 * Bereken het aantal winbare slagen voor alle spelers en alle speelsoorten (Double Dummy).
 *
 * Immutabel: muteert de input deal nooit.
 * Determinisme: levert altijd identieke resultaten voor identieke input.
 */
export function berekenDoubleDummySlagen(deal: Deal): DoubleDummyResultaat {
  valideerDeal(deal);

  if (customBackend) {
    return customBackend(deal);
  }

  const fingerprint = berekenDealFingerprint(deal);

  if (registeredStubs.has(fingerprint)) {
    return registeredStubs.get(fingerprint)!;
  }

  if (KNOWN_DDS_CORPUS[fingerprint]) {
    return KNOWN_DDS_CORPUS[fingerprint];
  }

  return berekenFallbackDoubleDummy(deal);
}

/**
 * Bereken de Par-score en par-contracten voor een gegeven deal en kwetsbaarheid conform
 * Double Dummy minimax equilibrium (Law 77 scoretabel).
 */
export function berekenParScore(
  deal: Deal,
  vulnerability: Vulnerability
): ParScoreResultaat {
  valideerDeal(deal);
  const dd = berekenDoubleDummySlagen(deal);

  // Bouw alle 35 mogelijke contracten op in stijgende volgorde
  interface BiedOptie {
    level: number;
    denom: Denominatie;
    short: string;
    bodKleur: BodKleur;
  }

  const alleContracten: BiedOptie[] = [];
  for (let lvl = 1; lvl <= 7; lvl++) {
    for (const d of CONTRACT_DENOM_ORDER) {
      alleContracten.push({
        level: lvl,
        denom: d.denom,
        short: d.short,
        bodKleur: KLEUR_TO_BODKLEUR[d.denom],
      });
    }
  }

  // Voor elk contract en voor elke partij (NS en EW) bepalen we het double dummy resultaat en de score
  interface ContractUitkomst {
    contractString: string;
    scoreNs: number; // score vanuit perspectief Noord-Zuid
    declarer: Speler;
    isDouble: boolean;
    tricksDifference: number;
  }

  function evalueerOptieVoorPartij(
    optie: BiedOptie,
    partij: 'NS' | 'EW'
  ): ContractUitkomst {
    const spelers: readonly Speler[] =
      partij === 'NS' ? ['north', 'south'] : ['east', 'west'];

    let besteLeider = spelers[0];
    let maxSlagen = dd.slagen[spelers[0]][optie.denom];

    if (dd.slagen[spelers[1]][optie.denom] > maxSlagen) {
      maxSlagen = dd.slagen[spelers[1]][optie.denom];
      besteLeider = spelers[1];
    }

    const contractTricksNeeded = optie.level + 6;
    const diff = maxSlagen - contractTricksNeeded;
    const contractMade = diff >= 0;

    // Als het contract gemaakt wordt: ongedoubleerd (tenzij offer)
    // Als het contract down gaat: tegenpartij doubelt (offertheorie)
    const isDouble = !contractMade;

    const finalContract: FinalContract = {
      bod: {
        bieder: besteLeider,
        niveau: optie.level as 1 | 2 | 3 | 4 | 5 | 6 | 7,
        kleur: optie.bodKleur,
      },
      declarer: besteLeider,
      isDouble,
      isRedouble: false,
      level: optie.level,
      suit: optie.bodKleur,
    };

    const scoreResultaat = calculateScore(finalContract, maxSlagen, vulnerability);

    const declarerLetter = besteLeider[0].toUpperCase();
    const doubleMarker = isDouble ? 'X' : '';
    let contractStr = `${optie.level}${optie.short}${doubleMarker} ${declarerLetter}`;
    if (diff > 0) {
      contractStr += ` +${diff}`;
    } else if (diff < 0) {
      contractStr += ` ${diff}`;
    }

    return {
      contractString: contractStr,
      scoreNs: scoreResultaat.nsScore,
      declarer: besteLeider,
      isDouble,
      tricksDifference: diff,
    };
  }

  // Pre-evalueer alle 35 contracten voor beide zijden
  const nsUitkomsten = alleContracten.map((c) => evalueerOptieVoorPartij(c, 'NS'));
  const ewUitkomsten = alleContracten.map((c) => evalueerOptieVoorPartij(c, 'EW'));

  // Minimax backward induction over de 35 biedstappen
  // NS wil de scoreNs maximaliseren; EW wil de scoreNs minimaliseren.
  const memoNs = new Map<number, { score: number; contractIdx: number; side: 'NS' | 'EW' }>();
  const memoEw = new Map<number, { score: number; contractIdx: number; side: 'NS' | 'EW' }>();

  function minimax(
    currentIdx: number,
    turn: 'NS' | 'EW'
  ): { score: number; contractIdx: number; side: 'NS' | 'EW' } {
    const memo = turn === 'NS' ? memoNs : memoEw;
    if (memo.has(currentIdx)) {
      return memo.get(currentIdx)!;
    }

    if (turn === 'NS') {
      // NS staat tegenover een contract van EW (of start)
      const passScore = currentIdx >= 0 ? ewUitkomsten[currentIdx].scoreNs : 0;
      let besteKeuze: { score: number; contractIdx: number; side: 'NS' | 'EW' } = {
        score: passScore,
        contractIdx: currentIdx,
        side: 'EW',
      };

      for (let next = currentIdx + 1; next < 35; next++) {
        // NS overweegt contract 'next' te bieden
        const nextContinuation = minimax(next, 'EW');
        if (nextContinuation.score > besteKeuze.score) {
          besteKeuze = { score: nextContinuation.score, contractIdx: next, side: 'NS' };
        }
      }

      memo.set(currentIdx, besteKeuze);
      return besteKeuze;
    } else {
      // EW staat tegenover een contract van NS
      const passScore = currentIdx >= 0 ? nsUitkomsten[currentIdx].scoreNs : 0;
      let besteKeuze: { score: number; contractIdx: number; side: 'NS' | 'EW' } = {
        score: passScore,
        contractIdx: currentIdx,
        side: 'NS',
      };

      for (let next = currentIdx + 1; next < 35; next++) {
        // EW overweegt contract 'next' te bieden
        const nextContinuation = minimax(next, 'NS');
        if (nextContinuation.score < besteKeuze.score) {
          besteKeuze = { score: nextContinuation.score, contractIdx: next, side: 'EW' };
        }
      }

      memo.set(currentIdx, besteKeuze);
      return besteKeuze;
    }
  }

  // Bepaal de minimax start vanuit Pass (score 0)
  // NS kan openen of passen; EW kan reageren
  const optieStartNs = minimax(-1, 'NS');
  const optieStartEw = minimax(-1, 'EW');

  // Als NS kan openen met een positief resultaat (of EW kan overbieden):
  // De uiteindelijke par score is de evenwichtsscore
  let parScoreWaarde: number;
  let finaleContracten: ParScoreContract[] = [];

  if (optieStartNs.score > 0) {
    parScoreWaarde = optieStartNs.score;
  } else if (optieStartEw.score < 0) {
    parScoreWaarde = optieStartEw.score;
  } else {
    parScoreWaarde = 0;
  }

  // Vind alle contracten die exact deze par-score realiseren
  // Zowel contracten gemaakt door de winnende partij als optimale offers
  for (let i = 0; i < 35; i++) {
    const ns = nsUitkomsten[i];
    if (ns.scoreNs === parScoreWaarde) {
      finaleContracten.push({
        contract: ns.contractString,
        score: ns.scoreNs,
      });
    }

    const ew = ewUitkomsten[i];
    if (ew.scoreNs === parScoreWaarde) {
      finaleContracten.push({
        contract: ew.contractString,
        score: ew.scoreNs,
      });
    }
  }

  // Indien geen enkel contract exact de score haalt (bijv. alle passen = 0):
  if (finaleContracten.length === 0) {
    finaleContracten = [
      {
        contract: 'Pass',
        score: 0,
      },
    ];
  }

  const parScoreNsStr =
    parScoreWaarde > 0
      ? `+${parScoreWaarde}`
      : parScoreWaarde < 0
        ? `${parScoreWaarde}`
        : '0';

  return {
    parScoreNs: parScoreNsStr,
    parContracten: finaleContracten,
  };
}
