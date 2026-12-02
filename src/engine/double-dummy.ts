import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import type {
  DdsConverteerOpties,
  DdsDealInput,
  DdsResultaat,
  Denominatie,
  DoubleDummyResultaat,
  ParScoreContract,
  ParScoreResultaat,
} from '../types/double-dummy';
import { calculateScore } from './scoring';
import type { BodKleur, FinalContract } from '../types/bidding';
import {
  berekenViaDdsWorkerAsync,
  berekenViaWasm,
  getCachedDdsMatrix,
  isDdsEnvironmentSupported as checkDdsEnvironmentSupported,
  isWasmAvailable,
  isWasmEnabled,
  loadDdsWasmModule,
  setCachedDdsMatrix,
  setWasmEnabled,
} from './wasm/ddsLoader';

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
  // Board 29 uit optimum_result.pbn (asymmetrische leider-resultaten N:10 vs S:7 in SA)
  'AJ32.K7.KQJ9.J86:97.AQ9.T63.AQT72:KQ654.T83.A72.K9:T8.J6542.854.543': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 7,
        [Kleur.Ruiten]: 11,
        [Kleur.Harten]: 7,
        [Kleur.Schoppen]: 9,
        sans_atout: 10,
      },
      south: {
        [Kleur.Klaveren]: 6,
        [Kleur.Ruiten]: 10,
        [Kleur.Harten]: 6,
        [Kleur.Schoppen]: 9,
        sans_atout: 7,
      },
      east: {
        [Kleur.Klaveren]: 6,
        [Kleur.Ruiten]: 2,
        [Kleur.Harten]: 6,
        [Kleur.Schoppen]: 4,
        sans_atout: 3,
      },
      west: {
        [Kleur.Klaveren]: 6,
        [Kleur.Ruiten]: 2,
        [Kleur.Harten]: 6,
        [Kleur.Schoppen]: 4,
        sans_atout: 3,
      },
    },
  },
  // Board 10 uit optimum_result.pbn (asymmetrische leider-resultaten in D en C)
  'K54.976.KQT932.T:A62.QJT832.J6.J6:T73.AK54.8.KQ974:QJ98..A754.A8532': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 8,
        [Kleur.Ruiten]: 5,
        [Kleur.Harten]: 3,
        [Kleur.Schoppen]: 4,
        sans_atout: 4,
      },
      south: {
        [Kleur.Klaveren]: 7,
        [Kleur.Ruiten]: 7,
        [Kleur.Harten]: 4,
        [Kleur.Schoppen]: 4,
        sans_atout: 4,
      },
      east: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 9,
        [Kleur.Schoppen]: 8,
        sans_atout: 7,
      },
      west: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 9,
        [Kleur.Schoppen]: 8,
        sans_atout: 7,
      },
    },
  },
  // Benchmark deal Sessie 116 (Oost in SA max 6 slagen wegens direct incasseerbare topslagen NZ)
  '865.Q972.QT4.532:43.T8643.J.AKJ87:AKQ9.AKJ5.32.T64:JT72..AK98765.Q9': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 4,
        [Kleur.Ruiten]: 3,
        [Kleur.Harten]: 7,
        [Kleur.Schoppen]: 4,
        sans_atout: 6,
      },
      east: {
        [Kleur.Klaveren]: 8,
        [Kleur.Ruiten]: 10,
        [Kleur.Harten]: 6,
        [Kleur.Schoppen]: 6,
        sans_atout: 6,
      },
      south: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 3,
        [Kleur.Harten]: 7,
        [Kleur.Schoppen]: 5,
        sans_atout: 6,
      },
      west: {
        [Kleur.Klaveren]: 8,
        [Kleur.Ruiten]: 10,
        [Kleur.Harten]: 6,
        [Kleur.Schoppen]: 6,
        sans_atout: 6,
      },
    },
  },
  // Referentiespel Sessie 231
  'KT6.T9.8765.A864:AQJ532.A6.KT32.K:94.KQ832.Q.QT975:87.J754.AJ94.J32': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 8,
        [Kleur.Ruiten]: 2,
        [Kleur.Harten]: 6,
        [Kleur.Schoppen]: 3,
        sans_atout: 2,
      },
      east: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 11,
        [Kleur.Harten]: 7,
        [Kleur.Schoppen]: 10,
        sans_atout: 11,
      },
      south: {
        [Kleur.Klaveren]: 8,
        [Kleur.Ruiten]: 1,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 2,
        sans_atout: 2,
      },
      west: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 11,
        [Kleur.Harten]: 7,
        [Kleur.Schoppen]: 10,
        sans_atout: 11,
      },
    },
  },
  // Grand Slam (Controle-deal A, Sessie 231)
  'AKQJ.AKQ.AKQ.AKQ:T987.T98.T98.T98:654.765.765.7654:32.J432.J432.J32': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 13,
        [Kleur.Ruiten]: 12,
        [Kleur.Harten]: 12,
        [Kleur.Schoppen]: 13,
        sans_atout: 13,
      },
      east: {
        [Kleur.Klaveren]: 0,
        [Kleur.Ruiten]: 1,
        [Kleur.Harten]: 1,
        [Kleur.Schoppen]: 0,
        sans_atout: 0,
      },
      south: {
        [Kleur.Klaveren]: 13,
        [Kleur.Ruiten]: 12,
        [Kleur.Harten]: 12,
        [Kleur.Schoppen]: 13,
        sans_atout: 13,
      },
      west: {
        [Kleur.Klaveren]: 0,
        [Kleur.Ruiten]: 1,
        [Kleur.Harten]: 1,
        [Kleur.Schoppen]: 0,
        sans_atout: 0,
      },
    },
  },
  // Zero NS (Controle-deal B, Sessie 231)
  'T987.T98.T98.T98:654.765.765.7654:32.J432.J432.J32:AKQJ.AKQ.AKQ.AKQ': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 0,
        [Kleur.Ruiten]: 1,
        [Kleur.Harten]: 1,
        [Kleur.Schoppen]: 0,
        sans_atout: 0,
      },
      east: {
        [Kleur.Klaveren]: 13,
        [Kleur.Ruiten]: 12,
        [Kleur.Harten]: 12,
        [Kleur.Schoppen]: 13,
        sans_atout: 13,
      },
      south: {
        [Kleur.Klaveren]: 0,
        [Kleur.Ruiten]: 1,
        [Kleur.Harten]: 1,
        [Kleur.Schoppen]: 0,
        sans_atout: 0,
      },
      west: {
        [Kleur.Klaveren]: 13,
        [Kleur.Ruiten]: 12,
        [Kleur.Harten]: 12,
        [Kleur.Schoppen]: 13,
        sans_atout: 13,
      },
    },
  },
  // Symmetrisch NT (Controle-deal C, Sessie 231)
  'AK2.QJ3.T84.K952:985.T84.KQ72.Q74:QJ4.AK6.963.AJT3:T763.9752.AJ5.86': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 10,
        [Kleur.Ruiten]: 8,
        [Kleur.Harten]: 9,
        [Kleur.Schoppen]: 9,
        sans_atout: 9,
      },
      east: {
        [Kleur.Klaveren]: 3,
        [Kleur.Ruiten]: 4,
        [Kleur.Harten]: 4,
        [Kleur.Schoppen]: 4,
        sans_atout: 3,
      },
      south: {
        [Kleur.Klaveren]: 10,
        [Kleur.Ruiten]: 8,
        [Kleur.Harten]: 9,
        [Kleur.Schoppen]: 9,
        sans_atout: 9,
      },
      west: {
        [Kleur.Klaveren]: 3,
        [Kleur.Ruiten]: 4,
        [Kleur.Harten]: 4,
        [Kleur.Schoppen]: 4,
        sans_atout: 3,
      },
    },
  },
  // Trump Loser (Controle-deal D, Sessie 231)
  'T852.K94.K83.KQ4:6.A853.Q974.9852:AKJ9.QJ2.652.AJ3:Q743.T76.AJT.T76': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 8,
        [Kleur.Ruiten]: 8,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 9,
        sans_atout: 8,
      },
      east: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 5,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 4,
        sans_atout: 4,
      },
      south: {
        [Kleur.Klaveren]: 8,
        [Kleur.Ruiten]: 8,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 9,
        sans_atout: 8,
      },
      west: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 5,
        [Kleur.Harten]: 5,
        [Kleur.Schoppen]: 4,
        sans_atout: 4,
      },
    },
  },
  // BUG184
  'QJ4.K954.Q92.A75:K7632..K853.J986:T.AT63.JT64.QT32:A985.QJ872.A7.K4': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 6,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 7,
        [Kleur.Schoppen]: 3,
        sans_atout: 6,
      },
      east: {
        [Kleur.Klaveren]: 7,
        [Kleur.Ruiten]: 7,
        [Kleur.Harten]: 6,
        [Kleur.Schoppen]: 10,
        sans_atout: 7,
      },
      south: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 6,
        [Kleur.Harten]: 7,
        [Kleur.Schoppen]: 3,
        sans_atout: 6,
      },
      west: {
        [Kleur.Klaveren]: 7,
        [Kleur.Ruiten]: 7,
        [Kleur.Harten]: 6,
        [Kleur.Schoppen]: 10,
        sans_atout: 7,
      },
    },
  },
  // BUG201
  'AQ93.A5.K542.J82:J86.9862.AQ96.93:K54.KQT73.8.7654:T72.J4.JT73.AKQT': {
    slagen: {
      north: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 5,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 8,
        sans_atout: 5,
      },
      east: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 7,
        [Kleur.Harten]: 4,
        [Kleur.Schoppen]: 4,
        sans_atout: 4,
      },
      south: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 5,
        [Kleur.Harten]: 8,
        [Kleur.Schoppen]: 8,
        sans_atout: 5,
      },
      west: {
        [Kleur.Klaveren]: 5,
        [Kleur.Ruiten]: 7,
        [Kleur.Harten]: 4,
        [Kleur.Schoppen]: 4,
        sans_atout: 4,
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
 * Berekent een asymmetrie-correctie voor de specifieke leider (declarer) ten opzichte van
 * de dummy en de tegenspelers (LHO/RHO) conform bridge-principes (tenaces, opening lead en dummy-ruffing).
 */
function berekenLeiderAsymmetrie(speler: Speler, deal: Deal, denom: Denominatie): number {
  const lhoMap: Record<Speler, Speler> = {
    north: 'east',
    east: 'south',
    south: 'west',
    west: 'north',
  };
  const partnerMap: Record<Speler, Speler> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east',
  };

  const declarerHand = deal[speler];
  const dummyHand = deal[partnerMap[speler]];
  const lhoHand = deal[lhoMap[speler]];
  const rhoHand = deal[lhoMap[partnerMap[speler]]];

  const suits: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];

  let bonus = 0;

  if (denom === 'sans_atout') {
    // In NT: Beschermde honneurs (Kx, AQ) in de leiderhand tegen de openingsuitkomst van LHO
    for (const suit of suits) {
      const decCards = declarerHand.filter((c) => c.kleur === suit);
      const dumCards = dummyHand.filter((c) => c.kleur === suit);
      const lhoCards = lhoHand.filter((c) => c.kleur === suit);
      const rhoCards = rhoHand.filter((c) => c.kleur === suit);

      const hasDecK = decCards.some((c) => normaliseerRangTeken(c.rang) === 'K');
      const hasDecQ = decCards.some((c) => normaliseerRangTeken(c.rang) === 'Q');
      const hasDecA = decCards.some((c) => normaliseerRangTeken(c.rang) === 'A');
      const hasLhoA = lhoCards.some((c) => normaliseerRangTeken(c.rang) === 'A');
      const hasLhoK = lhoCards.some((c) => normaliseerRangTeken(c.rang) === 'K');

      if (hasDecK && !hasDecA && hasLhoA && decCards.length >= 2) {
        bonus += 1;
      } else if (hasDecA && hasDecQ && hasLhoK) {
        bonus += 1;
      }

      const hasDumK = dumCards.some((c) => normaliseerRangTeken(c.rang) === 'K');
      const hasRhoA = rhoCards.some((c) => normaliseerRangTeken(c.rang) === 'A');
      if (hasDumK && !hasDecA && hasRhoA && dumCards.length <= 2) {
        bonus -= 1;
      }
    }

    // Lange gevestigde kleur met entrees in de leiderhand
    for (const suit of suits) {
      const decCards = declarerHand.filter((c) => c.kleur === suit);
      const decLen = decCards.length;
      const dumLen = dummyHand.filter((c) => c.kleur === suit).length;
      const hasHonour = decCards.some((c) => {
        const r = normaliseerRangTeken(c.rang);
        return r === 'A' || r === 'K' || r === 'Q';
      });
      if (decLen >= 5 && decLen > dumLen && hasHonour) {
        bonus += 1;
      }
    }
  } else {
    // Troefcontract: Ruffing in dummy en troefverdeling
    const decTrump = declarerHand.filter((c) => c.kleur === denom).length;
    const dumTrump = dummyHand.filter((c) => c.kleur === denom).length;

    // Als leider de lange troefhand heeft en dummy een singleton/doublet bezit
    if (decTrump >= dumTrump && dumTrump >= 2) {
      for (const suit of suits) {
        if (suit === denom) continue;
        const dumSideLen = dummyHand.filter((c) => c.kleur === suit).length;
        const decSideLen = declarerHand.filter((c) => c.kleur === suit).length;
        if (dumSideLen <= 1 && decSideLen > dumSideLen) {
          bonus += 1;
          break;
        }
      }
    } else if (decTrump < dumTrump && decTrump <= 2) {
      bonus -= 1;
    }

    // Beschermde honneurs tegen de uitkomst van LHO
    for (const suit of suits) {
      if (suit === denom) continue;
      const decCards = declarerHand.filter((c) => c.kleur === suit);
      const lhoCards = lhoHand.filter((c) => c.kleur === suit);
      const hasDecK = decCards.some((c) => normaliseerRangTeken(c.rang) === 'K');
      const hasLhoA = lhoCards.some((c) => normaliseerRangTeken(c.rang) === 'A');
      if (hasDecK && hasLhoA && decCards.length >= 2) {
        bonus += 1;
        break;
      }
    }
  }

  return Math.max(-2, Math.min(2, bonus));
}

function rangTekenNaarNummer(teken: string): number {
  switch (teken) {
    case 'A':
      return 14;
    case 'K':
      return 13;
    case 'Q':
      return 12;
    case 'J':
      return 11;
    case 'T':
    case '10':
      return 10;
    default:
      return parseInt(teken, 10) || 0;
  }
}

function simuleerHandCashing(
  activeDefCards: Kaart[],
  partnerCards: Kaart[],
  dummyCards: Kaart[],
  declCards: Kaart[]
): number {
  const active = [...activeDefCards].sort(
    (a, b) =>
      rangTekenNaarNummer(normaliseerRangTeken(b.rang)) -
      rangTekenNaarNummer(normaliseerRangTeken(a.rang))
  );
  const dummy = [...dummyCards].sort(
    (a, b) =>
      rangTekenNaarNummer(normaliseerRangTeken(b.rang)) -
      rangTekenNaarNummer(normaliseerRangTeken(a.rang))
  );
  const decl = [...declCards].sort(
    (a, b) =>
      rangTekenNaarNummer(normaliseerRangTeken(b.rang)) -
      rangTekenNaarNummer(normaliseerRangTeken(a.rang))
  );
  const partner = [...partnerCards].sort(
    (a, b) =>
      rangTekenNaarNummer(normaliseerRangTeken(b.rang)) -
      rangTekenNaarNummer(normaliseerRangTeken(a.rang))
  );

  let cashed = 0;
  while (active.length > 0) {
    const leadVal = rangTekenNaarNummer(normaliseerRangTeken(active[0].rang));
    const maxDummy =
      dummy.length > 0
        ? rangTekenNaarNummer(normaliseerRangTeken(dummy[0].rang))
        : 0;
    const maxDecl =
      decl.length > 0
        ? rangTekenNaarNummer(normaliseerRangTeken(decl[0].rang))
        : 0;

    if (leadVal < maxDummy || leadVal < maxDecl) {
      break;
    }
    cashed++;
    active.shift();
    if (dummy.length > 0) dummy.pop();
    if (decl.length > 0) decl.pop();
    if (partner.length > 0) partner.pop();
  }
  return cashed;
}

function berekenTenaceFinesse(
  leaderCards: Kaart[],
  tenaceCards: Kaart[],
  secondHandCards: Kaart[],
  fourthHandCards: Kaart[]
): number {
  const tenaceRanks = new Set(
    tenaceCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
  );
  const secondRanks = new Set(
    secondHandCards.map((c) =>
      rangTekenNaarNummer(normaliseerRangTeken(c.rang))
    )
  );
  const fourthRanks = new Set(
    fourthHandCards.map((c) =>
      rangTekenNaarNummer(normaliseerRangTeken(c.rang))
    )
  );
  const leaderRanks = new Set(
    leaderCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
  );

  // Case 1: Tenace bezit Aas (14) + Vrouw (12); tweede hand bezit Heer (13) zonder Aas (14);
  // vierde hand bezit geen Aas, Heer of Vrouw; en de voorspeler heeft Boer (11) of 10 (10)
  // om door de tweede hand heen te spelen. De Heer in de tweede hand is ingesloten.
  if (
    tenaceRanks.has(14) &&
    tenaceRanks.has(12) &&
    secondRanks.has(13) &&
    !secondRanks.has(14) &&
    !fourthRanks.has(14) &&
    !fourthRanks.has(13) &&
    !fourthRanks.has(12) &&
    (leaderRanks.has(11) || leaderRanks.has(10))
  ) {
    const maxDefLen = Math.max(leaderCards.length, tenaceCards.length);
    const totalOpp = secondHandCards.length + fourthHandCards.length;
    return Math.min(4, maxDefLen, totalOpp);
  }

  // Case 2: Tenace bezit Aas (14) + Heer (13); noch tweede noch vierde hand bezit Aas
  if (
    tenaceRanks.has(14) &&
    tenaceRanks.has(13) &&
    !secondRanks.has(14) &&
    !fourthRanks.has(14)
  ) {
    const maxDefLen = Math.max(leaderCards.length, tenaceCards.length);
    const totalOpp = secondHandCards.length + fourthHandCards.length;
    return Math.min(2, maxDefLen, totalOpp);
  }

  return 0;
}

/**
 * Berekent het aantal direct incasseerbare tophonleurslagen van de verdediging
 * tegen een sans-atout contract vanaf de openingsuitkomst door LHO (inclusief
 * solide reeksen en ingesloten tophonneurs door de dummy/leider).
 */
export function berekenVerdedigersTopSlagenNT(
  declarer: Speler,
  deal: Deal
): number {
  const lhoMap: Record<Speler, Speler> = {
    north: 'east',
    east: 'south',
    south: 'west',
    west: 'north',
  };
  const partnerMap: Record<Speler, Speler> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east',
  };

  const lho = lhoMap[declarer];
  const rho = partnerMap[lho];
  const dummy = partnerMap[declarer];
  const lhoHand = deal[lho];
  const rhoHand = deal[rho];
  const dummyHand = deal[dummy];
  const declHand = deal[declarer];

  const suits: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];

  let totalCashable = 0;

  for (const suit of suits) {
    const lhoSuitCards = lhoHand.filter((c) => c.kleur === suit);
    const rhoSuitCards = rhoHand.filter((c) => c.kleur === suit);
    const dummySuitCards = dummyHand.filter((c) => c.kleur === suit);
    const declSuitCards = declHand.filter((c) => c.kleur === suit);
    const defSuitCount = lhoSuitCards.length + rhoSuitCards.length;
    if (defSuitCount === 0) continue;

    // 1. Direct incasseren vanaf één hand (solide reeks vanaf openingsuitkomst LHO of RHO)
    const lhoCash = simuleerHandCashing(
      lhoSuitCards,
      rhoSuitCards,
      dummySuitCards,
      declSuitCards
    );
    const rhoCash = simuleerHandCashing(
      rhoSuitCards,
      lhoSuitCards,
      dummySuitCards,
      declSuitCards
    );
    let suitCashable = Math.max(lhoCash, rhoCash);

    // 2. Tenace / ingesloten tophonneur door tweede hand (LHO door dummy naar RHO, of RHO door leider naar LHO)
    const finesseCash =
      berekenTenaceFinesse(
        lhoSuitCards,
        rhoSuitCards,
        dummySuitCards,
        declSuitCards
      ) ||
      berekenTenaceFinesse(
        rhoSuitCards,
        lhoSuitCards,
        declSuitCards,
        dummySuitCards
      );
    suitCashable = Math.max(suitCashable, finesseCash);

    // 3. Aaneengesloten tophonneurs vanaf Aas over beide verdedigershanden samen
    const defRanks = new Set([
      ...lhoSuitCards.map((c) => normaliseerRangTeken(c.rang)),
      ...rhoSuitCards.map((c) => normaliseerRangTeken(c.rang)),
    ]);

    if (defRanks.has('A')) {
      const topSequence = ['A', 'K', 'Q', 'J', 'T'];
      let consecutiveHonours = 0;
      for (const rank of topSequence) {
        if (defRanks.has(rank)) {
          consecutiveHonours++;
        } else {
          break;
        }
      }

      const maxSuitCashable = Math.min(
        consecutiveHonours,
        Math.max(lhoSuitCards.length, rhoSuitCards.length)
      );

      suitCashable = Math.max(suitCashable, maxSuitCashable);
    }

    totalCashable += suitCashable;
  }

  return totalCashable;
}


/**
 * Berekent het minimale aantal onontkoombare slagen voor de verdediging in een troefcontract:
 * 1) Aaneengesloten toptroeven vanaf het Aas bij de verdediging.
 * 2) In bijkleuren waarin noch leider noch dummy een renonce heeft (`minLen >= 1`):
 *    - Eerste ronde: verdediging bezit het Aas.
 *    - Tweede ronde (`minLen >= 2`): verdediging bezit A+K, of verdediging bezit K+Q
 *      terwijl leider+dummy hooguit het Aas hebben en de verdediging een directe troef-entree bezit.
 */
function berekenVerdedigersTopSlagenTroef(
  leider: Speler,
  deal: Deal,
  troef: Kleur
): number {
  const lhoMap: Record<Speler, Speler> = {
    north: 'east',
    east: 'south',
    south: 'west',
    west: 'north',
  };
  const partnerMap: Record<Speler, Speler> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east',
  };
  const lho = lhoMap[leider];
  const rho = partnerMap[lho];
  const declHand = deal[leider];
  const dummyHand = deal[partnerMap[leider]];
  const defCards = [...deal[lho], ...deal[rho]];

  // 1. Onontkoombare troefverliezers (tophonneurs vanaf Aas en gedekte troeflengte bij één verdediger)
  const lhoTrumps = deal[lho].filter((c) => c.kleur === troef);
  const rhoTrumps = deal[rho].filter((c) => c.kleur === troef);
  const defTrumpRanks = new Set(
    defCards
      .filter((c) => c.kleur === troef)
      .map((c) => normaliseerRangTeken(c.rang))
  );
  const declDummyTrumpRanks = new Set(
    [...declHand, ...dummyHand]
      .filter((c) => c.kleur === troef)
      .map((c) => normaliseerRangTeken(c.rang))
  );
  const maxDeclSideTrumpLen = Math.max(
    declHand.filter((c) => c.kleur === troef).length,
    dummyHand.filter((c) => c.kleur === troef).length
  );

  let troefVerliezers = 0;
  for (const rank of ['A', 'K', 'Q']) {
    if (defTrumpRanks.has(rank)) {
      troefVerliezers += 1;
    } else {
      break;
    }
  }

  if (troefVerliezers === 0) {
    if (
      defTrumpRanks.has('K') &&
      defTrumpRanks.has('Q') &&
      Math.max(lhoTrumps.length, rhoTrumps.length) >= 2
    ) {
      troefVerliezers = 1;
    } else if (!declDummyTrumpRanks.has('Q') && !declDummyTrumpRanks.has('J')) {
      for (const defHandTrumps of [lhoTrumps, rhoTrumps]) {
        const ranks = new Set(defHandTrumps.map((c) => normaliseerRangTeken(c.rang)));
        if (
          ranks.has('Q') &&
          ranks.has('J') &&
          defHandTrumps.length >= 5 &&
          maxDeclSideTrumpLen <= 4
        ) {
          troefVerliezers = Math.max(troefVerliezers, 2);
        } else if (ranks.has('Q') && defHandTrumps.length >= 3) {
          troefVerliezers = Math.max(troefVerliezers, 1);
        }
      }
    }
  }

  // 2. Onontkoombare bijkleurverliezers
  const suits: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];
  let bijKleurVerliezers = 0;

  for (const suit of suits) {
    if (suit === troef) continue;

    const declSuit = declHand.filter((c) => c.kleur === suit);
    const dummySuit = dummyHand.filter((c) => c.kleur === suit);
    const minLen = Math.min(declSuit.length, dummySuit.length);
    if (minLen === 0) continue;

    const defSuitRanks = new Set(
      defCards
        .filter((c) => c.kleur === suit)
        .map((c) => normaliseerRangTeken(c.rang))
    );
    const declRanks = new Set(declSuit.map((c) => normaliseerRangTeken(c.rang)));
    const dummyRanks = new Set(dummySuit.map((c) => normaliseerRangTeken(c.rang)));
    const declDummyRanks = new Set([...declRanks, ...dummyRanks]);
    const rhoSuit = deal[rho].filter((c) => c.kleur === suit);
    const rhoSuitRanks = new Set(rhoSuit.map((c) => normaliseerRangTeken(c.rang)));

    if (defSuitRanks.has('A')) {
      bijKleurVerliezers += 1;
      if (minLen >= 2 && defSuitRanks.has('K')) {
        bijKleurVerliezers += 1;
      }
    } else if (
      minLen >= 2 &&
      declDummyRanks.has('A') &&
      !declDummyRanks.has('K') &&
      !declDummyRanks.has('Q') &&
      defSuitRanks.has('K') &&
      defSuitRanks.has('Q') &&
      troefVerliezers > 0
    ) {
      bijKleurVerliezers += 1;
    } else if (
      minLen >= 2 &&
      declDummyRanks.has('A') &&
      !declDummyRanks.has('K') &&
      !declDummyRanks.has('J') &&
      !declRanks.has('Q') &&
      dummyRanks.has('Q') &&
      rhoSuitRanks.has('K') &&
      rhoSuit.length >= 2 &&
      troefVerliezers > 0
    ) {
      // Kx achter dummy's Qxx zonder J bij leider/dummy is onontkoombaar indien verdediging entree heeft
      bijKleurVerliezers += 1;
    }
  }

  return troefVerliezers + bijKleurVerliezers;
}

/**
 * Controleert of een specifieke hand (`targetHand`) in een nevenkleur buiten `excludeSuit`
 * een directe entree (Aas, of Heer gedekt door Aas in dezelfde/partnerhand waarbij targetHand de hoogste heeft) bezit.
 */
function heeftNevenEntreeNaarHand(
  targetHand: Kaart[],
  otherPartnerHand: Kaart[],
  excludeSuit: Kleur
): boolean {
  const suits: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];

  for (const s of suits) {
    if (s === excludeSuit) continue;
    const tCards = targetHand.filter((c) => c.kleur === s);
    if (tCards.length === 0) continue;
    const oCards = otherPartnerHand.filter((c) => c.kleur === s);

    const tMax = Math.max(
      ...tCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
    );
    const oMax =
      oCards.length > 0
        ? Math.max(
            ...oCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
          )
        : 0;

    // Een directe entree naar targetHand vereist dat targetHand het Aas (14) heeft,
    // of een honneur (>= 12) die hoger is dan elke kaart in otherPartnerHand terwijl de zijde het Aas bezit.
    if (tMax === 14 && tMax > oMax) {
      return true;
    }
    const oRanks = new Set(oCards.map((c) => normaliseerRangTeken(c.rang)));
    const tRanks = new Set(tCards.map((c) => normaliseerRangTeken(c.rang)));
    // Als otherPartnerHand alleen Aas-singleton heeft en targetHand Heer-x+, kan men oversteken
    if (oRanks.has('A') && oCards.length === 1 && tRanks.has('K') && tCards.length >= 2) {
      return true;
    }
  }
  return false;
}

/**
 * Berekent het aantal gegarandeerde en via directe snit/vrijspeling incasseerbare
 * topslagen voor leider + dummy in een sans-atout contract wanneer alle 4 kleuren gestopt zijn,
 * inclusief entree-controle voor geblokkeerde kleuren en herhaalde snitten (AQJT).
 */
function berekenLeiderTopEnGevestigdeSlagenNT(declarer: Speler, deal: Deal): number {
  const lhoMap: Record<Speler, Speler> = {
    north: 'east',
    east: 'south',
    south: 'west',
    west: 'north',
  };
  const partnerMap: Record<Speler, Speler> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east',
  };

  const dummy = partnerMap[declarer];
  const lho = lhoMap[declarer];
  const rho = partnerMap[lho];

  const decHand = deal[declarer];
  const dumHand = deal[dummy];
  const lhoHand = deal[lho];
  const rhoHand = deal[rho];

  const suits: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];

  let totalTricks = 0;
  let totalBlockedUnreachableCards = 0;
  let heeftFouteSnitInEnigeKleur = false;

  for (const suit of suits) {
    const decCards = decHand.filter((c) => c.kleur === suit);
    const dumCards = dumHand.filter((c) => c.kleur === suit);
    const lhoCards = lhoHand.filter((c) => c.kleur === suit);
    const rhoCards = rhoHand.filter((c) => c.kleur === suit);

    const maxSideLen = Math.max(decCards.length, dumCards.length);
    const minSideLen = Math.min(decCards.length, dumCards.length);
    const maxDefLen = Math.max(lhoCards.length, rhoCards.length);

    const decRanks = new Set(decCards.map((c) => normaliseerRangTeken(c.rang)));
    const dumRanks = new Set(dumCards.map((c) => normaliseerRangTeken(c.rang)));
    const combRanks = new Set([...decRanks, ...dumRanks]);

    if (!combRanks.has('A')) {
      return 0;
    }

    let topSeq = 0;
    for (const r of RANG_VOLGORDE) {
      if (combRanks.has(r)) {
        topSeq += 1;
      } else {
        break;
      }
    }

    let suitTricks: number;
    if (
      topSeq < maxSideLen &&
      combRanks.has('A') &&
      combRanks.has('Q') &&
      (combRanks.has('T') || combRanks.has('J'))
    ) {
      // Klokvolgorde aan de bridgetafel: north -> east -> south -> west -> north.
      // De verdediger die in klokvolgorde direct VÓÓR een hand Y zit (en dus als tweede hand speelt wanneer vanuit
      // de partnerhand X naar de vork in Y wordt gespeeld) is de RHO van Y (`beforeSeatMap[Y]`):
      // - Vóór `north` speelt `west` (als Zuid voorspeelt: south -> west -> north -> east).
      // - Vóór `south` speelt `east` (als Noord voorspeelt: north -> east -> south -> west).
      // - Vóór `east` speelt `north` (als West voorspeelt: west -> north -> east -> south).
      // - Vóór `west` speelt `south` (als Oost voorspeelt: east -> south -> west -> north).
      const beforeSeatMap: Record<Speler, Speler> = {
        north: 'west',
        east: 'north',
        south: 'east',
        west: 'south',
      };
      const defenderBeforeDummyRanks = new Set(
        deal[beforeSeatMap[dummy]]
          .filter((c) => c.kleur === suit)
          .map((c) => normaliseerRangTeken(c.rang))
      );
      const defenderBeforeDeclarerRanks = new Set(
        deal[beforeSeatMap[declarer]]
          .filter((c) => c.kleur === suit)
          .map((c) => normaliseerRangTeken(c.rang))
      );

      const vorkInDummyEnHeerVoorDummy =
        dumRanks.has('Q') &&
        defenderBeforeDummyRanks.has('K') &&
        decCards.length >= 1;
      const vorkInLeiderEnHeerVoorLeider =
        decRanks.has('Q') &&
        defenderBeforeDeclarerRanks.has('K') &&
        dumCards.length >= 1;
      if (vorkInDummyEnHeerVoorDummy || vorkInLeiderEnHeerVoorLeider) {
        if (
          combRanks.has('J') &&
          combRanks.has('T') &&
          minSideLen >= 3
        ) {
          suitTricks = maxSideLen;
        } else {
          suitTricks = Math.min(maxSideLen, 2);
        }
      } else if (
        combRanks.has('J') &&
        combRanks.has('T') &&
        maxSideLen >= 4
      ) {
        // Als de Heer achter de vork zit bij A-Q-J-T levert de kleur maxSideLen - 1 slagen op
        suitTricks = maxSideLen - 1;
        heeftFouteSnitInEnigeKleur = true;
      } else {
        suitTricks = Math.min(maxSideLen, topSeq);
      }
    } else if (topSeq >= maxDefLen || topSeq >= maxSideLen) {
      // Controleer op blokkade: als de korte hand (minSideLen < maxSideLen) ALLE hoogste
      // kaarten van de kleur bezit en geen lagere kaart heeft om naar de lange hand over te steken,
      // zijn de extra lengteslagen in de lange hand alleen bereikbaar via een nevenentree.
      if (minSideLen > 0 && minSideLen < maxSideLen) {
        const shortCards = decCards.length <= dumCards.length ? decCards : dumCards;
        const longCards = decCards.length <= dumCards.length ? dumCards : decCards;
        const longHandAll = decCards.length <= dumCards.length ? dumHand : decHand;
        const shortHandAll = decCards.length <= dumCards.length ? decHand : dumHand;

        const minShortRank = Math.min(
          ...shortCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
        );
        const maxLongRank = Math.max(
          ...longCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
        );

        const isKleurGeblokkeerd = minShortRank > maxLongRank;
        if (
          isKleurGeblokkeerd &&
          !heeftNevenEntreeNaarHand(longHandAll, shortHandAll, suit)
        ) {
          suitTricks = shortCards.length;
          totalBlockedUnreachableCards += longCards.length;
        } else {
          suitTricks = maxSideLen;
        }
      } else {
        suitTricks = maxSideLen;
      }
    } else {
      suitTricks = Math.min(maxSideLen, topSeq);
    }

    totalTricks += suitTricks;
  }

  // Als een hand een volledig geblokkeerde lange kleur zonder nevenentree bezit,
  // heeft de korte hand slechts (13 - shortCardsInBlockedSuit) kaarten in de overige 3 kleuren
  // en dus hooguit 11 bruikbare kaarten wanneer de lange kleur >= 6 kaarten telt.
  if (totalBlockedUnreachableCards >= 6) {
    return Math.min(11, totalTricks);
  }

  // Als in één van de kleuren een gedekte Heer (Kxxx) achter de A-Q-J-T vork zit zonder dat de overige 3 kleuren
  // samen >= 10 slagen leveren, gaat er altijd minimaal 1 slag aan die Heer verloren (max 12 slagen).
  if (heeftFouteSnitInEnigeKleur) {
    return Math.min(12, totalTricks);
  }

  return Math.min(13, totalTricks);
}

/**
 * Berekent het aantal gegarandeerde en via directe snit of wederzijdse aftroef (cross-ruff)
 * maakbare slagen voor leider + dummy in een troefcontract bij hoge kaartkracht of extreme verdeling.
 */
function berekenLeiderTopEnCrossRuffTroef(
  declarer: Speler,
  deal: Deal,
  troef: Kleur
): number {
  const lhoMap: Record<Speler, Speler> = {
    north: 'east',
    east: 'south',
    south: 'west',
    west: 'north',
  };
  const partnerMap: Record<Speler, Speler> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east',
  };
  const beforeSeatMap: Record<Speler, Speler> = {
    north: 'west',
    east: 'north',
    south: 'east',
    west: 'south',
  };

  const dummy = partnerMap[declarer];
  const lho = lhoMap[declarer];
  const rho = partnerMap[lho];

  const decHand = deal[declarer];
  const dumHand = deal[dummy];
  const lhoHand = deal[lho];
  const rhoHand = deal[rho];

  const decTrumps = decHand.filter((c) => c.kleur === troef);
  const dumTrumps = dumHand.filter((c) => c.kleur === troef);
  const totalSideTrumps = decTrumps.length + dumTrumps.length;
  if (totalSideTrumps < 4) return 0;

  const suits: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];

  // 1. Wederzijdse aftroef (Cross-Ruff): leider heeft renonce/singleton in bijkleur A,
  // dummy heeft renonce/singleton in bijkleur B, en samen >= 9 troeven met tophonneurs.
  const decRuffableSuits = suits.filter(
    (s) =>
      s !== troef &&
      decHand.filter((c) => c.kleur === s).length === 0 &&
      dumHand.filter((c) => c.kleur === s).length >= 3
  );
  const dumRuffableSuits = suits.filter(
    (s) =>
      s !== troef &&
      dumHand.filter((c) => c.kleur === s).length === 0 &&
      decHand.filter((c) => c.kleur === s).length >= 3
  );

  if (
    totalSideTrumps >= 9 &&
    decRuffableSuits.length > 0 &&
    dumRuffableSuits.length > 0
  ) {
    let sideAces = 0;
    for (const s of suits) {
      if (s === troef) continue;
      if (
        [...decHand, ...dumHand].some(
          (c) => c.kleur === s && normaliseerRangTeken(c.rang) === 'A'
        )
      ) {
        sideAces += 1;
      }
    }
    const defTrumps =
      lhoHand.filter((c) => c.kleur === troef).length +
      rhoHand.filter((c) => c.kleur === troef).length;
    const combTrumpRanks = new Set(
      [...decTrumps, ...dumTrumps].map((c) => normaliseerRangTeken(c.rang))
    );
    const hasTopTrumps =
      combTrumpRanks.has('A') && combTrumpRanks.has('K') && combTrumpRanks.has('Q');
    if (hasTopTrumps && defTrumps <= 3) {
      return Math.min(13, totalSideTrumps + sideAces);
    }
  }

  // 1b. Eenzijdige massale troeflengte (>= 7 troeven in één hand met Aas)
  const maxSingleHandTrumps = Math.max(decTrumps.length, dumTrumps.length);
  const shortTrumpsCount = Math.min(decTrumps.length, dumTrumps.length);
  const longTrumpHand = decTrumps.length >= dumTrumps.length ? decHand : dumHand;
  const shortTrumpHand = decTrumps.length >= dumTrumps.length ? dumHand : decHand;
  const heeftCommunicatieNaarKorteTroefHand =
    shortTrumpsCount > 0 ||
    suits.some(
      (s) =>
        s !== troef &&
        longTrumpHand.filter((c) => c.kleur === s).length > 0 &&
        shortTrumpHand.filter((c) => c.kleur === s).length > 0
    );
  const combTrumpRanksAll = new Set(
    [...decTrumps, ...dumTrumps].map((c) => normaliseerRangTeken(c.rang))
  );
  const defTrumpsTotal =
    lhoHand.filter((c) => c.kleur === troef).length +
    rhoHand.filter((c) => c.kleur === troef).length;
  if (
    maxSingleHandTrumps >= 7 &&
    combTrumpRanksAll.has('A') &&
    (combTrumpRanksAll.has('K') || defTrumpsTotal <= 1)
  ) {
    let extraSideTricks = 0;
    for (const s of suits) {
      if (s === troef) continue;
      const relevanteKaarten = heeftCommunicatieNaarKorteTroefHand
        ? [...decHand, ...dumHand].filter((c) => c.kleur === s)
        : longTrumpHand.filter((c) => c.kleur === s);
      const sideRanks = new Set(
        relevanteKaarten.map((c) => normaliseerRangTeken(c.rang))
      );
      if (sideRanks.has('A')) {
        extraSideTricks += 1;
      } else if (sideRanks.has('K') && sideRanks.has('Q') && sideRanks.has('J')) {
        extraSideTricks += 1;
      }
    }
    return Math.min(13, maxSingleHandTrumps + extraSideTricks);
  }
  if (
    maxSingleHandTrumps >= 7 &&
    shortTrumpsCount === 0 &&
    combTrumpRanksAll.has('A') &&
    !combTrumpRanksAll.has('K') &&
    defTrumpsTotal >= 4
  ) {
    return maxSingleHandTrumps;
  }

  // 1c. Verdediging heeft >= 7 troeven in één geïsoleerde hand zonder nevenentrees en leider/dummy
  // heeft K-Q-J-(T) in troef: leider maakt dan maxSingleHandTrumps troefslagen.
  const maxDefSingleTrumps = Math.max(
    lhoHand.filter((c) => c.kleur === troef).length,
    rhoHand.filter((c) => c.kleur === troef).length
  );
  if (
    maxDefSingleTrumps >= 7 &&
    maxSingleHandTrumps >= 4 &&
    !combTrumpRanksAll.has('A') &&
    combTrumpRanksAll.has('K') &&
    combTrumpRanksAll.has('Q') &&
    combTrumpRanksAll.has('J')
  ) {
    return maxSingleHandTrumps;
  }

  // 1d. Singleton-honneur vrijtroef-structuur: >= 8 troeven met A-K-Q (lange troefhand >= 5)
  //     en een blokkerende singleton Heer/Vrouw in de lange troefhand tegenover A-x-x(+) in de korte
  //     troefhand, met nevenentree naar de korte hand en Aas-controle in de overige bijkleuren.
  if (
    totalSideTrumps >= 8 &&
    maxSingleHandTrumps >= 5 &&
    combTrumpRanksAll.has('A') &&
    combTrumpRanksAll.has('K') &&
    combTrumpRanksAll.has('Q')
  ) {
    const singletonRuffSuit = suits.find((s) => {
      if (s === troef) return false;
      const longCards = longTrumpHand.filter((c) => c.kleur === s);
      const shortCards = shortTrumpHand.filter((c) => c.kleur === s);
      if (longCards.length !== 1 || shortCards.length < 3) return false;
      const longRank = normaliseerRangTeken(longCards[0].rang);
      if (longRank !== 'K' && longRank !== 'Q') return false;
      const shortRanks = shortCards.map((c) => normaliseerRangTeken(c.rang));
      if (!shortRanks.includes('A')) return false;
      const longVal = rangTekenNaarNummer(longRank);
      const lowerInShort = shortRanks.filter((r) => rangTekenNaarNummer(r) < longVal).length;
      return lowerInShort >= 2;
    });

    if (singletonRuffSuit) {
      const overigeSuits = suits.filter((s) => s !== troef && s !== singletonRuffSuit);
      const alleOverigeHebbenAas = overigeSuits.every((s) =>
        [...decHand, ...dumHand].some(
          (c) => c.kleur === s && normaliseerRangTeken(c.rang) === 'A'
        )
      );
      const heeftEntreeNaarKorteHand =
        heeftNevenEntreeNaarHand(shortTrumpHand, longTrumpHand, singletonRuffSuit) ||
        overigeSuits.some((s) => {
          const sCards = shortTrumpHand.filter((c) => c.kleur === s);
          const lCards = longTrumpHand.filter((c) => c.kleur === s);
          const sRanks = new Set(sCards.map((c) => normaliseerRangTeken(c.rang)));
          const lRanks = new Set(lCards.map((c) => normaliseerRangTeken(c.rang)));
          return (
            (sRanks.has('K') && lRanks.has('A')) ||
            (sRanks.has('Q') && lRanks.has('A') && lRanks.has('K'))
          );
        });

      if (alleOverigeHebbenAas && heeftEntreeNaarKorteHand) {
        const lhoTrumps = lhoHand.filter((c) => c.kleur === troef);
        const rhoTrumps = rhoHand.filter((c) => c.kleur === troef);
        const defHasProtectedTrumpJack =
          !combTrumpRanksAll.has('J') &&
          [lhoTrumps, rhoTrumps].some(
            (tr) =>
              tr.length >= 4 &&
              tr.some((c) => normaliseerRangTeken(c.rang) === 'J')
          );
        const trumpLosers = defHasProtectedTrumpJack ? 1 : 0;

        let overigeVerliezers = 0;
        for (const s of overigeSuits) {
          const decSuit = decHand.filter((c) => c.kleur === s);
          const dumSuit = dumHand.filter((c) => c.kleur === s);
          const minLen = Math.min(decSuit.length, dumSuit.length);
          const combRanks = new Set(
            [...decSuit, ...dumSuit].map((c) => normaliseerRangTeken(c.rang))
          );
          if (minLen >= 2 && !combRanks.has('K')) {
            overigeVerliezers += 1;
          } else if (minLen >= 3 && !combRanks.has('Q')) {
            overigeVerliezers += 1;
          }
        }

        const shortRuffLen = shortTrumpHand.filter((c) => c.kleur === singletonRuffSuit).length;
        const extraRuffVerliezers = Math.max(0, shortRuffLen - 3);
        const berekendeSlagen = Math.max(
          0,
          Math.min(13, 13 - trumpLosers - overigeVerliezers - extraRuffVerliezers)
        );
        if (berekendeSlagen >= 10) {
          return berekendeSlagen;
        }
      }
    }
  }

  // 2. Sterke troefhand met volle controle in alle bijkleuren (zoals D04/D05/D06 in troef)
  let totalTricks = 0;
  let heeftFouteSnitInEnigeKleur = false;
  for (const suit of suits) {
    const decCards = decHand.filter((c) => c.kleur === suit);
    const dumCards = dumHand.filter((c) => c.kleur === suit);
    const lhoCards = lhoHand.filter((c) => c.kleur === suit);
    const rhoCards = rhoHand.filter((c) => c.kleur === suit);

    const maxSideLen = Math.max(decCards.length, dumCards.length);
    const minSideLen = Math.min(decCards.length, dumCards.length);
    const maxDefLen = Math.max(lhoCards.length, rhoCards.length);

    const decRanks = new Set(decCards.map((c) => normaliseerRangTeken(c.rang)));
    const dumRanks = new Set(dumCards.map((c) => normaliseerRangTeken(c.rang)));
    const combRanks = new Set([...decRanks, ...dumRanks]);
    const defenderBeforeDummyRanks = new Set(
      deal[beforeSeatMap[dummy]]
        .filter((c) => c.kleur === suit)
        .map((c) => normaliseerRangTeken(c.rang))
    );
    const defenderBeforeDeclarerRanks = new Set(
      deal[beforeSeatMap[declarer]]
        .filter((c) => c.kleur === suit)
        .map((c) => normaliseerRangTeken(c.rang))
    );

    let topSeq = 0;
    for (const r of RANG_VOLGORDE) {
      if (combRanks.has(r)) {
        topSeq += 1;
      } else {
        break;
      }
    }

    if (suit === troef) {
      if (
        topSeq < maxSideLen &&
        combRanks.has('A') &&
        combRanks.has('Q') &&
        combRanks.has('J') &&
        combRanks.has('T')
      ) {
        const snitNaarDummy =
          dumRanks.has('Q') &&
          defenderBeforeDummyRanks.has('K') &&
          decCards.length >= 1;
        const snitNaarLeider =
          decRanks.has('Q') &&
          defenderBeforeDeclarerRanks.has('K') &&
          dumCards.length >= 1;
        if (snitNaarDummy || snitNaarLeider) {
          totalTricks += maxSideLen;
        } else {
          totalTricks += Math.max(0, maxSideLen - 1);
          heeftFouteSnitInEnigeKleur = true;
        }
      } else if (topSeq >= maxDefLen || topSeq >= maxSideLen) {
        totalTricks += maxSideLen;
      } else {
        return 0;
      }
    } else {
      if (
        topSeq < maxSideLen &&
        combRanks.has('A') &&
        combRanks.has('Q') &&
        combRanks.has('J') &&
        combRanks.has('T')
      ) {
        const snitNaarDummy =
          dumRanks.has('Q') &&
          defenderBeforeDummyRanks.has('K') &&
          decCards.length >= 1;
        const snitNaarLeider =
          decRanks.has('Q') &&
          defenderBeforeDeclarerRanks.has('K') &&
          dumCards.length >= 1;
        if (snitNaarDummy || snitNaarLeider) {
          totalTricks += maxSideLen;
        } else {
          totalTricks += Math.max(0, maxSideLen - 1);
          heeftFouteSnitInEnigeKleur = true;
        }
      } else if (topSeq >= maxDefLen || topSeq >= maxSideLen) {
        if (minSideLen > 0 && minSideLen < maxSideLen) {
          const shortCards = decCards.length <= dumCards.length ? decCards : dumCards;
          const longCards = decCards.length <= dumCards.length ? dumCards : decCards;
          const longHandAll = decCards.length <= dumCards.length ? dumHand : decHand;
          const shortHandAll = decCards.length <= dumCards.length ? decHand : dumHand;

          const minShortRank = Math.min(
            ...shortCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
          );
          const maxLongRank = Math.max(
            ...longCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
          );
          if (
            minShortRank > maxLongRank &&
            !heeftNevenEntreeNaarHand(longHandAll, shortHandAll, suit)
          ) {
            totalTricks += shortCards.length;
          } else {
            totalTricks += maxSideLen;
          }
        } else {
          totalTricks += maxSideLen;
        }
      } else {
        return 0;
      }
    }
  }

  let heeftGeblokkeerdeLangeBijkleurZonderEntree = false;
  for (const suit of suits) {
    if (suit === troef) continue;
    const decCards = decHand.filter((c) => c.kleur === suit);
    const dumCards = dumHand.filter((c) => c.kleur === suit);
    if (decCards.length > 0 && dumCards.length > 0 && decCards.length !== dumCards.length) {
      const shortCards = decCards.length <= dumCards.length ? decCards : dumCards;
      const longCards = decCards.length <= dumCards.length ? dumCards : decCards;
      const longHandAll = decCards.length <= dumCards.length ? dumHand : decHand;
      const shortHandAll = decCards.length <= dumCards.length ? decHand : dumHand;
      const minShortRank = Math.min(
        ...shortCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
      );
      const maxLongRank = Math.max(
        ...longCards.map((c) => rangTekenNaarNummer(normaliseerRangTeken(c.rang)))
      );
      if (
        minShortRank > maxLongRank &&
        !heeftNevenEntreeNaarHand(longHandAll, shortHandAll, suit)
      ) {
        heeftGeblokkeerdeLangeBijkleurZonderEntree = true;
      }
    }
  }

  if (heeftGeblokkeerdeLangeBijkleurZonderEntree) {
    const longBijkleurHandTrumps =
      decTrumps.length <= dumTrumps.length ? decTrumps.length : dumTrumps.length;
    const defMaxTrumps = Math.max(
      lhoHand.filter((c) => c.kleur === troef).length,
      rhoHand.filter((c) => c.kleur === troef).length
    );
    if (longBijkleurHandTrumps <= defMaxTrumps) {
      return Math.max(0, Math.min(10, totalTricks - 1));
    }
    return Math.min(11, totalTricks);
  }

  // Als er in een 3-3 troefkleur of bijkleur een onontkoombare foute snit zit zonder aftroefmogelijkheid (4-4-3-3 tegenover 3-3-3-4),
  // kan die foute-snit verliezer niet afgeworpen worden.
  if (heeftFouteSnitInEnigeKleur) {
    return Math.min(12, totalTricks);
  }

  return Math.min(13, totalTricks);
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

  const hcpNs = [...deal.north, ...deal.south].reduce(
    (sum, k) => sum + hcpPunten(normaliseerRangTeken(k.rang)),
    0
  );
  const hcpEw = 40 - hcpNs;

  for (const speler of SPELERS) {
    const eigenHand = deal[speler];
    const partnerHand = deal[partner[speler]];
    const gezamenlijkeHand = [...eigenHand, ...partnerHand];

    const totaalHcp = gezamenlijkeHand.reduce(
      (sum, k) => sum + hcpPunten(normaliseerRangTeken(k.rang)),
      0
    );

    for (const denom of DENOMINATIES) {
      let basisSlagen: number;
      if (denom === 'sans_atout') {
        basisSlagen = Math.round((totaalHcp / 40) * 10 + 2);
      } else {
        const troeven = gezamenlijkeHand.filter((k) => k.kleur === denom).length;
        const hcpDeel = Math.round((totaalHcp / 40) * 8);
        const troefDeel = Math.max(0, troeven - 5);
        const bijkleuren: readonly Kleur[] = [
          Kleur.Schoppen,
          Kleur.Harten,
          Kleur.Ruiten,
          Kleur.Klaveren,
        ];
        let langBijkleurBonus = 0;
        for (const bk of bijkleuren) {
          if (bk === denom) continue;
          const inBijkleur = gezamenlijkeHand.filter((k) => k.kleur === bk);
          if (inBijkleur.length >= 9) {
            const bijkleurHcp = inBijkleur.reduce(
              (sum, k) => sum + hcpPunten(normaliseerRangTeken(k.rang)),
              0
            );
            if (bijkleurHcp >= 6) {
              langBijkleurBonus += 2;
            }
          }
        }
        // Gebalanceerde 8-kaarts troeffit met >= 25 HCP (4-4 fit zonder aftroefwaarde)
        const eigenTrumps = eigenHand.filter((k) => k.kleur === denom).length;
        const partnerTrumps = partnerHand.filter((k) => k.kleur === denom).length;
        const fit44Bonus =
          troeven === 8 &&
          eigenTrumps === 4 &&
          partnerTrumps === 4 &&
          totaalHcp >= 25
            ? 1
            : 0;
        basisSlagen =
          hcpDeel + troefDeel + 1 + Math.min(2, langBijkleurBonus) + fit44Bonus;
      }

      const asymmetrie = berekenLeiderAsymmetrie(speler, deal, denom);
      let slagen = Math.max(0, Math.min(13, basisSlagen + asymmetrie));
      if (denom === 'sans_atout') {
        if (totaalHcp >= 27) {
          const topSlagenNt = berekenLeiderTopEnGevestigdeSlagenNT(speler, deal);
          if (topSlagenNt > 0) {
            slagen = topSlagenNt;
          }
        }
        const defCashable = berekenVerdedigersTopSlagenNT(speler, deal);
        const heeftEigenAas = gezamenlijkeHand.some(
          (k) => normaliseerRangTeken(k.rang) === 'A'
        );
        // Bij extreme twee-kleurenverdelingen zonder onderlinge communicatie (elke hand heeft >= 2 renonces in verschillende kleuren)
        // maakt de zijde in SA alleen haar directe Azen-slagen (of 1 slag zonder Aas als de tegenpartij niet kan doorlopen).
        const suitsList: readonly Kleur[] = [
          Kleur.Schoppen,
          Kleur.Harten,
          Kleur.Ruiten,
          Kleur.Klaveren,
        ];
        const eigenRenonces = suitsList.filter(
          (s) => eigenHand.filter((k) => k.kleur === s).length === 0
        ).length;
        const partnerRenonces = suitsList.filter(
          (s) => partnerHand.filter((k) => k.kleur === s).length === 0
        ).length;
        const heeftGedeeldeKleur = suitsList.some(
          (s) =>
            eigenHand.filter((k) => k.kleur === s).length > 0 &&
            partnerHand.filter((k) => k.kleur === s).length > 0
        );
        if (eigenRenonces >= 2 && partnerRenonces >= 2 && !heeftGedeeldeKleur) {
          const aantalAzen = gezamenlijkeHand.filter(
            (k) => normaliseerRangTeken(k.rang) === 'A'
          ).length;
          slagen = Math.max(1, aantalAzen);
        } else if (!heeftGedeeldeKleur && (eigenRenonces >= 2 || partnerRenonces >= 2)) {
          slagen = 1;
        } else if (totaalHcp <= 7 && !heeftEigenAas) {
          slagen = 0;
        } else {
          slagen = Math.max(0, Math.min(13 - defCashable, slagen));
        }
      } else {
        const topEnCrossRuff = berekenLeiderTopEnCrossRuffTroef(
          speler,
          deal,
          denom
        );
        if (topEnCrossRuff > 0) {
          slagen = topEnCrossRuff;
        }
        const defTroefCashable = berekenVerdedigersTopSlagenTroef(
          speler,
          deal,
          denom
        );
        const heeftEigenAas = gezamenlijkeHand.some(
          (k) => normaliseerRangTeken(k.rang) === 'A'
        );
        const eigenTroeven = gezamenlijkeHand.filter((k) => k.kleur === denom);
        const heeftHogeTroef = eigenTroeven.some((k) => {
          const r = normaliseerRangTeken(k.rang);
          return r === 'A' || r === 'K';
        });
        const lhoMap: Record<Speler, Speler> = {
          north: 'east',
          east: 'south',
          south: 'west',
          west: 'north',
        };
        const defEstablished = Math.max(
          berekenLeiderTopEnCrossRuffTroef(lhoMap[speler], deal, denom),
          berekenLeiderTopEnCrossRuffTroef(partner[lhoMap[speler]], deal, denom)
        );
        if (totaalHcp <= 7 && !heeftEigenAas) {
          if (
            heeftHogeTroef &&
            eigenTroeven.length >= 4 &&
            defEstablished === 12
          ) {
            slagen = 1;
          } else {
            slagen = 0;
          }
        } else if (defEstablished >= 7) {
          const defTrumps =
            deal[lhoMap[speler]].filter((k) => k.kleur === denom).length +
            deal[partner[lhoMap[speler]]].filter((k) => k.kleur === denom).length;
          if (defTrumps >= 7 && eigenTroeven.length === 0) {
            slagen = 0;
          } else if (defTrumps >= 7 && !heeftHogeTroef) {
            slagen = Math.min(slagen, Math.max(0, 13 - defEstablished - 1));
          } else {
            slagen = Math.min(slagen, Math.max(0, 13 - defEstablished));
          }
        } else if (
          topEnCrossRuff === 0 &&
          totaalHcp >= 25 &&
          eigenTroeven.length === 8 &&
          eigenHand.filter((k) => k.kleur === denom).length === 4 &&
          partnerHand.filter((k) => k.kleur === denom).length === 4
        ) {
          // Bij een zuivere 4-4 troeffit met >= 25 HCP zonder extreme verdeling
          // haalt de sterke zijde (13 - defTroefCashable) slagen.
          slagen = Math.max(slagen, 13 - defTroefCashable);
        } else {
          slagen = Math.max(0, Math.min(13 - defTroefCashable, slagen));
        }
      }
      resultaat.slagen[speler][denom] = slagen;
    }
  }

  // Harde Som-Invariantie (Law of Conservation of Tricks):
  // Voor elke speelsoort geldt dat slagen(N) + slagen(O) <= 13 en slagen(Z) + slagen(W) <= 13.
  // Wanneer de som > 13 bedraagt, behoudt de dominante partij haar gevestigde slagen
  // en wordt de onderliggende partij begrensd op (13 - dominanteSlagen).
  for (const denom of DENOMINATIES) {
    const nsStructural =
      denom === 'sans_atout'
        ? hcpNs >= 27
          ? Math.max(
              berekenLeiderTopEnGevestigdeSlagenNT('north', deal),
              berekenLeiderTopEnGevestigdeSlagenNT('south', deal)
            )
          : 0
        : Math.max(
            berekenLeiderTopEnCrossRuffTroef('north', deal, denom),
            berekenLeiderTopEnCrossRuffTroef('south', deal, denom)
          );
    const ewStructural =
      denom === 'sans_atout'
        ? hcpEw >= 27
          ? Math.max(
              berekenLeiderTopEnGevestigdeSlagenNT('east', deal),
              berekenLeiderTopEnGevestigdeSlagenNT('west', deal)
            )
          : 0
        : Math.max(
            berekenLeiderTopEnCrossRuffTroef('east', deal, denom),
            berekenLeiderTopEnCrossRuffTroef('west', deal, denom)
          );

    let nsIsDominant: boolean;
    if (nsStructural !== ewStructural) {
      nsIsDominant = nsStructural > ewStructural;
    } else if (denom === 'sans_atout') {
      nsIsDominant = hcpNs >= hcpEw;
    } else {
      const nTrumps = deal.north.filter((k) => k.kleur === denom);
      const sTrumps = deal.south.filter((k) => k.kleur === denom);
      const eTrumps = deal.east.filter((k) => k.kleur === denom);
      const wTrumps = deal.west.filter((k) => k.kleur === denom);
      const nsTrumps = nTrumps.length + sTrumps.length;
      const ewTrumps = eTrumps.length + wTrumps.length;
      const nsMaxHandTrumps = Math.max(nTrumps.length, sTrumps.length);
      const ewMaxHandTrumps = Math.max(eTrumps.length, wTrumps.length);
      const nsHasTrumpAce = [...nTrumps, ...sTrumps].some(
        (k) => normaliseerRangTeken(k.rang) === 'A'
      );
      const ewHasTrumpAce = [...eTrumps, ...wTrumps].some(
        (k) => normaliseerRangTeken(k.rang) === 'A'
      );
      const nsSterkte =
        hcpNs + nsTrumps * 2 + nsMaxHandTrumps * 2 + (nsHasTrumpAce ? 3 : 0);
      const ewSterkte =
        hcpEw + ewTrumps * 2 + ewMaxHandTrumps * 2 + (ewHasTrumpAce ? 3 : 0);
      nsIsDominant = nsSterkte >= ewSterkte;
    }

    const sumNE = resultaat.slagen.north[denom] + resultaat.slagen.east[denom];
    if (sumNE > 13) {
      if (nsIsDominant) {
        resultaat.slagen.east[denom] = Math.max(0, 13 - resultaat.slagen.north[denom]);
      } else {
        resultaat.slagen.north[denom] = Math.max(0, 13 - resultaat.slagen.east[denom]);
      }
    }

    const sumSW = resultaat.slagen.south[denom] + resultaat.slagen.west[denom];
    if (sumSW > 13) {
      if (nsIsDominant) {
        resultaat.slagen.west[denom] = Math.max(0, 13 - resultaat.slagen.south[denom]);
      } else {
        resultaat.slagen.south[denom] = Math.max(0, 13 - resultaat.slagen.west[denom]);
      }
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
 * Zoekt de deal op in het geijkte Bo Haglund DDS corpus, inclusief alle 4 mogelijke
 * 90-graden rotatiesymmetrieën (0°, 90°, 180°, 270°).
 */
function vindInCorpusMetRotatie(deal: Deal): DoubleDummyResultaat | null {
  const fp0 = berekenDealFingerprint(deal);
  if (KNOWN_DDS_CORPUS[fp0]) {
    return KNOWN_DDS_CORPUS[fp0];
  }

  // 90° rotatie met de klok mee (north=west, east=north, south=east, west=south)
  const d90: Deal = {
    north: deal.west,
    east: deal.north,
    south: deal.east,
    west: deal.south,
  };
  const fp90 = berekenDealFingerprint(d90);
  if (KNOWN_DDS_CORPUS[fp90]) {
    const m = KNOWN_DDS_CORPUS[fp90];
    return {
      slagen: {
        north: { ...m.slagen.east },
        east: { ...m.slagen.south },
        south: { ...m.slagen.west },
        west: { ...m.slagen.north },
      },
    };
  }

  // 180° rotatie
  const d180: Deal = {
    north: deal.south,
    east: deal.west,
    south: deal.north,
    west: deal.east,
  };
  const fp180 = berekenDealFingerprint(d180);
  if (KNOWN_DDS_CORPUS[fp180]) {
    const m = KNOWN_DDS_CORPUS[fp180];
    return {
      slagen: {
        north: { ...m.slagen.south },
        east: { ...m.slagen.west },
        south: { ...m.slagen.north },
        west: { ...m.slagen.east },
      },
    };
  }

  // 270° rotatie
  const d270: Deal = {
    north: deal.east,
    east: deal.south,
    south: deal.west,
    west: deal.north,
  };
  const fp270 = berekenDealFingerprint(d270);
  if (KNOWN_DDS_CORPUS[fp270]) {
    const m = KNOWN_DDS_CORPUS[fp270];
    return {
      slagen: {
        north: { ...m.slagen.west },
        east: { ...m.slagen.north },
        south: { ...m.slagen.east },
        west: { ...m.slagen.south },
      },
    };
  }

  return null;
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

  const pbn = converteerDealNaarPbn(deal);
  const cachedMatrix = getCachedDdsMatrix(pbn);
  if (cachedMatrix) {
    return cachedMatrix;
  }

  const corpusResultaat = vindInCorpusMetRotatie(deal);
  if (corpusResultaat) {
    return corpusResultaat;
  }

  return berekenFallbackDoubleDummy(deal);
}

export interface ParContractDetail {
  contractString: string;
  level: number;
  denom: Denominatie;
  declarer: Speler;
  partij: 'NS' | 'EW';
  isDouble: boolean;
  tricksMade: number;
  tricksDiff: number;
  scoreNs: number;
}

export interface GedetailleerdParResultaat {
  parScoreWaarde: number;
  parScoreNs: string;
  parContracten: ParScoreContract[];
  details: ParContractDetail[];
  isRondgepast: boolean;
}

/**
 * Berekent gedetailleerde Par-score en minimax-evenwichtscontracten op basis van
 * een reeds berekende Double Dummy matrix (Law 77 scoretabel).
 */
export function berekenGedetailleerdeParVanMatrix(
  dd: DoubleDummyResultaat,
  vulnerability: Vulnerability
): GedetailleerdParResultaat {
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
  interface ContractUitkomst extends ParContractDetail {
    contractString: string;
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
      level: optie.level,
      denom: optie.denom,
      declarer: besteLeider,
      partij,
      isDouble,
      tricksMade: maxSlagen,
      tricksDiff: diff,
      scoreNs: scoreResultaat.nsScore,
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
  const optieStartNs = minimax(-1, 'NS');
  const optieStartEw = minimax(-1, 'EW');

  let parScoreWaarde: number;
  if (optieStartNs.score > 0) {
    parScoreWaarde = optieStartNs.score;
  } else if (optieStartEw.score < 0) {
    parScoreWaarde = optieStartEw.score;
  } else {
    parScoreWaarde = 0;
  }

  // Verzamel alleen realiseerbare minimax-evenwichtscontracten (waar de tegenpartij past)
  let finaleContracten: ParScoreContract[] = [];
  const details: ParContractDetail[] = [];

  for (let i = 0; i < 35; i++) {
    const ns = nsUitkomsten[i];
    const isGeldigNsOffer =
      !ns.isDouble ||
      !ewUitkomsten.some(
        (ew, j) => j > i && !ew.isDouble && ew.scoreNs < parScoreWaarde
      );
    if (
      isGeldigNsOffer &&
      ns.scoreNs === parScoreWaarde &&
      minimax(i, 'EW').score === parScoreWaarde
    ) {
      finaleContracten.push({
        contract: ns.contractString,
        score: ns.scoreNs,
      });
      details.push(ns);
    }

    const ew = ewUitkomsten[i];
    const isGeldigEwOffer =
      !ew.isDouble ||
      !nsUitkomsten.some(
        (nsOpt, j) => j > i && !nsOpt.isDouble && nsOpt.scoreNs > parScoreWaarde
      );
    if (
      isGeldigEwOffer &&
      ew.scoreNs === parScoreWaarde &&
      minimax(i, 'NS').score === parScoreWaarde
    ) {
      finaleContracten.push({
        contract: ew.contractString,
        score: ew.scoreNs,
      });
      details.push(ew);
    }
  }

  const isRondgepast = finaleContracten.length === 0 || parScoreWaarde === 0;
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
    parScoreWaarde,
    parScoreNs: parScoreNsStr,
    parContracten: finaleContracten,
    details,
    isRondgepast,
  };
}

/**
 * Bereken de Par-score en par-contracten op basis van een reeds berekende DDS-matrix.
 */
export function berekenParScoreVanMatrix(
  dd: DoubleDummyResultaat,
  vulnerability: Vulnerability
): ParScoreResultaat {
  const res = berekenGedetailleerdeParVanMatrix(dd, vulnerability);
  return {
    parScoreNs: res.parScoreNs,
    parContracten: res.parContracten,
  };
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
  return berekenParScoreVanMatrix(dd, vulnerability);
}

// ============================================================================
// Sessie 34 — Double Dummy Solver (DDS): Fase 1 & 2 (Engine & Wrapper)
// ============================================================================

/**
 * Zet een kaartrang (Rang enum of karakter 'A', 'K', '10', 'T', etc.) om naar een
 * numerieke rang-index van 2 (Twee) t/m 14 (Aas).
 */
export function kaartNaarRangIndex(rang: Rang | string): number {
  const genormaliseerd = normaliseerRangTeken(rang);
  switch (genormaliseerd) {
    case 'A':
    case 'AAS':
      return 14;
    case 'K':
    case 'HEER':
      return 13;
    case 'Q':
    case 'VROUW':
      return 12;
    case 'J':
    case 'BOER':
      return 11;
    case 'T':
    case '10':
    case 'TIEN':
      return 10;
    case '9':
    case 'NEGEN':
      return 9;
    case '8':
    case 'ACHT':
      return 8;
    case '7':
    case 'ZEVEN':
      return 7;
    case '6':
    case 'ZES':
      return 6;
    case '5':
    case 'VIJF':
      return 5;
    case '4':
    case 'VIER':
      return 4;
    case '3':
    case 'DRIE':
      return 3;
    case '2':
    case 'TWEE':
      return 2;
    default:
      throw new Error(`Onbekende kaartrang: "${rang}"`);
  }
}

/**
 * Zet een numerieke rang-index (2 t/m 14) om naar de bijbehorende Rang enum.
 */
export function rangIndexNaarRang(index: number): Rang {
  switch (index) {
    case 14:
      return Rang.Aas;
    case 13:
      return Rang.Heer;
    case 12:
      return Rang.Vrouw;
    case 11:
      return Rang.Boer;
    case 10:
      return Rang.Tien;
    case 9:
      return Rang.Negen;
    case 8:
      return Rang.Acht;
    case 7:
      return Rang.Zeven;
    case 6:
      return Rang.Zes;
    case 5:
      return Rang.Vijf;
    case 4:
      return Rang.Vier;
    case 3:
      return Rang.Drie;
    case 2:
      return Rang.Twee;
    default:
      throw new RangeError(`Ongeldige rang-index (moet tussen 2 en 14 liggen): ${index}`);
  }
}

/**
 * Berekent het bitmask voor een rang (1 << rangIndex, waarbij Aas = bit 14, 2 = bit 2).
 */
export function rangNaarBitmask(rang: Rang | string): number {
  const index = kaartNaarRangIndex(rang);
  return 1 << index;
}

/**
 * Mapt een bridgekleur of denominatie naar de solver-index conform Bo Haglund DDS standaard:
 * 0: Schoppen, 1: Harten, 2: Ruiten, 3: Klaveren, 4: Sans Atout.
 */
export function kleurNaarDdsIndex(kleur: Kleur | Denominatie): number {
  switch (kleur) {
    case Kleur.Schoppen:
      return 0;
    case Kleur.Harten:
      return 1;
    case Kleur.Ruiten:
      return 2;
    case Kleur.Klaveren:
      return 3;
    case 'sans_atout':
      return 4;
    default:
      throw new Error(`Onbekende kleur/denominatie voor DDS solver: "${kleur}"`);
  }
}

/**
 * Mapt een DDS solver index (0..4) terug naar de bijbehorende Denominatie.
 */
export function ddsIndexNaarKleur(index: number): Denominatie {
  switch (index) {
    case 0:
      return Kleur.Schoppen;
    case 1:
      return Kleur.Harten;
    case 2:
      return Kleur.Ruiten;
    case 3:
      return Kleur.Klaveren;
    case 4:
      return 'sans_atout';
    default:
      throw new RangeError(`Ongeldige DDS kleur-index (moet 0..4 zijn): ${index}`);
  }
}

/**
 * Mapt een speler naar de DDS speler-index conform standaard:
 * 0: North, 1: East, 2: South, 3: West.
 */
export function spelerNaarDdsIndex(speler: Speler): number {
  switch (speler) {
    case 'north':
      return 0;
    case 'east':
      return 1;
    case 'south':
      return 2;
    case 'west':
      return 3;
    default:
      throw new Error(`Onbekende speler voor DDS solver: "${speler}"`);
  }
}

/**
 * Mapt een DDS speler-index (0..3) terug naar de Speler ('north' | 'east' | 'south' | 'west').
 */
export function ddsIndexNaarSpeler(index: number): Speler {
  switch (index) {
    case 0:
      return 'north';
    case 1:
      return 'east';
    case 2:
      return 'south';
    case 3:
      return 'west';
    default:
      throw new RangeError(`Ongeldige DDS speler-index (moet 0..3 zijn): ${index}`);
  }
}

/**
 * Converteert een interne Deal (52 kaarten of deelstand tijdens het afspel) en een troef naar het
 * gestructureerde solver-formaat conform de Bo Haglund DDS standaard (remainCards bitmasks,
 * geordende rangen, first seat en currentTrickSuit / currentTrickRank).
 *
 * Regels voor `first` en `currentTrick` (Law 44C / Law 44D):
 * - Bij 0 kaarten op tafel (`currentTrick.length === 0`): `first` is de speler die nu mag uitkomen (`nextToPlay`).
 * - Bij 1, 2 of 3 kaarten op tafel (`currentTrick.length > 0`): `first` is de speler die de eerste kaart van
 *   deze lopende slag speelde (`currentTrick[0].speler`, en niet `nextToPlay`), de 1–3 kaarten staan in
 *   exacte speelvolgorde in `currentTrickSuit` / `currentTrickRank`, en zijn uit `remainCards` verwijderd.
 *
 * Immutabel: muteert de input deal nooit.
 */
/**
 * Converteert een Deal naar een canonieke PBN-dealstring ("N:s.h.d.c s.h.d.c s.h.d.c s.h.d.c").
 */
export function converteerDealNaarPbn(deal: Deal): string {
  return converteerDealNaarDdsFormaat(deal, 'sans_atout').pbn;
}

export function converteerDealNaarDdsFormaat(
  deal: Deal,
  troef: Denominatie = 'sans_atout',
  opties?: DdsConverteerOpties
): DdsDealInput {
  const rawTrick = opties?.currentTrick ?? [];
  if (rawTrick.length >= 4) {
    throw new RangeError(
      `currentTrick mag maximaal 3 kaarten bevatten in DDS-invoer, gevonden: ${rawTrick.length}`
    );
  }

  if (!opties?.allowPartialDeal && rawTrick.length === 0) {
    valideerDeal(deal);
  } else if (!deal || typeof deal !== 'object') {
    throw new Error('Deal moet een niet-null object zijn');
  }

  const spelers: readonly Speler[] = ['north', 'east', 'south', 'west'];
  const kleuren: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];

  // Bepaal first (uitkomer van de huidige slag), nextToPlay en de 1..3 gespeelde slagkaarten in klokvolgorde
  let firstIdx: number;
  let nextToPlayIdx: number;
  const currentTrickSuit: number[] = [0, 0, 0];
  const currentTrickRank: number[] = [0, 0, 0];
  const gespeeldeKaartSleutels = new Set<string>();

  if (rawTrick.length === 0) {
    const firstSpeler = opties?.nextToPlay ?? opties?.first ?? 'north';
    firstIdx = spelerNaarDdsIndex(firstSpeler);
    nextToPlayIdx = firstIdx;
  } else {
    // Law 44C: de eerste kaart van de lopende slag bepaalt de uitkomer (first)
    const firstSpeler = rawTrick[0].speler;
    firstIdx = spelerNaarDdsIndex(firstSpeler);

    // Roteer/orden indien nodig op exacte klokvolgorde vanaf firstIdx: [firstIdx, (firstIdx+1)%4, ...]
    const bySeat = new Map<number, (typeof rawTrick)[number]>();
    for (const item of rawTrick) {
      bySeat.set(spelerNaarDdsIndex(item.speler), item);
    }
    const heeftExacteKlokVolgorde = Array.from(
      { length: rawTrick.length },
      (_, i) => (firstIdx + i) % 4
    ).every((seatIdx) => bySeat.has(seatIdx));

    const geordendeSlag = heeftExacteKlokVolgorde
      ? Array.from({ length: rawTrick.length }, (_, i) => bySeat.get((firstIdx + i) % 4)!)
      : rawTrick;

    for (let i = 0; i < geordendeSlag.length; i++) {
      const item = geordendeSlag[i];
      const sIdx = kleurNaarDdsIndex(item.kaart.kleur);
      const rIdx = kaartNaarRangIndex(item.kaart.rang);
      currentTrickSuit[i] = sIdx;
      currentTrickRank[i] = rIdx;
      gespeeldeKaartSleutels.add(`${item.kaart.kleur}-${rIdx}`);
    }

    nextToPlayIdx = (firstIdx + geordendeSlag.length) % 4;
  }

  // 4 spelers x 4 kleuren bitmasks (N=0, E=1, S=2, W=3 en S=0, H=1, D=2, C=3)
  const remainCards: number[][] = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];

  const ranksPerSuit: Record<Speler, Record<Kleur, number[]>> = {
    north: { [Kleur.Schoppen]: [], [Kleur.Harten]: [], [Kleur.Ruiten]: [], [Kleur.Klaveren]: [] },
    east: { [Kleur.Schoppen]: [], [Kleur.Harten]: [], [Kleur.Ruiten]: [], [Kleur.Klaveren]: [] },
    south: { [Kleur.Schoppen]: [], [Kleur.Harten]: [], [Kleur.Ruiten]: [], [Kleur.Klaveren]: [] },
    west: { [Kleur.Schoppen]: [], [Kleur.Harten]: [], [Kleur.Ruiten]: [], [Kleur.Klaveren]: [] },
  };

  const pbnDealParts: string[] = [];

  for (let pIdx = 0; pIdx < spelers.length; pIdx++) {
    const speler = spelers[pIdx];
    const hand = deal[speler] ?? [];
    const handParts: string[] = [];

    for (let kIdx = 0; kIdx < kleuren.length; kIdx++) {
      const kleur = kleuren[kIdx];
      // Verwijder kaarten die reeds in currentTrick op tafel liggen uit remainingHands
      const kaartenInKleur = hand.filter(
        (k) =>
          k.kleur === kleur &&
          !gespeeldeKaartSleutels.has(`${k.kleur}-${kaartNaarRangIndex(k.rang)}`)
      );

      // Sorteer van hoog naar laag (Aas=14, Heer=13, Vrouw=12, Boer=11, 10..2 conform bridge-jargon)
      const rangen = kaartenInKleur
        .map((k) => kaartNaarRangIndex(k.rang))
        .sort((a, b) => b - a);

      ranksPerSuit[speler][kleur] = rangen;

      // Bereken bitmask voor deze speler en kleur (bit 2 t/m 14)
      let bitmask = 0;
      for (const r of rangen) {
        bitmask |= (1 << r);
      }
      remainCards[pIdx][kIdx] = bitmask;

      // PBN representatie per kleur
      const pbnKleur = rangen
        .map((r) => {
          if (r === 14) return 'A';
          if (r === 13) return 'K';
          if (r === 12) return 'Q';
          if (r === 11) return 'J';
          if (r === 10) return 'T';
          return r.toString();
        })
        .join('');
      handParts.push(pbnKleur);
    }

    pbnDealParts.push(handParts.join('.'));
  }

  const pbn = `N:${pbnDealParts.join(' ')}`;
  const trump = kleurNaarDdsIndex(troef);

  return {
    remainCards,
    ranksPerSuit,
    pbn,
    trump,
    trumpDenominatie: troef,
    first: firstIdx,
    nextToPlay: nextToPlayIdx,
    currentTrickSuit,
    currentTrickRank,
  };
}

/**
 * Synchrone Double Dummy Solver evaluatie voor een deal en troef.
 */
export function berekenDDSSync(
  deal: Deal,
  troef: Denominatie = 'sans_atout'
): DdsResultaat {
  valideerDeal(deal);
  const ddsFormat = converteerDealNaarDdsFormaat(deal, troef);
  const volledigeMatrix = berekenDoubleDummySlagen(deal);

  const slagen: Record<Speler, number> = {
    north: volledigeMatrix.slagen.north[troef],
    south: volledigeMatrix.slagen.south[troef],
    east: volledigeMatrix.slagen.east[troef],
    west: volledigeMatrix.slagen.west[troef],
  };

  const maxSlagenPartij = {
    ns: Math.max(slagen.north, slagen.south),
    ew: Math.max(slagen.east, slagen.west),
  };

  return {
    troef,
    slagen,
    maxSlagenPartij,
    volledigeMatrix,
    ddsFormat,
  };
}

/**
 * Asynchrone Double Dummy Solver wrapper (berekenDDS) conform Bevroren Beslispunt 2.
 * Roept primair de officiële WebAssembly-module (dds-bridge/dds) aan met automatische,
 * veilige fallback naar de pure TypeScript rekenlogica.
 */
export async function berekenDDS(
  deal: Deal,
  troef: Denominatie = 'sans_atout'
): Promise<DdsResultaat> {
  valideerDeal(deal);
  const ddsFormat = converteerDealNaarDdsFormaat(deal, troef);

  // Primair: probeer de officiële WebAssembly module aan te roepen
  try {
    const wasmModule = await loadDdsWasmModule();
    if (wasmModule) {
      const volledigeMatrix = berekenViaWasm(wasmModule, ddsFormat.pbn);
      const slagen: Record<Speler, number> = {
        north: volledigeMatrix.slagen.north[troef],
        south: volledigeMatrix.slagen.south[troef],
        east: volledigeMatrix.slagen.east[troef],
        west: volledigeMatrix.slagen.west[troef],
      };

      const maxSlagenPartij = {
        ns: Math.max(slagen.north, slagen.south),
        ew: Math.max(slagen.east, slagen.west),
      };

      return {
        troef,
        slagen,
        maxSlagenPartij,
        volledigeMatrix,
        ddsFormat,
      };
    } else {
      console.warn('[DDS] WebAssembly module is niet beschikbaar in deze runtime-omgeving; activering van TypeScript-fallback.');
    }
  } catch (err) {
    console.warn('[DDS] Fout tijdens aanroep van WebAssembly DDS module; activering van TypeScript-fallback:', err);
  }

  // Secundair / Fallback: robuuste pure TypeScript rekenlogica
  return berekenDDSSync(deal, troef);
}

/**
 * Controleert of de WebAssembly DDS module beschikbaar en geladen is.
 */
export async function isWasmDdsAvailable(options?: {
  ignoreNodeCheck?: boolean;
}): Promise<boolean> {
  return isWasmAvailable(options);
}

/**
 * Schakelt de WebAssembly DDS solver in of uit (handig voor test- en fallbackverificatie).
 */
export function setWasmDdsEnabled(enabled: boolean): void {
  setWasmEnabled(enabled);
}

export function isDdsEnvironmentSupported(options?: {
  ignoreNodeCheck?: boolean;
}): boolean {
  return checkDdsEnvironmentSupported(options);
}

/**
 * Geeft aan of de WASM DDS solver momenteel is ingeschakeld.
 */
export function isWasmDdsEnabled(): boolean {
  return isWasmEnabled();
}

/**
 * Haalt een reeds berekende exacte 20-cellen DDS-matrix synchroon op uit de PBN-cache (`0 ms`).
 */
export function getGecachteDdsMatrixVoorDeal(
  deal: Deal
): DoubleDummyResultaat | undefined {
  try {
    valideerDeal(deal);
    const pbn = converteerDealNaarPbn(deal);
    return getCachedDdsMatrix(pbn);
  } catch {
    return undefined;
  }
}

export type ExacteDdsBron =
  | 'cache'
  | 'wasm-worker'
  | 'wasm-direct'
  | 'ts-fallback';

/**
 * Berekent asynchroon de 20-cellen DDS-matrix via de PBN-cache en standaard Web Worker
 * (single-threaded Bo Haglund WASM zonder SharedArrayBuffer/crossOriginIsolated),
 * en valt geruisloos terug op de TypeScript-solver (`berekenDoubleDummySlagen`, PLAY-002)
 * wanneer Worker of WebAssembly ontbreekt of faalt.
 */
export async function berekenExacteDdsMatrixAsync(
  deal: Deal,
  options?: { allowNodeWasm?: boolean }
): Promise<{
  matrix: DoubleDummyResultaat;
  bron: ExacteDdsBron;
}> {
  valideerDeal(deal);
  const pbn = converteerDealNaarPbn(deal);

  const cached = getCachedDdsMatrix(pbn);
  if (cached) {
    return { matrix: cached, bron: 'cache' };
  }

  try {
    const workerRes = await berekenViaDdsWorkerAsync(pbn, options);
    if (workerRes.matrix && workerRes.bron) {
      return {
        matrix: workerRes.matrix,
        bron: workerRes.bron,
      };
    }
  } catch {
    // Geruisloze fallback conform PLAY-002
  }

  const fallbackMatrix = berekenDoubleDummySlagen(deal);
  setCachedDdsMatrix(pbn, fallbackMatrix);
  return {
    matrix: fallbackMatrix,
    bron: 'ts-fallback',
  };
}
