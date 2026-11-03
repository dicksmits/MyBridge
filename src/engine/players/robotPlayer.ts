/**
 * Robot-speler implementatie voor MyBridge.
 *
 * Voert geautomatiseerd beslissingen uit voor bieden en spelen conform de regels (Law 17 & Law 44).
 * Ondersteunt optioneel een injecteerbare strategie of kiezer (bijvoorbeeld voor DDS of conventionele systemen).
 */

import { BodType } from '../../types/bidding';
import type { Bid } from '../../types/bidding';
import type { Kaart, Speler } from '../../types/cards';
import type { SpelerInterface, SpelerType } from './player';

export type RobotBodKiezer = (
  biedHistorie: readonly Bid[],
  legaleBiedingen?: readonly Bid[]
) => Promise<Bid> | Bid;

export type RobotKaartKiezer = (
  huidigeSlag: readonly Kaart[],
  legaleKaarten: readonly Kaart[]
) => Promise<Kaart> | Kaart;

export interface RobotOpties {
  kiesBod?: RobotBodKiezer;
  kiesKaart?: RobotKaartKiezer;
}

function zijnKaartenGelijk(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && a.rang === b.rang;
}

export class RobotSpeler implements SpelerInterface {
  readonly id: string;
  readonly naam: string;
  readonly type: SpelerType = 'robot';
  positie?: Speler;
  private opties?: RobotOpties;

  constructor(id: string, naam: string, positie?: Speler, opties?: RobotOpties) {
    this.id = id;
    this.naam = naam;
    this.positie = positie;
    this.opties = opties;
  }

  /**
   * Kiest geautomatiseerd een bod tijdens de veiling (Law 17: Bidding Procedures).
   * Geeft voorkeur aan een pasbod indien legaal, of kiest het eerste toegestane bod.
   */
  async kiesBod(
    biedHistorie: readonly Bid[],
    legaleBiedingen?: readonly Bid[]
  ): Promise<Bid> {
    if (this.opties?.kiesBod) {
      return await this.opties.kiesBod(biedHistorie, legaleBiedingen);
    }

    if (legaleBiedingen && legaleBiedingen.length > 0) {
      const pasBod = legaleBiedingen.find((b) => b.type === BodType.Pas);
      if (pasBod) {
        return pasBod;
      }
      return legaleBiedingen[0];
    }

    return { type: BodType.Pas };
  }

  /**
   * Kiest geautomatiseerd een legale kaart uit tijdens het spel (Law 44: Manner of Play).
   */
  async kiesSpeelKaart(
    huidigeSlag: readonly Kaart[],
    legaleKaarten: readonly Kaart[]
  ): Promise<Kaart> {
    if (!legaleKaarten || legaleKaarten.length === 0) {
      throw new Error('Geen legale kaarten beschikbaar om te spelen (Law 44 schending).');
    }

    if (this.opties?.kiesKaart) {
      const gekozen = await this.opties.kiesKaart(huidigeSlag, legaleKaarten);
      const isLegaal = legaleKaarten.some((k) => zijnKaartenGelijk(k, gekozen));
      if (!isLegaal) {
        throw new Error(
          `Illegaal gekozen kaart van robotstrategie: ${gekozen.kleur} ${gekozen.rang} is niet legaal.`
        );
      }
      return gekozen;
    }

    // Basisstrategie: kies de eerste legale kaart
    return legaleKaarten[0];
  }
}
