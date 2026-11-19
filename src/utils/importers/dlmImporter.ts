import { type Deal } from '../../types/cards';
import type { SpelState } from '../../types/pbn';
import { parseHandNaarKaarten, spelerNaarPbnRichting } from '../../engine/pbn';
import {
  importeerAlleVanDuplimateDlm,
  importeerVanDuplimateDlm,
  isDuplimateDlm,
} from '../../engine/dlm';

export function parseDLM(dlmText: string): SpelState {
  if (!dlmText || dlmText.trim().length === 0) {
    throw new Error('Geen geldige DLM: bestand is leeg.');
  }

  if (isDuplimateDlm(dlmText)) {
    return importeerVanDuplimateDlm(dlmText, 0);
  }

  const lines = dlmText.split(/\r?\n/);
  let board = 1;
  let dealer: 'N' | 'S' | 'E' | 'W' = 'N';
  let vulnerable: 'None' | 'NS' | 'EW' | 'All' = 'None';
  let contract: string | undefined;
  let declarer: 'N' | 'S' | 'E' | 'W' | undefined;

  const hands = {
    north: [],
    east: [],
    south: [],
    west: [],
  } as Deal;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(';')) continue;

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim().toLowerCase();
      const val = trimmed.slice(eqIdx + 1).trim();

      if (key === 'board') {
        const bNum = parseInt(val, 10);
        if (!Number.isNaN(bNum)) board = bNum;
      } else if (key === 'dealer') {
        dealer = spelerNaarPbnRichting(val);
      } else if (key === 'vulnerable' || key === 'vul') {
        const v = val.toUpperCase();
        if (v === 'NS') vulnerable = 'NS';
        else if (v === 'EW') vulnerable = 'EW';
        else if (v === 'ALL' || v === 'BOTH') vulnerable = 'All';
        else vulnerable = 'None';
      } else if (key === 'contract') {
        contract = val;
      } else if (key === 'declarer') {
        declarer = spelerNaarPbnRichting(val);
      } else if (key === 'north') {
        hands.north = parseHandNaarKaarten(val);
      } else if (key === 'east') {
        hands.east = parseHandNaarKaarten(val);
      } else if (key === 'south') {
        hands.south = parseHandNaarKaarten(val);
      } else if (key === 'west') {
        hands.west = parseHandNaarKaarten(val);
      }
    }
  }

  return {
    event: 'Dealmaster Pro DLM Import',
    board,
    dealer,
    vulnerable,
    deal: hands,
    contract,
    declarer,
  };
}

export function importeerVanDlm(dlmText: string): SpelState {
  return parseDLM(dlmText);
}

export function importeerAlleVanDlm(dlmText: string): SpelState[] {
  if (!dlmText || dlmText.trim().length === 0) {
    throw new Error('Geen geldige DLM: bestand is leeg.');
  }
  if (isDuplimateDlm(dlmText)) {
    return importeerAlleVanDuplimateDlm(dlmText);
  }
  return [parseDLM(dlmText)];
}
