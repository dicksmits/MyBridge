/**
 * Centrale speeltafel (GameTable) en Game Loop orchestrator voor MyBridge.
 *
 * Coördineert vier spelers (mens en/of robot) door een complete bridge-ronde:
 * 1. Initialisatie / Delen (Law 2 / Law 6)
 * 2. Biedfase (Law 17 - Law 22)
 * 3. Contract vaststellen (Law 22 & Law 40)
 * 4. Spelfase: 13 slagen incasseren en winnaars bepalen (Law 44 & Law 45)
 * 5. Scoretelling conform WBF Duplicate Bridge (Law 77)
 */

import {
  extractFinalContract,
  geefLegaleBiedingen,
  isContractCompleted,
} from '../bidding';
import {
  bepaalBiedContext,
  getActiefJsonSysteem,
} from '../biddingEngine';
import { bepaalSignalSystemUitConfig } from '../biddingSchema';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from '../systemCardHelpers';
import { calculateScore } from '../scoring';
import {
  BodType,
  Kleur as BiedKleur,
  type BiedCall,
  type Bid,
  type BodKleur,
  type BodNiveau,
  type FinalContract,
} from '../../types/bidding';
import {
  Kleur,
  Rang,
  type Deal,
  type Kaart,
  type Speler,
} from '../../types/cards';
import type { Vulnerability } from '../../types/dealer';
import type { ContractScore } from '../../types/scoring';
import type { CardPlayTrace } from '../../types/cardPlayTracing';
import type { SpelerInterface } from '../players/player';
import { RobotSpeler } from '../players/robotPlayer';

export type SpelFase = 'klaarzetten' | 'bieden' | 'contract' | 'spelen' | 'voltooid';

export interface SlagVoltooid {
  bieders: {
    north: Kaart | null;
    south: Kaart | null;
    east: Kaart | null;
    west: Kaart | null;
  };
  kaarten?: Array<{ speler: Speler; kaart: Kaart }>;
  uitkomer?: Speler;
  voorgespeeldeKleur: Kleur;
  troef?: Kleur;
  winnaar: Speler;
  winnendeKaart: Kaart;
  reden: 'hoogste_voorgespeelde_kleur' | 'hoogste_troef';
}

export interface GameTableEvents {
  onFaseWijziging?: (fase: SpelFase) => void;
  onBodGedaan?: (call: BiedCall) => void;
  onKaartGespeeld?: (speler: Speler, kaart: Kaart, trace?: CardPlayTrace) => void | Promise<unknown> | unknown;
  onSlagVoltooid?: (slag: SlagVoltooid) => void | Promise<unknown> | unknown;
  onVoorSlagStart?: (slagNummer: number, aanBeurt: Speler, huidigeHanden: Deal) => void | Promise<unknown> | unknown;
}

export interface GameTableOpties {
  spelers: Record<Speler, SpelerInterface>;
  dealer?: Speler;
  vulnerability?: Vulnerability;
  deal?: Deal;
  events?: GameTableEvents;
  systeemIdNZ?: string;
  systeemIdOW?: string;
}

export interface GameResultaat {
  contract: FinalContract | null;
  slagen: SlagVoltooid[];
  slagenNs: number;
  slagenEw: number;
  scoreResultaat: ContractScore | null;
  isIngegooid: boolean;
}

const VOLGENDE_SPELER: Readonly<Record<Speler, Speler>> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

const PARTNER_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const BODKLEUR_MAP: Readonly<Record<BiedKleur, BodKleur>> = {
  [BiedKleur.Klaveren]: 'clubs',
  [BiedKleur.Ruiten]: 'diamonds',
  [BiedKleur.Harten]: 'hearts',
  [BiedKleur.Schoppen]: 'spades',
  [BiedKleur.SansAtout]: 'notrump',
};

const TROEF_MAP: Readonly<Record<BodKleur, Kleur | undefined>> = {
  clubs: Kleur.Klaveren,
  diamonds: Kleur.Ruiten,
  hearts: Kleur.Harten,
  spades: Kleur.Schoppen,
  notrump: undefined,
};

function partnerVan(speler: Speler): Speler {
  return PARTNER_MAP[speler];
}

function volgendeSpeler(speler: Speler): Speler {
  return VOLGENDE_SPELER[speler];
}

function zijnKaartenGelijk(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && a.rang === b.rang;
}

const RANG_VOLGORDE: Readonly<Record<Rang, number>> = {
  [Rang.Aas]: 14,
  [Rang.Heer]: 13,
  [Rang.Vrouw]: 12,
  [Rang.Boer]: 11,
  [Rang.Tien]: 10,
  [Rang.Negen]: 9,
  [Rang.Acht]: 8,
  [Rang.Zeven]: 7,
  [Rang.Zes]: 6,
  [Rang.Vijf]: 5,
  [Rang.Vier]: 4,
  [Rang.Drie]: 3,
  [Rang.Twee]: 2,
};

function bepaalSlagWinnaarTafel(
  gespeeld: Array<{ speler: Speler; kaart: Kaart }>,
  troef?: Kleur
): { winnaar: Speler; winnendeKaart: Kaart; reden: 'hoogste_voorgespeelde_kleur' | 'hoogste_troef' } {
  if (gespeeld.length === 0) {
    throw new Error('Geen kaarten gespeeld in deze slag');
  }
  const voorgespeeldeKleur = gespeeld[0].kaart.kleur;

  // Law 44E (Tricks Containing Trumps): hoogste troef wint
  if (troef) {
    const troeven = gespeeld.filter((g) => g.kaart.kleur === troef);
    if (troeven.length > 0) {
      let hoogste = troeven[0];
      for (let i = 1; i < troeven.length; i++) {
        if (RANG_VOLGORDE[troeven[i].kaart.rang] > RANG_VOLGORDE[hoogste.kaart.rang]) {
          hoogste = troeven[i];
        }
      }
      return {
        winnaar: hoogste.speler,
        winnendeKaart: hoogste.kaart,
        reden: 'hoogste_troef',
      };
    }
  }

  // Law 44F (Tricks Not Containing Trumps): hoogste kaart van voorgespeelde kleur wint
  const voorgespeeld = gespeeld.filter((g) => g.kaart.kleur === voorgespeeldeKleur);
  let hoogste = voorgespeeld[0];
  for (let i = 1; i < voorgespeeld.length; i++) {
    if (RANG_VOLGORDE[voorgespeeld[i].kaart.rang] > RANG_VOLGORDE[hoogste.kaart.rang]) {
      hoogste = voorgespeeld[i];
    }
  }

  return {
    winnaar: hoogste.speler,
    winnendeKaart: hoogste.kaart,
    reden: 'hoogste_voorgespeelde_kleur',
  };
}

export class GameTable {
  readonly spelers: Record<Speler, SpelerInterface>;
  dealer: Speler;
  vulnerability: Vulnerability;
  deal?: Deal;

  huidigeFase: SpelFase = 'klaarzetten';
  huidigeAanBeurt: Speler;
  biedverloop: BiedCall[] = [];
  contract: FinalContract | null = null;
  leider?: Speler;
  dummy?: Speler;
  slagen: SlagVoltooid[] = [];
  slagenNs = 0;
  slagenEw = 0;
  isIngegooid = false;
  scoreResultaat: ContractScore | null = null;

  private pauzeResolver?: () => void;
  private isSpelfaseGestopt = false;
  private claimPauzePromise: Promise<void> | null = null;
  private claimPauzeResolver?: () => void;
  private claimPauzePartij: 'NS' | 'EW' | null = null;
  private geweigerdeClaimPartij: 'NS' | 'EW' | null = null;
  private events?: GameTableEvents;
  private systeemIdNZ?: string;
  private systeemIdOW?: string;

  constructor(opties: GameTableOpties) {
    this.spelers = opties.spelers;
    this.dealer = opties.dealer ?? 'north';
    this.vulnerability = opties.vulnerability ?? 'None';
    this.huidigeAanBeurt = this.dealer;
    this.events = opties.events;
    this.systeemIdNZ = opties.systeemIdNZ;
    this.systeemIdOW = opties.systeemIdOW;

    // Koppel posities aan spelers
    const posities: Speler[] = ['north', 'east', 'south', 'west'];
    for (const pos of posities) {
      if (this.spelers[pos]) {
        this.spelers[pos].positie = pos;
      }
    }

    if (opties.deal) {
      this.laadDeal(opties.deal);
    }
  }

  private setFase(fase: SpelFase): void {
    this.huidigeFase = fase;
    this.events?.onFaseWijziging?.(fase);
  }

  /**
   * Laadt en valideert een deal voor de speeltafel.
   */
  laadDeal(deal: Deal): void {
    const posities: Speler[] = ['north', 'east', 'south', 'west'];
    for (const pos of posities) {
      const hand = deal[pos];
      if (!hand || !Array.isArray(hand) || hand.length !== 13) {
        throw new Error(
          `Ongeldige deal: hand voor ${pos} heeft ${hand?.length ?? 0} kaarten, verwacht exact 13 conform Law 2.`
        );
      }
    }
    this.deal = deal;
  }

  /**
   * Start en doorloopt de biedfase totdat het contract vaststaat of iedereen gepast heeft.
   */
  async startBiedfase(initieelBiedverloop?: readonly BiedCall[]): Promise<void> {
    this.setFase('bieden');
    this.biedverloop = initieelBiedverloop ? [...initieelBiedverloop] : [];
    const volgorde: readonly Speler[] = ['north', 'east', 'south', 'west'];
    const dealerIdx = volgorde.indexOf(this.dealer);
    this.huidigeAanBeurt = volgorde[(dealerIdx + this.biedverloop.length) % 4];
    this.contract = null;
    this.isIngegooid = false;

    while (true) {
      // Controleer op ingegooid spel (4 opeenvolgende passen direct na het begin)
      if (
        this.biedverloop.length === 4 &&
        this.biedverloop.every((b) => b.callType === 'pass')
      ) {
        this.isIngegooid = true;
        this.setFase('voltooid');
        this.scoreResultaat = {
          contract: null as unknown as FinalContract,
          tricksMade: 0,
          isVulnerable: false,
          contractMade: false,
          tricksDifference: 0,
          score: 0,
          nsScore: 0,
          ewScore: 0,
          breakdown: {
            trickScore: 0,
            overtrickScore: 0,
            gameBonus: 0,
            partscoreBonus: 0,
            slamBonus: 0,
            insultBonus: 0,
            penaltyScore: 0,
          },
        };
        this.meldPauze();
        return;
      }

      // Controleer of de veiling voltooid is conform Law 22 (3 opeenvolgende passen na een bod)
      if (isContractCompleted(this.biedverloop)) {
        this.contract = extractFinalContract(this.biedverloop);
        this.leider = this.contract.declarer;
        this.dummy = partnerVan(this.leider);
        this.setFase('contract');
        this.meldPauze();
        return;
      }

      const speler = this.spelers[this.huidigeAanBeurt];

      // Construeer volledige biedcontext via de Bied-AI engine (WBF Law 17/18)
      const biedContext = bepaalBiedContext(this.biedverloop, {
        speler: this.huidigeAanBeurt,
        dealer: this.dealer,
        kwetsbaarheid: this.vulnerability,
        systeemIdNZ: this.systeemIdNZ,
        systeemIdOW: this.systeemIdOW,
      });

      const legaleBiedingen = geefLegaleBiedingen(biedContext);

      const gekozenBod: Bid = await speler.kiesBod(
        biedContext.biedverloop,
        legaleBiedingen,
        biedContext
      );

      // Verwerk bod naar BiedCall inclusief alert, uitleg (WBF Law 40) en trace
      let call: BiedCall;
      if (gekozenBod.type === BodType.Pas) {
        call = {
          callType: 'pass',
          bieder: this.huidigeAanBeurt,
          alert: gekozenBod.alert,
          uitleg: gekozenBod.uitleg,
          analyse: gekozenBod.analyse,
          trace: gekozenBod.trace,
        };
      } else if (gekozenBod.type === BodType.Double) {
        call = {
          callType: 'double',
          bieder: this.huidigeAanBeurt,
          alert: gekozenBod.alert,
          uitleg: gekozenBod.uitleg,
          analyse: gekozenBod.analyse,
          trace: gekozenBod.trace,
        };
      } else if (gekozenBod.type === BodType.Redouble) {
        call = {
          callType: 'redouble',
          bieder: this.huidigeAanBeurt,
          alert: gekozenBod.alert,
          uitleg: gekozenBod.uitleg,
          analyse: gekozenBod.analyse,
          trace: gekozenBod.trace,
        };
      } else {
        const bodKleur = BODKLEUR_MAP[gekozenBod.kleur as BiedKleur] ?? 'notrump';
        call = {
          callType: 'bid',
          bieder: this.huidigeAanBeurt,
          bod: {
            bieder: this.huidigeAanBeurt,
            niveau: gekozenBod.niveau as BodNiveau,
            kleur: bodKleur,
          },
          alert: gekozenBod.alert,
          uitleg: gekozenBod.uitleg,
          analyse: gekozenBod.analyse,
          trace: gekozenBod.trace,
        };
      }

      this.biedverloop.push(call);
      this.events?.onBodGedaan?.(call);
      this.huidigeAanBeurt = volgendeSpeler(this.huidigeAanBeurt);
    }
  }

  /**
   * Start en doorloopt de spelfase (13 slagen).
   */
  async speelSpelfase(initieleSpeelStatus?: {
    handen: Deal;
    huidigeSlag: Array<{ speler: Speler; kaart: Kaart }>;
    slagen: SlagVoltooid[];
    slagenNs: number;
    slagenEw: number;
    huidigeAanBeurt: Speler;
  }): Promise<void> {
    if (!this.deal) {
      throw new Error('Geen deal geladen aan de speeltafel.');
    }
    if (!this.contract || !this.leider) {
      throw new Error('Geen geldig contract om te spelen.');
    }

    this.setFase('spelen');
    this.slagen = initieleSpeelStatus ? [...initieleSpeelStatus.slagen] : [];
    this.slagenNs = initieleSpeelStatus ? initieleSpeelStatus.slagenNs : 0;
    this.slagenEw = initieleSpeelStatus ? initieleSpeelStatus.slagenEw : 0;
    this.isSpelfaseGestopt = false;
    this.claimPauzePromise = null;
    this.claimPauzeResolver = undefined;
    this.claimPauzePartij = null;
    this.geweigerdeClaimPartij = null;

    const troefKleur = TROEF_MAP[this.contract.suit];

    // Law 44A: De openingsuitkomst wordt gedaan door de speler links van de leider
    this.huidigeAanBeurt = initieleSpeelStatus
      ? initieleSpeelStatus.huidigeAanBeurt
      : volgendeSpeler(this.leider);

    // Maak kopieën van de handen voor bijhouden van gespeelde kaarten
    const bronHanden = initieleSpeelStatus ? initieleSpeelStatus.handen : this.deal;
    const handen: Record<Speler, Kaart[]> = {
      north: [...bronHanden.north],
      east: [...bronHanden.east],
      south: [...bronHanden.south],
      west: [...bronHanden.west],
    };

    const startSlagNummer = this.slagen.length + 1;

    // Sessie 350: Bereken lus-invariante bieding-, contract- en systeemkaartconfiguratie éénmalig
    // vóór de 52-kaarten-lus i.p.v. deze elke kaart opnieuw te reconstrueren.
    const omgezetteBiedingen: Bid[] = this.biedverloop.map((c) => {
      if (c.callType === 'pass') return { type: BodType.Pas, speler: c.bieder };
      if (c.callType === 'double') return { type: BodType.Double, speler: c.bieder };
      if (c.callType === 'redouble') return { type: BodType.Redouble, speler: c.bieder };
      const isSA = c.bod?.kleur === 'notrump';
      const kleur = isSA ? undefined : (c.bod?.kleur as Kleur);
      return {
        type: BodType.Bod,
        niveau: c.bod?.niveau,
        kleur,
        isSansAtout: isSA,
        speler: c.bieder,
      };
    });

    const suitSymboolMap: Readonly<Record<BodKleur, string>> = {
      spades: '♠',
      hearts: '♥',
      diamonds: '♦',
      clubs: '♣',
      notrump: 'SA',
    };
    const contractLabel = `${this.contract.level}${suitSymboolMap[this.contract.suit]}${
      this.contract.isRedouble ? ' XX' : this.contract.isDouble ? ' X' : ''
    }`;

    const maakPaarSysteemOpties = (speler: Speler) => {
      if (!this.systeemIdNZ && !this.systeemIdOW) {
        return undefined;
      }
      const sys = getActiefJsonSysteem(speler, {
        systeemIdNZ: this.systeemIdNZ,
        systeemIdOW: this.systeemIdOW,
      });
      const uitkomenEnSignaleren = bepaalStandaardUitkomenEnSignaleren(sys);
      const uitkomsten = bepaalStandaardUitkomsten(sys);
      return {
        uitkomenEnSignaleren,
        uitkomsten,
        signalSystem: bepaalSignalSystemUitConfig(
          uitkomenEnSignaleren,
          'STANDARD_HIGH_LOW',
          uitkomsten
        ),
      };
    };
    const paarSysteemOptiesNS = maakPaarSysteemOpties('north');
    const paarSysteemOptiesEW = maakPaarSysteemOpties('east');

    // 13 slagen conform Law 44B
    for (let slagNummer = startSlagNummer; slagNummer <= 13; slagNummer++) {
      if (this.isSpelfaseGestopt) {
        break;
      }

      const isHervatteSlag =
        slagNummer === startSlagNummer &&
        initieleSpeelStatus !== undefined &&
        initieleSpeelStatus.huidigeSlag.length > 0;

      if (!isHervatteSlag && this.events?.onVoorSlagStart) {
        await this.events.onVoorSlagStart(slagNummer, this.huidigeAanBeurt, {
          north: [...handen.north],
          east: [...handen.east],
          south: [...handen.south],
          west: [...handen.west],
        });
      }

      if (this.claimPauzePromise) {
        await this.claimPauzePromise;
      }

      if (this.isSpelfaseGestopt) {
        break;
      }

      const huidigeSlag: Array<{ speler: Speler; kaart: Kaart }> = isHervatteSlag
        ? [...initieleSpeelStatus.huidigeSlag]
        : [];

      for (let beurt = huidigeSlag.length; beurt < 4; beurt++) {
        if (this.isSpelfaseGestopt) {
          break;
        }
        const actieveSpeler = this.huidigeAanBeurt;
        const spelerInstantie = this.spelers[actieveSpeler];
        const spelerHand = handen[actieveSpeler];

        // Bereken reglementair legale kaarten (Law 44C: Requirement to follow suit)
        let legaleKaarten: Kaart[];
        if (beurt === 0) {
          // Law 44A: Uitkomst naar een slag mag elke kaart zijn
          legaleKaarten = [...spelerHand];
        } else {
          const voorgespeeld = huidigeSlag[0].kaart.kleur;
          const kanVolgen = spelerHand.some((k) => k.kleur === voorgespeeld);
          legaleKaarten = kanVolgen
            ? spelerHand.filter((k) => k.kleur === voorgespeeld)
            : [...spelerHand];
        }

        // Law 41D: Dummy's hand is exposed after the opening lead (slag > 1 of beurt > 0)
        const dummyPos = partnerVan(this.leider);
        const dummyHand = (slagNummer > 1 || beurt > 0) ? handen[dummyPos] : undefined;

        // Law 42/45: Dummy is geen zelfstandige speler; bij een AI-leider bestuurt de leider-robot
        // beide handen vanuit één centraal PlanVanAanpak (met vangnet voor MensSpeler en test-overrides).
        const leiderInstantie = this.spelers[this.leider];
        const delegeerDummyNaarLeider =
          actieveSpeler === dummyPos &&
          leiderInstantie instanceof RobotSpeler &&
          !leiderInstantie.heeftAangepasteKaartKiezer() &&
          spelerInstantie instanceof RobotSpeler &&
          !spelerInstantie.heeftAangepasteKaartKiezer();
        const beslissendeSpeler: SpelerInterface = delegeerDummyNaarLeider
          ? leiderInstantie
          : spelerInstantie;

        const actieveSpelerPartij: 'NS' | 'EW' =
          actieveSpeler === 'north' || actieveSpeler === 'south' ? 'NS' : 'EW';
        const paarSysteemOpties =
          actieveSpelerPartij === 'NS' ? paarSysteemOptiesNS : paarSysteemOptiesEW;
        const geweigerdeClaimUitspel =
          this.geweigerdeClaimPartij !== null &&
          this.geweigerdeClaimPartij === actieveSpelerPartij &&
          spelerHand.length <= 6
            ? {
                claimendePartij: this.geweigerdeClaimPartij,
                resterendeHanden: {
                  north: [...handen.north],
                  east: [...handen.east],
                  south: [...handen.south],
                  west: [...handen.west],
                },
              }
            : undefined;

        const gekozenKaart = await beslissendeSpeler.kiesSpeelKaart(
          huidigeSlag.map((s) => s.kaart),
          legaleKaarten,
          {
            troef: troefKleur,
            positie: actieveSpeler,
            ...(actieveSpeler === dummyPos ? { hand: [...spelerHand] } : {}),
            deal: this.deal,
            huidigeSlagSpelers: [...huidigeSlag],
            gespeeldeSlagen: this.slagen,
            dummy: dummyHand ? [...dummyHand] : undefined,
            dummyPositie: dummyPos,
            leiderPositie: this.leider,
            biedverloop: omgezetteBiedingen,
            contract: contractLabel,
            trickNumber: slagNummer,
            ...(geweigerdeClaimUitspel ? { geweigerdeClaimUitspel } : {}),
            ...(paarSysteemOpties ?? {}),
          }
        );

        if (this.isSpelfaseGestopt) {
          break;
        }

        const traceVanSpeler = (
          beslissendeSpeler as SpelerInterface & {
            getLaatsteSpeelTrace?: () => CardPlayTrace | undefined;
          }
        ).getLaatsteSpeelTrace?.();

        // Valideer dat kaart aanwezig en legaal is
        const indexInHand = spelerHand.findIndex((k) => zijnKaartenGelijk(k, gekozenKaart));
        if (indexInHand === -1) {
          throw new Error(
            `Speler ${actieveSpeler} probeert een kaart te spelen die niet in de hand zit (${gekozenKaart.kleur} ${gekozenKaart.rang}).`
          );
        }

        // Verwijder uit hand
        spelerHand.splice(indexInHand, 1);
        huidigeSlag.push({ speler: actieveSpeler, kaart: gekozenKaart });
        this.events?.onKaartGespeeld?.(actieveSpeler, gekozenKaart, traceVanSpeler);

        if (beurt < 3) {
          this.huidigeAanBeurt = volgendeSpeler(this.huidigeAanBeurt);
        }
      }

      if (this.isSpelfaseGestopt || huidigeSlag.length < 4) {
        break;
      }

      // Slag voltooid: bepaal de winnaar conform Law 44E/F
      const slagObj = {
        north: huidigeSlag.find((s) => s.speler === 'north')?.kaart ?? null,
        east: huidigeSlag.find((s) => s.speler === 'east')?.kaart ?? null,
        south: huidigeSlag.find((s) => s.speler === 'south')?.kaart ?? null,
        west: huidigeSlag.find((s) => s.speler === 'west')?.kaart ?? null,
      };

      const voorgespeeld = huidigeSlag[0].kaart.kleur;
      const winnaarResult = bepaalSlagWinnaarTafel(
        huidigeSlag,
        troefKleur
      );

      const slagVoltooid: SlagVoltooid = {
        bieders: slagObj,
        kaarten: [...huidigeSlag],
        uitkomer: huidigeSlag[0].speler,
        voorgespeeldeKleur: voorgespeeld,
        troef: troefKleur,
        winnaar: winnaarResult.winnaar,
        winnendeKaart: winnaarResult.winnendeKaart,
        reden: winnaarResult.reden,
      };

      this.slagen.push(slagVoltooid);
      if (this.events?.onSlagVoltooid) {
        await this.events.onSlagVoltooid(slagVoltooid);
      }

      if (winnaarResult.winnaar === 'north' || winnaarResult.winnaar === 'south') {
        this.slagenNs++;
      } else {
        this.slagenEw++;
      }

      // Law 44G: Winnaar van de slag leidt de volgende slag
      this.huidigeAanBeurt = winnaarResult.winnaar;
    }

    // Scoretelling conform Law 77
    const leiderIsNs = this.leider === 'north' || this.leider === 'south';
    const slagenVoorLeider = leiderIsNs ? this.slagenNs : this.slagenEw;

    this.scoreResultaat = calculateScore(
      this.contract,
      slagenVoorLeider,
      this.vulnerability
    );

    this.setFase('voltooid');
    this.meldPauze();
  }

  /**
   * Speelt een volledig spel van begin tot eind.
   */
  async speelVolledigSpel(): Promise<GameResultaat> {
    await this.startBiedfase();
    if (!this.isIngegooid) {
      await this.speelSpelfase();
    }
    return {
      contract: this.contract,
      slagen: this.slagen,
      slagenNs: this.slagenNs,
      slagenEw: this.slagenEw,
      scoreResultaat: this.scoreResultaat,
      isIngegooid: this.isIngegooid,
    };
  }

  /**
   * Start een asynchrone game loop die stapsgewijs wacht op menselijke input.
   */
  async speelStapVoorStap(): Promise<GameResultaat> {
    return this.speelVolledigSpel();
  }

  /**
   * Wacht totdat de speeltafel een faseovergang heeft voltooid of een pauzemoment bereikt.
   */
  async wachtOpVolgendePauze(): Promise<void> {
    if (this.huidigeFase === 'contract' || this.huidigeFase === 'voltooid') {
      return;
    }
    await new Promise<void>((resolve) => {
      this.pauzeResolver = resolve;
    });
  }

  private meldPauze(): void {
    if (this.pauzeResolver) {
      const resolver = this.pauzeResolver;
      this.pauzeResolver = undefined;
      resolver();
    }
  }

  /**
   * // Law 68D (Suspension of Play): Pauzeert de spelfase vóór de start van een slag
   * zodat een actief claimvoorstel aan de speeltafel kan worden beoordeeld.
   */
  pauzeerVoorClaim(claimendePartij?: 'NS' | 'EW'): void {
    this.claimPauzePartij =
      claimendePartij ??
      (this.huidigeAanBeurt === 'north' || this.huidigeAanBeurt === 'south'
        ? 'NS'
        : 'EW');
    if (!this.claimPauzePromise) {
      this.claimPauzePromise = new Promise<void>((resolve) => {
        this.claimPauzeResolver = resolve;
      });
    }
  }

  /**
   * // Law 68D / Law 70 (Contested Claim or Concession): Hervat het uitspelen van de resterende slagen nadat een claim is geweigerd.
   */
  hervatNaClaimWeigering(claimendePartij?: 'NS' | 'EW'): void {
    if (!this.isSpelfaseGestopt) {
      this.geweigerdeClaimPartij =
        claimendePartij ??
        this.claimPauzePartij ??
        (this.huidigeAanBeurt === 'north' || this.huidigeAanBeurt === 'south'
          ? 'NS'
          : 'EW');
    }
    this.claimPauzePartij = null;
    if (this.claimPauzeResolver) {
      const resolver = this.claimPauzeResolver;
      this.claimPauzeResolver = undefined;
      this.claimPauzePromise = null;
      resolver();
    }
  }

  /**
   * // Law 68A / Law 69: Beëindigt de spelfase onmiddellijk op het geaccepteerde aantal slagen.
   */
  stopSpelfaseVoorClaim(eindSlagenNs: number, eindSlagenEw: number): void {
    this.isSpelfaseGestopt = true;
    this.slagenNs = eindSlagenNs;
    this.slagenEw = eindSlagenEw;
    this.hervatNaClaimWeigering();
  }
}
