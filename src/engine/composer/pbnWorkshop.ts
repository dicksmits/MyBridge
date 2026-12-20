import {
  Kleur,
  Rang,
  type Deal,
  type Kaart,
  type Speler,
} from '../../types/cards';
import {
  BodType,
  Kleur as BiedKleur,
  type Bid,
  type BiedCall,
  type BodKleur,
  type BodNiveau,
} from '../../types/bidding';
import type { Vulnerability } from '../../types/dealer';
import type { SpelState } from '../../types/pbn';
import { bepaalGeverEnKwetsbaarheidVoorBord } from '../dealer';
import { maakStandaardDeck } from '../shuffle';
import {
  exportMeerdereNaarPbn,
  formatBodNaarPbn,
  importeerAlleVanPbn,
} from '../pbn';
import { extractFinalContract, isContractCompleted } from '../bidding';
import { generateDeal, type ComposerConstraints } from './handComposerEngine';

export interface WerkplaatsSpel {
  id: string;
  boardNumber: number;
  event?: string;
  site?: string;
  date?: string;
  dealer: 'N' | 'E' | 'S' | 'W';
  vulnerable: Vulnerability;
  deal: Deal;
  bids: string[];
  comment: string;
  declarer?: 'N' | 'E' | 'S' | 'W';
  contract?: string;
  result?: string;
  play?: SpelState['play'];
}

export interface WerkplaatsDealValidatie {
  isValid: boolean;
  totalAssigned: number;
  missingCount: number;
  duplicates: string[];
  handCounts: Record<Speler, number>;
  missingCards: Kaart[];
  errors: string[];
}

const SPELERS: readonly Speler[] = ['north', 'east', 'south', 'west'];

const RANG_VOLGORDE_WAARDE: Record<Rang, number> = {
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

const KLEUR_VOLGORDE_WAARDE: Record<Kleur, number> = {
  [Kleur.Schoppen]: 4,
  [Kleur.Harten]: 3,
  [Kleur.Ruiten]: 2,
  [Kleur.Klaveren]: 1,
};

function normaliseerKaart(kaart: Kaart): Kaart {
  const rangRaw = kaart.rang as string;
  return {
    kleur: kaart.kleur,
    rang: rangRaw === 'T' ? Rang.Tien : kaart.rang,
  };
}

export function kaartSleutel(kaart: Pick<Kaart, 'kleur' | 'rang'>): string {
  const rangRaw = kaart.rang as string;
  const normRang = rangRaw === 'T' ? Rang.Tien : kaart.rang;
  return `${kaart.kleur}-${normRang}`;
}

export function sorteerWerkplaatsHand(hand: readonly Kaart[]): Kaart[] {
  return hand.map(normaliseerKaart).sort((a, b) => {
    const kDiff = (KLEUR_VOLGORDE_WAARDE[b.kleur] ?? 0) - (KLEUR_VOLGORDE_WAARDE[a.kleur] ?? 0);
    if (kDiff !== 0) return kDiff;
    return (RANG_VOLGORDE_WAARDE[b.rang] ?? 0) - (RANG_VOLGORDE_WAARDE[a.rang] ?? 0);
  });
}

export function maakLeegWerkplaatsSpel(id: string, boardNumber = 1): WerkplaatsSpel {
  const boardInfo = bepaalGeverEnKwetsbaarheidVoorBord(Math.max(1, boardNumber));
  return {
    id,
    boardNumber: Math.max(1, boardNumber),
    event: 'Handwerkplaats Spel',
    site: 'MyBridge App',
    dealer: boardInfo.dealer,
    vulnerable: boardInfo.vulnerability,
    deal: {
      north: [],
      east: [],
      south: [],
      west: [],
    },
    bids: [],
    comment: '',
  };
}

export function spelStateNaarWerkplaatsSpel(
  state: SpelState,
  id: string,
  fallbackBoard = 1
): WerkplaatsSpel {
  const boardNum = state.board ?? fallbackBoard;
  const info = bepaalGeverEnKwetsbaarheidVoorBord(Math.max(1, boardNum));
  return {
    id,
    boardNumber: Math.max(1, boardNum),
    event: state.event ?? 'Handwerkplaats Spel',
    site: state.site ?? 'MyBridge App',
    date: state.date,
    dealer: state.dealer ?? info.dealer,
    vulnerable: state.vulnerable ?? info.vulnerability,
    deal: {
      north: sorteerWerkplaatsHand(state.deal.north ?? []),
      east: sorteerWerkplaatsHand(state.deal.east ?? []),
      south: sorteerWerkplaatsHand(state.deal.south ?? []),
      west: sorteerWerkplaatsHand(state.deal.west ?? []),
    },
    bids: [...(state.bids ?? [])],
    comment: state.comment ?? (state.notes?.join('\n') ?? ''),
    declarer: state.declarer,
    contract: state.contract,
    result: state.result,
    play: state.play,
  };
}

export function pbnRichtingNaarSpeler(richting: 'N' | 'E' | 'S' | 'W'): Speler {
  if (richting === 'N') return 'north';
  if (richting === 'E') return 'east';
  if (richting === 'S') return 'south';
  return 'west';
}

export function spelerNaarPbnRichting(speler: Speler): 'N' | 'E' | 'S' | 'W' {
  if (speler === 'north') return 'N';
  if (speler === 'east') return 'E';
  if (speler === 'south') return 'S';
  return 'W';
}

export function parsePbnBodTokenNaarBid(token: string, speler?: Speler): Bid {
  const clean = token.trim().toUpperCase();
  if (clean === 'PASS' || clean === 'P' || clean === 'PAS' || clean === 'AP') {
    return { type: BodType.Pas, speler };
  }
  if (clean === 'X' || clean === 'DBL' || clean === 'D') {
    return { type: BodType.Double, speler };
  }
  if (clean === 'XX' || clean === 'RDBL' || clean === 'R') {
    return { type: BodType.Redouble, speler };
  }

  const m = /^([1-7])(NT|SA|N|S|H|D|C|♠|♥|♦|♣)$/.exec(clean);
  if (!m) {
    return { type: BodType.Pas, speler };
  }

  const niveau = parseInt(m[1], 10);
  const kleurToken = m[2];
  let kleur = BiedKleur.SansAtout;
  let isSansAtout = false;

  if (kleurToken === 'NT' || kleurToken === 'SA' || kleurToken === 'N') {
    kleur = BiedKleur.SansAtout;
    isSansAtout = true;
  } else if (kleurToken === 'S' || kleurToken === '♠') {
    kleur = BiedKleur.Schoppen;
  } else if (kleurToken === 'H' || kleurToken === '♥') {
    kleur = BiedKleur.Harten;
  } else if (kleurToken === 'D' || kleurToken === '♦') {
    kleur = BiedKleur.Ruiten;
  } else if (kleurToken === 'C' || kleurToken === '♣') {
    kleur = BiedKleur.Klaveren;
  }

  return {
    type: BodType.Bod,
    niveau,
    kleur,
    isSansAtout,
    speler,
  };
}

export function parsePbnBiedreeksNaarBids(
  tokens: readonly string[],
  dealer: 'N' | 'E' | 'S' | 'W'
): Bid[] {
  const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
  const startIdx = volgorde.indexOf(pbnRichtingNaarSpeler(dealer));
  return tokens.map((token, idx) => {
    const speler = volgorde[(startIdx + idx) % 4];
    return parsePbnBodTokenNaarBid(token, speler);
  });
}

export function bidNaarPbnToken(bod: Bid): string {
  return formatBodNaarPbn(bod);
}

export function formatPbnBodLeesbaar(token: string): string {
  const clean = token.trim().toUpperCase();
  if (clean === 'PASS' || clean === 'P' || clean === 'PAS') return 'Pas';
  if (clean === 'X' || clean === 'XX') return clean;
  const m = /^([1-7])(NT|SA|N|S|H|D|C|♠|♥|♦|♣)$/.exec(clean);
  if (!m) return token;
  const niv = m[1];
  const strain = m[2];
  if (strain === 'NT' || strain === 'SA' || strain === 'N') return `${niv}SA`;
  if (strain === 'S' || strain === '♠') return `${niv}♠`;
  if (strain === 'H' || strain === '♥') return `${niv}♥`;
  if (strain === 'D' || strain === '♦') return `${niv}♦`;
  return `${niv}♣`;
}

export function parsePbnBiedreeksNaarBiedCalls(
  tokens: readonly string[],
  dealer: 'N' | 'E' | 'S' | 'W'
): BiedCall[] {
  const biedingen = parsePbnBiedreeksNaarBids(tokens, dealer);
  const kleurMap: Record<BiedKleur, BodKleur> = {
    [BiedKleur.Klaveren]: 'clubs',
    [BiedKleur.Ruiten]: 'diamonds',
    [BiedKleur.Harten]: 'hearts',
    [BiedKleur.Schoppen]: 'spades',
    [BiedKleur.SansAtout]: 'notrump',
  };

  return biedingen.map((bod): BiedCall => {
    const bieder = bod.speler ?? pbnRichtingNaarSpeler(dealer);
    if (bod.type === BodType.Pas) {
      return { callType: 'pass', bieder };
    }
    if (bod.type === BodType.Double) {
      return { callType: 'double', bieder };
    }
    if (bod.type === BodType.Redouble) {
      return { callType: 'redouble', bieder };
    }
    return {
      callType: 'bid',
      bieder,
      bod: {
        bieder,
        niveau: (bod.niveau ?? 1) as BodNiveau,
        kleur: bod.kleur ? kleurMap[bod.kleur] : 'notrump',
      },
    };
  });
}

export function bepaalContractEnLeiderUitWerkplaatsSpel(spel: WerkplaatsSpel): {
  contract?: string;
  declarer?: 'N' | 'E' | 'S' | 'W';
} {
  if (!spel.bids || spel.bids.length === 0) {
    return { contract: spel.contract, declarer: spel.declarer };
  }

  const calls = parsePbnBiedreeksNaarBiedCalls(spel.bids, spel.dealer);
  const allePas = calls.length === 4 && calls.every((c) => c.callType === 'pass');
  if (allePas) {
    return { contract: 'Pass', declarer: undefined };
  }

  if (!isContractCompleted(calls)) {
    return { contract: undefined, declarer: undefined };
  }

  const fc = extractFinalContract(calls);
  const strainMap: Record<BodKleur, string> = {
    clubs: 'C',
    diamonds: 'D',
    hearts: 'H',
    spades: 'S',
    notrump: 'NT',
  };
  const suffix = fc.isRedouble ? 'XX' : fc.isDouble ? 'X' : '';
  return {
    contract: `${fc.bod.niveau}${strainMap[fc.bod.kleur] ?? 'NT'}${suffix}`,
    declarer: spelerNaarPbnRichting(fc.declarer),
  };
}

export function werkplaatsSpelNaarSpelState(spel: WerkplaatsSpel): SpelState {
  const afgeleid = bepaalContractEnLeiderUitWerkplaatsSpel(spel);
  return {
    event: spel.event ?? 'Handwerkplaats Spel',
    site: spel.site ?? 'MyBridge App',
    date: spel.date,
    board: spel.boardNumber,
    dealer: spel.dealer,
    vulnerable: spel.vulnerable,
    deal: {
      north: sorteerWerkplaatsHand(spel.deal.north),
      east: sorteerWerkplaatsHand(spel.deal.east),
      south: sorteerWerkplaatsHand(spel.deal.south),
      west: sorteerWerkplaatsHand(spel.deal.west),
    },
    bids: spel.bids.length > 0 ? [...spel.bids] : undefined,
    contract: afgeleid.contract,
    declarer: afgeleid.declarer,
    result: spel.result,
    play: spel.play,
    comment: spel.comment.trim() ? spel.comment.trim() : undefined,
  };
}

export function importeerPbnVoorWerkplaats(pbnText: string): WerkplaatsSpel[] {
  const states = importeerAlleVanPbn(pbnText);
  return states.map((state, idx) =>
    spelStateNaarWerkplaatsSpel(state, `werkplaats-spel-${idx + 1}`, idx + 1)
  );
}

export function exporteerWerkplaatsSpellenNaarPbn(spellen: readonly WerkplaatsSpel[]): string {
  const states = spellen.map(werkplaatsSpelNaarSpelState);
  return exportMeerdereNaarPbn(states);
}

export function valideerWerkplaatsDeal(deal: Deal): WerkplaatsDealValidatie {
  const volledigeDeck = maakStandaardDeck();
  const geteld = new Map<string, number>();
  const duplicates: string[] = [];
  const handCounts: Record<Speler, number> = {
    north: deal.north.length,
    east: deal.east.length,
    south: deal.south.length,
    west: deal.west.length,
  };

  for (const speler of SPELERS) {
    for (const kaart of deal[speler]) {
      const key = kaartSleutel(kaart);
      const nieuwAantal = (geteld.get(key) ?? 0) + 1;
      geteld.set(key, nieuwAantal);
      if (nieuwAantal === 2) {
        duplicates.push(key);
      }
    }
  }

  const missingCards = volledigeDeck.filter((k) => !geteld.has(kaartSleutel(k)));
  const totalAssigned = geteld.size;
  const errors: string[] = [];

  if (duplicates.length > 0) {
    errors.push(`Dubbele kaarten gedetecteerd (${duplicates.length}).`);
  }
  for (const speler of SPELERS) {
    if (handCounts[speler] !== 13) {
      errors.push(
        `Hand ${speler} heeft ${handCounts[speler]} kaarten (exact 13 vereist).`
      );
    }
  }
  if (missingCards.length > 0) {
    errors.push(`Nog ${missingCards.length} kaart(en) niet verdeeld.`);
  }

  return {
    isValid:
      duplicates.length === 0 &&
      missingCards.length === 0 &&
      totalAssigned === 52 &&
      SPELERS.every((s) => handCounts[s] === 13),
    totalAssigned,
    missingCount: missingCards.length,
    duplicates,
    handCounts,
    missingCards,
    errors,
  };
}

export function vindKaartEigenaarInDeal(deal: Deal, kaart: Kaart): Speler | null {
  const targetKey = kaartSleutel(kaart);
  for (const speler of SPELERS) {
    if (deal[speler].some((k) => kaartSleutel(k) === targetKey)) {
      return speler;
    }
  }
  return null;
}

export function wijsKaartToeInDeal(
  deal: Deal,
  kaart: Kaart,
  targetSpeler: Speler | null
): Deal {
  const targetKey = kaartSleutel(kaart);
  const normKaart = normaliseerKaart(kaart);
  const wasAlBijTarget =
    targetSpeler !== null &&
    deal[targetSpeler].some((k) => kaartSleutel(k) === targetKey);

  const nieuweDeal: Deal = {
    north: deal.north.filter((k) => kaartSleutel(k) !== targetKey),
    east: deal.east.filter((k) => kaartSleutel(k) !== targetKey),
    south: deal.south.filter((k) => kaartSleutel(k) !== targetKey),
    west: deal.west.filter((k) => kaartSleutel(k) !== targetKey),
  };

  if (targetSpeler !== null && !wasAlBijTarget) {
    if (nieuweDeal[targetSpeler].length >= 13) {
      return deal;
    }
    nieuweDeal[targetSpeler] = sorteerWerkplaatsHand([
      ...nieuweDeal[targetSpeler],
      normKaart,
    ]);
  }

  return nieuweDeal;
}

export function verdeelResterendeKaartenInDeal(
  deal: Deal,
  randomFn: () => number = Math.random
): Deal {
  const validatie = valideerWerkplaatsDeal(deal);
  if (validatie.duplicates.length > 0) {
    throw new Error(
      `Kan resterende kaarten niet verdelen: er zitten dubbele kaarten in de verdeling (${validatie.duplicates.join(', ')}).`
    );
  }

  for (const speler of SPELERS) {
    if (deal[speler].length > 13) {
      throw new Error(`Hand ${speler} heeft meer dan 13 kaarten.`);
    }
  }

  const resterend = [...validatie.missingCards];
  for (let i = resterend.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    const tmp = resterend[i];
    resterend[i] = resterend[j];
    resterend[j] = tmp;
  }

  let cursor = 0;
  const vulHand = (speler: Speler): Kaart[] => {
    const huidig = [...deal[speler]];
    const nodig = Math.max(0, 13 - huidig.length);
    const aangevuld = resterend.slice(cursor, cursor + nodig);
    cursor += nodig;
    return sorteerWerkplaatsHand([...huidig, ...aangevuld]);
  };

  return {
    north: vulHand('north'),
    east: vulHand('east'),
    south: vulHand('south'),
    west: vulHand('west'),
  };
}

export const MIN_BATCH_AANTAL = 1;
export const MAX_BATCH_AANTAL = 100;
const STANDAARD_BATCH_MAX_DUUR_MS = 15_000;

export type WerkplaatsTaal = 'nl' | 'en' | 'fr';

const KLEUR_SYMBOLEN: ReadonlyArray<{ kleur: Kleur; symbool: string }> = [
  { kleur: Kleur.Schoppen, symbool: '♠' },
  { kleur: Kleur.Harten, symbool: '♥' },
  { kleur: Kleur.Ruiten, symbool: '♦' },
  { kleur: Kleur.Klaveren, symbool: '♣' },
];

const SPELER_LABELS_PER_TAAL: Record<WerkplaatsTaal, Record<Speler, string>> = {
  nl: { north: 'Noord', east: 'Oost', south: 'Zuid', west: 'West' },
  en: { north: 'North', east: 'East', south: 'South', west: 'West' },
  fr: { north: 'Nord', east: 'Est', south: 'Sud', west: 'Ouest' },
};

export function begrensBatchAantal(waarde: number): number {
  if (!Number.isFinite(waarde)) return MIN_BATCH_AANTAL;
  const geheel = Math.floor(waarde);
  if (geheel < MIN_BATCH_AANTAL) return MIN_BATCH_AANTAL;
  if (geheel > MAX_BATCH_AANTAL) return MAX_BATCH_AANTAL;
  return geheel;
}

export function bouwCriteriaOmschrijvingMetSymbolen(
  constraints: ComposerConstraints,
  taal: WerkplaatsTaal = 'nl'
): string {
  const delen: string[] = [];
  const labels = SPELER_LABELS_PER_TAAL[taal];
  const spelerVolgorde: readonly Speler[] = ['north', 'east', 'south', 'west'];

  for (const speler of spelerVolgorde) {
    const c = constraints.players?.[speler];
    if (!c) continue;
    const stukken: string[] = [];

    const minHcp = c.hcpRange?.min;
    const maxHcp = c.hcpRange?.max;
    const heeftMinHcp = typeof minHcp === 'number' && minHcp > 0;
    const heeftMaxHcp = typeof maxHcp === 'number' && maxHcp < 37;
    if (heeftMinHcp || heeftMaxHcp) {
      const lo = typeof minHcp === 'number' ? minHcp : 0;
      const hi = typeof maxHcp === 'number' ? maxHcp : 37;
      stukken.push(`${lo}–${hi} HCP`);
    }

    for (const { kleur, symbool } of KLEUR_SYMBOLEN) {
      const sc = c.suitLength?.[kleur];
      if (!sc) continue;
      const minL = typeof sc.min === 'number' && sc.min > 0 ? sc.min : undefined;
      const maxL = typeof sc.max === 'number' && sc.max < 13 ? sc.max : undefined;
      if (minL !== undefined && maxL !== undefined) {
        stukken.push(minL === maxL ? `${symbool}=${minL}` : `${symbool}${minL}–${maxL}`);
      } else if (minL !== undefined) {
        stukken.push(`${symbool}≥${minL}`);
      } else if (maxL !== undefined) {
        stukken.push(`${symbool}≤${maxL}`);
      }
    }

    if (stukken.length > 0) {
      const scheiding = taal === 'fr' ? ' : ' : ': ';
      delen.push(`${labels[speler]}${scheiding}${stukken.join(', ')}`);
    }
  }

  return delen.join(' · ');
}

function formatIsoDatumVoorBestand(datum: Date): string {
  const jaar = datum.getFullYear();
  const maand = String(datum.getMonth() + 1).padStart(2, '0');
  const dag = String(datum.getDate()).padStart(2, '0');
  return `${jaar}-${maand}-${dag}`;
}

export function maakWerkplaatsPbnBestandsnaam(
  spellen: readonly Pick<WerkplaatsSpel, 'boardNumber'>[],
  datum: Date = new Date()
): string {
  const datumStr = formatIsoDatumVoorBestand(datum);
  if (spellen.length === 0) {
    return `mybridge-handwerkplaats-${datumStr}.pbn`;
  }
  const startNr = spellen[0].boardNumber;
  const eindNr = spellen[spellen.length - 1].boardNumber;
  if (spellen.length === 1 || startNr === eindNr) {
    return `mybridge-handwerkplaats-bord-${startNr}-${datumStr}.pbn`;
  }
  return `mybridge-handwerkplaats-borden-${startNr}-${eindNr}-${datumStr}.pbn`;
}

export interface WerkplaatsBatchOpties {
  aantalSpellen: number;
  startBordNummer: number;
  constraints: ComposerConstraints;
  event?: string;
  site?: string;
  date?: string;
  comment?: string;
  dealGenerator?: (constraints: ComposerConstraints) => Deal;
  now?: () => number;
  maxDuurMs?: number;
  onVoortgang?: (gereed: number, totaal: number) => void;
}

export interface WerkplaatsBatchResultaat {
  spellen: WerkplaatsSpel[];
  aangevraagd: number;
  gegenereerd: number;
  gestoptDoorLimiet: boolean;
  reden?: 'criteria' | 'timeout';
}

function formatPbnDatum(datum: Date): string {
  const jaar = datum.getFullYear();
  const maand = String(datum.getMonth() + 1).padStart(2, '0');
  const dag = String(datum.getDate()).padStart(2, '0');
  return `${jaar}.${maand}.${dag}`;
}

function maakBatchSpel(
  index: number,
  bordNummer: number,
  deal: Deal,
  opties: WerkplaatsBatchOpties,
  pbnDatum: string,
  tijdStempel: number
): WerkplaatsSpel {
  // Law 2 (Duplicate Boards): gever en kwetsbaarheid volgen de 16-spellen-cyclus
  const boardInfo = bepaalGeverEnKwetsbaarheidVoorBord(bordNummer);
  return {
    id: `werkplaats-batch-${tijdStempel}-${index + 1}-${bordNummer}`,
    boardNumber: bordNummer,
    event: opties.event ?? 'Handwerkplaats Spel',
    site: opties.site ?? 'MyBridge App',
    date: opties.date ?? pbnDatum,
    dealer: boardInfo.dealer,
    vulnerable: boardInfo.vulnerability,
    deal: {
      north: sorteerWerkplaatsHand(deal.north),
      east: sorteerWerkplaatsHand(deal.east),
      south: sorteerWerkplaatsHand(deal.south),
      west: sorteerWerkplaatsHand(deal.west),
    },
    bids: [],
    comment: opties.comment ?? '',
  };
}

export function genereerWerkplaatsBatch(
  opties: WerkplaatsBatchOpties
): WerkplaatsBatchResultaat {
  const aantal = begrensBatchAantal(opties.aantalSpellen);
  const startBord = Math.max(1, Math.floor(opties.startBordNummer) || 1);
  const generator = opties.dealGenerator ?? generateDeal;
  const nowFn = opties.now ?? (() => Date.now());
  const maxDuurMs = opties.maxDuurMs ?? STANDAARD_BATCH_MAX_DUUR_MS;
  const startTijd = nowFn();
  const pbnDatum = formatPbnDatum(new Date());

  const spellen: WerkplaatsSpel[] = [];
  let gestoptDoorLimiet = false;
  let reden: 'criteria' | 'timeout' | undefined;

  for (let i = 0; i < aantal; i++) {
    if (i > 0 && nowFn() - startTijd >= maxDuurMs) {
      gestoptDoorLimiet = true;
      reden = 'timeout';
      break;
    }

    let deal: Deal;
    try {
      deal = generator(opties.constraints);
    } catch {
      gestoptDoorLimiet = true;
      reden = 'criteria';
      break;
    }

    const bordNummer = startBord + i;
    spellen.push(maakBatchSpel(i, bordNummer, deal, opties, pbnDatum, startTijd));
    opties.onVoortgang?.(spellen.length, aantal);
  }

  return {
    spellen,
    aangevraagd: aantal,
    gegenereerd: spellen.length,
    gestoptDoorLimiet,
    reden,
  };
}

export async function genereerWerkplaatsBatchAsync(
  opties: WerkplaatsBatchOpties
): Promise<WerkplaatsBatchResultaat> {
  const aantal = begrensBatchAantal(opties.aantalSpellen);
  const startBord = Math.max(1, Math.floor(opties.startBordNummer) || 1);
  const generator = opties.dealGenerator ?? generateDeal;
  const nowFn = opties.now ?? (() => Date.now());
  const maxDuurMs = opties.maxDuurMs ?? STANDAARD_BATCH_MAX_DUUR_MS;
  const startTijd = nowFn();
  const pbnDatum = formatPbnDatum(new Date());

  const spellen: WerkplaatsSpel[] = [];
  let gestoptDoorLimiet = false;
  let reden: 'criteria' | 'timeout' | undefined;

  for (let i = 0; i < aantal; i++) {
    if (i > 0 && nowFn() - startTijd >= maxDuurMs) {
      gestoptDoorLimiet = true;
      reden = 'timeout';
      break;
    }

    if (i > 0 && aantal > 1) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
    }

    let deal: Deal;
    try {
      deal = generator(opties.constraints);
    } catch {
      gestoptDoorLimiet = true;
      reden = 'criteria';
      break;
    }

    const bordNummer = startBord + i;
    spellen.push(maakBatchSpel(i, bordNummer, deal, opties, pbnDatum, startTijd));
    opties.onVoortgang?.(spellen.length, aantal);
  }

  return {
    spellen,
    aangevraagd: aantal,
    gegenereerd: spellen.length,
    gestoptDoorLimiet,
    reden,
  };
}
