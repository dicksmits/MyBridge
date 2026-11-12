/**
 * Sessie 69: Centrale inventarisatie en export van alle modulaire biedconventies.
 *
 * Bevat het overzicht van alle actieve conventies met response trees.
 */

import { type Hand } from '../../types/cards';
import { type BiedContext, type Bieding, type ConventieFamilie } from '../../types/bidding';
import { type ModulaireConventie } from './conventionTypes';
import { STAYMAN_CONVENTIE } from './staymanConvention';
import { JACOBY_CONVENTIE } from './jacobyConvention';
import { INFORMATIEDOUBLET_CONVENTIE } from './informationalDouble';
import { MUIDERBERG_CONVENTIE } from './muiderbergConvention';
import { BLACKWOOD_CONVENTIE } from './blackwoodConvention';
import { VIERDE_KLEUR_CONVENTIE } from './fourthSuitConvention';
import { LANDY_CONVENTIE } from './landyConvention';
import { DONT_CONVENTIE } from './dontConvention';
import { MULTI_LANDY_CONVENTIE } from './multiLandyConvention';
import { LEBENSOHL_CONVENTIE } from './lebensohlConvention';
import { WEAK_TWO_INTERFERENCE_CONVENTIE } from './weakTwoInterference';
import { NBB_OPENER_HERBIEDING_CONVENTIE } from './nbbOpenerRebid';
import { NBB_RESPONDER_HERBIEDING_CONVENTIE } from './nbbResponderRebid';
import { NBB_VOLGBOD_CONVENTIE } from './nbbOvercallRules';

import { GERBER_CONVENTIE } from './gerberConvention';
import { QUANTITATIVE_NT_CONVENTIE } from './quantitativeNTConvention';
import { CUEBID_CONVENTIE } from './cuebidConvention';

export * from './conventionTypes';
export * from './staymanConvention';
export * from './jacobyConvention';
export * from './informationalDouble';
export * from './muiderbergConvention';
export * from './blackwoodConvention';
export * from './fourthSuitConvention';
export * from './landyConvention';
export * from './dontConvention';
export * from './multiLandyConvention';
export * from './lebensohlConvention';
export * from './weakTwoInterference';
export * from './nbbOpenerRebid';
export * from './nbbResponderRebid';
export * from './nbbOvercallRules';
export * from './gerberConvention';
export * from './quantitativeNTConvention';
export * from './cuebidConvention';

/**
 * Lijst van alle actieve modulaire conventies in MyBridge.
 *
 * Volgorde van evaluatie:
 * 1. Gerber 4♣ (Azenvragen op 1SA/2SA opening)
 * 2. Kwantitatieve 4SA (Uitnodiging tot 6SA)
 * 3. Stayman 2♣ (vraagbod en opener herbiedingen na 1SA)
 * 4. Jacoby Transfers (2♦/2♥ vraagbiedingen en acceptaties na 1SA)
 * 5. Informatiedoublet (Takeout Double response tree voor responder)
 * 6. Muiderberg 2-openingen (5-kaart hoog + 4+ minor, 6-10 HCP)
 * 7. Gemengde Controlebiedingen (Cuebids)
 * 8. RKC Blackwood 4SA & 5SA Heren Vragen
 * 9. De Vierde Kleur (Mancheforcing wachtbod na 3 geboden kleuren)
 * 10. Landy 2♣ (Verdediging tegen 1SA met beide hoge kleuren)
 * 11. DONT (Disturb Opponents Notrump: 1- en 2-kleurenspellen tegen 1SA)
 * 12. Multi Landy (Compleet verdedigingsschema tegen 1SA met 2♣, 2♦, 2♥, 2♠ en 2SA)
 * 13. Lebensohl (2NT Wachtbod & zwakke/inviterende/mancheforcing takken na verstoorde 1SA)
 * 14. Zwakke Twee Stoorgedrag & Leaping Lebensohl (4♣/4♦ sprongbieden over vijandelijke zwakke 2-opening)
 * 15. NBB Herbieding van de Openaar
 * 16. NBB Herbieding van de Antwoordende Hand
 * 17. NBB Volgbiedingen en Antwoorden
 */
export const ALLE_MODULAIRE_CONVENTIES: readonly ModulaireConventie[] = [
  GERBER_CONVENTIE,
  QUANTITATIVE_NT_CONVENTIE,
  STAYMAN_CONVENTIE,
  JACOBY_CONVENTIE,
  INFORMATIEDOUBLET_CONVENTIE,
  MUIDERBERG_CONVENTIE,
  BLACKWOOD_CONVENTIE,
  CUEBID_CONVENTIE,
  VIERDE_KLEUR_CONVENTIE,
  LANDY_CONVENTIE,
  DONT_CONVENTIE,
  MULTI_LANDY_CONVENTIE,
  LEBENSOHL_CONVENTIE,
  WEAK_TWO_INTERFERENCE_CONVENTIE,
  NBB_OPENER_HERBIEDING_CONVENTIE,
  NBB_RESPONDER_HERBIEDING_CONVENTIE,
  NBB_VOLGBOD_CONVENTIE,
];

/**
 * Evalueert modulaire conventies tegen de huidige biedcontext en hand.
 *
 * Controleert of de conventie van toepassing is (`appliesTo`) en retourneert het eerste
 * geldige conventiebod uit de response tree (`evaluate`).
 */
export function evalueerModulaireConventies(
  hand: Hand,
  context: BiedContext,
  actieveFamilies?: readonly ConventieFamilie[]
): Bieding | null {
  for (const conventie of ALLE_MODULAIRE_CONVENTIES) {
    // Indien actieveFamilies is meegegeven, controleer of de familie/categorie is ingeschakeld
    if (actieveFamilies) {
      const familieId =
        conventie.id === 'stayman' || conventie.id === 'jacoby_transfers'
          ? '1sa_antwoorden'
          : conventie.id;

      const familie = actieveFamilies.find(
        (f) => f.id === familieId || f.id === conventie.id
      );

      if (familie && familie.ingeschakeld === false) {
        continue;
      }
    }

    if (conventie.appliesTo(context)) {
      const bod = conventie.evaluate(hand, context);
      if (bod) {
        return bod;
      }
    }
  }

  return null;
}
