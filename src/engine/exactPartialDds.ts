/**
 * Exacte Partiële / Eindspel Double Dummy Solver (Alpha-Beta + Equivalence Pruning + TT + Quick-Tricks).
 *
 * Lost exact het aantal resterende slagen voor Noord-Zuid op vanaf elk spel- en slagmoment
 * (zowel aan het begin van een slag als halverwege een lopende slag met 1, 2 of 3 kaarten).
 *
 * Wettelijke kaders (WBF Laws of Duplicate Bridge 2017):
 * - Law 44C: Lead to a Trick (openingsuitkomst / voorspelen)
 * - Law 44D: Subsequent Play to a Trick (kleur bekennen verplicht)
 */

import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../types/cards';
import type { Denominatie } from '../types/double-dummy';

export interface PartialSlagKaart {
  speler: Speler;
  kaart: Kaart;
}

export interface ExactPartialDdsOpties {
  deal: Deal;
  troef: Denominatie;
  aanZet: Speler;
  huidigeSlag?: PartialSlagKaart[];
  maxNodes?: number;
}

export interface ExactPartialDdsResultaat {
  nsSlagen: number;
  ewSlagen: number;
  resterendeSlagen: number;
  nodesBezocht: number;
}

export interface ExactRootKaartEvaluatie {
  kaart: Kaart;
  isLegaal: boolean;
  nsSlagen: number;
}

const SPELER_NAAR_IDX: Record<Speler, number> = {
  north: 0,
  east: 1,
  south: 2,
  west: 3,
};

function kleurNaarSuitIdx(kleur: Kleur): number {
  switch (kleur) {
    case Kleur.Schoppen:
      return 0;
    case Kleur.Harten:
      return 1;
    case Kleur.Ruiten:
      return 2;
    case Kleur.Klaveren:
      return 3;
  }
}

function troefNaarIdx(troef: Denominatie): number {
  if (troef === 'sans_atout') return 4;
  return kleurNaarSuitIdx(troef);
}

function rangNaarBitIdx(rang: Rang | string): number {
  switch (rang) {
    case Rang.Aas:
    case 'A':
      return 12;
    case Rang.Heer:
    case 'K':
      return 11;
    case Rang.Vrouw:
    case 'Q':
      return 10;
    case Rang.Boer:
    case 'J':
      return 9;
    case Rang.Tien:
    case 'T':
    case '10':
      return 8;
    case Rang.Negen:
    case '9':
      return 7;
    case Rang.Acht:
    case '8':
      return 6;
    case Rang.Zeven:
    case '7':
      return 5;
    case Rang.Zes:
    case '6':
      return 4;
    case Rang.Vijf:
    case '5':
      return 3;
    case Rang.Vier:
    case '4':
      return 2;
    case Rang.Drie:
    case '3':
      return 1;
    case Rang.Twee:
    case '2':
      return 0;
    default:
      return -1;
  }
}

function hoogsteBit(mask: number): number {
  return 31 - Math.clz32(mask);
}

function laagsteBit(mask: number): number {
  return 31 - Math.clz32(mask & -mask);
}

function popcount13(x: number): number {
  x = x - ((x >> 1) & 0x5555);
  x = (x & 0x3333) + ((x >> 2) & 0x3333);
  return ((((x + (x >> 4)) & 0x0f0f) * 0x0101) >> 8) & 0x1f;
}

function isKaartBeter(
  s1: number,
  r1: number,
  s2: number,
  r2: number,
  leadSuit: number,
  trumpIdx: number
): boolean {
  const t1 = s1 === trumpIdx;
  const t2 = s2 === trumpIdx;
  if (t1 && !t2) return true;
  if (!t1 && t2) return false;
  if (t1 && t2) return r1 > r2;
  if (s1 === leadSuit && s2 !== leadSuit) return true;
  if (s1 !== leadSuit && s2 === leadSuit) return false;
  if (s1 === leadSuit && s2 === leadSuit) return r1 > r2;
  return false;
}

const TT_BITS = 18;
const TT_SLOTS = 1 << TT_BITS; // 262_144 slots
const TT_MASK = TT_SLOTS - 1;

let sharedTtKeys: Int32Array | null = null;
let sharedTtGen: Int32Array | null = null;
let sharedTtVal: Int16Array | null = null;
let sharedTtCurGen = 1;
let sharedMoveBuf: Int32Array | null = null;

function obtainSolverBuffers(): {
  ttKeys: Int32Array;
  ttGen: Int32Array;
  ttVal: Int16Array;
  gen: number;
  moveBuf: Int32Array;
} {
  if (sharedTtKeys === null) {
    sharedTtKeys = new Int32Array(TT_SLOTS * 8);
    sharedTtGen = new Int32Array(TT_SLOTS);
    sharedTtVal = new Int16Array(TT_SLOTS);
    sharedMoveBuf = new Int32Array(60 * 16);
  }
  sharedTtCurGen += 1;
  if (sharedTtCurGen >= 0x7fff_ff00) {
    sharedTtGen!.fill(0);
    sharedTtCurGen = 1;
  }
  return {
    ttKeys: sharedTtKeys,
    ttGen: sharedTtGen!,
    ttVal: sharedTtVal!,
    gen: sharedTtCurGen,
    moveBuf: sharedMoveBuf!,
  };
}

interface SolverState {
  masks: Int32Array;
  trumpIdx: number;
  ttKeys: Int32Array;
  ttGen: Int32Array;
  ttVal: Int16Array;
  gen: number;
  // Pre-gealloceerde zetbuffers per zoekdiepte (max 56 plies * 16 zetten) -> nul GC-allocatie
  moveBuf: Int32Array;
  nodes: number;
  maxNodes: number;
  aborted: boolean;
}

function hashTtSlot(
  w0: number,
  w1: number,
  w2: number,
  w3: number,
  w4: number,
  w5: number,
  w6: number,
  w7: number
): number {
  let h = Math.imul(w0 ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ w1, 0xc2b2ae35);
  h = Math.imul(h ^ w2 ^ w3, 0x27d4eb2f);
  h = Math.imul(h ^ w4 ^ w5 ^ w6 ^ w7, 0x165667b1);
  return (h ^ (h >>> 16)) & TT_MASK;
}

/**
 * Telt directe gegarandeerde topslagen voor de speler aan slag (`trickLen === 0`)
 * zónder afhankelijkheid van partner-overname of kwetsbaarheid voor aftroeven.
 */
function berekenDirecteQuickTricks(
  masks: Int32Array,
  curPlayer: number,
  trumpIdx: number
): number {
  const partner = (curPlayer + 2) & 3;
  const opp1 = (curPlayer + 1) & 3;
  const opp2 = (curPlayer + 3) & 3;
  const oppTrumps =
    trumpIdx < 4 ? masks[opp1 * 4 + trumpIdx] | masks[opp2 * 4 + trumpIdx] : 0;

  let qt = 0;

  for (let s = 0; s < 4; s++) {
    const myMask = masks[curPlayer * 4 + s];
    if (myMask === 0) continue;

    const otherMask =
      masks[partner * 4 + s] | masks[opp1 * 4 + s] | masks[opp2 * 4 + s];
    const maxOther = otherMask === 0 ? -1 : hoogsteBit(otherMask);
    const higherMask = maxOther < 0 ? myMask : myMask & ~((1 << (maxOther + 1)) - 1);
    if (higherMask === 0) continue;

    const topCount = popcount13(higherMask);
    if (s === trumpIdx) {
      qt += topCount;
    } else if (trumpIdx === 4 || oppTrumps === 0) {
      qt += topCount;
    } else {
      const opp1Len = popcount13(masks[opp1 * 4 + s]);
      const opp2Len = popcount13(masks[opp2 * 4 + s]);
      const safe = topCount < opp1Len ? topCount : opp1Len;
      qt += safe < opp2Len ? safe : opp2Len;
    }
  }

  if (trumpIdx < 4 && oppTrumps === 0) {
    const cr = berekenVrijeTroefCrossRuffQuickTricksBitmask(masks, curPlayer, trumpIdx);
    if (cr > qt) {
      qt = cr;
    }
  }

  return qt;
}

/**
 * Waterdichte bitmask-simulatie voor troefposities met 0 vijandelijke troeven.
 * Bevat geen enkele aanname over de verdeling tussen beide tegenstanders en retourneert
 * een 100% gegarandeerde ondergrens voor het aantal resterende slagen van `curPlayer` + partner.
 */
function berekenVrijeTroefCrossRuffQuickTricksBitmask(
  masks: Int32Array,
  curPlayer: number,
  trumpIdx: number
): number {
  const partner = (curPlayer + 2) & 3;
  const opp1 = (curPlayer + 1) & 3;
  const opp2 = (curPlayer + 3) & 3;

  const baseA = curPlayer * 4;
  const baseB = partner * 4;
  const mA0 = masks[baseA];
  const mA1 = masks[baseA + 1];
  const mA2 = masks[baseA + 2];
  const mA3 = masks[baseA + 3];
  const R = popcount13(mA0) + popcount13(mA1) + popcount13(mA2) + popcount13(mA3);
  if (R === 0) return 0;

  // Alleen zinvol als het koppel samen nog troeven bezit
  if ((masks[baseA + trumpIdx] | masks[baseB + trumpIdx]) === 0) return 0;

  const mA = [mA0, mA1, mA2, mA3];
  const mB = [masks[baseB], masks[baseB + 1], masks[baseB + 2], masks[baseB + 3]];

  const oppMax = [-1, -1, -1, -1];
  const oppLen = [0, 0, 0, 0];
  const rounds = [0, 0, 0, 0];
  for (let s = 0; s < 4; s++) {
    const o1 = masks[opp1 * 4 + s];
    const o2 = masks[opp2 * 4 + s];
    const comb = o1 | o2;
    oppMax[s] = comb === 0 ? -1 : hoogsteBit(comb);
    oppLen[s] = popcount13(o1) + popcount13(o2);
  }

  let curIsA = true;
  let tricks = 0;

  while (tricks < R) {
    const cur = curIsA ? mA : mB;
    const other = curIsA ? mB : mA;
    let voortgang = false;

    // 1. Zijkleur-toppers incasseren terwijl partner kleur bekent met lagere kaart
    let stripGedaan = true;
    while (stripGedaan && tricks < R) {
      stripGedaan = false;
      for (let s = 0; s < 4; s++) {
        if (s === trumpIdx) continue;
        const cm = cur[s];
        const om = other[s];
        if (cm === 0 || om === 0) continue;
        const hiCur = hoogsteBit(cm);
        const loOther = laagsteBit(om);
        if ((hiCur > oppMax[s] || rounds[s] >= oppLen[s]) && hiCur > loOther) {
          cur[s] = cm ^ (1 << hiCur);
          other[s] = om ^ (1 << loOther);
          rounds[s] += 1;
          tricks += 1;
          stripGedaan = true;
          voortgang = true;
          break;
        }
      }
    }

    if (tricks >= R) break;

    // 2. Kruistroef naar partner die renonce is in een zijkleur en nog troef heeft
    if (other[trumpIdx] !== 0) {
      let ruffSuit = -1;
      for (let s = 0; s < 4; s++) {
        if (s === trumpIdx) continue;
        if (cur[s] !== 0 && other[s] === 0) {
          ruffSuit = s;
          break;
        }
      }
      if (ruffSuit !== -1) {
        cur[ruffSuit] ^= 1 << laagsteBit(cur[ruffSuit]);
        other[trumpIdx] ^= 1 << laagsteBit(other[trumpIdx]);
        rounds[ruffSuit] += 1;
        tricks += 1;
        curIsA = !curIsA;
        continue;
      }
    }

    // 3. Zijkleur-topper met veilige niet-troef afgooi van partner
    let topMetAfgooi = false;
    for (let s = 0; s < 4; s++) {
      if (s === trumpIdx) continue;
      const cm = cur[s];
      if (cm === 0 || other[s] !== 0) continue;
      const hiCur = hoogsteBit(cm);
      if (hiCur <= oppMax[s] && rounds[s] < oppLen[s]) continue;

      let discSuit = -1;
      for (let u = 0; u < 4; u++) {
        if (u === trumpIdx) continue;
        if (other[u] !== 0 && cur[u] !== 0) {
          discSuit = u;
          break;
        }
      }
      if (discSuit === -1) {
        let bestLen = 0;
        for (let u = 0; u < 4; u++) {
          if (u === trumpIdx) continue;
          if (other[u] !== 0) {
            const len = popcount13(other[u]);
            if (len > bestLen) {
              bestLen = len;
              discSuit = u;
            }
          }
        }
      }
      if (discSuit !== -1) {
        cur[s] = cm ^ (1 << hiCur);
        other[discSuit] ^= 1 << laagsteBit(other[discSuit]);
        rounds[s] += 1;
        tricks += 1;
        topMetAfgooi = true;
        voortgang = true;
        break;
      }
    }
    if (topMetAfgooi) continue;

    // 4. Resterende vrije troeven incasseren
    const ct = cur[trumpIdx];
    const ot = other[trumpIdx];
    if (ct !== 0) {
      if (ot === 0) {
        tricks += popcount13(ct);
        break;
      }
      const hiCur = hoogsteBit(ct);
      const loOther = laagsteBit(ot);
      if (hiCur > loOther) {
        cur[trumpIdx] = ct ^ (1 << hiCur);
        other[trumpIdx] = ot ^ (1 << loOther);
        tricks += 1;
        voortgang = true;
        continue;
      } else {
        cur[trumpIdx] = ct ^ (1 << laagsteBit(ct));
        other[trumpIdx] = ot ^ (1 << loOther);
        tricks += 1;
        curIsA = !curIsA;
        continue;
      }
    }

    if (!voortgang) break;
  }

  return tricks < R ? tricks : R;
}

/**
 * Schrijft representatieve zetten voor speler `p` in kleur `s` als `(s << 4) | r` in `buf`
 * en retourneert de nieuwe schrijfpositie.
 */
function pushEquivMovesSuitBuf(
  masks: Int32Array,
  p: number,
  s: number,
  trickSuitMask: number,
  buf: Int32Array,
  offset: number,
  highToLow: boolean
): number {
  const myMask = masks[p * 4 + s];
  if (myMask === 0) return offset;

  const allMask =
    masks[s] | masks[4 + s] | masks[8 + s] | masks[12 + s] | trickSuitMask;
  const otherMask = allMask & ~myMask;

  let rem = myMask;
  let prev = -1;
  if (highToLow) {
    while (rem !== 0) {
      const r = hoogsteBit(rem);
      rem &= ~(1 << r);
      if (prev !== -1) {
        const between = (1 << prev) - (1 << (r + 1));
        if ((otherMask & between) === 0) continue;
      }
      buf[offset++] = (s << 4) | r;
      prev = r;
    }
  } else {
    while (rem !== 0) {
      const r = laagsteBit(rem);
      rem &= ~(1 << r);
      if (prev !== -1) {
        const between = (1 << r) - (1 << (prev + 1));
        if ((otherMask & between) === 0) continue;
      }
      buf[offset++] = (s << 4) | r;
      prev = r;
    }
  }
  return offset;
}

function solveNode(
  st: SolverState,
  depth: number,
  curPlayer: number,
  trickLen: number,
  leadSuit: number,
  bestPlayer: number,
  bestSuit: number,
  bestRank: number,
  trickMask0: number,
  trickMask1: number,
  trickMask2: number,
  trickMask3: number,
  remTricks: number,
  alpha: number,
  beta: number
): number {
  if (st.aborted) return 0;
  st.nodes += 1;
  if (st.nodes > st.maxNodes) {
    st.aborted = true;
    return 0;
  }

  // Laatste kaart in de laatste slag: O(1) afhandeling
  if (remTricks === 1 && trickLen === 3) {
    const base = curPlayer * 4;
    let s = 0;
    let r: number;
    const m0 = st.masks[base];
    if (m0 !== 0) {
      s = 0;
      r = hoogsteBit(m0);
    } else if (st.masks[base + 1] !== 0) {
      s = 1;
      r = hoogsteBit(st.masks[base + 1]);
    } else if (st.masks[base + 2] !== 0) {
      s = 2;
      r = hoogsteBit(st.masks[base + 2]);
    } else {
      s = 3;
      r = hoogsteBit(st.masks[base + 3]);
    }
    const winP = isKaartBeter(s, r, bestSuit, bestRank, leadSuit, st.trumpIdx)
      ? curPlayer
      : bestPlayer;
    return (winP & 1) === 0 ? 1 : 0;
  }

  let origAlpha = alpha;
  let origBeta = beta;
  let ttW0 = 0;
  let ttW1 = 0;
  let ttW2 = 0;
  let ttW3 = 0;
  let ttW4 = 0;
  let ttW5 = 0;
  let ttW6 = 0;
  let ttW7 = 0;
  let ttBaseSlot = 0;
  const isNs = (curPlayer & 1) === 0;

  if (trickLen === 0) {
    if (remTricks === 0) return 0;

    // Quick-Tricks snelle afsnijding (begrensd op remTricks)
    const rawQt = berekenDirecteQuickTricks(st.masks, curPlayer, st.trumpIdx);
    const qt = rawQt < remTricks ? rawQt : remTricks;
    if (qt > 0) {
      if (isNs && qt >= beta) return qt;
      if (!isNs && remTricks - qt <= alpha) return remTricks - qt;
    }

    const m = st.masks;
    ttW0 = m[0] | (m[1] << 13) | (curPlayer << 26);
    ttW1 = m[2] | (m[3] << 13);
    ttW2 = m[4] | (m[5] << 13);
    ttW3 = m[6] | (m[7] << 13);
    ttW4 = m[8] | (m[9] << 13);
    ttW5 = m[10] | (m[11] << 13);
    ttW6 = m[12] | (m[13] << 13);
    ttW7 = m[14] | (m[15] << 13);
    ttBaseSlot = hashTtSlot(ttW0, ttW1, ttW2, ttW3, ttW4, ttW5, ttW6, ttW7);

    const ttKeys = st.ttKeys;
    const ttGen = st.ttGen;
    const curGen = st.gen;
    for (let probe = 0; probe < 2; probe++) {
      const slot = (ttBaseSlot + probe) & TT_MASK;
      if (ttGen[slot] !== curGen) break;
      const kIdx = slot << 3;
      if (
        ttKeys[kIdx] === ttW0 &&
        ttKeys[kIdx + 1] === ttW1 &&
        ttKeys[kIdx + 2] === ttW2 &&
        ttKeys[kIdx + 3] === ttW3 &&
        ttKeys[kIdx + 4] === ttW4 &&
        ttKeys[kIdx + 5] === ttW5 &&
        ttKeys[kIdx + 6] === ttW6 &&
        ttKeys[kIdx + 7] === ttW7
      ) {
        const cached = st.ttVal[slot];
        const flag = cached >> 8;
        const val = cached & 0xff;
        if (flag === 0) return val;
        if (flag === 1 && val > alpha) alpha = val;
        else if (flag === 2 && val < beta) beta = val;
        if (alpha >= beta) return val;
        break;
      }
    }
    origAlpha = alpha;
    origBeta = beta;
  }

  const buf = st.moveBuf;
  const baseIdx = depth * 16;
  let moveEnd = baseIdx;

  if (trickLen === 0) {
    // Voorspelen: probeer eerst master/hoge kaarten per kleur (top-of-suit eerst).
    // Als tegenpartij 0 troeven heeft en partner nog troeven bezit, speel dan eerst
    // zijkleur-toppers en introefkleuren in plaats van partners troeven blind weg te trekken.
    const masks = st.masks;
    const partner = (curPlayer + 2) & 3;
    const opp1 = (curPlayer + 1) & 3;
    const opp2 = (curPlayer + 3) & 3;
    const vermijdPartnerTroefTrekken =
      st.trumpIdx < 4 &&
      (masks[opp1 * 4 + st.trumpIdx] | masks[opp2 * 4 + st.trumpIdx]) === 0 &&
      masks[partner * 4 + st.trumpIdx] !== 0;

    if (vermijdPartnerTroefTrekken) {
      for (let pass = 0; pass < 3; pass++) {
        for (let s = 0; s < 4; s++) {
          const myMask = masks[curPlayer * 4 + s];
          if (myMask === 0) continue;
          const otherMask =
            (masks[s] | masks[4 + s] | masks[8 + s] | masks[12 + s]) & ~myMask;
          const isMaster = otherMask === 0 || hoogsteBit(myMask) > hoogsteBit(otherMask);
          const isSideMaster = s !== st.trumpIdx && isMaster;
          const isRuffLead = s !== st.trumpIdx && !isMaster && masks[partner * 4 + s] === 0;
          const bucket = isSideMaster ? 0 : isRuffLead ? 1 : 2;
          if (bucket !== pass) continue;
          const tMask =
            s === 0 ? trickMask0 : s === 1 ? trickMask1 : s === 2 ? trickMask2 : trickMask3;
          moveEnd = pushEquivMovesSuitBuf(
            masks,
            curPlayer,
            s,
            tMask,
            buf,
            moveEnd,
            isMaster
          );
        }
      }
    } else {
      for (let pass = 0; pass < 2; pass++) {
        for (let s = 0; s < 4; s++) {
          const myMask = masks[curPlayer * 4 + s];
          if (myMask === 0) continue;
          const otherMask =
            (masks[s] | masks[4 + s] | masks[8 + s] | masks[12 + s]) & ~myMask;
          const isMaster = otherMask === 0 || hoogsteBit(myMask) > hoogsteBit(otherMask);
          if ((pass === 0) !== isMaster) continue;
          const tMask =
            s === 0 ? trickMask0 : s === 1 ? trickMask1 : s === 2 ? trickMask2 : trickMask3;
          moveEnd = pushEquivMovesSuitBuf(
            masks,
            curPlayer,
            s,
            tMask,
            buf,
            moveEnd,
            isMaster
          );
        }
      }
    }
  } else {
    const followMask = st.masks[curPlayer * 4 + leadSuit];
    const partnerWinning = (bestPlayer & 1) === (curPlayer & 1);
    const tmpBase = baseIdx + 16; // tijdelijk scratch-deel voor splitsen win/lose

    if (followMask !== 0) {
      const tMask =
        leadSuit === 0
          ? trickMask0
          : leadSuit === 1
            ? trickMask1
            : leadSuit === 2
              ? trickMask2
              : trickMask3;
      const tmpEnd = pushEquivMovesSuitBuf(
        st.masks,
        curPlayer,
        leadSuit,
        tMask,
        buf,
        tmpBase,
        false
      );

      if (partnerWinning) {
        for (let i = tmpBase; i < tmpEnd; i++) {
          buf[moveEnd++] = buf[i];
        }
      } else {
        for (let i = tmpBase; i < tmpEnd; i++) {
          const code = buf[i];
          if (isKaartBeter(code >> 4, code & 15, bestSuit, bestRank, leadSuit, st.trumpIdx)) {
            buf[moveEnd++] = code;
          }
        }
        for (let i = tmpBase; i < tmpEnd; i++) {
          const code = buf[i];
          if (!isKaartBeter(code >> 4, code & 15, bestSuit, bestRank, leadSuit, st.trumpIdx)) {
            buf[moveEnd++] = code;
          }
        }
      }
    } else {
      let tmpEnd = tmpBase;
      for (let s = 0; s < 4; s++) {
        const tMask =
          s === 0 ? trickMask0 : s === 1 ? trickMask1 : s === 2 ? trickMask2 : trickMask3;
        tmpEnd = pushEquivMovesSuitBuf(
          st.masks,
          curPlayer,
          s,
          tMask,
          buf,
          tmpEnd,
          false
        );
      }

      if (partnerWinning) {
        for (let i = tmpBase; i < tmpEnd; i++) {
          const code = buf[i];
          if (!isKaartBeter(code >> 4, code & 15, bestSuit, bestRank, leadSuit, st.trumpIdx)) {
            buf[moveEnd++] = code;
          }
        }
        for (let i = tmpBase; i < tmpEnd; i++) {
          const code = buf[i];
          if (isKaartBeter(code >> 4, code & 15, bestSuit, bestRank, leadSuit, st.trumpIdx)) {
            buf[moveEnd++] = code;
          }
        }
      } else {
        for (let i = tmpBase; i < tmpEnd; i++) {
          const code = buf[i];
          if (isKaartBeter(code >> 4, code & 15, bestSuit, bestRank, leadSuit, st.trumpIdx)) {
            buf[moveEnd++] = code;
          }
        }
        for (let i = tmpBase; i < tmpEnd; i++) {
          const code = buf[i];
          if (!isKaartBeter(code >> 4, code & 15, bestSuit, bestRank, leadSuit, st.trumpIdx)) {
            buf[moveEnd++] = code;
          }
        }
      }
    }
  }

  if (moveEnd === baseIdx) {
    return 0;
  }

  let bestVal = isNs ? -1 : remTricks + 1;
  const nextPlayer = (curPlayer + 1) & 3;
  const nextDepth = depth + 1;

  for (let i = baseIdx; i < moveEnd; i++) {
    const code = buf[i];
    const s = code >> 4;
    const r = code & 15;
    const bit = 1 << r;
    const idx = curPlayer * 4 + s;
    st.masks[idx] ^= bit;

    let val: number;
    if (trickLen === 0) {
      val = solveNode(
        st,
        nextDepth,
        nextPlayer,
        1,
        s,
        curPlayer,
        s,
        r,
        s === 0 ? bit : 0,
        s === 1 ? bit : 0,
        s === 2 ? bit : 0,
        s === 3 ? bit : 0,
        remTricks,
        alpha,
        beta
      );
    } else if (trickLen < 3) {
      const wins = isKaartBeter(s, r, bestSuit, bestRank, leadSuit, st.trumpIdx);
      val = solveNode(
        st,
        nextDepth,
        nextPlayer,
        trickLen + 1,
        leadSuit,
        wins ? curPlayer : bestPlayer,
        wins ? s : bestSuit,
        wins ? r : bestRank,
        s === 0 ? trickMask0 | bit : trickMask0,
        s === 1 ? trickMask1 | bit : trickMask1,
        s === 2 ? trickMask2 | bit : trickMask2,
        s === 3 ? trickMask3 | bit : trickMask3,
        remTricks,
        alpha,
        beta
      );
    } else {
      const wins = isKaartBeter(s, r, bestSuit, bestRank, leadSuit, st.trumpIdx);
      const trickWinner = wins ? curPlayer : bestPlayer;
      const nsPt = (trickWinner & 1) === 0 ? 1 : 0;
      const subVal =
        remTricks <= 1
          ? 0
          : solveNode(
              st,
              nextDepth,
              trickWinner,
              0,
              0,
              0,
              0,
              -1,
              0,
              0,
              0,
              0,
              remTricks - 1,
              alpha - nsPt,
              beta - nsPt
            );
      val = nsPt + subVal;
    }

    st.masks[idx] ^= bit;

    if (st.aborted) return 0;

    if (isNs) {
      if (val > bestVal) bestVal = val;
      if (bestVal > alpha) alpha = bestVal;
      if (alpha >= beta) break;
    } else {
      if (val < bestVal) bestVal = val;
      if (bestVal < beta) beta = bestVal;
      if (alpha >= beta) break;
    }
  }

  if (trickLen === 0 && !st.aborted) {
    const flag = bestVal <= origAlpha ? 2 : bestVal >= origBeta ? 1 : 0;
    const packed = (flag << 8) | bestVal;
    const ttKeys = st.ttKeys;
    const ttGen = st.ttGen;
    const curGen = st.gen;
    const s0 = ttBaseSlot;
    const s1 = (ttBaseSlot + 1) & TT_MASK;
    let targetSlot = s0;
    if (ttGen[s0] === curGen) {
      const k0 = s0 << 3;
      const same0 =
        ttKeys[k0] === ttW0 &&
        ttKeys[k0 + 1] === ttW1 &&
        ttKeys[k0 + 2] === ttW2 &&
        ttKeys[k0 + 3] === ttW3 &&
        ttKeys[k0 + 4] === ttW4 &&
        ttKeys[k0 + 5] === ttW5 &&
        ttKeys[k0 + 6] === ttW6 &&
        ttKeys[k0 + 7] === ttW7;
      if (!same0) {
        targetSlot = s1;
      }
    }
    const kIdx = targetSlot << 3;
    ttGen[targetSlot] = curGen;
    st.ttVal[targetSlot] = packed;
    ttKeys[kIdx] = ttW0;
    ttKeys[kIdx + 1] = ttW1;
    ttKeys[kIdx + 2] = ttW2;
    ttKeys[kIdx + 3] = ttW3;
    ttKeys[kIdx + 4] = ttW4;
    ttKeys[kIdx + 5] = ttW5;
    ttKeys[kIdx + 6] = ttW6;
    ttKeys[kIdx + 7] = ttW7;
  }

  return bestVal;
}

function bouwInitieleMasks(deal: Deal): Int32Array {
  const masks = new Int32Array(16);
  const spelers: readonly Speler[] = ['north', 'east', 'south', 'west'];
  for (let p = 0; p < 4; p++) {
    const hand = deal[spelers[p]] ?? [];
    for (const k of hand) {
      const s = kleurNaarSuitIdx(k.kleur);
      const r = rangNaarBitIdx(k.rang);
      if (r >= 0) {
        masks[p * 4 + s] |= 1 << r;
      }
    }
  }
  return masks;
}

function parseHuidigeSlag(
  huidigeSlag: PartialSlagKaart[],
  trumpIdx: number
): {
  trickLen: number;
  leadSuit: number;
  bestPlayer: number;
  bestSuit: number;
  bestRank: number;
  tm0: number;
  tm1: number;
  tm2: number;
  tm3: number;
} {
  const trickLen = huidigeSlag.length;
  if (trickLen === 0) {
    return {
      trickLen: 0,
      leadSuit: 0,
      bestPlayer: 0,
      bestSuit: 0,
      bestRank: -1,
      tm0: 0,
      tm1: 0,
      tm2: 0,
      tm3: 0,
    };
  }

  const first = huidigeSlag[0];
  const leadSuit = kleurNaarSuitIdx(first.kaart.kleur);
  let bestPlayer = SPELER_NAAR_IDX[first.speler];
  let bestSuit = leadSuit;
  let bestRank = rangNaarBitIdx(first.kaart.rang);
  let tm0 = 0;
  let tm1 = 0;
  let tm2 = 0;
  let tm3 = 0;

  for (let i = 0; i < trickLen; i++) {
    const item = huidigeSlag[i];
    const p = SPELER_NAAR_IDX[item.speler];
    const s = kleurNaarSuitIdx(item.kaart.kleur);
    const r = rangNaarBitIdx(item.kaart.rang);
    const bit = 1 << r;
    if (s === 0) tm0 |= bit;
    else if (s === 1) tm1 |= bit;
    else if (s === 2) tm2 |= bit;
    else tm3 |= bit;

    if (i > 0 && isKaartBeter(s, r, bestSuit, bestRank, leadSuit, trumpIdx)) {
      bestPlayer = p;
      bestSuit = s;
      bestRank = r;
    }
  }

  return {
    trickLen,
    leadSuit,
    bestPlayer,
    bestSuit,
    bestRank,
    tm0,
    tm1,
    tm2,
    tm3,
  };
}

function losOpMetBinarySearch(
  st: SolverState,
  curPlayer: number,
  trickInfo: ReturnType<typeof parseHuidigeSlag>,
  remTricks: number
): number | null {
  let lo = 0;
  let hi = remTricks;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    const val = solveNode(
      st,
      0,
      curPlayer,
      trickInfo.trickLen,
      trickInfo.leadSuit,
      trickInfo.bestPlayer,
      trickInfo.bestSuit,
      trickInfo.bestRank,
      trickInfo.tm0,
      trickInfo.tm1,
      trickInfo.tm2,
      trickInfo.tm3,
      remTricks,
      mid - 1,
      mid
    );
    if (st.aborted) return null;
    const clampedVal = Math.max(0, Math.min(remTricks, val));
    if (clampedVal >= mid) {
      lo = Math.max(mid, clampedVal);
    } else {
      hi = Math.min(mid - 1, clampedVal);
    }
  }
  return Math.max(0, Math.min(remTricks, lo));
}

const IDX_NAAR_SPELER: readonly Speler[] = ['north', 'east', 'south', 'west'];

/**
 * Normaliseert de invoer voor de partiële Double Dummy Solver conform WBF Law 44C / Law 44D:
 * - Bij 0 kaarten op tafel (`huidigeSlag.length === 0`): `first` is `aanZet` (`nextToPlay`).
 * - Bij 1, 2 of 3 kaarten op tafel (`huidigeSlag.length > 0`): `first` is de uitkomer die de eerste kaart
 *   van deze lopende slag speelde (`huidigeSlag[0].speler`), de 1–3 kaarten staan in exacte klokvolgorde
 *   vanaf `first`, `effAanZet` (`nextToPlay`) is `(first + huidigeSlag.length) % 4`, en reeds gespeelde
 *   kaarten van `huidigeSlag` worden uit `remainingHands` verwijderd indien ze daar nog in zaten.
 */
function normaliseerPartieleDdsInvoer(
  deal: Deal,
  aanZet: Speler,
  huidigeSlag: PartialSlagKaart[]
): {
  remainingHands: Deal;
  geordendeSlag: PartialSlagKaart[];
  firstSpeler: Speler;
  effAanZet: Speler;
} {
  if (huidigeSlag.length === 0) {
    return {
      remainingHands: deal,
      geordendeSlag: [],
      firstSpeler: aanZet,
      effAanZet: aanZet,
    };
  }

  // Law 44C: de eerste kaart van de lopende slag bepaalt de uitkomer (first)
  const firstSpeler = huidigeSlag[0].speler;
  const firstIdx = SPELER_NAAR_IDX[firstSpeler];

  const bySeat = new Map<number, PartialSlagKaart>();
  for (const item of huidigeSlag) {
    bySeat.set(SPELER_NAAR_IDX[item.speler], item);
  }
  const heeftKlokVolgorde = Array.from(
    { length: huidigeSlag.length },
    (_, i) => (firstIdx + i) % 4
  ).every((seatIdx) => bySeat.has(seatIdx));

  const geordendeSlag = heeftKlokVolgorde
    ? Array.from({ length: huidigeSlag.length }, (_, i) => bySeat.get((firstIdx + i) % 4)!)
    : huidigeSlag;

  // Law 44D: de speler die nu aan zet is volgt met de klok mee na de 1..3 gespeelde kaarten
  const effAanZet = heeftKlokVolgorde
    ? IDX_NAAR_SPELER[(firstIdx + geordendeSlag.length) % 4]
    : IDX_NAAR_SPELER[
        (SPELER_NAAR_IDX[geordendeSlag[geordendeSlag.length - 1].speler] + 1) % 4
      ];

  // Verwijder kaarten uit geordendeSlag uit remainingHands indien de aanroeper deze nog niet had verwijderd
  const gespeeldInSlagSleutels = new Set(
    geordendeSlag.map((item) => `${item.kaart.kleur}-${rangNaarBitIdx(item.kaart.rang)}`)
  );
  let moetFilteren = false;
  for (const sp of IDX_NAAR_SPELER) {
    for (const k of deal[sp] ?? []) {
      if (gespeeldInSlagSleutels.has(`${k.kleur}-${rangNaarBitIdx(k.rang)}`)) {
        moetFilteren = true;
        break;
      }
    }
    if (moetFilteren) break;
  }

  const remainingHands: Deal = moetFilteren
    ? {
        north: (deal.north ?? []).filter(
          (k) => !gespeeldInSlagSleutels.has(`${k.kleur}-${rangNaarBitIdx(k.rang)}`)
        ),
        east: (deal.east ?? []).filter(
          (k) => !gespeeldInSlagSleutels.has(`${k.kleur}-${rangNaarBitIdx(k.rang)}`)
        ),
        south: (deal.south ?? []).filter(
          (k) => !gespeeldInSlagSleutels.has(`${k.kleur}-${rangNaarBitIdx(k.rang)}`)
        ),
        west: (deal.west ?? []).filter(
          (k) => !gespeeldInSlagSleutels.has(`${k.kleur}-${rangNaarBitIdx(k.rang)}`)
        ),
      }
    : deal;

  return {
    remainingHands,
    geordendeSlag,
    firstSpeler,
    effAanZet,
  };
}

/**
 * Lost exact het aantal resterende NS- en EW-slagen op vanaf het opgegeven moment.
 * Retourneert `null` indien de nodelimiet (`maxNodes`) is overschreden.
 */
export function berekenExactePartieleDds(
  opties: ExactPartialDdsOpties
): ExactPartialDdsResultaat | null {
  const {
    deal,
    troef,
    aanZet,
    huidigeSlag = [],
    maxNodes = 250_000,
  } = opties;

  if (huidigeSlag.length >= 4) {
    throw new Error('huidigeSlag mag maximaal 3 kaarten bevatten');
  }

  const { remainingHands, geordendeSlag, effAanZet } = normaliseerPartieleDdsInvoer(
    deal,
    aanZet,
    huidigeSlag
  );

  const remTricks = remainingHands[effAanZet]?.length ?? 0;
  if (remTricks === 0) {
    return { nsSlagen: 0, ewSlagen: 0, resterendeSlagen: 0, nodesBezocht: 0 };
  }

  const gespeeldInSlag = new Set(geordendeSlag.map((s) => s.speler));
  if (gespeeldInSlag.has(effAanZet)) {
    return null;
  }
  for (const sp of ['north', 'east', 'south', 'west'] as const) {
    const verwacht = gespeeldInSlag.has(sp) ? remTricks - 1 : remTricks;
    if ((remainingHands[sp]?.length ?? 0) !== verwacht) {
      return null;
    }
  }

  const masks = bouwInitieleMasks(remainingHands);
  const trumpIdx = troefNaarIdx(troef);
  const trickInfo = parseHuidigeSlag(geordendeSlag, trumpIdx);
  const curPlayer = SPELER_NAAR_IDX[effAanZet];

  const bufs = obtainSolverBuffers();
  const st: SolverState = {
    masks,
    trumpIdx,
    ttKeys: bufs.ttKeys,
    ttGen: bufs.ttGen,
    ttVal: bufs.ttVal,
    gen: bufs.gen,
    moveBuf: bufs.moveBuf,
    nodes: 0,
    maxNodes,
    aborted: false,
  };

  const nsSlagen = losOpMetBinarySearch(st, curPlayer, trickInfo, remTricks);
  if (nsSlagen === null) return null;

  return {
    nsSlagen,
    ewSlagen: remTricks - nsSlagen,
    resterendeSlagen: remTricks,
    nodesBezocht: st.nodes,
  };
}

/**
 * Berekent per legale kaart van `aanZet` het exacte aantal resterende NS-slagen
 * indien `aanZet` die kaart speelt en daarna beide partijen double-dummy optimaal verder spelen.
 * Gebruikt één gedeelde Transposition Table over alle kaartopties (zeer snel).
 */
export function evalueerKaartenMetExacteDds(
  opties: ExactPartialDdsOpties
): ExactRootKaartEvaluatie[] | null {
  const {
    deal,
    troef,
    aanZet,
    huidigeSlag = [],
    maxNodes = 250_000,
  } = opties;

  if (huidigeSlag.length >= 4) {
    return null;
  }

  const { remainingHands, geordendeSlag, effAanZet } = normaliseerPartieleDdsInvoer(
    deal,
    aanZet,
    huidigeSlag
  );

  const hand = remainingHands[effAanZet] ?? [];
  const remTricks = hand.length;
  if (remTricks === 0) {
    return [];
  }

  const masks = bouwInitieleMasks(remainingHands);
  const trumpIdx = troefNaarIdx(troef);
  const trickInfo = parseHuidigeSlag(geordendeSlag, trumpIdx);
  const curPlayer = SPELER_NAAR_IDX[effAanZet];

  const followSuit = trickInfo.trickLen > 0 ? trickInfo.leadSuit : -1;
  const heeftFollow =
    followSuit >= 0 && masks[curPlayer * 4 + followSuit] !== 0;

  const bufs = obtainSolverBuffers();
  const st: SolverState = {
    masks,
    trumpIdx,
    ttKeys: bufs.ttKeys,
    ttGen: bufs.ttGen,
    ttVal: bufs.ttVal,
    gen: bufs.gen,
    moveBuf: bufs.moveBuf,
    nodes: 0,
    maxNodes,
    aborted: false,
  };

  const evals: ExactRootKaartEvaluatie[] = [];
  const suitAllMasks = [
    masks[0] | masks[4] | masks[8] | masks[12] | trickInfo.tm0,
    masks[1] | masks[5] | masks[9] | masks[13] | trickInfo.tm1,
    masks[2] | masks[6] | masks[10] | masks[14] | trickInfo.tm2,
    masks[3] | masks[7] | masks[11] | masks[15] | trickInfo.tm3,
  ];

  const repMap = new Map<string, number>();

  const bepaalCanoniekeRank = (s: number, r: number): number => {
    const myMask = masks[curPlayer * 4 + s];
    const otherMask = suitAllMasks[s] & ~myMask;
    let bestR = r;
    for (let cand = r + 1; cand <= 12; cand++) {
      if ((otherMask & (1 << cand)) !== 0) break;
      if ((myMask & (1 << cand)) !== 0) bestR = cand;
    }
    return bestR;
  };

  for (const kaart of hand) {
    const s = kleurNaarSuitIdx(kaart.kleur);
    const r = rangNaarBitIdx(kaart.rang);
    if (r < 0) continue;

    const isLegaal = !heeftFollow || s === followSuit;
    if (!isLegaal) {
      evals.push({ kaart, isLegaal: false, nsSlagen: 0 });
      continue;
    }

    const canonR = bepaalCanoniekeRank(s, r);
    const cacheKey = `${s}-${canonR}`;
    const cachedVal = repMap.get(cacheKey);
    if (cachedVal !== undefined) {
      evals.push({ kaart, isLegaal: true, nsSlagen: cachedVal });
      continue;
    }

    const bit = 1 << r;
    const idx = curPlayer * 4 + s;
    st.masks[idx] ^= bit;

    let nsSlagen: number | null;
    const nextPlayer = (curPlayer + 1) & 3;

    if (trickInfo.trickLen === 0) {
      const nextInfo = {
        trickLen: 1,
        leadSuit: s,
        bestPlayer: curPlayer,
        bestSuit: s,
        bestRank: r,
        tm0: s === 0 ? bit : 0,
        tm1: s === 1 ? bit : 0,
        tm2: s === 2 ? bit : 0,
        tm3: s === 3 ? bit : 0,
      };
      nsSlagen = losOpMetBinarySearch(st, nextPlayer, nextInfo, remTricks);
    } else if (trickInfo.trickLen < 3) {
      const wins = isKaartBeter(
        s,
        r,
        trickInfo.bestSuit,
        trickInfo.bestRank,
        trickInfo.leadSuit,
        trumpIdx
      );
      const nextInfo = {
        trickLen: trickInfo.trickLen + 1,
        leadSuit: trickInfo.leadSuit,
        bestPlayer: wins ? curPlayer : trickInfo.bestPlayer,
        bestSuit: wins ? s : trickInfo.bestSuit,
        bestRank: wins ? r : trickInfo.bestRank,
        tm0: s === 0 ? trickInfo.tm0 | bit : trickInfo.tm0,
        tm1: s === 1 ? trickInfo.tm1 | bit : trickInfo.tm1,
        tm2: s === 2 ? trickInfo.tm2 | bit : trickInfo.tm2,
        tm3: s === 3 ? trickInfo.tm3 | bit : trickInfo.tm3,
      };
      nsSlagen = losOpMetBinarySearch(st, nextPlayer, nextInfo, remTricks);
    } else {
      const wins = isKaartBeter(
        s,
        r,
        trickInfo.bestSuit,
        trickInfo.bestRank,
        trickInfo.leadSuit,
        trumpIdx
      );
      const trickWinner = wins ? curPlayer : trickInfo.bestPlayer;
      const nsPt = (trickWinner & 1) === 0 ? 1 : 0;
      if (remTricks <= 1) {
        nsSlagen = nsPt;
      } else {
        const nextInfo = {
          trickLen: 0,
          leadSuit: 0,
          bestPlayer: 0,
          bestSuit: 0,
          bestRank: -1,
          tm0: 0,
          tm1: 0,
          tm2: 0,
          tm3: 0,
        };
        const sub = losOpMetBinarySearch(
          st,
          trickWinner,
          nextInfo,
          remTricks - 1
        );
        nsSlagen = sub === null ? null : nsPt + sub;
      }
    }

    st.masks[idx] ^= bit;

    if (nsSlagen === null) {
      return null;
    }

    repMap.set(cacheKey, nsSlagen);
    evals.push({ kaart, isLegaal: true, nsSlagen });
  }

  return evals;
}
