/**
 * CLI Schema- & Conflictvalidator voor alle JSON-biedsystemen in MyBridge.
 * Aan te roepen via `npm run validate:bidding`.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { voegSysteemRegelsSamen } from '../src/engine/jsonBiddingEngine';
import type { BiedSysteem, BiedSysteemProfiel } from '../src/engine/biddingSchema';

const EXTERNE_SYSTEEM_PADEN = [
  'bidding-systems/standaard-vijfkaart-hoog.json',
  'bidding-systems/nbb-standaard-hoog-clubspelers.json',
  'examples/precision/precision.json',
  'examples/bridge-tv/bridge-tv.json',
];

function valideerProfiel(naamLabel: string, profiel: BiedSysteemProfiel): string[] {
  const fouten: string[] = [];
  const { samengevoegdeBasis } = voegSysteemRegelsSamen(profiel, ALLE_BASIS_REGELS);
  const direct = valideerBiedSysteemData({
    systeem: profiel,
    regels: samengevoegdeBasis,
    families: ALLE_BASIS_FAMILIES,
  });

  if (!direct.isGeldig) {
    for (const f of direct.fouten) {
      fouten.push(`[${naamLabel}] Schemafout: ${f}`);
    }
  }

  const { validatie, regels } = resolveBiedSysteemRegels(profiel);
  if (!validatie.isGeldig) {
    for (const f of validatie.fouten) {
      fouten.push(`[${naamLabel}] Resolve-validatiefout: ${f}`);
    }
  }

  if (regels.length === 0) {
    fouten.push(`[${naamLabel}] Geen enkele actieve regel opgelost.`);
  }

  return fouten;
}

export function validateAllBiddingSystems(): { isGeldig: boolean; fouten: string[]; aantalSystemen: number } {
  const alleFouten: string[] = [];
  let aantal = 0;

  for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
    aantal += 1;
    alleFouten.push(...valideerProfiel(`built-in:${sys.id}`, sys));
  }

  for (const relPad of EXTERNE_SYSTEEM_PADEN) {
    const absPad = path.resolve(process.cwd(), relPad);
    if (!fs.existsSync(absPad)) {
      alleFouten.push(`[${relPad}] Bestand ontbreekt op schijf.`);
      continue;
    }
    aantal += 1;
    const raw = JSON.parse(fs.readFileSync(absPad, 'utf8')) as BiedSysteem;
    alleFouten.push(...valideerProfiel(relPad, raw));
  }

  return {
    isGeldig: alleFouten.length === 0,
    fouten: alleFouten,
    aantalSystemen: aantal,
  };
}

const isMain =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('validate-bidding');

if (isMain) {
  const res = validateAllBiddingSystems();
  if (!res.isGeldig) {
    console.error('Biedsysteem-validatie mislukt:');
    for (const f of res.fouten) {
      console.error(`  - ${f}`);
    }
    process.exit(1);
  }
  console.log(`Alle ${res.aantalSystemen} JSON-biedsystemen succesvol gevalideerd (0 fouten).`);
}
