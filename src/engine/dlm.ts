/**
 * Duplimate `.dlm`-decoder & parser (Jannersten `[Document]`-formaat).
 *
 * Grondslag:
 * // Law 2 (The duplicate boards — markings for dealer and vulnerability)
 * // Law 2 (The pack — 52 cards, 4 suits x 13 ranks, 13 cards per player)
 *
 * Ondersteunt:
 * - UTF-8 / Windows-1252 tekencodering-detectie
 * - `[Document]` sleutel/waarde-regels (`Headline=`, `Crypto key=`, `Board XX=<29-char-code>`)
 * - Nibble-decodering van 26 letters (`a`..`p`, ASCII `97..112`) naar 52 kaarten (`♠A..2`, `♥A..2`, `♦A..2`, `♣A..2`)
 * - Strikte 4x13 kaartvalidatie zonder duplicaten
 */

import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../types/cards';
import type { SpelState } from '../types/pbn';
import { getBoardInfo } from './dealer';
import { t } from '../i18n';

export interface DuplimateBoard {
  boardNumber: number;
  deal: Deal;
  dealer: 'N' | 'S' | 'E' | 'W';
  vulnerable: 'None' | 'NS' | 'EW' | 'All';
  code: string;
}

export interface DuplimateDocument {
  title: string;
  eventName: string;
  headline?: string;
  cryptoKey: string;
  boards: DuplimateBoard[];
}

const KLEUR_VOLGORDE: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const RANG_VOLGORDE: readonly Rang[] = [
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

const SPELER_INDEX_MAP: readonly Speler[] = ['north', 'east', 'south', 'west'];

/**
 * Decodeert bestandsbytes (ArrayBuffer of Uint8Array) met automatische herkenning
 * van UTF-8 (incl. optionele BOM) en Windows-1252 fallback.
 */
export function decodeDlmBytes(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

  let startOffset = 0;
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    startOffset = 3;
  }

  const effectiveBytes = startOffset > 0 ? bytes.subarray(startOffset) : bytes;

  try {
    const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
    return utf8Decoder.decode(effectiveBytes);
  } catch {
    const winDecoder = new TextDecoder('windows-1252');
    return winDecoder.decode(effectiveBytes);
  }
}

/**
 * Controleert of een tekst overeenkomt met het Duplimate `.dlm`-formaat (`[Document]` / `Board XX=...`).
 */
export function isDuplimateDlm(input: string): boolean {
  if (!input) return false;
  const trimmed = input.trim();
  if (!trimmed) return false;

  const hasDocumentSection = /^\[Document\]/im.test(trimmed);
  const hasDuplimateBoard = /^Board\s*\d+\s*=\s*[a-p]{26}(?:\d{3})?\s*$/im.test(trimmed);
  const hasCryptoOrHeadline = /^(?:Headline|Crypto\s*key)\s*=/im.test(trimmed);

  return hasDuplimateBoard || (hasDocumentSection && hasCryptoOrHeadline);
}

function kaartVoorIndex(index: number): Kaart {
  const suitIdx = Math.floor(index / 13);
  const rankIdx = index % 13;
  return {
    kleur: KLEUR_VOLGORDE[suitIdx],
    rang: RANG_VOLGORDE[rankIdx],
  };
}

function decodeerDuplimateBoardCode(boardNumber: number, rawCode: string): Deal {
  const code = rawCode.trim();
  if (!/^[a-p]{26}(?:\d{3})?$/.test(code)) {
    throw new Error(t('foutmeldingen.dlmOngeldigeBoardCode', { board: boardNumber }));
  }

  const deal: Deal = {
    north: [],
    east: [],
    south: [],
    west: [],
  };

  for (let i = 0; i < 26; i++) {
    const nibble = code.charCodeAt(i) - 97; // 'a'..'p' -> 0..15
    const seat1 = SPELER_INDEX_MAP[(nibble >> 2) & 3];
    const seat2 = SPELER_INDEX_MAP[nibble & 3];

    deal[seat1].push(kaartVoorIndex(2 * i));
    deal[seat2].push(kaartVoorIndex(2 * i + 1));
  }

  // Law 2: Valideer 4 handen x 13 unieke kaarten = 52 unieke kaarten
  const gezieneKaarten = new Set<string>();
  for (const speler of SPELER_INDEX_MAP) {
    if (deal[speler].length !== 13) {
      throw new Error(t('foutmeldingen.dlmOngeldigeVerdeling', { board: boardNumber }));
    }
    for (const kaart of deal[speler]) {
      gezieneKaarten.add(`${kaart.kleur}:${kaart.rang}`);
    }
  }

  if (gezieneKaarten.size !== 52) {
    throw new Error(t('foutmeldingen.dlmOngeldigeVerdeling', { board: boardNumber }));
  }

  return deal;
}

/**
 * Parset een Duplimate `.dlm`-bestand (tekst of bytes) naar een gestructureerd `DuplimateDocument`.
 */
export function parseDuplimateDlm(input: string | ArrayBuffer | Uint8Array): DuplimateDocument {
  const dlmText = typeof input === 'string' ? input : decodeDlmBytes(input);
  if (!dlmText || dlmText.trim().length === 0) {
    throw new Error(t('foutmeldingen.dlmLeeg'));
  }

  const lines = dlmText.split(/\r?\n/);
  let headline: string | undefined;
  let cryptoKey = '0';
  const boards: DuplimateBoard[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith(';') || trimmed.startsWith('#')) continue;
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) continue;

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;

    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    const keyLower = key.toLowerCase();

    if (keyLower === 'headline') {
      if (val.length > 0) {
        headline = val;
      }
      continue;
    }

    if (keyLower === 'crypto key' || keyLower === 'cryptokey') {
      cryptoKey = val;
      if (cryptoKey !== '0') {
        throw new Error(t('foutmeldingen.dlmEncrypted'));
      }
      continue;
    }

    const boardMatch = /^board\s*0*(\d+)$/i.exec(key);
    if (boardMatch) {
      const boardNumber = parseInt(boardMatch[1], 10);
      if (!Number.isInteger(boardNumber) || boardNumber < 1) {
        throw new Error(t('foutmeldingen.dlmOngeldigeBoardCode', { board: boardMatch[1] }));
      }
      const deal = decodeerDuplimateBoardCode(boardNumber, val);
      // Law 2: Standaard gever en kwetsbaarheid op basis van spelnummer
      const info = getBoardInfo(boardNumber);
      boards.push({
        boardNumber,
        deal,
        dealer: info.dealer,
        vulnerable: info.vulnerability,
        code: val,
      });
    }
  }

  if (boards.length === 0) {
    throw new Error(t('foutmeldingen.dlmGeenSpellen'));
  }

  boards.sort((a, b) => a.boardNumber - b.boardNumber);

  const eventName = headline ?? 'Duplimate DLM Toernooi';
  return {
    title: eventName,
    eventName,
    headline,
    cryptoKey,
    boards,
  };
}

/**
 * Converteert alle spellen uit een `DuplimateDocument` naar `SpelState[]`.
 */
export function duplimateBoardsNaarSpelStates(doc: DuplimateDocument): SpelState[] {
  return doc.boards.map((b) => ({
    event: doc.eventName,
    board: b.boardNumber,
    dealer: b.dealer,
    vulnerable: b.vulnerable,
    deal: b.deal,
  }));
}

/**
 * Importeert alle spellen uit een Duplimate `.dlm`-bestand als `SpelState[]`.
 */
export function importeerAlleVanDuplimateDlm(
  input: string | ArrayBuffer | Uint8Array
): SpelState[] {
  const doc = parseDuplimateDlm(input);
  return duplimateBoardsNaarSpelStates(doc);
}

/**
 * Importeert één specifiek spel uit een Duplimate `.dlm`-bestand.
 */
export function importeerVanDuplimateDlm(
  input: string | ArrayBuffer | Uint8Array,
  boardIndex = 0
): SpelState {
  const states = importeerAlleVanDuplimateDlm(input);
  if (boardIndex < 0 || boardIndex >= states.length) {
    throw new Error(t('foutmeldingen.dlmGeenSpellen'));
  }
  return states[boardIndex];
}
