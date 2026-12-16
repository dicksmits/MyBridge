/**
 * Pure computerbridge-validator voor de NBB-regeling
 * Bruine Stickerconventies (BSC) en Hoogst Ongebruikelijke Methoden (HOM)
 * (geldig per 1 september 2025).
 *
 * Uitsluitend biedafspraken / JSON-biedregels (geen fysieke tafelregels,
 * geen notities aan tafel, geen speler-arbitrage).
 * Pure engine-module: geen I/O, geen DOM, geen mutatie van input.
 */

import { ALLE_BASIS_FAMILIES, ALLE_BASIS_REGELS, resolveBiedSysteemRegels } from '../../data/bidding';
import type { OndersteundeTaal } from '../../i18n';
import {
  resolveBiedTekst,
  type BiedConditie,
  type BiedFamilie,
  type BiedRegel,
  type BiedSysteemProfiel,
} from '../biddingSchema';

export type NbbRegelingCategorie = 'HOM' | 'BSC';

export type NbbBscHomStatus = 'vrij' | 'bsc' | 'hom' | 'bsc_en_hom';

export type NbbRegelingCode =
  | 'HOM_STERKE_PAS'
  | 'HOM_ZWAKKE_1_OPENING'
  | 'HOM_ONBEKENDE_1_OPENING'
  | 'BSC_ZWAKKE_2_3_ZONDER_BEKENDE_4KAART'
  | 'BSC_MULTI_NIET_ZWAKKE_VARIANT_ONDER_16'
  | 'BSC_ZWAKKE_TWEEKLEUREN_DRIEKAART'
  | 'BSC_VOLGBOD_ZONDER_BEKENDE_4KAART';

export interface NbbMeertaligeTekst {
  nl: string;
  en: string;
  fr: string;
}

export interface NbbRegelingBevinding {
  categorie: NbbRegelingCategorie;
  code: NbbRegelingCode;
  regelId: string;
  familieId: string;
  bod: string;
  regelNaam: string;
  uitleg: NbbMeertaligeTekst;
}

export type EenKlaverRedenCode2025 =
  | 'natuurlijk'
  | 'sterk_kunstmatig'
  | 'vijfkaart_andere_kleur'
  | 'geen_1c';

export interface EenKlaverBeoordeling2025 {
  heeftEenKlaverOpening: boolean;
  isNatuurlijk2025: boolean;
  isSterkKunstmatig: boolean;
  redenCode: EenKlaverRedenCode2025;
  triggerRegelIds: string[];
}

export interface NbbBscHomRapport {
  status: NbbBscHomStatus;
  heeftHom: boolean;
  heeftBsc: boolean;
  isVrij: boolean;
  bevindingen: NbbRegelingBevinding[];
  homBevindingen: NbbRegelingBevinding[];
  bscBevindingen: NbbRegelingBevinding[];
  eenKlaver2025: EenKlaverBeoordeling2025;
  aantalGecontroleerdeRegels: number;
}

export interface ValideerNbbBscHomInput {
  systeem: BiedSysteemProfiel;
  regels?: readonly BiedRegel[];
  families?: readonly BiedFamilie[];
  taal?: OndersteundeTaal;
}

type KleurSleutel = 'klaveren' | 'ruiten' | 'harten' | 'schoppen';

const ALLE_KLEUREN: readonly KleurSleutel[] = ['klaveren', 'ruiten', 'harten', 'schoppen'];

const EEN_NIVEAU_OPENINGEN = new Set(['1C', '1D', '1H', '1S', '1SA']);
const BSC_OPENING_BIEDINGEN = new Set(['2C', '2D', '2H', '2S', '2SA', '3C', '3D', '3H', '3S']);
const MULTI_UITZONDERING_BIEDINGEN = new Set(['2D', '2H']);

function normaliseerBod(bod: string): string {
  const schoon = bod.trim().toUpperCase();
  if (schoon === 'PASS' || schoon === 'P') return 'PAS';
  if (schoon.endsWith('NT')) return `${schoon.slice(0, -2)}SA`;
  if (/^[1-7]R$/.test(schoon)) return `${schoon[0]}D`;
  return schoon;
}

function bodNaarKleur(bod: string): KleurSleutel | null {
  const norm = normaliseerBod(bod);
  if (norm.length !== 2) return null;
  const suffix = norm[1];
  if (suffix === 'C') return 'klaveren';
  if (suffix === 'D') return 'ruiten';
  if (suffix === 'H') return 'harten';
  if (suffix === 'S') return 'schoppen';
  return null;
}

function bodNiveau(bod: string): number {
  const norm = normaliseerBod(bod);
  const match = /^([1-7])/.exec(norm);
  return match ? Number(match[1]) : 0;
}

function formatBodWeergave(bod: string, taal: OndersteundeTaal): string {
  const norm = normaliseerBod(bod);
  if (norm === 'PAS') {
    return taal === 'en' ? 'Pass' : taal === 'fr' ? 'Passe' : 'Pas';
  }
  if (norm.endsWith('SA')) {
    return `${norm.slice(0, -2)}${taal === 'en' ? 'NT' : 'SA'}`;
  }
  return norm
    .replace('C', '♣')
    .replace('D', '♦')
    .replace('H', '♥')
    .replace('S', '♠');
}

interface HcpBereikInfo {
  min: number;
  max: number;
  heeftExplieteHcp: boolean;
}

function berekenHcpBereik(cond: BiedConditie): HcpBereikInfo {
  let min = cond.hcp?.min ?? 0;
  let max = cond.hcp?.max ?? 37;
  let heeftExplieteHcp = cond.hcp !== undefined;

  if (cond.allOf && cond.allOf.length > 0) {
    for (const sub of cond.allOf) {
      const subInfo = berekenHcpBereik(sub);
      if (subInfo.heeftExplieteHcp) {
        min = Math.max(min, subInfo.min);
        max = Math.min(max, subInfo.max);
        heeftExplieteHcp = true;
      }
    }
  }

  if (cond.anyOf && cond.anyOf.length > 0) {
    const subInfos = cond.anyOf.map(berekenHcpBereik);
    const alleSubHebbenHcp = subInfos.every((s) => s.heeftExplieteHcp);
    const enkeleSubHebbenHcp = subInfos.some((s) => s.heeftExplieteHcp);
    if (alleSubHebbenHcp) {
      const anyMin = Math.min(...subInfos.map((s) => s.min));
      const anyMax = Math.max(...subInfos.map((s) => s.max));
      min = Math.max(min, anyMin);
      max = Math.min(max, anyMax);
      heeftExplieteHcp = true;
    } else if (enkeleSubHebbenHcp && !heeftExplieteHcp) {
      const metHcp = subInfos.filter((s) => s.heeftExplieteHcp);
      min = Math.min(...metHcp.map((s) => s.min));
      max = Math.max(...metHcp.map((s) => s.max));
      heeftExplieteHcp = true;
    }
  }

  return { min, max, heeftExplieteHcp };
}

function berekenGegarandeerdeKleurMinima(cond: BiedConditie): Record<KleurSleutel, number> {
  const res: Record<KleurSleutel, number> = {
    klaveren: cond.kleurLengte?.klaveren?.min ?? 0,
    ruiten: cond.kleurLengte?.ruiten?.min ?? 0,
    harten: cond.kleurLengte?.harten?.min ?? 0,
    schoppen: cond.kleurLengte?.schoppen?.min ?? 0,
  };

  if (cond.allOf && cond.allOf.length > 0) {
    for (const sub of cond.allOf) {
      const subMin = berekenGegarandeerdeKleurMinima(sub);
      for (const kleur of ALLE_KLEUREN) {
        res[kleur] = Math.max(res[kleur], subMin[kleur]);
      }
    }
  }

  if (cond.anyOf && cond.anyOf.length > 0) {
    const subMinima = cond.anyOf.map(berekenGegarandeerdeKleurMinima);
    for (const kleur of ALLE_KLEUREN) {
      const minOverTakken = Math.min(...subMinima.map((m) => m[kleur]));
      res[kleur] = Math.max(res[kleur], minOverTakken);
    }
  }

  return res;
}

function berekenGegarandeerdeKleurMaxima(cond: BiedConditie): Record<KleurSleutel, number> {
  const res: Record<KleurSleutel, number> = {
    klaveren: cond.kleurLengte?.klaveren?.max ?? 13,
    ruiten: cond.kleurLengte?.ruiten?.max ?? 13,
    harten: cond.kleurLengte?.harten?.max ?? 13,
    schoppen: cond.kleurLengte?.schoppen?.max ?? 13,
  };

  if (cond.allOf && cond.allOf.length > 0) {
    for (const sub of cond.allOf) {
      const subMax = berekenGegarandeerdeKleurMaxima(sub);
      for (const kleur of ALLE_KLEUREN) {
        res[kleur] = Math.min(res[kleur], subMax[kleur]);
      }
    }
  }

  if (cond.anyOf && cond.anyOf.length > 0) {
    const subMaxima = cond.anyOf.map(berekenGegarandeerdeKleurMaxima);
    for (const kleur of ALLE_KLEUREN) {
      const maxOverTakken = Math.max(...subMaxima.map((m) => m[kleur]));
      res[kleur] = Math.min(res[kleur], maxOverTakken);
    }
  }

  return res;
}

function gegarandeerdeVierKaartKleuren(cond: BiedConditie): KleurSleutel[] {
  const minima = berekenGegarandeerdeKleurMinima(cond);
  return ALLE_KLEUREN.filter((k) => minima[k] >= 4);
}

function intersectKleuren(lijsten: readonly (readonly KleurSleutel[])[]): KleurSleutel[] {
  if (lijsten.length === 0) return [];
  let huidig = [...lijsten[0]];
  for (let i = 1; i < lijsten.length; i++) {
    const set = new Set(lijsten[i]);
    huidig = huidig.filter((k) => set.has(k));
  }
  return huidig;
}

function geldtInEersteOfTweedeHand(cond: BiedConditie): boolean {
  if (!cond.positie || cond.positie.length === 0) return true;
  return cond.positie.includes('1e') || cond.positie.includes('2e');
}

function filterRegelsOpFamilieKeuzes(
  regels: readonly BiedRegel[],
  systeem: BiedSysteemProfiel,
  families: readonly BiedFamilie[]
): BiedRegel[] {
  const familieMap = new Map<string, BiedFamilie>();
  for (const f of ALLE_BASIS_FAMILIES) familieMap.set(f.id, f);
  for (const f of families) familieMap.set(f.id, f);
  for (const f of systeem.customFamilies ?? []) familieMap.set(f.id, f);

  return regels.filter((regel) => {
    const vereisteOpties = regel.condities.familieOptie;
    if (!vereisteOpties) return true;
    const keuzesVoorFamilie = systeem.familieKeuzes?.[regel.familieId];
    const familieDef = familieMap.get(regel.familieId);
    for (const [sleutel, vereisteWaarde] of Object.entries(vereisteOpties)) {
      const actueleWaarde =
        keuzesVoorFamilie?.[sleutel] ?? familieDef?.opties?.[sleutel]?.standaard;
      if (actueleWaarde !== vereisteWaarde) {
        return false;
      }
    }
    return true;
  });
}

function heeftDisjunctieveOnbekendeKleuren(cond: BiedConditie, minLengte: number): boolean {
  const gegarandeerd = berekenGegarandeerdeKleurMinima(cond);
  if (ALLE_KLEUREN.some((k) => gegarandeerd[k] >= minLengte)) {
    return false;
  }

  const bekijkAnyOf = (takken: readonly BiedConditie[]): boolean => {
    if (takken.length < 2) return false;
    const beloofdeKleurenPerTak = takken.map((tak) => {
      const m = berekenGegarandeerdeKleurMinima(tak);
      return ALLE_KLEUREN.filter((k) => m[k] >= minLengte);
    });
    if (!beloofdeKleurenPerTak.every((kl) => kl.length > 0)) return false;
    const unie = new Set(beloofdeKleurenPerTak.flat());
    const doorsnede = intersectKleuren(beloofdeKleurenPerTak);
    return unie.size >= 2 && doorsnede.length === 0;
  };

  if (cond.anyOf && bekijkAnyOf(cond.anyOf)) return true;
  if (cond.allOf) {
    for (const sub of cond.allOf) {
      if (sub.anyOf && bekijkAnyOf(sub.anyOf)) return true;
    }
  }
  return false;
}

function isZwakkeTweekleurenMetDrieKaart(cond: BiedConditie): boolean {
  const gegarandeerd = berekenGegarandeerdeKleurMinima(cond);
  const directBeloofdeKleuren = ALLE_KLEUREN.filter((k) => gegarandeerd[k] >= 1);

  // Geval A: direct twee of meer kleuren met expliciete min >= 1, waarvan minstens één <= 3
  if (
    directBeloofdeKleuren.length >= 2 &&
    directBeloofdeKleuren.some((k) => gegarandeerd[k] <= 3)
  ) {
    return true;
  }

  // Geval B: bekende primaire kleur (min >= 4) + anyOf-nevenkleur met min tussen 1 en 3
  const primaireKleuren = new Set(ALLE_KLEUREN.filter((k) => gegarandeerd[k] >= 4));
  if (primaireKleuren.size === 0) return false;

  const inspecteerAnyOf = (takken: readonly BiedConditie[]): boolean => {
    if (takken.length === 0) return false;
    let heeftNevenkleurOnderVier = false;
    for (const tak of takken) {
      const takMin = berekenGegarandeerdeKleurMinima(tak);
      for (const kleur of ALLE_KLEUREN) {
        if (primaireKleuren.has(kleur)) continue;
        if (takMin[kleur] >= 1 && takMin[kleur] <= 3) {
          heeftNevenkleurOnderVier = true;
        }
      }
    }
    return heeftNevenkleurOnderVier;
  };

  if (cond.anyOf && inspecteerAnyOf(cond.anyOf)) return true;
  if (cond.allOf) {
    for (const sub of cond.allOf) {
      if (sub.anyOf && inspecteerAnyOf(sub.anyOf)) return true;
    }
  }
  return false;
}

function extractTegenstanderEenKleurOpeningen(patroon: string | undefined): string[] {
  if (!patroon) return [];
  // Negeer patronen met een 2e bod (zoals 1C-PAS-1H) of met 1SA / 2- of 3-niveau openingen
  const schoon = patroon.replace(/\s+/g, '');
  // Verwijder verankerende ^, $, en optionele voorafgaande passen zoals (PAS-)*
  const zonderAnkers = schoon
    .replace(/^\^/, '')
    .replace(/\$$/, '')
    .replace(/^\(PAS-\)\*/, '')
    .replace(/^\(PAS\(-\w+\)\*\)\?/, '');

  // Moet een direct volgbod zijn zonder verdere '-' na de opening (behalve evt. trailing pas is niet direct volgbod)
  if (zonderAnkers.includes('-')) return [];
  if (/1SA|1NT|[2-7][CDHSRA]/i.test(zonderAnkers)) return [];

  const gevonden = new Set<string>();
  const matches = zonderAnkers.match(/1[CDHRS]/g) ?? [];
  for (const m of matches) {
    const norm = normaliseerBod(m);
    if (norm === '1C' || norm === '1D' || norm === '1H' || norm === '1S') {
      gevonden.add(norm);
    }
  }
  return [...gevonden];
}

function isNatuurlijkSaVolgbod(regel: BiedRegel): boolean {
  const norm = normaliseerBod(regel.bod);
  if (!norm.endsWith('SA')) return false;
  if (regel.alert === true) return false;
  if (heeftDisjunctieveOnbekendeKleuren(regel.condities, 4)) return false;
  return true;
}

function isGebalanceerdeEenSaOpening(regel: BiedRegel): boolean {
  const norm = normaliseerBod(regel.bod);
  if (norm !== '1SA') return false;
  if (heeftDisjunctieveOnbekendeKleuren(regel.condities, 5)) return false;
  return true;
}

interface SynthetischeHand {
  hcp: number;
  lengtes: Record<KleurSleutel, number>;
  verdeling: string;
}

function berekenVerdelingLabel(lengtes: Record<KleurSleutel, number>): string {
  const gesorteerd = [
    lengtes.schoppen,
    lengtes.harten,
    lengtes.ruiten,
    lengtes.klaveren,
  ].sort((a, b) => b - a);
  return gesorteerd.join('');
}

function matchtSynthetischeHand(cond: BiedConditie, hand: SynthetischeHand): boolean {
  if (cond.hcp) {
    if (cond.hcp.min !== undefined && hand.hcp < cond.hcp.min) return false;
    if (cond.hcp.max !== undefined && hand.hcp > cond.hcp.max) return false;
  }

  if (cond.kleurLengte) {
    for (const kleur of ALLE_KLEUREN) {
      const eis = cond.kleurLengte[kleur];
      if (!eis) continue;
      const len = hand.lengtes[kleur];
      if (eis.min !== undefined && len < eis.min) return false;
      if (eis.max !== undefined && len > eis.max) return false;
    }
  }

  if (cond.verdeling && cond.verdeling.length > 0) {
    const isGebalanceerd = ['4333', '4432', '5332'].includes(hand.verdeling);
    const matcht = cond.verdeling.some((v) => {
      if (v === 'gebalanceerd' || v === 'evenwichtig') return isGebalanceerd;
      if (v === 'ongebalanceerd' || v === 'onevenwichtig') return !isGebalanceerd;
      return v === hand.verdeling;
    });
    if (!matcht) return false;
  }

  if (cond.not && matchtSynthetischeHand(cond.not, hand)) {
    return false;
  }

  if (cond.allOf && cond.allOf.length > 0) {
    if (!cond.allOf.every((sub) => matchtSynthetischeHand(sub, hand))) {
      return false;
    }
  }

  if (cond.anyOf && cond.anyOf.length > 0) {
    if (!cond.anyOf.some((sub) => matchtSynthetischeHand(sub, hand))) {
      return false;
    }
  }

  return true;
}

function beoordeelEenKlaver2025(openingsRegels: readonly BiedRegel[]): EenKlaverBeoordeling2025 {
  const eenKlaverRegels = openingsRegels.filter((r) => normaliseerBod(r.bod) === '1C');
  if (eenKlaverRegels.length === 0) {
    return {
      heeftEenKlaverOpening: false,
      isNatuurlijk2025: true,
      isSterkKunstmatig: false,
      redenCode: 'geen_1c',
      triggerRegelIds: [],
    };
  }

  // Sterke kunstmatige 1♣ (≥ 16 HCP zonder verplichte 3+ klaveren, zoals Precision 1♣)
  const sterkeKunstmatigeRegels = eenKlaverRegels.filter((r) => {
    const hcp = berekenHcpBereik(r.condities);
    const minK = berekenGegarandeerdeKleurMinima(r.condities);
    return hcp.heeftExplieteHcp && hcp.min >= 16 && minK.klaveren < 3;
  });
  if (sterkeKunstmatigeRegels.length > 0) {
    return {
      heeftEenKlaverOpening: true,
      isNatuurlijk2025: false,
      isSterkKunstmatig: true,
      redenCode: 'sterk_kunstmatig',
      triggerRegelIds: sterkeKunstmatigeRegels.map((r) => r.id),
    };
  }

  // 2025 1♣-criterium: een natuurlijke 1♣-opening mag géén 5+-kaart in een andere kleur
  // bevatten zonder dat klaveren minstens even lang is (en geen 0/1-kaart klaveren).
  // We toetsen representatieve handen op de volledige, op prioriteit gesorteerde openingstabel.
  const gesorteerdeOpeningen = [...openingsRegels]
    .filter((r) => {
      const norm = normaliseerBod(r.bod);
      return EEN_NIVEAU_OPENINGEN.has(norm);
    })
    .sort((a, b) => b.prioriteit - a.prioriteit);

  const testVormen: Array<Record<KleurSleutel, number>> = [
    { schoppen: 3, harten: 3, ruiten: 5, klaveren: 2 },
    { schoppen: 3, harten: 2, ruiten: 5, klaveren: 3 },
    { schoppen: 2, harten: 2, ruiten: 5, klaveren: 4 },
    { schoppen: 3, harten: 5, ruiten: 3, klaveren: 2 },
    { schoppen: 5, harten: 3, ruiten: 3, klaveren: 2 },
    { schoppen: 4, harten: 4, ruiten: 4, klaveren: 1 },
  ];
  const testHcps = [13, 16, 18];

  const triggerIds = new Set<string>();
  for (const lengtes of testVormen) {
    const verdeling = berekenVerdelingLabel(lengtes);
    for (const hcp of testHcps) {
      const hand: SynthetischeHand = { hcp, lengtes, verdeling };
      const winnendeRegel = gesorteerdeOpeningen.find((r) =>
        matchtSynthetischeHand(r.condities, hand)
      );
      if (winnendeRegel && normaliseerBod(winnendeRegel.bod) === '1C') {
        triggerIds.add(winnendeRegel.id);
      }
    }
  }

  if (triggerIds.size > 0) {
    return {
      heeftEenKlaverOpening: true,
      isNatuurlijk2025: false,
      isSterkKunstmatig: false,
      redenCode: 'vijfkaart_andere_kleur',
      triggerRegelIds: [...triggerIds],
    };
  }

  return {
    heeftEenKlaverOpening: true,
    isNatuurlijk2025: true,
    isSterkKunstmatig: false,
    redenCode: 'natuurlijk',
    triggerRegelIds: [],
  };
}

/**
 * Valideert een JSON-biedsysteem op de computerbridge-relevante criteria van de
 * NBB-regeling BSC & HOM (per 1 september 2025).
 */
export function valideerNbbBscHom2025(input: ValideerNbbBscHomInput): NbbBscHomRapport {
  const { systeem, taal = 'nl' } = input;
  const families = input.families ?? ALLE_BASIS_FAMILIES;
  const basisRegels =
    input.regels ?? resolveBiedSysteemRegels(systeem, ALLE_BASIS_REGELS, [...families]).regels;
  const actieveRegels = filterRegelsOpFamilieKeuzes(basisRegels, systeem, families);

  const bevindingen: NbbRegelingBevinding[] = [];
  const gezieneSleutels = new Set<string>();

  const voegBevindingToe = (bevinding: NbbRegelingBevinding) => {
    const sleutel = `${bevinding.code}::${bevinding.regelId}::${bevinding.bod}`;
    if (gezieneSleutels.has(sleutel)) return;
    gezieneSleutels.add(sleutel);
    bevindingen.push(bevinding);
  };

  const openingsRegels = actieveRegels.filter((r) => r.biedFase === 'opening');
  const volgbodRegels = actieveRegels.filter((r) => r.biedFase === 'volgbod');

  // 1. HOM: Sterke pas, zwakke 1-opening (< 8 HCP in 1e/2e hand) en onbekende/kortheid 1-opening
  const eenNiveauPerBod = new Map<string, BiedRegel[]>();

  for (const regel of openingsRegels) {
    const normBod = normaliseerBod(regel.bod);
    const hcp = berekenHcpBereik(regel.condities);
    const regelNaam = resolveBiedTekst(regel.naam, taal);

    // 1a. Sterke pas (openingspas belooft ≥ 12 HCP)
    if (normBod === 'PAS' && hcp.heeftExplieteHcp && hcp.min >= 12) {
      voegBevindingToe({
        categorie: 'HOM',
        code: 'HOM_STERKE_PAS',
        regelId: regel.id,
        familieId: regel.familieId,
        bod: normBod,
        regelNaam,
        uitleg: {
          nl: `Sterke pas (${hcp.min}+ HCP) in openingspositie valt onder Hoogst Ongebruikelijke Methoden (HOM).`,
          en: `Strong pass (${hcp.min}+ HCP) in opening seat is classified as a Highly Unusual Method (HUM).`,
          fr: `Un passe fort (${hcp.min}+ H) en position d'ouverture relève des Méthodes Hautement Inhabituelles (MHI).`,
        },
      });
      continue;
    }

    if (!EEN_NIVEAU_OPENINGEN.has(normBod)) continue;

    const lijst = eenNiveauPerBod.get(normBod) ?? [];
    lijst.push(regel);
    eenNiveauPerBod.set(normBod, lijst);

    // 1b. Zwakke 1-opening (< 8 HCP in 1e/2e hand)
    if (
      hcp.heeftExplieteHcp &&
      hcp.min < 8 &&
      geldtInEersteOfTweedeHand(regel.condities)
    ) {
      voegBevindingToe({
        categorie: 'HOM',
        code: 'HOM_ZWAKKE_1_OPENING',
        regelId: regel.id,
        familieId: regel.familieId,
        bod: normBod,
        regelNaam,
        uitleg: {
          nl: `${formatBodWeergave(normBod, 'nl')}-opening vanaf ${hcp.min} HCP in 1e/2e hand (< 8 HCP) valt onder HOM.`,
          en: `${formatBodWeergave(normBod, 'en')} opening from ${hcp.min} HCP in 1st/2nd seat (< 8 HCP) is classified as HUM.`,
          fr: `L'ouverture de ${formatBodWeergave(normBod, 'fr')} dès ${hcp.min} H en 1re/2e position (< 8 H) relève des MHI.`,
        },
      });
    }

    // 1c. Onbekende / óf-óf of kortheid 1-opening (buiten sterke 1♣/1♦ ≥ 16 HCP en natuurlijke 1SA)
    const isSterkeKunstmatigeLage =
      (normBod === '1C' || normBod === '1D') && hcp.heeftExplieteHcp && hcp.min >= 16;
    if (isSterkeKunstmatigeLage || isGebalanceerdeEenSaOpening(regel)) {
      continue;
    }

    const eigenKleur = bodNaarKleur(normBod);
    const gegarandeerdMin = berekenGegarandeerdeKleurMinima(regel.condities);
    const gegarandeerdMax = berekenGegarandeerdeKleurMaxima(regel.condities);
    const minNatuurlijkEigen = normBod === '1C' || normBod === '1D' ? 3 : 4;
    const belooftEigenNatuurlijk =
      eigenKleur !== null && gegarandeerdMin[eigenKleur] >= minNatuurlijkEigen;

    if (!belooftEigenNatuurlijk && heeftDisjunctieveOnbekendeKleuren(regel.condities, 4)) {
      voegBevindingToe({
        categorie: 'HOM',
        code: 'HOM_ONBEKENDE_1_OPENING',
        regelId: regel.id,
        familieId: regel.familieId,
        bod: normBod,
        regelNaam,
        uitleg: {
          nl: `${formatBodWeergave(normBod, 'nl')}-opening belooft óf de ene óf de andere kleur zonder vaste kleur of sterke 1♣/1♦ (≥ 16 HCP) — dit valt onder HOM.`,
          en: `${formatBodWeergave(normBod, 'en')} opening promises either one suit or another without a known suit or strong 1♣/1♦ (≥ 16 HCP) — classified as HUM.`,
          fr: `L'ouverture de ${formatBodWeergave(normBod, 'fr')} promet l'une ou l'autre couleur sans couleur connue ni 1♣/1♦ fort (≥ 16 H) — classée MHI.`,
        },
      });
      continue;
    }

    const belooftKortheidInAndereKleur = ALLE_KLEUREN.some(
      (k) => k !== eigenKleur && gegarandeerdMax[k] <= 1
    );
    if (!belooftEigenNatuurlijk && belooftKortheidInAndereKleur) {
      voegBevindingToe({
        categorie: 'HOM',
        code: 'HOM_ONBEKENDE_1_OPENING',
        regelId: regel.id,
        familieId: regel.familieId,
        bod: normBod,
        regelNaam,
        uitleg: {
          nl: `${formatBodWeergave(normBod, 'nl')}-opening belooft kortheid (singleton/renonce) in een kleur zonder natuurlijke lengte of 16+ HCP — dit valt onder HOM.`,
          en: `${formatBodWeergave(normBod, 'en')} opening promises shortness (singleton/void) in a suit without a natural suit or 16+ HCP — classified as HUM.`,
          fr: `L'ouverture de ${formatBodWeergave(normBod, 'fr')} promet une courte (singleton/chicane) sans couleur naturelle ni 16+ H — classée MHI.`,
        },
      });
    }
  }

  // 1d. Controleer ook over meerdere regels voor hetzelfde 1-niveau kleurbod (bijv. twee losse 1♦-regels: één 5+♥ en één 5+♠)
  for (const [normBod, regelsVoorBod] of eenNiveauPerBod.entries()) {
    if (normBod === '1SA' || regelsVoorBod.length < 2) continue;
    const eigenKleur = bodNaarKleur(normBod);
    const vreemdeKleurRegels = regelsVoorBod.filter((r) => {
      const hcp = berekenHcpBereik(r.condities);
      if ((normBod === '1C' || normBod === '1D') && hcp.heeftExplieteHcp && hcp.min >= 16) {
        return false;
      }
      const minK = berekenGegarandeerdeKleurMinima(r.condities);
      const heeftEigen = eigenKleur !== null && minK[eigenKleur] >= 4;
      const heeftAndereVier = ALLE_KLEUREN.some((k) => k !== eigenKleur && minK[k] >= 4);
      return !heeftEigen && heeftAndereVier;
    });
    if (vreemdeKleurRegels.length >= 2) {
      const kleurenPerRegel = vreemdeKleurRegels.map((r) => gegarandeerdeVierKaartKleuren(r.condities));
      if (intersectKleuren(kleurenPerRegel).length === 0) {
        const eerste = vreemdeKleurRegels[0];
        voegBevindingToe({
          categorie: 'HOM',
          code: 'HOM_ONBEKENDE_1_OPENING',
          regelId: eerste.id,
          familieId: eerste.familieId,
          bod: normBod,
          regelNaam: resolveBiedTekst(eerste.naam, taal),
          uitleg: {
            nl: `${formatBodWeergave(normBod, 'nl')}-opening combineert meerdere onbekende 4+-kaart kleuren onder 16 HCP — dit valt onder HOM.`,
            en: `${formatBodWeergave(normBod, 'en')} opening combines multiple unknown 4+ suits below 16 HCP — classified as HUM.`,
            fr: `L'ouverture de ${formatBodWeergave(normBod, 'fr')} combine plusieurs couleurs 4+ inconnues sous 16 H — classée MHI.`,
          },
        });
      }
    }
  }

  // 2. BSC: Zwakke 2- en 3-openingen (2♣ t/m 3♠) zonder bekende 4+-kaart, Multi-uitzondering en zwakke tweekleuren ≤ 3-kaart
  const tweeDrieOpeningenPerBod = new Map<string, BiedRegel[]>();
  for (const regel of openingsRegels) {
    const normBod = normaliseerBod(regel.bod);
    if (!BSC_OPENING_BIEDINGEN.has(normBod)) continue;
    const lijst = tweeDrieOpeningenPerBod.get(normBod) ?? [];
    lijst.push(regel);
    tweeDrieOpeningenPerBod.set(normBod, lijst);
  }

  for (const [normBod, regelsVoorBod] of tweeDrieOpeningenPerBod.entries()) {
    const zwakkeRegels = regelsVoorBod.filter((r) => {
      const hcp = berekenHcpBereik(r.condities);
      return hcp.heeftExplieteHcp && hcp.min <= 10;
    });
    const nietZwakkeRegels = regelsVoorBod.filter((r) => !zwakkeRegels.includes(r));

    if (zwakkeRegels.length === 0) continue;

    // 2a. Zwakke tweekleuren-opening met ≤ 3 kaarten in één van de kleuren (bijv. 5+3+)
    for (const zwakRegel of zwakkeRegels) {
      if (isZwakkeTweekleurenMetDrieKaart(zwakRegel.condities)) {
        voegBevindingToe({
          categorie: 'BSC',
          code: 'BSC_ZWAKKE_TWEEKLEUREN_DRIEKAART',
          regelId: zwakRegel.id,
          familieId: zwakRegel.familieId,
          bod: normBod,
          regelNaam: resolveBiedTekst(zwakRegel.naam, taal),
          uitleg: {
            nl: `Zwakke tweekleuren-opening ${formatBodWeergave(normBod, 'nl')} staat ≤ 3 kaarten toe in één van de kleuren — dit valt onder Bruine Stickerconventies (BSC).`,
            en: `Weak two-suited opening ${formatBodWeergave(normBod, 'en')} allows ≤ 3 cards in one of the suits — classified as a Brown Sticker Convention (BSC).`,
            fr: `L'ouverture bicolore faible ${formatBodWeergave(normBod, 'fr')} autorise ≤ 3 cartes dans l'une des couleurs — classée Convention à Autocollant Brun (BSC).`,
          },
        });
      }
    }

    // 2b. Bekende 4+-kaart over alle zwakke varianten van dit openingsbod
    const gegarandeerdeKleurenPerZwakRegel = zwakkeRegels.map((r) =>
      gegarandeerdeVierKaartKleuren(r.condities)
    );
    const gemeenschappelijkeBekendeKleur = intersectKleuren(gegarandeerdeKleurenPerZwakRegel);

    if (gemeenschappelijkeBekendeKleur.length === 0) {
      if (MULTI_UITZONDERING_BIEDINGEN.has(normBod)) {
        // NBB Multi 2♦/2♥-uitzondering (2025): toegestaan mits alle niet-zwakke varianten ≥ 16 HCP zijn
        const ongeldigeNietZwakke = nietZwakkeRegels.filter((r) => {
          const hcp = berekenHcpBereik(r.condities);
          return !hcp.heeftExplieteHcp || hcp.min < 16;
        });

        for (const variant of ongeldigeNietZwakke) {
          const hcp = berekenHcpBereik(variant.condities);
          voegBevindingToe({
            categorie: 'BSC',
            code: 'BSC_MULTI_NIET_ZWAKKE_VARIANT_ONDER_16',
            regelId: variant.id,
            familieId: variant.familieId,
            bod: normBod,
            regelNaam: resolveBiedTekst(variant.naam, taal),
            uitleg: {
              nl: `Multi ${formatBodWeergave(normBod, 'nl')} bevat een niet-zwakke variant vanaf ${hcp.min} HCP (< 16 HCP). Daarmee vervalt de NBB Multi-uitzondering en geldt het bod als BSC.`,
              en: `Multi ${formatBodWeergave(normBod, 'en')} includes a non-weak variant from ${hcp.min} HCP (< 16 HCP), voiding the NBB Multi exemption and making it a BSC.`,
              fr: `Le ${formatBodWeergave(normBod, 'fr')} Multi inclut une variante non faible dès ${hcp.min} H (< 16 H), ce qui annule l'exception Multi et le classe en BSC.`,
            },
          });
        }
      } else {
        const eerste = zwakkeRegels[0];
        voegBevindingToe({
          categorie: 'BSC',
          code: 'BSC_ZWAKKE_2_3_ZONDER_BEKENDE_4KAART',
          regelId: eerste.id,
          familieId: eerste.familieId,
          bod: normBod,
          regelNaam: resolveBiedTekst(eerste.naam, taal),
          uitleg: {
            nl: `Zwakke opening ${formatBodWeergave(normBod, 'nl')} belooft geen bekende 4+-kaart (en valt niet onder de Multi 2♦/2♥-uitzondering) — dit is een BSC.`,
            en: `Weak opening ${formatBodWeergave(normBod, 'en')} does not promise a known 4+ card suit (and is outside the Multi 2♦/2♥ exemption) — classified as a BSC.`,
            fr: `L'ouverture faible ${formatBodWeergave(normBod, 'fr')} ne promet pas de couleur connue 4+ (hors exception Multi 2♦/2♥) — classée BSC.`,
          },
        });
      }
    }
  }

  // 3. BSC: Volgbod na een natuurlijke 1-kleuropening zonder bekende 4+-kaart
  const volgbodenPerOpeningEnBod = new Map<string, { opening: string; bod: string; regels: BiedRegel[] }>();
  for (const regel of volgbodRegels) {
    const normBod = normaliseerBod(regel.bod);
    if (normBod === 'PAS' || normBod === 'X' || normBod === 'XX') continue;

    const openingen = extractTegenstanderEenKleurOpeningen(regel.condities.biedverloopPatroon);
    for (const opening of openingen) {
      const sleutel = `${opening}->${normBod}`;
      const bestaand = volgbodenPerOpeningEnBod.get(sleutel) ?? {
        opening,
        bod: normBod,
        regels: [],
      };
      bestaand.regels.push(regel);
      volgbodenPerOpeningEnBod.set(sleutel, bestaand);
    }
  }

  for (const groep of volgbodenPerOpeningEnBod.values()) {
    const { opening, bod, regels: groepRegels } = groep;
    // Uitzondering 1: Natuurlijk SA-volgbod
    if (groepRegels.every(isNatuurlijkSaVolgbod)) continue;

    const openingKleur = bodNaarKleur(opening);
    const volgbodKleur = bodNaarKleur(bod);
    const isCuebidInOpeningKleur = openingKleur !== null && openingKleur === volgbodKleur;

    // Uitzondering 2: Sterk volgbod (≥ 16 HCP) in kleur van de tegenpartij
    const isSterkeCuebid =
      isCuebidInOpeningKleur &&
      groepRegels.every((r) => {
        const hcp = berekenHcpBereik(r.condities);
        return hcp.heeftExplieteHcp && hcp.min >= 16;
      });
    if (isSterkeCuebid) continue;

    // Uitzondering 3: Sprong-cuebid in kleur van de tegenpartij (vraagt stopper voor 3SA)
    const isSprongCuebid = isCuebidInOpeningKleur && bodNiveau(bod) >= 3;
    if (isSprongCuebid) continue;

    const bekendeKleurenPerRegel = groepRegels.map((r) =>
      gegarandeerdeVierKaartKleuren(r.condities)
    );
    if (intersectKleuren(bekendeKleurenPerRegel).length === 0) {
      const eerste = groepRegels[0];
      voegBevindingToe({
        categorie: 'BSC',
        code: 'BSC_VOLGBOD_ZONDER_BEKENDE_4KAART',
        regelId: eerste.id,
        familieId: eerste.familieId,
        bod,
        regelNaam: resolveBiedTekst(eerste.naam, taal),
        uitleg: {
          nl: `Volgbod ${formatBodWeergave(bod, 'nl')} na natuurlijke ${formatBodWeergave(opening, 'nl')}-opening belooft geen bekende 4+-kaart (en is geen natuurlijk SA, sterke ≥ 16 HCP cuebid of sprong-cuebid) — dit is een BSC.`,
          en: `Overcall ${formatBodWeergave(bod, 'en')} after a natural ${formatBodWeergave(opening, 'en')} opening does not promise a known 4+ suit (nor natural NT, strong ≥ 16 HCP cuebid, or jump cuebid) — classified as a BSC.`,
          fr: `L'intervention ${formatBodWeergave(bod, 'fr')} sur une ouverture naturelle d'${formatBodWeergave(opening, 'fr')} ne promet pas de couleur connue 4+ (hors SA naturel, cue-bid fort ≥ 16 H ou cue-bid à saut) — classée BSC.`,
        },
      });
    }
  }

  // 4. 2025 1♣-criterium
  const eenKlaver2025 = beoordeelEenKlaver2025(openingsRegels);

  const homBevindingen = bevindingen.filter((b) => b.categorie === 'HOM');
  const bscBevindingen = bevindingen.filter((b) => b.categorie === 'BSC');
  const heeftHom = homBevindingen.length > 0;
  const heeftBsc = bscBevindingen.length > 0;
  const status: NbbBscHomStatus =
    heeftHom && heeftBsc ? 'bsc_en_hom' : heeftHom ? 'hom' : heeftBsc ? 'bsc' : 'vrij';

  return {
    status,
    heeftHom,
    heeftBsc,
    isVrij: !heeftHom && !heeftBsc,
    bevindingen,
    homBevindingen,
    bscBevindingen,
    eenKlaver2025,
    aantalGecontroleerdeRegels: actieveRegels.length,
  };
}
