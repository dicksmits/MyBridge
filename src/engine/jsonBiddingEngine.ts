/**
 * Fase 2: Generieke ConditionEvaluator & RuleResolver voor de JSON-gebaseerde bied-engine.
 * Pure functies zonder hardcoded systeemkennis.
 */

import {
  resolveBiedTekst,
  type BiedConditie,
  type BiedRegel,
  type BiedFamilie,
  type BiedSysteem,
  type BiedBeslissingResultaat,
} from './biddingSchema';
import type { BiedContext, Bieding, Speler } from '../types/bidding';
import { Kleur, Rang, type Hand } from '../types/cards';
import { evaluerenHand, berekenKleurlengtes, berekenSpeelslagen, berekenVerliezers } from './evaluator';
import type { HandBeoordeling } from '../types/cards';

export type BiederRol = 'eigen' | 'partner' | 'lho' | 'rho' | 'onbekend';

const PARTNER_MAP: Record<Speler, Speler> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const LHO_MAP: Record<Speler, Speler> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

const RHO_MAP: Record<Speler, Speler> = {
  north: 'west',
  east: 'north',
  south: 'east',
  west: 'south',
};

/**
 * Bepaalt de relatieve rol ('eigen', 'partner', 'lho', 'rho') van een bieder op positie `index`
 * in `biedverloop` ten opzichte van de huidige speler aan bod (conform WBF Law 17E / Law 19A).
 */
export function bepaalBiederRol(
  biedverloop: Bieding[],
  index: number,
  huidigeSpeler?: Speler
): BiederRol {
  const item = biedverloop[index];
  if (!item) return 'onbekend';

  if (item.speler && huidigeSpeler) {
    if (item.speler === huidigeSpeler) return 'eigen';
    if (item.speler === PARTNER_MAP[huidigeSpeler]) return 'partner';
    if (item.speler === LHO_MAP[huidigeSpeler]) return 'lho';
    if (item.speler === RHO_MAP[huidigeSpeler]) return 'rho';
  }

  // Zonder expliciete speler-tags: in een veiling van >= 2 calls ligt de klokwijzers-afstand vast
  if (biedverloop.length >= 2) {
    const stepsBack = biedverloop.length - index;
    const mod = stepsBack % 4;
    if (mod === 2) return 'partner';
    if (mod === 1) return 'rho';
    if (mod === 3) return 'lho';
    return 'eigen';
  }

  return 'onbekend';
}

/**
 * Verifieert dat het relatieve perspectief van de bieders in het biedverloop overeenkomt
 * met de rol die de biedregel vereist (bijv. partner als openaar vs. tegenstander als openaar
 * en partner als doubleerder bij een informatiedoublet).
 */
export function controleerPerspectiefRollen(
  regel: BiedRegel,
  context: BiedContext
): boolean {
  const verloop = context.biedverloop ?? [];
  const openIndex = verloop.findIndex((b) => b.type === 'bod');
  if (openIndex === -1) return true;

  const openerRol = bepaalBiederRol(verloop, openIndex, context.speler);
  const explicieteFase = context.ronde ?? context.fase;
  const isOnbekendVolgbod = openerRol === 'onbekend' && explicieteFase === 'volgbod';
  if (openerRol === 'onbekend' && !isOnbekendVolgbod) return true;

  const isTegenstanderOpening = isOnbekendVolgbod || openerRol === 'lho' || openerRol === 'rho';

  // Specifiek geval in volgbieden-familie waarbij partner opende en tegenstander tussenkwam
  if (regel.id.startsWith('competitief-steun-')) {
    return openerRol === 'partner';
  }

  // 1. Regels die uitsluitend gelden na een vijandelijke opening (volgbod, informatiedoublet, Multi-Landy, DONT, Strafdoublet 1SA, Zwakke Sprongvolgbiedingen, Michaels, Ghestem)
  if (
    regel.biedFase === 'volgbod' ||
    regel.familieId === 'informatiedoublet' ||
    regel.familieId === 'volgbieden' ||
    regel.familieId === 'zwakke-sprongvolgbiedingen' ||
    regel.familieId === 'intermediate-sprongvolgbiedingen' ||
    regel.familieId === 'michaels-unusual-2sa' ||
    regel.familieId === 'ghestem' ||
    regel.familieId === 'multi-landy' ||
    regel.familieId === 'dont' ||
    regel.familieId === 'strafdoublet-1sa'
  ) {
    if (!isTegenstanderOpening) return false;

    // Antwoord op partners informatiedoublet, DONT-doublet of Strafdoublet tegen 1SA: de X moet van partner zijn
    if (
      regel.id.startsWith('info-double-antwoord-') ||
      regel.id === 'dont-resp-x-relais-2c' ||
      regel.id.startsWith('strafdoublet-1sa-antw-')
    ) {
      let laatsteDoubleIndex = -1;
      for (let i = verloop.length - 1; i > openIndex; i--) {
        if (verloop[i].type === 'double') {
          laatsteDoubleIndex = i;
          break;
        }
      }
      if (laatsteDoubleIndex === -1) return false;
      const doubleRol = bepaalBiederRol(verloop, laatsteDoubleIndex, context.speler);
      if (doubleRol !== 'partner') return false;
    }

    // Antwoord op partners volgbod (advancer, Michaels, Ghestem, DONT): het volgbod moet van partner zijn
    if (
      regel.id.startsWith('advancer-') ||
      regel.id.startsWith('intermediate-sprong-antw-') ||
      regel.id.startsWith('michaels-antw-') ||
      regel.id.startsWith('ghestem-antw-') ||
      (regel.id.startsWith('dont-resp-') && regel.id !== 'dont-resp-x-relais-2c')
    ) {
      let volgbodIndex = -1;
      for (let i = openIndex + 1; i < verloop.length; i++) {
        if (verloop[i].type === 'bod') {
          volgbodIndex = i;
          break;
        }
      }
      if (volgbodIndex === -1) return false;
      const volgbodRol = bepaalBiederRol(verloop, volgbodIndex, context.speler);
      if (volgbodRol !== 'partner') return false;
    }

    // Herbieding na eigen Michaels 2♥/2♠ + partner's 2SA-relais: het oorspronkelijke volgbod moet van 'eigen' zijn
    if (regel.id.startsWith('michaels-rebid-')) {
      let volgbodIndex = -1;
      for (let i = openIndex + 1; i < verloop.length; i++) {
        if (verloop[i].type === 'bod') {
          volgbodIndex = i;
          break;
        }
      }
      if (volgbodIndex === -1) return false;
      const volgbodRol = bepaalBiederRol(verloop, volgbodIndex, context.speler);
      if (volgbodRol !== 'eigen') return false;
    }

    return true;
  }

  // 2. Reguliere antwoordregels op partners opening (responses.json, slem-antwoorden op opening)
  if (regel.biedFase === 'antwoord') {
    if (openerRol !== 'partner') return false;
  }

  // 2a. Herbiedingsregels gelden uitsluitend wanneer ons eigen paar geopend heeft (nooit na vijandelijke opening)
  if (regel.biedFase === 'herbieding' && isTegenstanderOpening) {
    return false;
  }

  // 2b. Competitieve antwoorden op partners 1-kleuropening (bijv. 1♣ - (1♦/1♥/1♠) - X/bod)
  if (
    regel.biedFase === 'competitief' &&
    (regel.familieId === 'opening-1-montreal-4432' ||
      regel.familieId === 'opening-1-vijfkaart-hoog' ||
      regel.familieId === 'opening-1-vierkaart-hoog')
  ) {
    if (openerRol !== 'partner') return false;
  }

  // 2c. Gerber 4♣ en Kwantitatieve 4SA gelden alleen op partner/eigen SA-opening, nooit na vijandelijk volgbod
  if (
    (regel.familieId === 'gerber' || regel.familieId === 'kwantitatief-4sa') &&
    isTegenstanderOpening
  ) {
    return false;
  }

  // 3. Lebensohl-regels (na tussenbod van tegenstander op onze 1SA-opening)
  if (regel.familieId === 'lebensohl') {
    if (regel.id.startsWith('lebensohl-opener-')) {
      if (openerRol !== 'eigen') return false;
    } else if (openerRol !== 'partner') {
      return false;
    }
  }

  // 4. Negatief Doublet (eigen pair opende; antwoorder doubleert na tussenbod, openaar herbiedt na X)
  if (regel.familieId === 'negatief-doublet') {
    if (regel.id.startsWith('negatief-doublet-rebid-')) {
      return openerRol === 'eigen';
    }
    return openerRol === 'partner';
  }

  // 5. Steundoublet & Redoublet (openaar toont 3-krt steun; antwoorder vervolgt)
  if (regel.familieId === 'steun-doublet') {
    if (regel.id.startsWith('steun-doublet-antw-')) {
      return openerRol === 'partner';
    }
    return openerRol === 'eigen';
  }

  // 6. Responsief Doublet (vijandelijke opening + partner X + vijandelijke verhoging)
  if (regel.familieId === 'responsief-doublet') {
    if (!isTegenstanderOpening) return false;
    let eersteDoubleIdx = -1;
    for (let i = openIndex + 1; i < verloop.length; i++) {
      if (verloop[i].type === 'double') {
        eersteDoubleIdx = i;
        break;
      }
    }
    if (eersteDoubleIdx === -1) return false;
    const eersteDoubleRol = bepaalBiederRol(verloop, eersteDoubleIdx, context.speler);

    if (regel.id.startsWith('responsief-doublet-rebid-')) {
      if (eersteDoubleRol !== 'eigen') return false;
      let tweedeDoubleIdx = -1;
      for (let i = eersteDoubleIdx + 1; i < verloop.length; i++) {
        if (verloop[i].type === 'double') {
          tweedeDoubleIdx = i;
          break;
        }
      }
      if (tweedeDoubleIdx === -1) return false;
      return bepaalBiederRol(verloop, tweedeDoubleIdx, context.speler) === 'partner';
    }

    return eersteDoubleRol === 'partner';
  }

  // 7. Heropeningsdoublet in 4e hand (vijandelijke opening; X in uitpaspositie)
  if (regel.familieId === 'heropenings-doublet') {
    if (!isTegenstanderOpening) return false;
    if (regel.id.startsWith('heropenings-doublet-antw-')) {
      let laatsteDoubleIdx = -1;
      for (let i = verloop.length - 1; i > openIndex; i--) {
        if (verloop[i].type === 'double') {
          laatsteDoubleIdx = i;
          break;
        }
      }
      if (laatsteDoubleIdx === -1) return false;
      return bepaalBiederRol(verloop, laatsteDoubleIdx, context.speler) === 'partner';
    }
    return true;
  }

  // 8. Maximaal Doublet (eigen pair opende; openaar doubleert 3-niveau tussenbod, antwoorder vervolgt)
  if (regel.familieId === 'maximaal-doublet') {
    if (regel.id.startsWith('maximaal-doublet-antw-')) {
      return openerRol === 'partner';
    }
    return openerRol === 'eigen';
  }

  // 9. Lightner Doublet (tegenstander bereikt vrijwillig een 6- of 7-slem)
  if (regel.familieId === 'lightner-doublet') {
    let laatsteBodIdx = -1;
    for (let i = verloop.length - 1; i >= 0; i--) {
      if (verloop[i].type === 'bod') {
        laatsteBodIdx = i;
        break;
      }
    }
    if (laatsteBodIdx === -1) return false;
    const laatsteBodRol = bepaalBiederRol(verloop, laatsteBodIdx, context.speler);
    return laatsteBodRol === 'lho' || laatsteBodRol === 'rho';
  }

  return true;
}

export interface ConditieEvaluatieOpties {
  systeem?: BiedSysteem;
  regel?: BiedRegel;
  basisFamilies?: BiedFamilie[];
}

const AZEN_VRAGEN_FAMILIE_IDS = new Set(['rkcb', 'klassiek-blackwood', 'avarelli']);
const PREEMPTS_FAMILIE_IDS = new Set(['preempts-normaal', 'preempts-agressief']);
const OPENING_1SA_FAMILIE_IDS = new Set(['opening-1sa-15-17', 'opening-1sa-12-14']);
const STAYMAN_1SA_FAMILIE_IDS = new Set(['stayman-klassiek', 'puppet-stayman-1sa']);
const OPENING_1_STIJL_FAMILIE_IDS = new Set([
  'opening-1-vijfkaart-hoog',
  'opening-1-montreal-4432',
  'opening-1-vierkaart-hoog',
]);
const MINOR_RAISES_FAMILIE_IDS = new Set(['minor-raises-natuurlijk', 'inverted-minors']);
const MAJOR_RAISES_FAMILIE_IDS = new Set(['major-raises-standaard', 'bergen-raises']);
const CHECKBACK_1SA_FAMILIE_IDS = new Set(['checkback-uit', 'checkback-nmf', 'xy-sa']);
const VERDEDIGING_1SA_FAMILIE_IDS = new Set(['multi-landy', 'dont', 'strafdoublet-1sa']);
const TWEEKLEUREN_VOLGBOD_FAMILIE_IDS = new Set(['michaels-unusual-2sa', 'ghestem']);
const SPRONGVOLGBIEDINGEN_FAMILIE_IDS = new Set([
  'zwakke-sprongvolgbiedingen',
  'intermediate-sprongvolgbiedingen',
]);

/**
 * Bepaalt of een conventiefamilie actief is voor het gegeven systeemprofiel,
 * met backwards-compatibility voor oude profielen (`blackwood-rkc`, `preempts`, `opening-1sa`, `stayman`, `opening-1-kleur`).
 */
export function isFamilieActiefVoorSysteem(
  systeem: BiedSysteem,
  familieId: string,
  basisFamilies: BiedFamilie[] = []
): boolean {
  const actieve = systeem.actieveFamilies ?? {};

  if (familieId === 'opening-1-kleur') {
    return (
      isFamilieActiefVoorSysteem(systeem, 'opening-1-vijfkaart-hoog', basisFamilies) ||
      isFamilieActiefVoorSysteem(systeem, 'opening-1-montreal-4432', basisFamilies) ||
      isFamilieActiefVoorSysteem(systeem, 'opening-1-vierkaart-hoog', basisFamilies)
    );
  }
  if (familieId === 'opening-1sa') {
    return (
      isFamilieActiefVoorSysteem(systeem, 'opening-1sa-15-17', basisFamilies) ||
      isFamilieActiefVoorSysteem(systeem, 'opening-1sa-12-14', basisFamilies)
    );
  }
  if (familieId === 'stayman') {
    return isFamilieActiefVoorSysteem(systeem, 'stayman-klassiek', basisFamilies);
  }
  if (familieId === 'blackwood-rkc') {
    return isFamilieActiefVoorSysteem(systeem, 'rkcb', basisFamilies);
  }
  if (familieId === 'preempts') {
    return isFamilieActiefVoorSysteem(systeem, 'preempts-normaal', basisFamilies);
  }

  if (OPENING_1_STIJL_FAMILIE_IDS.has(familieId)) {
    const heeftNieuwe1StijlSleutel =
      actieve['opening-1-vijfkaart-hoog'] !== undefined ||
      actieve['opening-1-montreal-4432'] !== undefined ||
      actieve['opening-1-vierkaart-hoog'] !== undefined;

    if (heeftNieuwe1StijlSleutel) {
      return actieve[familieId] ?? false;
    }

    if (actieve['opening-1-kleur'] !== undefined) {
      if (actieve['opening-1-kleur'] !== true) return false;
      const disabled = systeem.disabledRuleIds ?? [];
      if (disabled.includes('opening-1h-4krt') || disabled.includes('opening-1s-4krt')) {
        return familieId === 'opening-1-vijfkaart-hoog';
      }
      return familieId === 'opening-1-vierkaart-hoog';
    }
  }

  if (MINOR_RAISES_FAMILIE_IDS.has(familieId)) {
    const heeftMinorRaiseSleutel =
      actieve['minor-raises-natuurlijk'] !== undefined ||
      actieve['inverted-minors'] !== undefined;
    if (heeftMinorRaiseSleutel) {
      return actieve[familieId] ?? false;
    }
  }

  if (MAJOR_RAISES_FAMILIE_IDS.has(familieId)) {
    const heeftMajorRaiseSleutel =
      actieve['major-raises-standaard'] !== undefined ||
      actieve['bergen-raises'] !== undefined;
    if (heeftMajorRaiseSleutel) {
      return actieve[familieId] ?? false;
    }
  }

  if (CHECKBACK_1SA_FAMILIE_IDS.has(familieId)) {
    const heeftCheckbackSleutel =
      actieve['checkback-uit'] !== undefined ||
      actieve['checkback-nmf'] !== undefined ||
      actieve['xy-sa'] !== undefined;
    if (heeftCheckbackSleutel) {
      return actieve[familieId] ?? false;
    }
  }

  if (VERDEDIGING_1SA_FAMILIE_IDS.has(familieId)) {
    const heeft1saVerdedigingSleutel =
      actieve['multi-landy'] !== undefined ||
      actieve['dont'] !== undefined ||
      actieve['strafdoublet-1sa'] !== undefined;
    if (heeft1saVerdedigingSleutel) {
      return actieve[familieId] ?? false;
    }
  }

  if (TWEEKLEUREN_VOLGBOD_FAMILIE_IDS.has(familieId)) {
    const heeftTweekleurenSleutel =
      actieve['michaels-unusual-2sa'] !== undefined ||
      actieve['ghestem'] !== undefined;
    if (heeftTweekleurenSleutel) {
      return actieve[familieId] ?? false;
    }
  }

  if (SPRONGVOLGBIEDINGEN_FAMILIE_IDS.has(familieId)) {
    const heeftSprongvolgbodSleutel =
      actieve['zwakke-sprongvolgbiedingen'] !== undefined ||
      actieve['intermediate-sprongvolgbiedingen'] !== undefined;
    if (heeftSprongvolgbodSleutel) {
      return actieve[familieId] ?? false;
    }
  }

  if (OPENING_1SA_FAMILIE_IDS.has(familieId)) {
    const heeftNieuwe1saSleutel =
      actieve['opening-1sa-15-17'] !== undefined ||
      actieve['opening-1sa-12-14'] !== undefined;

    if (heeftNieuwe1saSleutel) {
      return actieve[familieId] ?? false;
    }

    if (actieve['opening-1sa'] !== undefined) {
      if (actieve['opening-1sa'] !== true) return false;
      const disabled = systeem.disabledRuleIds ?? [];
      if (disabled.includes('opening-1sa-15-17') && !disabled.includes('opening-1sa-12-14')) {
        return familieId === 'opening-1sa-12-14';
      }
      return familieId === 'opening-1sa-15-17';
    }
  }

  if (STAYMAN_1SA_FAMILIE_IDS.has(familieId)) {
    const heeftNieuweStaymanSleutel =
      actieve['stayman-klassiek'] !== undefined ||
      actieve['puppet-stayman-1sa'] !== undefined;

    if (heeftNieuweStaymanSleutel) {
      return actieve[familieId] ?? false;
    }

    if (actieve['stayman'] !== undefined) {
      return actieve['stayman'] === true ? familieId === 'stayman-klassiek' : false;
    }
  }

  if (AZEN_VRAGEN_FAMILIE_IDS.has(familieId)) {
    const heeftNieuweSleutel =
      actieve['rkcb'] !== undefined ||
      actieve['klassiek-blackwood'] !== undefined ||
      actieve['avarelli'] !== undefined;

    if (heeftNieuweSleutel) {
      return actieve[familieId] ?? false;
    }

    if (actieve['blackwood-rkc'] !== undefined) {
      return actieve['blackwood-rkc'] === true ? familieId === 'rkcb' : false;
    }
  }

  if (PREEMPTS_FAMILIE_IDS.has(familieId)) {
    const heeftNieuwePreemptSleutel =
      actieve['preempts-normaal'] !== undefined ||
      actieve['preempts-agressief'] !== undefined;

    if (heeftNieuwePreemptSleutel) {
      return actieve[familieId] ?? false;
    }

    if (actieve['preempts'] !== undefined) {
      return actieve['preempts'] === true ? familieId === 'preempts-normaal' : false;
    }
  }

  if (actieve[familieId] !== undefined) {
    return actieve[familieId];
  }

  const alleFamilies = [...basisFamilies, ...(systeem.customFamilies ?? [])];
  const fam = alleFamilies.find((f) => f.id === familieId);
  return fam?.standaardActief ?? true;
}

/**
 * Bepaalt de vastgestelde troefkleur op basis van de laatst gesteunde of herhaalde kleur
 * in het biedverloop vóór een eventuele 4SA/5SA azenvraag.
 */
export function bepaalVastgesteldeTroef(context: BiedContext): Kleur | null {
  const verloop = context.biedverloop ?? [];
  if (verloop.length === 0) return null;

  const heeftSpelers = Boolean(context.speler) && verloop.some((b) => Boolean(b.speler));
  const gezieneKleuren: Record<'eigen' | 'ander', Set<Kleur>> = {
    eigen: new Set<Kleur>(),
    ander: new Set<Kleur>(),
  };
  let laatsteSteunEigen: Kleur | null = null;
  let laatsteSteunAnder: Kleur | null = null;

  for (let i = 0; i < verloop.length; i++) {
    const b = verloop[i];
    if (b.type !== 'bod') continue;

    // Stop vóór 4SA/5SA azenvraag zodat 5♣/5♦/5♥/5♠ antwoorden nooit de troefkleur overschrijven
    if ((b.isSansAtout || b.kleur === 'sans_atout') && (b.niveau === 4 || b.niveau === 5)) {
      break;
    }

    if (!b.kleur || b.kleur === 'sans_atout' || b.isSansAtout) continue;
    const kleur = normalizeKleur(b.kleur);
    if (!kleur) continue;

    let isEigenPaar: boolean;
    if (heeftSpelers && context.speler && b.speler) {
      const rol = bepaalBiederRol(verloop, i, context.speler);
      isEigenPaar = rol === 'eigen' || rol === 'partner';
    } else {
      isEigenPaar = (verloop.length - i) % 2 === 0;
    }

    const bucket = isEigenPaar ? 'eigen' : 'ander';
    if (gezieneKleuren[bucket].has(kleur)) {
      if (isEigenPaar) {
        laatsteSteunEigen = kleur;
      } else {
        laatsteSteunAnder = kleur;
      }
    } else {
      gezieneKleuren[bucket].add(kleur);
    }
  }

  return laatsteSteunEigen ?? (heeftSpelers ? null : laatsteSteunAnder);
}

/**
 * Evalueert een enkele BiedConditie tegen de gegeven hand, beoordeling en biedcontext.
 */
export function evaluerenConditie(
  conditie: BiedConditie,
  context: BiedContext,
  hand?: Hand,
  beoordeling?: HandBeoordeling,
  opties?: ConditieEvaluatieOpties
): boolean {
  const h = hand ?? [];
  const beoord = beoordeling ?? evaluerenHand(h);

  // 1. HCP evaluatie
  if (conditie.hcp) {
    const hcp = beoord.hcp;
    if (conditie.hcp.min !== undefined && hcp < conditie.hcp.min) return false;
    if (conditie.hcp.max !== undefined && hcp > conditie.hcp.max) return false;
  }

  // 2. TotaalPunten (HCP + lengte/distributiepunten)
  if (conditie.totaalPunten) {
    const totaal = beoord.hcp + (beoord.lengtepunten ?? 0) + (beoord.distributiepunten ?? 0);
    if (conditie.totaalPunten.min !== undefined && totaal < conditie.totaalPunten.min) return false;
    if (conditie.totaalPunten.max !== undefined && totaal > conditie.totaalPunten.max) return false;
  }

  // 2b. ZarPunten
  if (conditie.zarPunten) {
    const zar = beoord.zarPunten;
    if (conditie.zarPunten.min !== undefined && zar < conditie.zarPunten.min) return false;
    if (conditie.zarPunten.max !== undefined && zar > conditie.zarPunten.max) return false;
  }

  // 2c. Aantal Azen en Heren (voor Blackwood/Gerber/Heren-vraag)
  if (conditie.aantalAzen) {
    const azen = h.filter((c) => c.rang === Rang.Aas).length;
    if (conditie.aantalAzen.min !== undefined && azen < conditie.aantalAzen.min) return false;
    if (conditie.aantalAzen.max !== undefined && azen > conditie.aantalAzen.max) return false;
  }

  if (conditie.aantalHeren) {
    const heren = h.filter((c) => c.rang === Rang.Heer).length;
    if (conditie.aantalHeren.min !== undefined && heren < conditie.aantalHeren.min) return false;
    if (conditie.aantalHeren.max !== undefined && heren > conditie.aantalHeren.max) return false;
  }

  // 2d. Keycards, troef-Heer, troef-Vrouw, speelslagen, verliezers en familieOptie
  if (conditie.keycards) {
    const troef = bepaalVastgesteldeTroef(context);
    if (!troef) return false;
    const azen = h.filter((c) => c.rang === Rang.Aas).length;
    const heeftHeer = h.some((c) => c.kleur === troef && c.rang === Rang.Heer);
    const kc = azen + (heeftHeer ? 1 : 0);
    if (conditie.keycards.min !== undefined && kc < conditie.keycards.min) return false;
    if (conditie.keycards.max !== undefined && kc > conditie.keycards.max) return false;
  }

  if (conditie.heeftTroefHeer !== undefined) {
    const troef = bepaalVastgesteldeTroef(context);
    if (!troef) return false;
    const heeftHeer = h.some((c) => c.kleur === troef && c.rang === Rang.Heer);
    if (heeftHeer !== conditie.heeftTroefHeer) return false;
  }

  if (conditie.heeftTroefVrouw !== undefined) {
    const troef = bepaalVastgesteldeTroef(context);
    if (!troef) return false;
    const heeftVrouw = h.some((c) => c.kleur === troef && c.rang === Rang.Vrouw);
    if (heeftVrouw !== conditie.heeftTroefVrouw) return false;
  }

  if (conditie.speelslagen) {
    const slagen = berekenSpeelslagen(h);
    if (conditie.speelslagen.min !== undefined && slagen < conditie.speelslagen.min) return false;
    if (conditie.speelslagen.max !== undefined && slagen > conditie.speelslagen.max) return false;
  }

  if (conditie.verliezers) {
    const ltc = berekenVerliezers(h);
    if (conditie.verliezers.min !== undefined && ltc < conditie.verliezers.min) return false;
    if (conditie.verliezers.max !== undefined && ltc > conditie.verliezers.max) return false;
  }

  if (conditie.familieOptie) {
    const familieId = opties?.regel?.familieId;
    const alleFamilies = [
      ...(opties?.basisFamilies ?? []),
      ...(opties?.systeem?.customFamilies ?? []),
    ];
    const familie = familieId ? alleFamilies.find((f) => f.id === familieId) : undefined;
    for (const [optieKey, verwachtWaarde] of Object.entries(conditie.familieOptie)) {
      const gekozen =
        (familieId ? opties?.systeem?.familieKeuzes?.[familieId]?.[optieKey] : undefined) ??
        familie?.opties?.[optieKey]?.standaard;
      if (gekozen !== verwachtWaarde) return false;
    }
  }

  // 3. Verdeling / Vorm
  if (conditie.verdeling && conditie.verdeling.length > 0) {
    const vorm = beoord.vorm;
    const matchVorm = conditie.verdeling.some((v) => {
      const lower = v.toLowerCase();
      if (lower === 'gebalanceerd' || lower === 'evenwichtig') return beoord.evenwichtig;
      if (lower === 'ongebalanceerd') return !beoord.evenwichtig;
      return vorm === v;
    });
    if (!matchVorm) return false;
  }

  // 4. Kleurlengte
  if (conditie.kleurLengte) {
    const lengtes = berekenKleurlengtes(h);
    for (const [kleurKey, bereik] of Object.entries(conditie.kleurLengte)) {
      if (!bereik) continue;
      const k = normalizeKleur(kleurKey);
      const len = k ? (lengtes[k] ?? 0) : 0;
      if (bereik.min !== undefined && len < bereik.min) return false;
      if (bereik.max !== undefined && len > bereik.max) return false;
    }
  }

  // 5. Honour kwaliteit
  if (conditie.honourKwaliteit) {
    for (const [kleurKey, eisen] of Object.entries(conditie.honourKwaliteit)) {
      if (!eisen) continue;
      const k = normalizeKleur(kleurKey);
      if (!k) continue;
      const kleurKaarten = h.filter((card) => card.kleur === k);
      if (eisen.minHonneurs !== undefined) {
        const honneurs = kleurKaarten.filter(
          (c) => c.rang === Rang.Aas || c.rang === Rang.Heer || c.rang === Rang.Vrouw || c.rang === Rang.Boer
        );
        if (honneurs.length < eisen.minHonneurs) return false;
      }
      if (eisen.vereistePlaatjes && eisen.vereistePlaatjes.length > 0) {
        const plaatjeMap: Record<string, string> = {
          H: Rang.Heer,
          V: Rang.Vrouw,
          B: Rang.Boer,
          T: Rang.Tien,
        };
        for (const plaatje of eisen.vereistePlaatjes) {
          const doelRang = plaatjeMap[plaatje] ?? plaatje;
          const hasCard = kleurKaarten.some((c) => c.rang === doelRang);
          if (!hasCard) return false;
        }
      }
    }
  }

  // 5b. Stopper in kleur (vast of dynamisch: laatsteTegenstanderKleur / vierdeKleur)
  if (conditie.stopperInKleur) {
    for (const [kleurKey, verwachtStopper] of Object.entries(conditie.stopperInKleur)) {
      if (verwachtStopper === undefined) continue;
      let targetKleur: Kleur | null = null;
      if (kleurKey === 'laatsteTegenstanderKleur') {
        targetKleur = bepaalLaatsteTegenstanderKleur(context);
      } else if (kleurKey === 'vierdeKleur') {
        targetKleur = bepaalVierdeKleurUitVerloop(context);
      } else {
        targetKleur = normalizeKleur(kleurKey);
      }
      if (!targetKleur) return false;
      const heeftStopper = heeftStopperInKleur(h, targetKleur);
      if (heeftStopper !== verwachtStopper) return false;
    }
  }

  // 6. Biedverloop patroon
  if (conditie.biedverloopPatroon) {
    const verloopStr = formatBiedverloop(context.biedverloop);
    const regex = new RegExp(conditie.biedverloopPatroon, 'i');
    if (!regex.test(verloopStr)) return false;
  }

  // 6b. ContextFase / nietInFase
  if (conditie.contextFase && conditie.contextFase.length > 0) {
    const actueleFase = context.ronde ?? context.fase ?? leidFaseAfUitVerloop(context.biedverloop);
    if (!conditie.contextFase.includes(actueleFase)) return false;
  }

  if (conditie.nietInFase && conditie.nietInFase.length > 0) {
    const explicieteFase = context.ronde ?? context.fase;
    if (explicieteFase && conditie.nietInFase.includes(explicieteFase)) return false;
  }

  // 7. Kwetsbaarheid
  if (conditie.kwetsbaarheid && conditie.kwetsbaarheid.length > 0) {
    const kw = context.kwetsbaarheid ?? { wij: false, zij: false };
    const matchKw = conditie.kwetsbaarheid.some((k) => {
      if (k === 'allen') return kw.wij && kw.zij;
      if (k === 'geen') return !kw.wij && !kw.zij;
      if (k === 'wij') return kw.wij && !kw.zij;
      if (k === 'zij') return !kw.wij && kw.zij;
      return false;
    });
    if (!matchKw) return false;
  }

  // 8. Positie (1e, 2e, 3e, 4e)
  if (conditie.positie && conditie.positie.length > 0) {
    const posIndex = context.biedverloop.length % 4;
    const posMap: Array<'1e' | '2e' | '3e' | '4e'> = ['1e', '2e', '3e', '4e'];
    const currentPos = posMap[posIndex] ?? '1e';
    if (!conditie.positie.includes(currentPos)) return false;
  }

  // 9. Samengestelde operators: allOf, anyOf, not
  if (conditie.allOf && conditie.allOf.length > 0) {
    for (const sub of conditie.allOf) {
      if (!evaluerenConditie(sub, context, h, beoord, opties)) return false;
    }
  }

  if (conditie.anyOf && conditie.anyOf.length > 0) {
    const passedAny = conditie.anyOf.some((sub) =>
      evaluerenConditie(sub, context, h, beoord, opties)
    );
    if (!passedAny) return false;
  }

  if (conditie.not) {
    if (evaluerenConditie(conditie.not, context, h, beoord, opties)) return false;
  }

  return true;
}

/**
 * Alias voor evaluerenConditie ter ondersteuning van zowel Nederlandse als Engelse naming conventions.
 */
export const evalueerConditie = evaluerenConditie;

function normalizeKleur(key: string): Kleur | null {
  const l = key.toLowerCase();
  if (l.includes('schoppen') || l.includes('spade') || l === 's') return Kleur.Schoppen;
  if (l.includes('harten') || l.includes('heart') || l === 'h') return Kleur.Harten;
  if (l.includes('ruiten') || l.includes('diamond') || l === 'd' || l === 'r') return Kleur.Ruiten;
  if (l.includes('klaveren') || l.includes('club') || l === 'c' || l === 'k') return Kleur.Klaveren;
  return null;
}

export function heeftStopperInKleur(hand: Hand, kleur: Kleur): boolean {
  const inKleur = hand.filter((c) => c.kleur === kleur);
  const len = inKleur.length;
  if (len === 0) return false;

  const isTien = (r: Rang | string) => r === Rang.Tien || r === 'T';
  if (inKleur.some((c) => c.rang === Rang.Aas)) return true;
  if (inKleur.some((c) => c.rang === Rang.Heer) && len >= 2) return true;
  const heeftVrouw = inKleur.some((c) => c.rang === Rang.Vrouw);
  const heeftTien = inKleur.some((c) => isTien(c.rang));
  if (heeftVrouw && (len >= 3 || (len >= 2 && heeftTien))) return true;
  if (inKleur.some((c) => c.rang === Rang.Boer) && heeftTien && len >= 3) return true;
  return false;
}

function bepaalLaatsteTegenstanderKleur(context: BiedContext): Kleur | null {
  const opp = context.laatsteBiedingTegenstander;
  if (opp && opp.type === 'bod' && opp.kleur) {
    const k = normalizeKleur(opp.kleur);
    if (k) return k;
  }

  const verloop = context.biedverloop ?? [];
  const n = verloop.length;
  const partnerMap: Record<string, string> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east',
  };
  const heeftSpelers = Boolean(context.speler) && verloop.some((b) => Boolean(b.speler));

  for (let i = n - 1; i >= 0; i--) {
    const b = verloop[i];
    if (b.type !== 'bod' || !b.kleur) continue;
    const isTegenstander =
      heeftSpelers && b.speler && context.speler
        ? b.speler !== context.speler && b.speler !== partnerMap[context.speler]
        : (n - i) % 2 === 1;
    if (!isTegenstander) continue;
    const k = normalizeKleur(b.kleur);
    if (k) return k;
  }

  return null;
}

function bepaalVierdeKleurUitVerloop(context: BiedContext): Kleur | null {
  const verloop = context.biedverloop ?? [];
  const contractBiedingen = verloop.filter((b) => b.type === 'bod' && b.kleur);
  if (contractBiedingen.length < 3) return null;

  const geboden = new Set<Kleur>();
  for (let i = 0; i < 3; i++) {
    const kleur = contractBiedingen[i].kleur;
    if (!kleur || kleur === 'sans_atout') return null;
    const k = normalizeKleur(kleur);
    if (!k) return null;
    geboden.add(k);
  }
  if (geboden.size !== 3) return null;

  const alle: Kleur[] = [Kleur.Klaveren, Kleur.Ruiten, Kleur.Harten, Kleur.Schoppen];
  return alle.find((k) => !geboden.has(k)) ?? null;
}

function leidFaseAfUitVerloop(
  biedverloop: Bieding[]
): 'opening' | 'eerste_antwoord' | 'herbieding' | 'volgbod' | 'competitief' {
  const openIndex = biedverloop.findIndex((b) => b.type === 'bod');
  if (openIndex === -1) return 'opening';
  const n = biedverloop.length;
  const verschil = (n - openIndex) % 4;
  if (verschil === 1) return 'volgbod';
  if (verschil === 2) {
    if (n - openIndex === 2) {
      return biedverloop[n - 1]?.type === 'bod' ? 'competitief' : 'eerste_antwoord';
    }
    return 'herbieding';
  }
  if (verschil === 3) {
    return biedverloop[n - 2]?.type === 'bod' ? 'competitief' : 'volgbod';
  }
  return 'herbieding';
}

function formatBiedverloop(biedverloop: Bieding[]): string {
  if (!biedverloop || biedverloop.length === 0) return '';
  return biedverloop
    .map((b) => {
      if (b.type === 'pas') return 'PAS';
      if (b.type === 'double') return 'X';
      if (b.type === 'redouble') return 'XX';
      if (b.niveau && (b.kleur || b.isSansAtout)) {
        if (b.isSansAtout || b.kleur === 'sans_atout') {
          return `${b.niveau}SA`;
        }
        const kleurMap: Record<string, string> = {
          schoppen: 'S',
          harten: 'H',
          ruiten: 'R',
          klaveren: 'C',
          sans_atout: 'SA',
        };
        return `${b.niveau}${kleurMap[b.kleur!] ?? b.kleur}`;
      }
      return 'PAS';
    })
    .join('-');
}

/**
 * Past een delta-override uit `ruleOverrides` toe op een basisbiedregel zonder mutatie.
 */
export function pasRegelOverrideToe(
  regel: BiedRegel,
  override?: Partial<BiedRegel>
): BiedRegel {
  if (!override) return regel;
  return {
    ...regel,
    ...override,
    condities: override.condities
      ? {
          ...regel.condities,
          ...override.condities,
          ...(regel.condities.kleurLengte || override.condities.kleurLengte
            ? {
                kleurLengte: {
                  ...regel.condities.kleurLengte,
                  ...override.condities.kleurLengte,
                },
              }
            : {}),
          ...(regel.condities.honourKwaliteit || override.condities.honourKwaliteit
            ? {
                honourKwaliteit: {
                  ...regel.condities.honourKwaliteit,
                  ...override.condities.honourKwaliteit,
                },
              }
            : {}),
          ...(regel.condities.stopperInKleur || override.condities.stopperInKleur
            ? {
                stopperInKleur: {
                  ...regel.condities.stopperInKleur,
                  ...override.condities.stopperInKleur,
                },
              }
            : {}),
        }
      : regel.condities,
  };
}

/**
 * Voegt basisregels (inclusief delta-overrides) samen met `customRegels` / `customRules` zonder inputmutatie.
 */
export function voegSysteemRegelsSamen(
  systeem: BiedSysteem,
  basisRegels: BiedRegel[]
): { samengevoegdeBasis: BiedRegel[]; alleRegels: BiedRegel[]; customIds: Set<string> } {
  const overrides = systeem.ruleOverrides ?? {};
  const samengevoegdeBasis = basisRegels.map((r) =>
    pasRegelOverrideToe(r, overrides[r.id])
  );
  const customLijst = [...(systeem.customRegels ?? []), ...(systeem.customRules ?? [])];
  const customIds = new Set(customLijst.map((r) => r.id));

  // Als een custom regel een bestaande basisregel-ID vervangt, voorkom dubbels in actieve evaluatie
  const gefilterdeBasis = samengevoegdeBasis.filter((r) => !customIds.has(r.id));
  return {
    samengevoegdeBasis,
    alleRegels: [...gefilterdeBasis, ...customLijst],
    customIds,
  };
}

/**
 * Bepaalt de biedbeslissing op basis van het JSON-systeem, actieve families, disabled rules, ruleOverrides en custom regels.
 */
export function bepaalBiedingMetJSON(
  systeem: BiedSysteem,
  basisRegels: BiedRegel[],
  _basisFamilies: BiedFamilie[],
  context: BiedContext,
  hand: Hand
): BiedBeslissingResultaat {
  const beoordeling = evaluerenHand(hand);

  const { alleRegels, customIds } = voegSysteemRegelsSamen(systeem, basisRegels);
  const disabledRuleIdsSet = new Set(systeem.disabledRuleIds ?? []);

  const kandidaatRegels: Array<{ regel: BiedRegel; score: number }> = [];

  for (const regel of alleRegels) {
    if (disabledRuleIdsSet.has(regel.id)) continue;

    if (!regel.standaardActief && !customIds.has(regel.id)) {
      continue;
    }

    const familieActief = isFamilieActiefVoorSysteem(systeem, regel.familieId, _basisFamilies);
    if (!familieActief) continue;

    if (!controleerPerspectiefRollen(regel, context)) continue;

    const matches = evaluerenConditie(regel.condities, context, hand, beoordeling, {
      systeem,
      regel,
      basisFamilies: _basisFamilies,
    });
    if (matches) {
      kandidaatRegels.push({ regel, score: regel.prioriteit });
    }
  }

  kandidaatRegels.sort((a, b) => b.score - a.score);

  if (kandidaatRegels.length > 0) {
    const beste = kandidaatRegels[0];
    const regelNaam = resolveBiedTekst(beste.regel.naam);
    return {
      bod: beste.regel.bod,
      gekozenRegel: beste.regel,
      kandidaatRegels,
      reden: `Regel "${regelNaam}" (${beste.regel.id}) gematcht met prioriteit ${beste.score}.`,
    };
  }

  return {
    bod: 'PAS',
    kandidaatRegels: [],
    reden: 'Geen actieve biedregel van toepassing op deze hand en context; fallback naar PAS.',
  };
}
