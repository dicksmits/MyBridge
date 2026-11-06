/**
 * Menselijke speler implementatie voor MyBridge.
 *
 * Wacht asynchroon op externe input (bijvoorbeeld via UI events zoals klikken op een
 * biedkaart of speelkaart), valideert de actie en lost de actieve Promise in.
 */

import type { Bid, BiedContext } from '../../types/bidding';
import type { Kaart, Speler } from '../../types/cards';
import type { SpelerInterface, SpelerType } from './player';

interface PendingBod {
  resolve: (bod: Bid) => void;
  reject: (error: Error) => void;
  legaleBiedingen?: readonly Bid[];
}

interface PendingKaart {
  resolve: (kaart: Kaart) => void;
  reject: (error: Error) => void;
  legaleKaarten: readonly Kaart[];
}

function zijnBiedingenGelijk(a: Bid, b: Bid): boolean {
  if (a.type !== b.type) return false;
  if (a.niveau !== b.niveau) return false;
  if (a.kleur !== b.kleur) return false;
  return true;
}

function zijnKaartenGelijk(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && a.rang === b.rang;
}

export class MensSpeler implements SpelerInterface {
  readonly id: string;
  readonly naam: string;
  readonly type: SpelerType = 'mens';
  positie?: Speler;

  private pendingBod?: PendingBod;
  private pendingKaart?: PendingKaart;

  constructor(id: string, naam: string, positie?: Speler) {
    this.id = id;
    this.naam = naam;
    this.positie = positie;
  }

  /**
   * Geeft aan of de speler momenteel aan de beurt is om te bieden of een kaart te spelen.
   */
  get isAanDeBeurt(): boolean {
    return this.pendingBod !== undefined || this.pendingKaart !== undefined;
  }

  /**
   * Geeft de lijst van legale kaarten terug voor de actieve beurt (indien aan de beurt voor een kaart).
   */
  get actieveLegaleKaarten(): readonly Kaart[] | undefined {
    return this.pendingKaart?.legaleKaarten;
  }

  /**
   * Geeft de lijst van legale biedingen terug voor de actieve beurt (indien aan de beurt voor een bod).
   */
  get actieveLegaleBiedingen(): readonly Bid[] | undefined {
    return this.pendingBod?.legaleBiedingen;
  }

  /**
   * Vraagt om een bod (Law 17: Bidding Procedures).
   * Retourneert een Promise die pas resolveert zodra ontvangBod() wordt aangeroepen.
   */
  kiesBod(
    _biedHistorie: readonly Bid[],
    legaleBiedingen?: readonly Bid[],
    _context?: BiedContext
  ): Promise<Bid> {
    if (this.pendingBod || this.pendingKaart) {
      this.annuleerBeurt('Nieuwe beurt gestart voor afronding van vorige beurt');
    }

    return new Promise<Bid>((resolve, reject) => {
      this.pendingBod = {
        resolve,
        reject,
        legaleBiedingen,
      };
    });
  }

  /**
   * Wordt aangeroepen vanuit de UI wanneer de menselijke speler een bod selecteert.
   */
  ontvangBod(bod: Bid): void {
    if (!this.pendingBod) {
      throw new Error(`Speler ${this.naam} (${this.id}) is niet aan de beurt of er is geen bod gevraagd.`);
    }

    if (this.pendingBod.legaleBiedingen && this.pendingBod.legaleBiedingen.length > 0) {
      const isLegaal = this.pendingBod.legaleBiedingen.some((b) => zijnBiedingenGelijk(b, bod));
      if (!isLegaal) {
        throw new Error(
          `Illegaal bod: het gekozen bod (${bod.type}${bod.niveau ? ` ${bod.niveau}${bod.kleur}` : ''}) is niet toegestaan volgens de regels.`
        );
      }
    }

    const { resolve } = this.pendingBod;
    this.pendingBod = undefined;
    resolve(bod);
  }

  /**
   * Vraagt om een speelkaart (Law 44: Manner of Play).
   * Retourneert een Promise die resolveert zodra ontvangKaart() wordt aangeroepen.
   */
  kiesSpeelKaart(
    _huidigeSlag: readonly Kaart[],
    legaleKaarten: readonly Kaart[]
  ): Promise<Kaart> {
    if (this.pendingBod || this.pendingKaart) {
      this.annuleerBeurt('Nieuwe beurt gestart voor afronding van vorige beurt');
    }

    return new Promise<Kaart>((resolve, reject) => {
      this.pendingKaart = {
        resolve,
        reject,
        legaleKaarten,
      };
    });
  }

  /**
   * Wordt aangeroepen vanuit de UI wanneer de menselijke speler een kaart aanklikt.
   */
  ontvangKaart(kaart: Kaart): void {
    if (!this.pendingKaart) {
      throw new Error(`Speler ${this.naam} (${this.id}) is niet aan de beurt of er is geen kaart gevraagd.`);
    }

    const isLegaal = this.pendingKaart.legaleKaarten.some((k) => zijnKaartenGelijk(k, kaart));
    if (!isLegaal) {
      throw new Error(
        `Geen legale kaart: kaart ${kaart.kleur} ${kaart.rang} is niet legaal om te spelen (Law 44/45).`
      );
    }

    const { resolve } = this.pendingKaart;
    this.pendingKaart = undefined;
    resolve(kaart);
  }

  /**
   * Annuleert eventueel openstaande wachttijden voor invoer.
   */
  annuleerBeurt(reden: string = 'Beurt geannuleerd'): void {
    if (this.pendingBod) {
      const { reject } = this.pendingBod;
      this.pendingBod = undefined;
      reject(new Error(reden));
    }

    if (this.pendingKaart) {
      const { reject } = this.pendingKaart;
      this.pendingKaart = undefined;
      reject(new Error(reden));
    }
  }
}
