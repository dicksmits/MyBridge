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

/**
 * Lijst van alle actieve modulaire conventies in MyBridge.
 *
 * Volgorde van evaluatie:
 * 1. Stayman 2♣ (vraagbod en opener herbiedingen na 1SA)
 * 2. Jacoby Transfers (2♦/2♥ vraagbiedingen en acceptaties na 1SA)
 * 3. Informatiedoublet (Takeout Double response tree voor responder)
 * 4. Muiderberg 2-openingen (5-kaart hoog + 4+ minor, 6-10 HCP)
 * 5. RKC Blackwood 4SA (Azen/Keycard vraagbod na bewezen fit)
 * 6. De Vierde Kleur (Mancheforcing wachtbod na 3 geboden kleuren)
 * 7. Landy 2♣ (Verdediging tegen 1SA met beide hoge kleuren)
 * 8. DONT (Disturb Opponents Notrump: 1- en 2-kleurenspellen tegen 1SA)
 * 9. Multi Landy (Compleet verdedigingsschema tegen 1SA met 2♣, 2♦, 2♥, 2♠ en 2SA)
 * 10. Lebensohl (2NT Wachtbod & zwakke/inviterende/mancheforcing takken na verstoorde 1SA)
 * 11. Zwakke Twee Stoorgedrag & Leaping Lebensohl (4♣/4♦ sprongbieden over vijandelijke zwakke 2-opening)
 * 12. NBB Herbieding van de Openaar (Officiële NBB Biedermeijer Groen 1 richtlijnen)
 * 13. NBB Herbieding van de Antwoordende Hand (Officiële NBB Biedermeijer Groen 2 richtlijnen)
 * 14. NBB Volgbiedingen en Antwoorden (Officiële NBB Biedermeijer Groen 3 richtlijnen)
 */
export const ALLE_MODULAIRE_CONVENTIES: readonly ModulaireConventie[] = [
  STAYMAN_CONVENTIE,
  JACOBY_CONVENTIE,
  INFORMATIEDOUBLET_CONVENTIE,
  MUIDERBERG_CONVENTIE,
  NBB_OPENER_HERBIEDING_CONVENTIE,
  NBB_RESPONDER_HERBIEDING_CONVENTIE,
  NBB_VOLGBOD_CONVENTIE,
  BLACKWOOD_CONVENTIE,
  VIERDE_KLEUR_CONVENTIE,
  LANDY_CONVENTIE,
  DONT_CONVENTIE,
  MULTI_LANDY_CONVENTIE,
  LEBENSOHL_CONVENTIE,
  WEAK_TWO_INTERFERENCE_CONVENTIE,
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
