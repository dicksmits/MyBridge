/**
 * Fase 2: Generieke ConditionEvaluator & RuleResolver voor de JSON-gebaseerde bied-engine.
 * Pure functies zonder hardcoded systeemkennis.
 */

import {
  resolveBiedTekst,
  type BereikConditie,
  type BiedConditie,
  type BiedRegel,
  type BiedFamilie,
  type BiedSysteem,
  type BiedBeslissingResultaat,
  type GecontroleerdeJsonRegel,
} from './biddingSchema';
import type { BiedContext, Bieding, Speler } from '../types/bidding';
import { Kleur, Rang, type Hand } from '../types/cards';
import {
  evaluerenHand,
  berekenEffectieveHcp,
  berekenGorenFitPunten,
  berekenKleurlengtes,
  berekenHcp,
  berekenSpeelslagen,
  berekenVerliezers,
} from './evaluator';
import type { HandBeoordeling } from '../types/cards';
import {
  berekenBiedAgressiviteitDrempelAanpassing,
  getActieveRobotBiedAgressiviteit,
  normaliseerRobotBiedAgressiviteit,
  type BiedAgressiviteitDrempelAanpassing,
  type RobotBiedAgressiviteit,
} from './ai/robotGedrag';
import {
  bepaalZarDoelNiveauVoorGrensgeval,
  evalueerZarGrensgevalTieBreaker,
  isHardeConventieOfLiftprincipe,
  schatPartnerZarUitBiedverloop,
} from './ai/zarSchatting';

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
  biedverloop: (Bieding | string)[],
  index: number,
  huidigeSpeler?: Speler
): BiederRol {
  const item = biedverloop[index];
  if (!item) return 'onbekend';

  if (typeof item !== 'string' && item.speler && huidigeSpeler) {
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
  const openIndex = verloop.findIndex((b) => {
    const raw = b as unknown;
    if (typeof raw === 'string') {
      const u = raw.toUpperCase();
      return u !== 'PAS' && u !== 'PASS' && u !== 'X' && u !== 'XX';
    }
    return b.type === 'bod';
  });
  if (openIndex === -1) return true;

  const ruweOpenerRol = bepaalBiederRol(verloop, openIndex, context.speler);
  const explicieteFase = context.ronde ?? context.fase;
  const isOnbekendVolgbod = ruweOpenerRol === 'onbekend' && explicieteFase === 'volgbod';
  const isOnbekendAntwoord = ruweOpenerRol === 'onbekend' && explicieteFase === 'eerste_antwoord';
  if (ruweOpenerRol === 'onbekend' && !isOnbekendVolgbod && !isOnbekendAntwoord) return true;
  const openerRol: BiederRol = isOnbekendAntwoord ? 'partner' : ruweOpenerRol;

  const isTegenstanderOpening = isOnbekendVolgbod || openerRol === 'lho' || openerRol === 'rho';

  // Specifiek geval in volgbieden-familie waarbij partner opende en tegenstander tussenkwam
  if (
    regel.id.startsWith('competitief-steun-') ||
    regel.id.startsWith('comp-resp-') ||
    regel.id === 'comp-3s-na-1m-3h' ||
    (regel.familieId === 'btv-verdediging-competitief' && regel.id.startsWith('btv-antw-'))
  ) {
    return openerRol === 'partner';
  }
  if (
    regel.id.startsWith('comp-opener-') ||
    (regel.familieId === 'btv-verdediging-competitief' &&
      (regel.id.startsWith('btv-comp-opener-') || regel.id.startsWith('btv-comp-rebid-')))
  ) {
    return openerRol === 'eigen';
  }

  // 1. Regels die uitsluitend gelden na een vijandelijke opening (volgbod, informatiedoublet, Multi-Landy, DONT, Strafdoublet 1SA, Zwakke Sprongvolgbiedingen, Michaels, Ghestem, Verdediging Multi & Muiderberg, btv-volg-*)
  if (
    regel.biedFase === 'volgbod' ||
    regel.id.startsWith('btv-volg-') ||
    regel.familieId === 'informatiedoublet' ||
    regel.familieId === 'volgbieden' ||
    regel.familieId === 'zwakke-sprongvolgbiedingen' ||
    regel.familieId === 'intermediate-sprongvolgbiedingen' ||
    regel.familieId === 'michaels-unusual-2sa' ||
    regel.familieId === 'ghestem' ||
    regel.familieId === 'multi-landy' ||
    regel.familieId === 'landy' ||
    regel.familieId === 'cappelletti' ||
    regel.familieId === 'dont' ||
    regel.familieId === 'strafdoublet-1sa' ||
    regel.familieId === 'verdediging-multi-muiderberg'
  ) {
    if (!isTegenstanderOpening) return false;

    // Antwoord op partners informatiedoublet, DONT-doublet, Strafdoublet tegen 1SA of Doublet tegen Multi/Muiderberg: de X moet van partner zijn
    if (
      regel.id.startsWith('info-double-antwoord-') ||
      regel.id.startsWith('advancer-vrij-') ||
      regel.id === 'dont-resp-x-relais-2c' ||
      regel.id.startsWith('strafdoublet-1sa-antw-') ||
      regel.id.startsWith('vmm-multi-antw-x-') ||
      regel.id.startsWith('vmm-multi-uitpas-strafpas-') ||
      regel.id.startsWith('vmm-multi-uitpas-antw-') ||
      regel.id.startsWith('vmm-muid-antw-x-')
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

    // Herbieding door de doubleerder zelf na doublet tegen Multi 2♦: de X moet van 'eigen' zijn
    if (
      regel.id.startsWith('vmm-multi-rebid-x-') ||
      regel.id.startsWith('vmm-multi-x-2sa-rebid-')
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
      if (doubleRol !== 'eigen') return false;
    }

    // Antwoord op Unusual 2SA in uitpaspositie of Unusual 4SA redbod: het laatste 2SA/4SA-bod moet van partner zijn
    if (
      regel.id.startsWith('michaels-antw-unusual-uitbal-') ||
      regel.id.startsWith('michaels-antw-unusual-4sa-')
    ) {
      let unusualIndex = -1;
      for (let i = verloop.length - 1; i > openIndex; i--) {
        const b = verloop[i];
        if (b.type === 'bod' && (b.isSansAtout || b.kleur === 'sans_atout') && (b.niveau === 2 || b.niveau === 4)) {
          unusualIndex = i;
          break;
        }
      }
      if (unusualIndex === -1) return false;
      const unusualRol = bepaalBiederRol(verloop, unusualIndex, context.speler);
      if (unusualRol !== 'partner') return false;
    }

    // Antwoord op partners volgbod (advancer, Michaels, Ghestem, DONT, Verdediging Multi/Muiderberg 2SA/cue, uitnemen na partners volgbod): het volgbod moet van partner zijn
    if (
      (regel.id.startsWith('advancer-') && !regel.id.startsWith('advancer-vrij-')) ||
      regel.id.startsWith('uitnemen-4s-na-1h-1s-') ||
      regel.id.startsWith('uitnemen-5c-na-2c-') ||
      regel.id.startsWith('uitnemen-5d-na-2d-') ||
      regel.id.startsWith('intermediate-sprong-antw-') ||
      (regel.id.startsWith('michaels-antw-') &&
        !regel.id.startsWith('michaels-antw-unusual-uitbal-') &&
        !regel.id.startsWith('michaels-antw-unusual-4sa-')) ||
      regel.id.startsWith('ghestem-antw-') ||
      regel.id.startsWith('vmm-2sa-antw-') ||
      regel.id.startsWith('vmm-muid-antw-cue-') ||
      regel.id.startsWith('landy-antw-') ||
      regel.id === 'cappelletti-antw-2d-relais' ||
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

    // Herbieding na eigen Michaels 2♥/2♠ of 2SA-volgbod tegen Multi/Muiderberg: het oorspronkelijke volgbod moet van 'eigen' zijn
    if (
      regel.id.startsWith('michaels-rebid-') ||
      regel.id.startsWith('vmm-2sa-rebid-')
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
  if (
    regel.id.startsWith('rebid-opener-') ||
    regel.id.startsWith('drury-opener-') ||
    regel.id.startsWith('tw1c-rebid-') ||
    regel.id.startsWith('2o1-jacoby-rebid-') ||
    regel.id.startsWith('sef-2c-rebid-') ||
    regel.id.startsWith('roudi-opener-') ||
    regel.id.startsWith('3k-forcing-opener-') ||
    regel.id.startsWith('fsf-opener-') ||
    regel.id === 'niemeijer-na-4c-4d' ||
    regel.id === 'niemeijer-na-4d-4h' ||
    regel.id === 'btv-leb-reverse-opener-3c'
  ) {
    return openerRol === 'eigen';
  }
  if (regel.familieId === 'vierde-kleur') {
    const isVierSpelerVeiling = verloop.some((b) => b.type === 'pas' || Boolean(b.speler));
    if (isVierSpelerVeiling) {
      for (let i = openIndex + 1; i < verloop.length; i++) {
        if (verloop[i].type !== 'pas') {
          const rol = bepaalBiederRol(verloop, i, context.speler);
          if (rol === 'lho' || rol === 'rho') return false;
        }
      }
    }
    if (!regel.id.startsWith('fsf-opener-')) {
      return openerRol === 'partner';
    }
  }
  if (
    regel.id.startsWith('rebid-responder-') ||
    regel.id === 'roudi-2c-vraag' ||
    regel.id.startsWith('3k-forcing-2d-') ||
    regel.id.startsWith('fsf-resp-') ||
    (regel.id.startsWith('btv-leb-reverse-') && regel.id !== 'btv-leb-reverse-opener-3c')
  ) {
    return openerRol === 'partner';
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

  // 2c. Lightner Doublet (verdediging tegen vijandelijk 6/7-slem)
  if (regel.familieId === 'lightner-doublet') {
    let laatsteNietPasIdx = -1;
    for (let i = verloop.length - 1; i >= 0; i--) {
      if (verloop[i].type !== 'pas') {
        laatsteNietPasIdx = i;
        break;
      }
    }
    if (laatsteNietPasIdx === -1) return false;
    const laatsteRol = bepaalBiederRol(verloop, laatsteNietPasIdx, context.speler);
    return laatsteRol === 'lho' || laatsteRol === 'rho' || laatsteRol === 'onbekend';
  }

  // 2d. Slemconventies (RKCB, Klassiek Blackwood, Avarelli, Gerber, Kwantitatief 4SA, BTV-slem):
  //     gelden nooit op een bod van de tegenstander; het laatste niet-pas bod moet van partner zijn
  //     en een eventueel 4SA/5SA-bod moet door ons eigen paar ('eigen' of 'partner') zijn gedaan.
  if (
    regel.familieId === 'gerber' ||
    regel.familieId === 'kwantitatief-4sa' ||
    regel.familieId === 'rkcb' ||
    regel.familieId === 'klassiek-blackwood' ||
    regel.familieId === 'avarelli' ||
    regel.familieId === 'btv-slem' ||
    regel.biedFase === 'slem'
  ) {
    if (isTegenstanderOpening) return false;

    const isVierSpelerVeiling = verloop.some((b) => b.type === 'pas' || Boolean(b.speler));
    if (isVierSpelerVeiling) {
      let laatsteNietPasIdx = -1;
      for (let i = verloop.length - 1; i >= 0; i--) {
        if (verloop[i].type !== 'pas') {
          laatsteNietPasIdx = i;
          break;
        }
      }
      if (laatsteNietPasIdx !== -1) {
        const laatsteRol = bepaalBiederRol(verloop, laatsteNietPasIdx, context.speler);
        if (laatsteRol !== 'partner') return false;
      }

      for (let i = 0; i < verloop.length; i++) {
        const b = verloop[i];
        if (
          b.type === 'bod' &&
          (b.isSansAtout || b.kleur === 'sans_atout') &&
          (b.niveau === 4 || b.niveau === 5)
        ) {
          const saRol = bepaalBiederRol(verloop, i, context.speler);
          if (saRol !== 'partner' && saRol !== 'eigen') return false;
        }
      }
    }
  }

  // 3. Lebensohl-regels (na tussenbod van tegenstander op onze 1SA-opening, of na informatiedoublet tegen vijandelijke Zwakke 2)
  if (regel.familieId === 'lebensohl') {
    if (isTegenstanderOpening) {
      let eersteDoubleIdx = -1;
      for (let i = openIndex + 1; i < verloop.length; i++) {
        if (verloop[i].type === 'double') {
          eersteDoubleIdx = i;
          break;
        }
      }
      if (eersteDoubleIdx === -1) return false;
      const doubleRol = bepaalBiederRol(verloop, eersteDoubleIdx, context.speler);
      if (regel.id.startsWith('lebensohl-opener-')) {
        if (doubleRol !== 'eigen') return false;
      } else if (doubleRol !== 'partner') {
        return false;
      }
    } else if (regel.id.startsWith('lebensohl-opener-')) {
      if (openerRol !== 'eigen') return false;
    } else if (openerRol !== 'partner') {
      return false;
    }
  }

  // 3b. Gambling 3SA vervolgbiedingen (openaar past/corrigeert op 4♣ of antwoordt op 4♦; antwoorder past na 4♦-correctie)
  if (regel.familieId === 'gambling-3sa' && regel.biedFase === 'herbieding') {
    if (regel.id === 'GAMBLING_3NT_PASS_AFTER_4D') {
      return openerRol === 'partner';
    }
    return openerRol === 'eigen';
  }

  // 3c. Sterke 2♦ (8/9 slagen, relay 2♥): openaar herbiedt kleur op 2♥-relais; antwoorder kiest vervolg (4M / 3SA / voorkeur / Pas)
  if (regel.familieId === 'sterke-2d-relais' && regel.biedFase === 'herbieding') {
    if (regel.id.startsWith('sterke-2d-rebid-')) {
      return openerRol === 'eigen';
    }
    if (regel.id.startsWith('sterke-2d-vervolg-')) {
      return openerRol === 'partner';
    }
  }

  // 4. Negatief Doublet (eigen pair opende; antwoorder doubleert na tussenbod, openaar herbiedt na X)
  if (regel.familieId === 'negatief-doublet') {
    if (
      regel.id.startsWith('negatief-doublet-rebid-') ||
      regel.id.startsWith('negatief-doublet-opener-')
    ) {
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

  // 7. Heropeningsdoublet in 4e hand (vijandelijke opening; X in uitpaspositie, plus openaars heropeningsdoublet na 3-niveau tussenbod)
  if (regel.familieId === 'heropenings-doublet') {
    if (regel.id === 'heropenings-doublet-na-3niveau') {
      return openerRol === 'eigen';
    }
    if (
      regel.id === 'heropenings-doublet-resp-na-3niveau' ||
      regel.id === 'heropenings-doublet-resp-4c-na-3niveau'
    ) {
      return openerRol === 'partner';
    }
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

  // 10. Truscott (Jordan 2SA): antwoorden gelden voor partner van openaar, herbiedingen voor openaar zelf
  if (regel.familieId === 'truscott-jordan-2sa') {
    if (regel.id.startsWith('TRUSCOTT_OPENER_')) {
      return openerRol === 'eigen';
    }
    return openerRol === 'partner';
  }

  return true;
}

export interface AfgeleideSysteemKenmerken {
  hogeKleurLengte: 4 | 5;
  eenSaBereik: 'zwak' | 'sterk';
  tweeOverEenForcing: 'manche-forcing' | '1-ronde-forcing';
  sterkeEenKlaver: boolean;
}

export interface ConditieEvaluatieOpties {
  systeem?: BiedSysteem;
  regel?: BiedRegel;
  basisFamilies?: BiedFamilie[];
  systeemKenmerken?: AfgeleideSysteemKenmerken;
  biedAgressiviteit?: RobotBiedAgressiviteit;
  explicieteDrempelAanpassing?: BiedAgressiviteitDrempelAanpassing;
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
const CHECKBACK_1SA_FAMILIE_IDS = new Set(['checkback-uit', 'checkback-nmf', 'xy-sa', 'roudi']);
const STERKE_2_OPENINGEN_FAMILIE_IDS = new Set([
  'sterke-2klaver',
  'sef-sterke-opening',
  'benji-2c-2d',
]);
const VERDEDIGING_1SA_FAMILIE_IDS = new Set([
  'multi-landy',
  'landy',
  'cappelletti',
  'dont',
  'strafdoublet-1sa',
]);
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
      actieve['xy-sa'] !== undefined ||
      actieve['roudi'] !== undefined;
    if (heeftCheckbackSleutel) {
      return actieve[familieId] ?? false;
    }
  }

  if (STERKE_2_OPENINGEN_FAMILIE_IDS.has(familieId)) {
    const heeftSterke2Sleutel =
      actieve['sterke-2klaver'] !== undefined ||
      actieve['sef-sterke-opening'] !== undefined ||
      actieve['benji-2c-2d'] !== undefined;
    if (heeftSterke2Sleutel) {
      return actieve[familieId] ?? false;
    }
  }

  if (VERDEDIGING_1SA_FAMILIE_IDS.has(familieId)) {
    const heeft1saVerdedigingSleutel =
      actieve['multi-landy'] !== undefined ||
      actieve['landy'] !== undefined ||
      actieve['cappelletti'] !== undefined ||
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

function verzamelKleurMinLengte(conditie: BiedConditie | undefined, kleur: 'harten' | 'schoppen'): number | undefined {
  if (!conditie) return undefined;
  let minLen = conditie.kleurLengte?.[kleur]?.min;
  if (conditie.allOf) {
    for (const sub of conditie.allOf) {
      const subMin = verzamelKleurMinLengte(sub, kleur);
      if (subMin !== undefined && (minLen === undefined || subMin < minLen)) {
        minLen = subMin;
      }
    }
  }
  if (conditie.anyOf) {
    for (const sub of conditie.anyOf) {
      const subMin = verzamelKleurMinLengte(sub, kleur);
      if (subMin !== undefined && (minLen === undefined || subMin < minLen)) {
        minLen = subMin;
      }
    }
  }
  return minLen;
}

/**
 * Leidt dynamisch de fundamentele biedsysteem-kenmerken af uit de actieve families,
 * familieKeuzes en effectieve openings-/antwoordregels — zonder enige hardcoded systeem-ID's.
 */
export function bepaalSysteemKenmerken(
  systeem: BiedSysteem,
  basisFamilies: BiedFamilie[] = [],
  alleRegels?: BiedRegel[]
): AfgeleideSysteemKenmerken {
  const disabledSet = new Set(systeem.disabledRuleIds ?? []);
  const customLijst = [...(systeem.customRegels ?? []), ...(systeem.customRules ?? [])];
  const customIds = new Set(customLijst.map((r) => r.id));
  const bronRegels = alleRegels ?? customLijst;

  const effectieveRegels = bronRegels.filter((r) => {
    if (disabledSet.has(r.id)) return false;
    if (!r.standaardActief && !customIds.has(r.id)) return false;
    return isFamilieActiefVoorSysteem(systeem, r.familieId, basisFamilies);
  });

  // 1. Minimale hoge-kleurlengte voor 1♥/1♠ openingen (4-kaart vs. 5-kaart hoog)
  let hogeKleurLengte: 4 | 5 = 5;
  if (isFamilieActiefVoorSysteem(systeem, 'opening-1-vierkaart-hoog', basisFamilies)) {
    hogeKleurLengte = 4;
  } else if (
    isFamilieActiefVoorSysteem(systeem, 'opening-1-vijfkaart-hoog', basisFamilies) ||
    isFamilieActiefVoorSysteem(systeem, 'opening-1-montreal-4432', basisFamilies)
  ) {
    hogeKleurLengte = 5;
  } else {
    let gevondenMin: number | undefined;
    for (const r of effectieveRegels) {
      if (r.biedFase !== 'opening') continue;
      const bod = r.bod.toUpperCase();
      if (bod === '1H') {
        const m = verzamelKleurMinLengte(r.condities, 'harten');
        if (m !== undefined && (gevondenMin === undefined || m < gevondenMin)) gevondenMin = m;
      } else if (bod === '1S') {
        const m = verzamelKleurMinLengte(r.condities, 'schoppen');
        if (m !== undefined && (gevondenMin === undefined || m < gevondenMin)) gevondenMin = m;
      }
    }
    if (gevondenMin !== undefined && gevondenMin <= 4) {
      hogeKleurLengte = 4;
    }
  }

  // 2. 1SA-bereik ('zwak' zoals 12–14 vs. 'sterk' zoals 14–16 / 15–17)
  let eenSaBereik: 'zwak' | 'sterk' = 'sterk';
  if (isFamilieActiefVoorSysteem(systeem, 'opening-1sa-12-14', basisFamilies)) {
    eenSaBereik = 'zwak';
  } else if (isFamilieActiefVoorSysteem(systeem, 'opening-1sa-15-17', basisFamilies)) {
    eenSaBereik = 'sterk';
  } else {
    const eenSaOpeningen = effectieveRegels.filter(
      (r) => r.biedFase === 'opening' && (r.bod.toUpperCase() === '1SA' || r.bod.toUpperCase() === '1NT')
    );
    if (eenSaOpeningen.length > 0) {
      const heeftSterke1Sa = eenSaOpeningen.some(
        (r) => r.condities.hcp?.max !== undefined && r.condities.hcp.max >= 15
      );
      const heeftZwakke1Sa = eenSaOpeningen.some(
        (r) => r.condities.hcp?.max !== undefined && r.condities.hcp.max <= 14
      );
      if (heeftZwakke1Sa && !heeftSterke1Sa) {
        eenSaBereik = 'zwak';
      }
    }
  }

  // 3. 2-over-1 forcerend-status ('manche-forcing' vs. '1-ronde-forcing')
  let tweeOverEenForcing: 'manche-forcing' | '1-ronde-forcing' = '1-ronde-forcing';
  if (isFamilieActiefVoorSysteem(systeem, 'twee-over-een-gf', basisFamilies)) {
    tweeOverEenForcing =
      systeem.familieKeuzes?.['twee-over-een-gf']?.kracht === '1-ronde-forcing'
        ? '1-ronde-forcing'
        : 'manche-forcing';
  } else {
    const heeftCustom2o1Gf = effectieveRegels.some((r) => {
      if (r.biedFase !== 'antwoord' || r.forcingStatus !== 'manche-forcing') return false;
      const bod = r.bod.toUpperCase();
      if (bod !== '2C' && bod !== '2R' && bod !== '2D' && bod !== '2H') return false;
      const patroon = r.condities.biedverloopPatroon ?? '';
      return /1S|1H/.test(patroon);
    });
    if (heeftCustom2o1Gf) {
      tweeOverEenForcing = 'manche-forcing';
    }
  }

  // 4. Sterke kunstmatige 1♣-opening (bijv. Precision 16+ HCP zonder verplichte ♣-lengte of met alert)
  const sterkeEenKlaver = effectieveRegels.some((r) => {
    if (r.biedFase !== 'opening' || r.bod.toUpperCase() !== '1C') return false;
    const minHcp = r.condities.hcp?.min ?? 0;
    const heeftNatuurlijkeKlaverLengte = (r.condities.kleurLengte?.klaveren?.min ?? 0) >= 3;
    return minHcp >= 16 && (r.alert === true || !heeftNatuurlijkeKlaverLengte);
  });

  return {
    hogeKleurLengte,
    eenSaBereik,
    tweeOverEenForcing,
    sterkeEenKlaver,
  };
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
  const eigenBiedersPerKleur = new Map<Kleur, Set<'a' | 'b'>>();
  const tweezijdigeFits = new Set<Kleur>();
  const eigenNatuurlijkeKleuren: Kleur[] = [];
  let laatsteSteunEigen: Kleur | null = null;
  let laatsteSteunAnder: Kleur | null = null;
  let laatsteEigenBod: { niveau: number; kleur: Kleur } | null = null;
  let heeft4saOf5sa = false;

  const eersteBodIndex = verloop.findIndex((b) => b.type === 'bod');
  const eersteBod = eersteBodIndex !== -1 ? verloop[eersteBodIndex] : undefined;
  const isSterke2KlaverOpening =
    eersteBod?.type === 'bod' &&
    eersteBod.niveau === 2 &&
    normalizeKleur(eersteBod.kleur ?? '') === Kleur.Klaveren;
  const isSaOpening =
    eersteBod?.type === 'bod' &&
    (eersteBod.isSansAtout || eersteBod.kleur === 'sans_atout') &&
    (eersteBod.niveau === 1 || eersteBod.niveau === 2);

  for (let i = 0; i < verloop.length; i++) {
    const b = verloop[i];
    if (b.type !== 'bod') continue;

    // Stop vóór 4SA/5SA azenvraag zodat 5♣/5♦/5♥/5♠ antwoorden nooit de troefkleur overschrijven
    if ((b.isSansAtout || b.kleur === 'sans_atout') && (b.niveau === 4 || b.niveau === 5)) {
      heeft4saOf5sa = true;
      break;
    }

    if (!b.kleur || b.kleur === 'sans_atout' || b.isSansAtout) continue;
    const kleur = normalizeKleur(b.kleur);
    if (!kleur) continue;

    // Sla kunstmatige 2♣-opening, 2♦-wachtbod direct na 2♣, en Stayman 3♣ na 2♣–2SA over als natuurlijke troefkleur
    if (isSterke2KlaverOpening) {
      if (i === eersteBodIndex) continue;
      if (
        b.niveau === 2 &&
        kleur === Kleur.Ruiten &&
        verloop.slice(eersteBodIndex + 1, i).every((x) => x.type === 'pas')
      ) {
        continue;
      }
      const voorgaandeBiedingen = verloop.slice(eersteBodIndex + 1, i).filter((x) => x.type === 'bod');
      if (
        b.niveau === 3 &&
        kleur === Kleur.Klaveren &&
        voorgaandeBiedingen.length === 1 &&
        voorgaandeBiedingen[0].niveau === 2 &&
        (voorgaandeBiedingen[0].isSansAtout || voorgaandeBiedingen[0].kleur === 'sans_atout')
      ) {
        continue;
      }
    }

    // Sla Stayman (2♣ na 1SA, 3♣ na 2SA) en Jacoby-transferbiedingen (2♦/2♥ na 1SA, 3♦/3♥ na 2SA) over
    if (isSaOpening && eersteBod?.niveau) {
      const saNiv = eersteBod.niveau;
      const isDirectAntwoordOpSa = verloop
        .slice(eersteBodIndex + 1, i)
        .every((x) => x.type === 'pas');
      if (
        isDirectAntwoordOpSa &&
        b.niveau === saNiv + 1 &&
        (kleur === Kleur.Klaveren || kleur === Kleur.Ruiten || kleur === Kleur.Harten)
      ) {
        continue;
      }
    }

    // Sla het kunstmatige 3-niveau korttebod na Jacoby 2SA (1♥/1♠ - 2SA - 3♣/3♦/3♥/3♠)
    // én het feature-bod na Zwakke Twee (2♥/2♠ - 2SA - 3♣/3♦/3♥/3♠) over
    // zodat een later bod in die kleur nooit de vastgestelde hoge troefkleur overschrijft.
    if (
      eersteBod?.type === 'bod' &&
      (eersteBod.niveau === 1 || eersteBod.niveau === 2) &&
      (normalizeKleur(eersteBod.kleur ?? '') === Kleur.Harten ||
        normalizeKleur(eersteBod.kleur ?? '') === Kleur.Schoppen) &&
      b.niveau === 3 &&
      kleur !== normalizeKleur(eersteBod.kleur ?? '')
    ) {
      const tussenBiedingen = verloop
        .slice(eersteBodIndex + 1, i)
        .filter((x) => x.type === 'bod');
      if (
        tussenBiedingen.length === 1 &&
        tussenBiedingen[0].niveau === 2 &&
        (tussenBiedingen[0].isSansAtout || tussenBiedingen[0].kleur === 'sans_atout')
      ) {
        continue;
      }
    }

    let isEigenPaar: boolean;
    let eigenZitplaats: 'a' | 'b';
    if (heeftSpelers && context.speler && b.speler) {
      const rol = bepaalBiederRol(verloop, i, context.speler);
      isEigenPaar = rol === 'eigen' || rol === 'partner';
      eigenZitplaats = rol === 'eigen' ? 'a' : 'b';
    } else {
      isEigenPaar = (verloop.length - i) % 2 === 0;
      eigenZitplaats = i % 4 < 2 ? 'a' : 'b';
    }

    // Cuebids op 4-niveau nadat een hoge troefkleur (♥/♠) al is vastgesteld mogen die troefkleur niet overschrijven.
    // Een zelfstandig 4♥/4♠-bod door een hand die die hoge kleur al natuurlijk heeft geboden terwijl de andere hoge kleur
    // géén tweezijdige fit was (bijv. 2♣ – 2♠ – 3♥ – 3♠ – 4♥) is géén cuebid maar een zelfstandige troefvaststelling.
    // Evenzo is een 4♣/4♦-bod van partner op een eerder natuurlijk geboden ♣/♦-kleur (bijv. 1♥ – 1♠ – 2♦ – 3♣ – 3♥ – 4♦)
    // géén cuebid voor ♥ maar een echte steun in ♦ zolang ♥ geen tweezijdige fit was.
    if (
      isEigenPaar &&
      (laatsteSteunEigen === Kleur.Harten || laatsteSteunEigen === Kleur.Schoppen) &&
      b.niveau === 4 &&
      kleur !== laatsteSteunEigen &&
      (((kleur === Kleur.Klaveren || kleur === Kleur.Ruiten) &&
        (tweezijdigeFits.has(laatsteSteunEigen) ||
          !eigenBiedersPerKleur.has(kleur) ||
          eigenBiedersPerKleur.get(kleur)!.has(eigenZitplaats))) ||
        (kleur === Kleur.Harten &&
          laatsteSteunEigen === Kleur.Schoppen &&
          (tweezijdigeFits.has(Kleur.Schoppen) || !gezieneKleuren.eigen.has(Kleur.Harten))) ||
        (kleur === Kleur.Schoppen &&
          laatsteSteunEigen === Kleur.Harten &&
          laatsteEigenBod !== null &&
          laatsteEigenBod.niveau === 4))
    ) {
      laatsteEigenBod = { niveau: b.niveau, kleur };
      continue;
    }

    // Cuebids op 4-niveau nadat een lage troefkleur (♣/♦) al tweezijdig is vastgesteld en een 4-niveau slembod (4♣/4♦) is gedaan
    if (
      isEigenPaar &&
      (laatsteSteunEigen === Kleur.Klaveren || laatsteSteunEigen === Kleur.Ruiten) &&
      b.niveau === 4 &&
      kleur !== laatsteSteunEigen &&
      tweezijdigeFits.has(laatsteSteunEigen) &&
      laatsteEigenBod !== null &&
      laatsteEigenBod.niveau === 4
    ) {
      laatsteEigenBod = { niveau: b.niveau, kleur };
      continue;
    }

    // Competitief cuebid in de door de tegenpartij geboden kleur (bijv. 1♠ – (3♥) – 4♥) is een sterke
    // steun/slem-uitnodiging voor de eerder natuurlijk geboden eigen kleur, géén eigen troefkleur.
    if (
      isEigenPaar &&
      b.niveau !== undefined &&
      b.niveau >= 3 &&
      gezieneKleuren.ander.has(kleur) &&
      !gezieneKleuren.eigen.has(kleur) &&
      eigenNatuurlijkeKleuren.length > 0
    ) {
      if (!laatsteSteunEigen) {
        laatsteSteunEigen = eigenNatuurlijkeKleuren[eigenNatuurlijkeKleuren.length - 1];
      }
      laatsteEigenBod = { niveau: b.niveau, kleur };
      continue;
    }

    const bucket = isEigenPaar ? 'eigen' : 'ander';
    if (isEigenPaar) {
      eigenNatuurlijkeKleuren.push(kleur);
      if (b.niveau) {
        laatsteEigenBod = { niveau: b.niveau, kleur };
      }
      const bieders = eigenBiedersPerKleur.get(kleur) ?? new Set<'a' | 'b'>();
      bieders.add(eigenZitplaats);
      eigenBiedersPerKleur.set(kleur, bieders);
      if (bieders.size >= 2) {
        tweezijdigeFits.add(kleur);
      }
    }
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

  if (laatsteSteunEigen) {
    return laatsteSteunEigen;
  }

  // Impliciete troefafspraak na 1♥/1♠ gevolgd door splinter (3♠/3SA/4♣/4♦/4♥) of Jacoby 2SA
  if (
    eersteBod?.type === 'bod' &&
    eersteBod.niveau === 1 &&
    (normalizeKleur(eersteBod.kleur ?? '') === Kleur.Harten ||
      normalizeKleur(eersteBod.kleur ?? '') === Kleur.Schoppen)
  ) {
    const openMajor = normalizeKleur(eersteBod.kleur ?? '')!;
    const volgendeBiedingen = verloop
      .slice(eersteBodIndex + 1)
      .filter((b) => b.type === 'bod');
    const eersteAntwoord = volgendeBiedingen[0];
    if (eersteAntwoord) {
      const antwKleur = normalizeKleur(eersteAntwoord.kleur ?? '');
      const isJacoby2sa =
        eersteAntwoord.niveau === 2 &&
        (eersteAntwoord.isSansAtout || eersteAntwoord.kleur === 'sans_atout');
      const isSplinter =
        (eersteAntwoord.niveau === 4 &&
          (antwKleur === Kleur.Klaveren ||
            antwKleur === Kleur.Ruiten ||
            (openMajor === Kleur.Schoppen && antwKleur === Kleur.Harten))) ||
        (openMajor === Kleur.Harten &&
          eersteAntwoord.niveau === 3 &&
          antwKleur === Kleur.Schoppen) ||
        (openMajor === Kleur.Schoppen &&
          eersteAntwoord.niveau === 3 &&
          (eersteAntwoord.isSansAtout || eersteAntwoord.kleur === 'sans_atout'));
      if (isJacoby2sa || isSplinter) {
        return openMajor;
      }
    }
  }

  // Impliciete troefafspraak na sterke 2♣ – 2SA – 3♥/3♠ gevolgd door controlebod (4♣/4♦/4♥)
  if (isSterke2KlaverOpening) {
    const na2Klaver = verloop.slice(eersteBodIndex + 1).filter((b) => b.type === 'bod');
    const bod1 = na2Klaver[0];
    const bod2 = na2Klaver[1];
    const bod3 = na2Klaver[2];
    if (
      bod1 &&
      bod2 &&
      bod3 &&
      bod1.niveau === 2 &&
      (bod1.isSansAtout || bod1.kleur === 'sans_atout') &&
      bod2.niveau === 3 &&
      bod3.niveau === 4
    ) {
      const k2 = normalizeKleur(bod2.kleur ?? '');
      const k3 = normalizeKleur(bod3.kleur ?? '');
      if (
        k2 === Kleur.Schoppen &&
        (k3 === Kleur.Klaveren || k3 === Kleur.Ruiten || k3 === Kleur.Harten)
      ) {
        return Kleur.Schoppen;
      }
      if (k2 === Kleur.Harten && (k3 === Kleur.Klaveren || k3 === Kleur.Ruiten)) {
        return Kleur.Harten;
      }
    }
  }

  // Als 4SA/5SA geboden is na een natuurlijke kleur (bijv. 3♠ - 4SA, 1SA - 2♦ - 2♥ - 4SA, 2♣ - 2♦ - 2♠ - 4SA),
  // gebruik dan de laatst geboden eigen hoge kleur (of enige eigen natuurlijke kleur) als troef.
  if (heeft4saOf5sa && eigenNatuurlijkeKleuren.length > 0) {
    for (let i = eigenNatuurlijkeKleuren.length - 1; i >= 0; i--) {
      if (
        eigenNatuurlijkeKleuren[i] === Kleur.Schoppen ||
        eigenNatuurlijkeKleuren[i] === Kleur.Harten
      ) {
        return eigenNatuurlijkeKleuren[i];
      }
    }
    return eigenNatuurlijkeKleuren[eigenNatuurlijkeKleuren.length - 1];
  }

  return heeftSpelers ? null : laatsteSteunAnder;
}

export interface ConditieEvaluatieResultaat {
  matched: boolean;
  rejectionReason?: string;
  failedCheck?:
    | 'hcp'
    | 'totaalPunten'
    | 'zarPunten'
    | 'aantalAzen'
    | 'aantalHeren'
    | 'keycards'
    | 'heeftTroefHeer'
    | 'heeftTroefVrouw'
    | 'troefKleur'
    | 'speelslagen'
    | 'verliezers'
    | 'familieOptie'
    | 'systeemKenmerk'
    | 'verdeling'
    | 'kleurLengte'
    | 'sterksteLageKleur'
    | 'honourKwaliteit'
    | 'stopperInKleur'
    | 'biedverloopPatroon'
    | 'contextFase'
    | 'nietInFase'
    | 'kwetsbaarheid'
    | 'positie'
    | 'allOf'
    | 'anyOf'
    | 'not';
}

function formatBereikTekst(bereik: BereikConditie): string {
  if (bereik.min !== undefined && bereik.max !== undefined) {
    return `[${bereik.min}..${bereik.max}]`;
  }
  if (bereik.min !== undefined) {
    return `>= ${bereik.min}`;
  }
  if (bereik.max !== undefined) {
    return `<= ${bereik.max}`;
  }
  return '[-]';
}

function formatKleurSymbool(kleur: Kleur): string {
  switch (kleur) {
    case Kleur.Schoppen:
      return '♠';
    case Kleur.Harten:
      return '♥';
    case Kleur.Ruiten:
      return '♦';
    case Kleur.Klaveren:
      return '♣';
  }
}

/**
 * Evalueert een enkele BiedConditie met concrete Nederlandstalige afwijzingsreden bij falen.
 */
export function evalueerConditieMetReden(
  conditie: BiedConditie,
  context: BiedContext,
  hand?: Hand,
  beoordeling?: HandBeoordeling,
  opties?: ConditieEvaluatieOpties
): ConditieEvaluatieResultaat {
  const h = hand ?? [];
  const beoord = beoordeling ?? evaluerenHand(h);
  const drempelAanpassing =
    opties?.explicieteDrempelAanpassing ??
    (opties?.biedAgressiviteit && opties.biedAgressiviteit !== 'normal'
      ? berekenBiedAgressiviteitDrempelAanpassing(
          opties.biedAgressiviteit,
          opties.regel,
          conditie,
          context,
          beoord
        )
      : { hcpMinDelta: 0, zarMinDelta: 0 });

  // 1. HCP evaluatie (met Zar-weging bij opening >= 11 HCP & Zar >= 28 + fit-kortheid na vastgestelde troef)
  if (conditie.hcp) {
    const ruweHcp = beoord.hcp;
    const isZwakkeCap =
      conditie.hcp.max !== undefined &&
      conditie.hcp.max <= 10 &&
      (conditie.hcp.min === undefined || conditie.hcp.min <= 6);
    const isOpeningsFase = context.biedverloop.every(
      (b: any) => String((b.bod ?? b).type).toUpperCase().startsWith('PAS')
    );
    const isSaSequentie = context.biedverloop.some((b: any) => {
      const bod = b.bod ?? b;
      const kl = String(bod.kleur ?? '');
      return (kl === 'SansAtout' || kl === 'SA' || kl === 'notrump') && (bod.niveau === 1 || bod.niveau === 2);
    });
    const troef = !isOpeningsFase && !isSaSequentie ? bepaalVastgesteldeTroef(context) : null;
    const heeftTroefSteun = troef !== null && (beoord.kleurlengtes?.[troef] ?? 0) >= 4 && beoord.zarPunten >= 29;

    let effectieveHcp = ruweHcp;
    if (!conditie.zarPunten && !isZwakkeCap) {
      if (isOpeningsFase) {
        effectieveHcp = berekenEffectieveHcp(beoord);
      } else if (heeftTroefSteun && troef && ruweHcp >= 10 && (conditie.hcp.min ?? 0) >= 10 && (conditie.hcp.min ?? 0) <= 13) {
        const fitBonus = Math.min(2, berekenGorenFitPunten(h, troef));
        effectieveHcp = ruweHcp + fitBonus;
      }
    }

    const effectieveHcpMin =
      conditie.hcp.min !== undefined
        ? Math.max(0, conditie.hcp.min + drempelAanpassing.hcpMinDelta)
        : undefined;

    if (
      (effectieveHcpMin !== undefined && effectieveHcp < effectieveHcpMin) ||
      (conditie.hcp.max !== undefined && ruweHcp > conditie.hcp.max)
    ) {
      return {
        matched: false,
        failedCheck: 'hcp',
        rejectionReason: `HCP ${ruweHcp} (eff. ${effectieveHcp}) buiten bereik ${formatBereikTekst(conditie.hcp)}`,
      };
    }
  }

  // 2. TotaalPunten (HCP + lengte/distributiepunten)
  if (conditie.totaalPunten) {
    const totaal = beoord.hcp + (beoord.lengtepunten ?? 0) + (beoord.distributiepunten ?? 0);
    if (
      (conditie.totaalPunten.min !== undefined && totaal < conditie.totaalPunten.min) ||
      (conditie.totaalPunten.max !== undefined && totaal > conditie.totaalPunten.max)
    ) {
      return {
        matched: false,
        failedCheck: 'totaalPunten',
        rejectionReason: `Totaalpunten ${totaal} buiten bereik ${formatBereikTekst(conditie.totaalPunten)}`,
      };
    }
  }

  // 2b. ZarPunten
  if (conditie.zarPunten) {
    const zar = beoord.zarPunten;
    const effectieveZarMin =
      conditie.zarPunten.min !== undefined
        ? Math.max(0, conditie.zarPunten.min + drempelAanpassing.zarMinDelta)
        : undefined;
    if (
      (effectieveZarMin !== undefined && zar < effectieveZarMin) ||
      (conditie.zarPunten.max !== undefined && zar > conditie.zarPunten.max)
    ) {
      return {
        matched: false,
        failedCheck: 'zarPunten',
        rejectionReason: `ZAR ${zar} buiten bereik ${formatBereikTekst(conditie.zarPunten)}`,
      };
    }
  }

  // 2c. Aantal Azen en Heren
  if (conditie.aantalAzen) {
    const azen = h.filter((c) => c.rang === Rang.Aas).length;
    if (
      (conditie.aantalAzen.min !== undefined && azen < conditie.aantalAzen.min) ||
      (conditie.aantalAzen.max !== undefined && azen > conditie.aantalAzen.max)
    ) {
      return {
        matched: false,
        failedCheck: 'aantalAzen',
        rejectionReason: `Aantal azen ${azen} buiten bereik ${formatBereikTekst(conditie.aantalAzen)}`,
      };
    }
  }

  if (conditie.aantalHeren) {
    const heren = h.filter((c) => c.rang === Rang.Heer).length;
    if (
      (conditie.aantalHeren.min !== undefined && heren < conditie.aantalHeren.min) ||
      (conditie.aantalHeren.max !== undefined && heren > conditie.aantalHeren.max)
    ) {
      return {
        matched: false,
        failedCheck: 'aantalHeren',
        rejectionReason: `Aantal heren ${heren} buiten bereik ${formatBereikTekst(conditie.aantalHeren)}`,
      };
    }
  }

  // 2d. Keycards, troef-Heer, troef-Vrouw, speelslagen, verliezers en familieOptie
  if (conditie.keycards) {
    const troef = bepaalVastgesteldeTroef(context);
    if (!troef) {
      return {
        matched: false,
        failedCheck: 'keycards',
        rejectionReason: 'Geen vastgestelde troefkleur voor keycards',
      };
    }
    const azen = h.filter((c) => c.rang === Rang.Aas).length;
    const heeftHeer = h.some((c) => c.kleur === troef && c.rang === Rang.Heer);
    const kc = azen + (heeftHeer ? 1 : 0);
    if (
      (conditie.keycards.min !== undefined && kc < conditie.keycards.min) ||
      (conditie.keycards.max !== undefined && kc > conditie.keycards.max)
    ) {
      return {
        matched: false,
        failedCheck: 'keycards',
        rejectionReason: `Keycards ${kc} buiten bereik ${formatBereikTekst(conditie.keycards)}`,
      };
    }
  }

  if (conditie.heeftTroefHeer !== undefined) {
    const troef = bepaalVastgesteldeTroef(context);
    if (!troef) {
      return {
        matched: false,
        failedCheck: 'heeftTroefHeer',
        rejectionReason: 'Geen vastgestelde troefkleur voor troef-Heer',
      };
    }
    const heeftHeer = h.some((c) => c.kleur === troef && c.rang === Rang.Heer);
    if (heeftHeer !== conditie.heeftTroefHeer) {
      return {
        matched: false,
        failedCheck: 'heeftTroefHeer',
        rejectionReason: conditie.heeftTroefHeer
          ? `Troef-Heer in ${formatKleurSymbool(troef)} ontbreekt`
          : `Troef-Heer in ${formatKleurSymbool(troef)} niet toegestaan`,
      };
    }
  }

  if (conditie.heeftTroefVrouw !== undefined) {
    const troef = bepaalVastgesteldeTroef(context);
    if (!troef) {
      return {
        matched: false,
        failedCheck: 'heeftTroefVrouw',
        rejectionReason: 'Geen vastgestelde troefkleur voor troef-Vrouw',
      };
    }
    const heeftVrouw = h.some((c) => c.kleur === troef && c.rang === Rang.Vrouw);
    if (heeftVrouw !== conditie.heeftTroefVrouw) {
      return {
        matched: false,
        failedCheck: 'heeftTroefVrouw',
        rejectionReason: conditie.heeftTroefVrouw
          ? `Troef-Vrouw in ${formatKleurSymbool(troef)} ontbreekt`
          : `Troef-Vrouw in ${formatKleurSymbool(troef)} niet toegestaan`,
      };
    }
  }

  if (conditie.troefKleur !== undefined) {
    const troef = bepaalVastgesteldeTroef(context);
    const verwachtTroef = normalizeKleur(String(conditie.troefKleur));
    if (!troef || !verwachtTroef || troef !== verwachtTroef) {
      return {
        matched: false,
        failedCheck: 'troefKleur',
        rejectionReason: `Vastgestelde troefkleur is ${troef ? formatKleurSymbool(troef) : 'geen'} (vereist ${verwachtTroef ? formatKleurSymbool(verwachtTroef) : conditie.troefKleur})`,
      };
    }
  }

  if (conditie.speelslagen) {
    const slagen = berekenSpeelslagen(h);
    if (
      (conditie.speelslagen.min !== undefined && slagen < conditie.speelslagen.min) ||
      (conditie.speelslagen.max !== undefined && slagen > conditie.speelslagen.max)
    ) {
      return {
        matched: false,
        failedCheck: 'speelslagen',
        rejectionReason: `Speelslagen ${slagen} buiten bereik ${formatBereikTekst(conditie.speelslagen)}`,
      };
    }
  }

  if (conditie.verliezers) {
    const ltc = berekenVerliezers(h);
    if (
      (conditie.verliezers.min !== undefined && ltc < conditie.verliezers.min) ||
      (conditie.verliezers.max !== undefined && ltc > conditie.verliezers.max)
    ) {
      return {
        matched: false,
        failedCheck: 'verliezers',
        rejectionReason: `Verliezers (LTC) ${ltc} buiten bereik ${formatBereikTekst(conditie.verliezers)}`,
      };
    }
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
      if (gekozen !== verwachtWaarde) {
        return {
          matched: false,
          failedCheck: 'familieOptie',
          rejectionReason: `Familie-optie ${optieKey} is '${gekozen ?? '-'}' (vereist '${verwachtWaarde}')`,
        };
      }
    }
  }

  if (conditie.systeemKenmerk && opties?.systeem) {
    const sk = conditie.systeemKenmerk;
    const basisFam = opties.basisFamilies ?? [];
    const kenmerken =
      opties.systeemKenmerken ?? bepaalSysteemKenmerken(opties.systeem, basisFam);

    if (sk.hogeKleurLengte !== undefined && kenmerken.hogeKleurLengte !== sk.hogeKleurLengte) {
      return {
        matched: false,
        failedCheck: 'systeemKenmerk',
        rejectionReason: `Systeem gebruikt ${kenmerken.hogeKleurLengte}-kaart hoog (vereist ${sk.hogeKleurLengte}-kaart hoog)`,
      };
    }
    if (sk.eenSaBereik !== undefined && kenmerken.eenSaBereik !== sk.eenSaBereik) {
      return {
        matched: false,
        failedCheck: 'systeemKenmerk',
        rejectionReason: `Systeem gebruikt 1SA-bereik "${kenmerken.eenSaBereik}" (vereist "${sk.eenSaBereik}")`,
      };
    }
    if (
      sk.tweeOverEenForcing !== undefined &&
      kenmerken.tweeOverEenForcing !== sk.tweeOverEenForcing
    ) {
      return {
        matched: false,
        failedCheck: 'systeemKenmerk',
        rejectionReason: `Systeem gebruikt 2-over-1 "${kenmerken.tweeOverEenForcing}" (vereist "${sk.tweeOverEenForcing}")`,
      };
    }
    if (sk.sterkeEenKlaver !== undefined && kenmerken.sterkeEenKlaver !== sk.sterkeEenKlaver) {
      return {
        matched: false,
        failedCheck: 'systeemKenmerk',
        rejectionReason: `Systeem sterke 1♣ is ${String(kenmerken.sterkeEenKlaver)} (vereist ${String(sk.sterkeEenKlaver)})`,
      };
    }
    if (
      sk.actieveFamilie !== undefined &&
      !isFamilieActiefVoorSysteem(opties.systeem, sk.actieveFamilie, basisFam)
    ) {
      return {
        matched: false,
        failedCheck: 'systeemKenmerk',
        rejectionReason: `Vereiste conventiefamilie "${sk.actieveFamilie}" is niet actief`,
      };
    }
    if (
      sk.inactieveFamilie !== undefined &&
      isFamilieActiefVoorSysteem(opties.systeem, sk.inactieveFamilie, basisFam)
    ) {
      return {
        matched: false,
        failedCheck: 'systeemKenmerk',
        rejectionReason: `Uitgesloten conventiefamilie "${sk.inactieveFamilie}" is actief`,
      };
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
    if (!matchVorm) {
      return {
        matched: false,
        failedCheck: 'verdeling',
        rejectionReason: `Verdeling ${vorm} voldoet niet aan [${conditie.verdeling.join(', ')}]`,
      };
    }
  }

  // 4. Kleurlengte
  if (conditie.kleurLengte) {
    const lengtes = berekenKleurlengtes(h);
    for (const [kleurKey, bereik] of Object.entries(conditie.kleurLengte)) {
      if (!bereik) continue;
      const k = normalizeKleur(kleurKey);
      const len = k ? (lengtes[k] ?? 0) : 0;
      const symbool = k ? formatKleurSymbool(k) : kleurKey;
      if (bereik.min !== undefined && len < bereik.min) {
        return {
          matched: false,
          failedCheck: 'kleurLengte',
          rejectionReason: `${symbool}-lengte ${len} < vereist ${bereik.min}`,
        };
      }
      if (bereik.max !== undefined && len > bereik.max) {
        return {
          matched: false,
          failedCheck: 'kleurLengte',
          rejectionReason: `${symbool}-lengte ${len} > max ${bereik.max}`,
        };
      }
    }
  }

  // 4b. Sterkste lage kleur (langste minor; bij gelijke lengte hoogste HCP, bij gelijke kracht ♦ boven ♣)
  if (conditie.sterksteLageKleur) {
    const lengtes = berekenKleurlengtes(h);
    const lenC = lengtes[Kleur.Klaveren] ?? 0;
    const lenD = lengtes[Kleur.Ruiten] ?? 0;
    let primaireMinor: 'klaveren' | 'ruiten';
    if (lenC !== lenD) {
      primaireMinor = lenD > lenC ? 'ruiten' : 'klaveren';
    } else {
      const hcpC = berekenHcp(h.filter((c) => c.kleur === Kleur.Klaveren));
      const hcpD = berekenHcp(h.filter((c) => c.kleur === Kleur.Ruiten));
      primaireMinor = hcpC > hcpD ? 'klaveren' : 'ruiten';
    }
    if (primaireMinor !== conditie.sterksteLageKleur) {
      return {
        matched: false,
        failedCheck: 'sterksteLageKleur',
        rejectionReason: `Primaire lage kleur is ${primaireMinor === 'klaveren' ? '♣' : '♦'} (vereist ${conditie.sterksteLageKleur === 'klaveren' ? '♣' : '♦'})`,
      };
    }
  }

  // 5. Honour kwaliteit
  if (conditie.honourKwaliteit) {
    for (const [kleurKey, eisen] of Object.entries(conditie.honourKwaliteit)) {
      if (!eisen) continue;
      const k = normalizeKleur(kleurKey);
      if (!k) continue;
      const symbool = formatKleurSymbool(k);
      const kleurKaarten = h.filter((card) => card.kleur === k);
      if (eisen.minHonneurs !== undefined) {
        const honneurs = kleurKaarten.filter(
          (c) => c.rang === Rang.Aas || c.rang === Rang.Heer || c.rang === Rang.Vrouw || c.rang === Rang.Boer
        );
        if (honneurs.length < eisen.minHonneurs) {
          return {
            matched: false,
            failedCheck: 'honourKwaliteit',
            rejectionReason: `Honneurs in ${symbool} (${honneurs.length}) < vereist ${eisen.minHonneurs}`,
          };
        }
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
          if (!hasCard) {
            return {
              matched: false,
              failedCheck: 'honourKwaliteit',
              rejectionReason: `Vereist plaatje ${plaatje} ontbreekt in ${symbool}`,
            };
          }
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
      if (!targetKleur) {
        return {
          matched: false,
          failedCheck: 'stopperInKleur',
          rejectionReason: `Geen doelkleur bepaald voor stop (${kleurKey})`,
        };
      }
      const heeftStopper = heeftStopperInKleur(h, targetKleur);
      if (heeftStopper !== verwachtStopper) {
        return {
          matched: false,
          failedCheck: 'stopperInKleur',
          rejectionReason: verwachtStopper
            ? `Ontbrekende stop in ${formatKleurSymbool(targetKleur)}`
            : `Ongewenste stop in ${formatKleurSymbool(targetKleur)}`,
        };
      }
    }
  }

  // 6. Biedverloop patroon
  if (conditie.biedverloopPatroon) {
    const verloopStr = formatBiedverloop(context.biedverloop);
    const regex = new RegExp(conditie.biedverloopPatroon, 'i');
    if (!regex.test(verloopStr)) {
      return {
        matched: false,
        failedCheck: 'biedverloopPatroon',
        rejectionReason: `Biedverloop '${verloopStr || 'leeg'}' matcht niet met patroon '${conditie.biedverloopPatroon}'`,
      };
    }
  }

  // 6b. ContextFase / nietInFase
  if (conditie.contextFase && conditie.contextFase.length > 0) {
    const actueleFase = context.ronde ?? context.fase ?? leidFaseAfUitVerloop(context.biedverloop);
    if (!conditie.contextFase.includes(actueleFase)) {
      return {
        matched: false,
        failedCheck: 'contextFase',
        rejectionReason: `Biedfase '${actueleFase}' valt buiten [${conditie.contextFase.join(', ')}]`,
      };
    }
  }

  if (conditie.nietInFase && conditie.nietInFase.length > 0) {
    const explicieteFase = context.ronde ?? context.fase;
    if (explicieteFase && conditie.nietInFase.includes(explicieteFase)) {
      return {
        matched: false,
        failedCheck: 'nietInFase',
        rejectionReason: `Biedfase '${explicieteFase}' uitgesloten`,
      };
    }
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
    if (!matchKw) {
      return {
        matched: false,
        failedCheck: 'kwetsbaarheid',
        rejectionReason: `Kwetsbaarheid voldoet niet aan [${conditie.kwetsbaarheid.join(', ')}]`,
      };
    }
  }

  // 8. Positie (1e, 2e, 3e, 4e)
  if (conditie.positie && conditie.positie.length > 0) {
    const posIndex = context.biedverloop.length % 4;
    const posMap: Array<'1e' | '2e' | '3e' | '4e'> = ['1e', '2e', '3e', '4e'];
    const currentPos = posMap[posIndex] ?? '1e';
    if (!conditie.positie.includes(currentPos)) {
      return {
        matched: false,
        failedCheck: 'positie',
        rejectionReason: `Positie ${currentPos} valt buiten [${conditie.positie.join(', ')}]`,
      };
    }
  }

  // 9. Samengestelde operators: allOf, anyOf, not
  if (conditie.allOf && conditie.allOf.length > 0) {
    for (const sub of conditie.allOf) {
      const subRes = evalueerConditieMetReden(sub, context, h, beoord, opties);
      if (!subRes.matched) return subRes;
    }
  }

  if (conditie.anyOf && conditie.anyOf.length > 0) {
    const subFouten: string[] = [];
    let passedAny = false;
    for (const sub of conditie.anyOf) {
      const subRes = evalueerConditieMetReden(sub, context, h, beoord, opties);
      if (subRes.matched) {
        passedAny = true;
        break;
      }
      if (subRes.rejectionReason) subFouten.push(subRes.rejectionReason);
    }
    if (!passedAny) {
      return {
        matched: false,
        failedCheck: 'anyOf',
        rejectionReason:
          subFouten.length > 0
            ? `Geen deelvoorwaarde vervuld: ${subFouten.slice(0, 2).join('; ')}`
            : 'Geen deelvoorwaarde vervuld',
      };
    }
  }

  if (conditie.not) {
    if (evalueerConditieMetReden(conditie.not, context, h, beoord, opties).matched) {
      return {
        matched: false,
        failedCheck: 'not',
        rejectionReason: 'Uitgesloten door NOT-voorwaarde',
      };
    }
  }

  return { matched: true };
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
  return evalueerConditieMetReden(conditie, context, hand, beoordeling, opties).matched;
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

export function formatBiedverloop(biedverloop: (Bieding | string)[]): string {
  if (!biedverloop || biedverloop.length === 0) return '';
  return biedverloop
    .map((b) => {
      if (typeof b === 'string') return b.toUpperCase();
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
      ? override.condities.biedverloopPatroon !== undefined
        ? override.condities
        : {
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

const ACOL_2O1_EEN_RONDE_FORCING_IDS = new Set([
  '2o1-1s-2h-gf',
  '2o1-1s-2d-gf',
  '2o1-1s-2c-gf',
  '2o1-1h-2d-gf',
  '2o1-1h-2c-gf',
]);

/**
 * Voegt basisregels (inclusief delta-overrides) samen met `customRegels` / `customRules` zonder inputmutatie.
 */
export function voegSysteemRegelsSamen(
  systeem: BiedSysteem,
  basisRegels: BiedRegel[]
): { samengevoegdeBasis: BiedRegel[]; alleRegels: BiedRegel[]; customIds: Set<string> } {
  const overrides = systeem.ruleOverrides ?? {};
  const isAcolEenRondeForcing =
    systeem.familieKeuzes?.['twee-over-een-gf']?.kracht === '1-ronde-forcing';

  const samengevoegdeBasis = basisRegels.map((r) => {
    const metOptie =
      isAcolEenRondeForcing && ACOL_2O1_EEN_RONDE_FORCING_IDS.has(r.id)
        ? {
            ...r,
            forcingStatus: 'forcing-1-ronde' as const,
            condities: {
              ...r.condities,
              hcp: {
                ...(r.condities.hcp ?? {}),
                min: 10,
              },
            },
          }
        : r;
    return pasRegelOverrideToe(metOptie, overrides[r.id]);
  });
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

function pastRegelBijActueleBiedfase(
  regel: BiedRegel,
  actueleFase: 'opening' | 'eerste_antwoord' | 'herbieding' | 'volgbod' | 'competitief'
): boolean {
  if (actueleFase === 'opening') return regel.biedFase === 'opening';
  if (actueleFase === 'eerste_antwoord') {
    return regel.biedFase === 'antwoord' || regel.biedFase === 'slem';
  }
  if (actueleFase === 'herbieding') {
    return regel.biedFase === 'herbieding' || regel.biedFase === 'slem';
  }
  if (actueleFase === 'volgbod') return regel.biedFase === 'volgbod';
  return (
    regel.biedFase === 'competitief' ||
    regel.biedFase === 'volgbod' ||
    regel.biedFase === 'antwoord' ||
    regel.biedFase === 'herbieding'
  );
}

interface VoorbereideSysteemBundel {
  basisRegels: BiedRegel[];
  basisFamilies: BiedFamilie[];
  actieveRegels: BiedRegel[];
  customIds: Set<string>;
  systeemKenmerken: ReturnType<typeof bepaalSysteemKenmerken>;
}

const INGEBOUWD_BIEDBUNDEL_CACHE = new WeakMap<BiedSysteem, VoorbereideSysteemBundel>();

function krijgVoorbereideSysteemBundel(
  systeem: BiedSysteem,
  basisRegels: BiedRegel[],
  basisFamilies: BiedFamilie[]
): {
  actieveRegels: BiedRegel[];
  customIds: Set<string>;
  systeemKenmerken: ReturnType<typeof bepaalSysteemKenmerken>;
} {
  const isCachebaar = systeem.ingebouwd === true && systeem.isReadOnly === true;
  if (isCachebaar) {
    const gecacht = INGEBOUWD_BIEDBUNDEL_CACHE.get(systeem);
    if (
      gecacht &&
      gecacht.basisRegels === basisRegels &&
      gecacht.basisFamilies === basisFamilies
    ) {
      return gecacht;
    }
  }

  const { alleRegels, customIds } = voegSysteemRegelsSamen(systeem, basisRegels);
  const systeemKenmerken = bepaalSysteemKenmerken(systeem, basisFamilies, alleRegels);
  const disabledRuleIdsSet = new Set(systeem.disabledRuleIds ?? []);
  const familieActiefCache = new Map<string, boolean>();
  const smolenUit = systeem.actieveFamilies?.['svh-smolen'] === false;

  const actieveRegels: BiedRegel[] = [];
  for (const regel of alleRegels) {
    if (disabledRuleIdsSet.has(regel.id)) continue;
    if (!regel.standaardActief && !customIds.has(regel.id)) continue;

    let familieActief = familieActiefCache.get(regel.familieId);
    if (familieActief === undefined) {
      familieActief = isFamilieActiefVoorSysteem(systeem, regel.familieId, basisFamilies);
      familieActiefCache.set(regel.familieId, familieActief);
    }
    if (!familieActief) continue;
    if (smolenUit && regel.id.includes('smolen')) continue;

    actieveRegels.push(regel);
  }

  if (isCachebaar) {
    INGEBOUWD_BIEDBUNDEL_CACHE.set(systeem, {
      basisRegels,
      basisFamilies,
      actieveRegels,
      customIds,
      systeemKenmerken,
    });
  }

  return { actieveRegels, customIds, systeemKenmerken };
}

/**
 * Bepaalt de biedbeslissing op basis van het JSON-systeem, actieve families, disabled rules, ruleOverrides en custom regels.
 */
export function bepaalBiedingMetJSON(
  systeem: BiedSysteem,
  basisRegels: BiedRegel[],
  _basisFamilies: BiedFamilie[],
  context: BiedContext,
  hand: Hand,
  traceOpties?: {
    collectEvaluatedRules?: boolean;
    biedAgressiviteit?: RobotBiedAgressiviteit;
  }
): BiedBeslissingResultaat {
  const beoordeling = evaluerenHand(hand);

  const { actieveRegels, customIds, systeemKenmerken } = krijgVoorbereideSysteemBundel(
    systeem,
    basisRegels,
    _basisFamilies
  );
  const collectRules = Boolean(traceOpties?.collectEvaluatedRules);
  const actieveAgressiviteit = normaliseerRobotBiedAgressiviteit(
    traceOpties?.biedAgressiviteit ?? getActieveRobotBiedAgressiviteit()
  );
  const actueleFase = context.ronde ?? context.fase ?? leidFaseAfUitVerloop(context.biedverloop);

  const kandidaatRegels: Array<{ regel: BiedRegel; score: number }> = [];
  const gecontroleerdeRegels: GecontroleerdeJsonRegel[] = [];

  for (const regel of actieveRegels) {
    if (!controleerPerspectiefRollen(regel, context)) continue;

    const evalRes = evalueerConditieMetReden(regel.condities, context, hand, beoordeling, {
      systeem,
      regel,
      basisFamilies: _basisFamilies,
      systeemKenmerken,
      biedAgressiviteit: actieveAgressiviteit,
    });
    if (evalRes.matched) {
      kandidaatRegels.push({ regel, score: regel.prioriteit });
      if (collectRules) {
        gecontroleerdeRegels.push({
          regel,
          status: 'MATCHED',
          matched: true,
          score: regel.prioriteit,
        });
      }
    } else if (collectRules) {
      const isCustom = customIds.has(regel.id);
      const isZelfdeFase = pastRegelBijActueleBiedfase(regel, actueleFase);
      const nietContextOfPatroonMismatch =
        evalRes.failedCheck !== 'biedverloopPatroon' &&
        evalRes.failedCheck !== 'contextFase' &&
        evalRes.failedCheck !== 'nietInFase';

      if (isCustom || (isZelfdeFase && nietContextOfPatroonMismatch)) {
        gecontroleerdeRegels.push({
          regel,
          status: 'REJECTED',
          matched: false,
          score: regel.prioriteit,
          rejectionReason: evalRes.rejectionReason ?? 'Voorwaarden niet vervuld',
        });
      }
    }
  }

  kandidaatRegels.sort((a, b) => b.score - a.score);
  if (collectRules) {
    gecontroleerdeRegels.sort((a, b) => {
      if (a.matched !== b.matched) return a.matched ? -1 : 1;
      return b.score - a.score;
    });
  }

  // Sessie 397: Zar-schaal als tie-breaker uitsluitend op grensgevallen (doorbieden vs. passen)
  // voor `defensive` / `aggressive`, zonder harde conventies of het liftprincipe te overschrijven.
  if (actieveAgressiviteit !== 'normal') {
    const partnerSchatting = schatPartnerZarUitBiedverloop(context);
    if (partnerSchatting) {
      const beste = kandidaatRegels[0];
      const huidigeBod = beste?.regel.bod.toUpperCase() ?? 'PAS';
      const verloopStr = formatBiedverloop(context.biedverloop);

      if (actieveAgressiviteit === 'defensive' && beste && huidigeBod !== 'PAS') {
        const regel = beste.regel;
        const doelNiveau = bepaalZarDoelNiveauVoorGrensgeval(regel);
        if (doelNiveau && !isHardeConventieOfLiftprincipe(regel, context)) {
          const bijpassendePasRegel = actieveRegels.find((r) => {
            if (r.bod.toUpperCase() !== 'PAS') return false;
            if (!r.condities.biedverloopPatroon) return false;
            return new RegExp(r.condities.biedverloopPatroon, 'i').test(verloopStr);
          });
          const pasIsGeldigeOptie =
            Boolean(bijpassendePasRegel) || regel.forcingStatus === 'inviterend';

          if (pasIsGeldigeOptie) {
            const aangescherpt = evalueerConditieMetReden(
              regel.condities,
              context,
              hand,
              beoordeling,
              {
                systeem,
                regel,
                basisFamilies: _basisFamilies,
                systeemKenmerken,
                biedAgressiviteit: 'normal',
                explicieteDrempelAanpassing: { hcpMinDelta: 1, zarMinDelta: 2 },
              }
            );

            if (!aangescherpt.matched) {
              const zarBeslissing = evalueerZarGrensgevalTieBreaker(
                beoordeling.zarPunten,
                partnerSchatting,
                doelNiveau,
                'defensive'
              );
              if (zarBeslissing.beslissing === 'passen') {
                return {
                  bod: 'PAS',
                  ...(bijpassendePasRegel ? { gekozenRegel: bijpassendePasRegel } : {}),
                  kandidaatRegels: bijpassendePasRegel
                    ? [{ regel: bijpassendePasRegel, score: bijpassendePasRegel.prioriteit }]
                    : [],
                  ...(collectRules ? { gecontroleerdeRegels: gecontroleerdeRegels.slice(0, 35) } : {}),
                  reden: `Zar-grensgeval (defensive): eigen ${zarBeslissing.eigenZar} + partner ${zarBeslissing.partnerZar} = ${zarBeslissing.gecombineerdeZar} < ${zarBeslissing.vereisteZar} voor ${doelNiveau}-niveau; kiest PAS.`,
                };
              }
            }
          }
        }
      } else if (actieveAgressiviteit === 'aggressive' && huidigeBod === 'PAS') {
        const gepromoveerde: Array<{
          regel: BiedRegel;
          score: number;
          eigenZar: number;
          partnerZar: number;
          gecombineerdeZar: number;
          vereisteZar: number;
          doelNiveau: 4 | 5 | 6 | 7;
        }> = [];

        for (const regel of actieveRegels) {
          if (regel.bod.toUpperCase() === 'PAS') continue;
          if (!controleerPerspectiefRollen(regel, context)) continue;
          if (isHardeConventieOfLiftprincipe(regel, context)) continue;

          const doelNiveau = bepaalZarDoelNiveauVoorGrensgeval(regel);
          if (!doelNiveau) continue;

          const zarBeslissing = evalueerZarGrensgevalTieBreaker(
            beoordeling.zarPunten,
            partnerSchatting,
            doelNiveau,
            'aggressive'
          );
          if (zarBeslissing.beslissing !== 'doorbieden') continue;

          const verruimd = evalueerConditieMetReden(
            regel.condities,
            context,
            hand,
            beoordeling,
            {
              systeem,
              regel,
              basisFamilies: _basisFamilies,
              systeemKenmerken,
              biedAgressiviteit: 'normal',
              explicieteDrempelAanpassing: { hcpMinDelta: -1, zarMinDelta: -2 },
            }
          );
          if (verruimd.matched) {
            gepromoveerde.push({
              regel,
              score: regel.prioriteit,
              eigenZar: zarBeslissing.eigenZar,
              partnerZar: zarBeslissing.partnerZar,
              gecombineerdeZar: zarBeslissing.gecombineerdeZar,
              vereisteZar: zarBeslissing.vereisteZar,
              doelNiveau,
            });
          }
        }

        if (gepromoveerde.length > 0) {
          gepromoveerde.sort((a, b) => b.score - a.score);
          const gekozen = gepromoveerde[0];
          const regelNaam = resolveBiedTekst(gekozen.regel.naam);
          return {
            bod: gekozen.regel.bod,
            gekozenRegel: gekozen.regel,
            kandidaatRegels: [{ regel: gekozen.regel, score: gekozen.score }, ...kandidaatRegels],
            ...(collectRules ? { gecontroleerdeRegels: gecontroleerdeRegels.slice(0, 35) } : {}),
            reden: `Zar-grensgeval (aggressive): eigen ${gekozen.eigenZar} + partner ${gekozen.partnerZar} = ${gekozen.gecombineerdeZar} >= ${gekozen.vereisteZar} voor ${gekozen.doelNiveau}-niveau; kiest "${regelNaam}" (${gekozen.regel.bod}).`,
          };
        }
      }
    }
  }

  if (kandidaatRegels.length > 0) {
    const beste = kandidaatRegels[0];
    const regelNaam = resolveBiedTekst(beste.regel.naam);
    return {
      bod: beste.regel.bod,
      gekozenRegel: beste.regel,
      kandidaatRegels,
      ...(collectRules ? { gecontroleerdeRegels: gecontroleerdeRegels.slice(0, 35) } : {}),
      reden: `Regel "${regelNaam}" (${beste.regel.id}) gematcht met prioriteit ${beste.score}.`,
    };
  }

  return {
    bod: 'PAS',
    kandidaatRegels: [],
    ...(collectRules ? { gecontroleerdeRegels: gecontroleerdeRegels.slice(0, 35) } : {}),
    reden: 'Geen actieve biedregel van toepassing op deze hand en context; fallback naar PAS.',
  };
}
