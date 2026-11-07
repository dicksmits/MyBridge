/**
 * Speler-interface definities voor MyBridge conform architectuurvisie.
 *
 * Ondersteunt uniforme asynchrone aansturing van zowel menselijke gebruikers (UI)
 * als geautomatiseerde spelers (robots).
 */

import type { Bid, BiedContext } from '../../types/bidding';
import type { Kaart, Speler } from '../../types/cards';
import type { SpeelContext } from '../ai/playPipeline';

export type SpelerType = 'mens' | 'robot';

/**
 * Uniforme interface voor een bridgespeler aan tafel (Law 17 & Law 44).
 */
export interface SpelerInterface {
  readonly id: string;
  readonly naam: string;
  readonly type: SpelerType;
  positie?: Speler;

  /**
   * Vraagt de speler om een bod te kiezen tijdens de veiling (Law 17).
   *
   * @param biedHistorie De biedingen die tot dusver zijn gedaan in de veiling.
   * @param legaleBiedingen Optionele lijst van reglementair toegestane biedingen.
   * @param context Optionele volledige BiedContext met volgorde en kwetsbaarheid.
   * @returns Een Promise of direct Bod.
   */
  kiesBod(
    biedHistorie: readonly Bid[],
    legaleBiedingen?: readonly Bid[],
    context?: BiedContext
  ): Promise<Bid> | Bid;

  /**
   * Vraagt de speler om een kaart te kiezen tijdens het afspelen (Law 44/45).
   *
   * @param huidigeSlag De kaarten die reeds in de huidige slag zijn gespeeld.
   * @param legaleKaarten De kaarten in de hand van de speler die reglementair gespeeld mogen worden (Law 44).
   * @param context Optionele SpeelContext voor de afspel-AI.
   * @returns Een Promise of directe Kaart.
   */
  kiesSpeelKaart(
    huidigeSlag: readonly Kaart[],
    legaleKaarten: readonly Kaart[],
    context?: Partial<SpeelContext>
  ): Promise<Kaart> | Kaart;
}
