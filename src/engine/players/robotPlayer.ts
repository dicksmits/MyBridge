/**
 * Robot-speler implementatie voor MyBridge.
 *
 * Voert geautomatiseerd beslissingen uit voor bieden en spelen conform de regels (Law 17 & Law 44).
 * Ondersteunt de gelaagde AI-pipeline (Wettelijk filter -> Heuristieken -> Analytische hook via WASM DDS).
 */

import {
  BodType,
  type Bid,
  type BiedContext,
  type BiedSysteemDefinitie,
} from '../../types/bidding';
import type { Hand, Kaart, Kleur, Speler } from '../../types/cards';
import type { CardPlayTrace, SignalSystem } from '../../types/cardPlayTracing';
import {
  bepaalSignalSystemUitConfig,
  resolveBiedTekst,
  type SysteemUitkomstenConfig,
  type UitkomenEnSignalerenConfig,
} from '../biddingSchema';
import {
  bepaalBiedContext,
  bepaalBieding,
  getActiefBiedSysteem,
} from '../biddingEngine';
import { kiesBiedingMetTrace } from '../bridge/tracing';
import { genereerBiedAnalyse } from '../biddingAnalysis';
import {
  evalueerSpeelKaartMetTrace,
  type AnalytischeKiezer,
  type SpeelContext,
} from '../ai/playPipeline';
import {
  ddsAnalytischeKiezer,
  type DdsStrategieOpties,
} from '../ai/ddsStrategy';
import { getActiefRobotRekenBudgetProfiel } from '../ai/robotRekenBudget';
import {
  bepaalRobotActieVertragingMs,
  type RobotBiedAgressiviteit,
  type RobotSpeelPauze,
} from '../ai/robotGedrag';
import {
  genereerPlanVanAanpak,
  type PlanVanAanpak,
} from '../ai/planVanAanpak';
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
  hand?: Hand;
  biedSysteem?: BiedSysteemDefinitie;
  thinkingDelayMs?: number;
  /** Gebruik de actieve gebruikersinstelling `Speelpauze robots` voor zowel bieden als kaartspelen. */
  gebruikActieveSpeelPauze?: boolean;
  /** Optionele directe override voor de 3-staps robotpauze (`fast` | `normal` | `relaxed`). */
  speelPauze?: RobotSpeelPauze;
  /** Optionele directe override voor biedagressiviteit (`defensive` | `normal` | `aggressive`). */
  biedAgressiviteit?: RobotBiedAgressiviteit;
  /** Forceer pauze-evaluatie ook in Vitest (uitsluitend bedoeld voor unit-tests met eigen wachtFunctie). */
  negeerTestEnvPauzeBypass?: boolean;
  /** Injecteerbare wachtfunctie (standaard setTimeout) voor reproduceerbare tests (B10). */
  wachtFunctie?: (ms: number) => Promise<void>;
  kiesBod?: RobotBodKiezer;
  kiesKaart?: RobotKaartKiezer;
  analytischeKiezer?: AnalytischeKiezer;
  gebruikDds?: boolean;
  ddsOpties?: DdsStrategieOpties;
  troef?: Kleur;
  signalSystem?: SignalSystem;
  uitkomenEnSignaleren?: UitkomenEnSignalerenConfig;
  uitkomsten?: SysteemUitkomstenConfig;
  tegenspel?: SysteemUitkomstenConfig;
  onTraceGenerated?: (trace: CardPlayTrace) => void;
  /** Sla uitgebreide BiddingTrace-opbouw over wanneer de aanroeper geen biedtrace gebruikt (bijv. benchmark). */
  slaBiedTraceOver?: boolean;
  /** Sla per-kaart DDS-traceverrijking over wanneer de aanroeper geen ddsOptimalCards op de trace leest (bijv. benchmark). */
  slaDdsTraceVerrijkingOver?: boolean;
}

function zijnKaartenGelijk(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && a.rang === b.rang;
}

export class RobotSpeler implements SpelerInterface {
  readonly id: string;
  readonly naam: string;
  readonly type: SpelerType = 'robot';
  positie?: Speler;
  hand?: Hand;
  private opties?: RobotOpties;
  private planVanAanpak?: PlanVanAanpak;
  private laatstGeplandeSlagenAantal?: number;
  private laatsteSpeelTrace?: CardPlayTrace;

  constructor(id: string, naam: string, positie?: Speler, opties?: RobotOpties) {
    this.id = id;
    this.naam = naam;
    this.positie = positie;
    this.opties = opties;
    this.hand = opties?.hand;
  }

  setHand(hand: Hand): void {
    this.hand = hand;
  }

  setSignalSystem(signalSystem: SignalSystem): void {
    this.opties = {
      ...this.opties,
      signalSystem,
    };
  }

  setUitkomenEnSignaleren(uitkomenEnSignaleren: UitkomenEnSignalerenConfig): void {
    this.opties = {
      ...this.opties,
      uitkomenEnSignaleren,
    };
  }

  setUitkomsten(uitkomsten: SysteemUitkomstenConfig): void {
    this.opties = {
      ...this.opties,
      uitkomsten,
    };
  }

  getLaatsteSpeelTrace(): CardPlayTrace | undefined {
    return this.laatsteSpeelTrace;
  }

  getPlanVanAanpak(): PlanVanAanpak | undefined {
    return this.planVanAanpak;
  }

  setPlanVanAanpak(plan: PlanVanAanpak): void {
    this.planVanAanpak = plan;
  }

  /**
   * Geeft aan of deze robot een expliciete (test-)override voor kaartkeuze heeft.
   */
  heeftAangepasteKaartKiezer(): boolean {
    return Boolean(this.opties?.kiesKaart);
  }

  private async pasSpeelPauzeToe(reedsVerstrekenMs = 0): Promise<void> {
    const doelVertragingMs =
      this.opties?.thinkingDelayMs !== undefined
        ? Math.max(0, Math.round(this.opties.thinkingDelayMs))
        : this.opties?.gebruikActieveSpeelPauze || this.opties?.speelPauze !== undefined
          ? bepaalRobotActieVertragingMs({
              speelPauze: this.opties?.speelPauze,
              isTestEnv: this.opties?.negeerTestEnvPauzeBypass ? false : undefined,
            })
          : 0;

    const resterendMs = Math.max(0, Math.round(doelVertragingMs - reedsVerstrekenMs));
    if (resterendMs <= 0) {
      return;
    }

    if (this.opties?.wachtFunctie) {
      await this.opties.wachtFunctie(resterendMs);
    } else {
      await new Promise((r) => setTimeout(r, resterendMs));
    }
  }

  /**
   * Kiest geautomatiseerd een bod tijdens de veiling (Law 17: Bidding Procedures).
   * Evalueert de hand conform de 3-laags Bied-AI (biddingEngine).
   */
  async kiesBod(
    biedHistorie: readonly Bid[],
    legaleBiedingen?: readonly Bid[],
    context?: BiedContext
  ): Promise<Bid> {
    if (this.opties?.kiesBod) {
      return await this.opties.kiesBod(biedHistorie, legaleBiedingen);
    }

    await this.pasSpeelPauzeToe(0);

    // Gebruik de 3-laags biedmotor indien de hand van deze robot bekend is
    if (this.hand && this.hand.length > 0) {
      const actueleContext =
        context ??
        bepaalBiedContext([...biedHistorie], {
          speler: this.positie,
        });

      let bodMetUitleg: Bid;
      const biedOpties =
        this.opties?.biedAgressiviteit !== undefined
          ? { biedAgressiviteit: this.opties.biedAgressiviteit }
          : undefined;
      if (this.opties?.slaBiedTraceOver) {
        const { bod: aiBod, analyse } = bepaalBieding(
          this.hand,
          actueleContext,
          this.opties?.biedSysteem,
          biedOpties
        );
        bodMetUitleg = { ...aiBod, analyse: aiBod.analyse ?? analyse };
      } else {
        const { bid: aiBod, trace } = kiesBiedingMetTrace(
          this.hand,
          actueleContext,
          biedOpties,
          this.opties?.biedSysteem
        );

        bodMetUitleg = { ...aiBod, trace };
      }

      if (bodMetUitleg.alert && !bodMetUitleg.uitleg) {
        const systeem = this.opties?.biedSysteem ?? getActiefBiedSysteem();
        for (const fam of systeem.families) {
          if (fam.ingeschakeld) {
            for (const r of fam.regels) {
              if (
                r.bod.type === bodMetUitleg.type &&
                r.bod.niveau === bodMetUitleg.niveau &&
                r.bod.kleur === bodMetUitleg.kleur &&
                r.uitleg
              ) {
                bodMetUitleg.uitleg = resolveBiedTekst(r.uitleg);
                break;
              }
            }
          }
          if (bodMetUitleg.uitleg) break;
        }
      }

      if (!this.opties?.slaBiedTraceOver && !bodMetUitleg.analyse) {
        const spelerNlMap: Record<Speler, 'Noord' | 'Oost' | 'Zuid' | 'West'> = {
          north: 'Noord',
          east: 'Oost',
          south: 'Zuid',
          west: 'West',
        };
        const spelerNl = this.positie ? spelerNlMap[this.positie] : 'Noord';
        bodMetUitleg.analyse = genereerBiedAnalyse(
          bodMetUitleg,
          this.hand,
          actueleContext,
          spelerNl,
          this.opties?.biedSysteem
        );
      }

      // Verifieer legaliteit indien legaleBiedingen zijn meegeleverd
      if (legaleBiedingen && legaleBiedingen.length > 0) {
        const isLegaal = legaleBiedingen.some((lb) => {
          if (lb.type !== bodMetUitleg.type) return false;
          if (lb.type === BodType.Bod) {
            return lb.niveau === bodMetUitleg.niveau && lb.kleur === bodMetUitleg.kleur;
          }
          return true;
        });

        if (isLegaal) {
          return bodMetUitleg;
        }

        // Bod bleek niet legaal; val terug op Pas mét behoud van trace
        const pasBod = legaleBiedingen.find((b) => b.type === BodType.Pas);
        if (pasBod) {
          return { ...pasBod, trace: bodMetUitleg.trace };
        }
      } else {
        return bodMetUitleg;
      }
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
   * Kiest geautomatiseerd een legale kaart uit tijdens het spel via de gelaagde AI-pipeline (Law 44: Manner of Play).
   */
  async kiesSpeelKaart(
    huidigeSlag: readonly Kaart[],
    legaleKaarten: readonly Kaart[],
    context?: Partial<SpeelContext>
  ): Promise<Kaart> {
    if (!legaleKaarten || legaleKaarten.length === 0) {
      throw new Error('Geen legale kaarten beschikbaar om te spelen (Law 44 schending).');
    }

    // Directe override indien expliciet meegegeven via opties
    if (this.opties?.kiesKaart) {
      this.laatsteSpeelTrace = undefined;
      const gekozen = await this.opties.kiesKaart(huidigeSlag, legaleKaarten);
      const isLegaal = legaleKaarten.some((k) => zijnKaartenGelijk(k, gekozen));
      if (!isLegaal) {
        throw new Error(
          `Illegaal gekozen kaart van robotstrategie: ${gekozen.kleur} ${gekozen.rang} is niet legaal.`
        );
      }
      return gekozen;
    }

    const startTijdMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const effectieveDdsOpties: DdsStrategieOpties = {
      ...this.opties?.ddsOpties,
      ...context?.ddsOpties,
      rekenBudgetProfiel:
        context?.ddsOpties?.rekenBudgetProfiel ??
        this.opties?.ddsOpties?.rekenBudgetProfiel ??
        getActiefRobotRekenBudgetProfiel(),
    };

    const analytischeKiezer =
      this.opties?.analytischeKiezer ??
      (this.opties?.gebruikDds
        ? (ctx) => ddsAnalytischeKiezer(ctx, effectieveDdsOpties)
        : undefined);

    // Initialiseer of actualiseer Plan van Aanpak indien deze robot leider of dummy is en partnerhand beschikbaar is.
    // Wanneer de leider-robot namens dummy kiest (context.positie === context.dummyPositie),
    // blijven leiderHand en dummyHand strikt gescheiden en wordt één gedeeld plan op de leider-robot gecachet.
    const actievePositie = context?.positie ?? this.positie;
    const isLeiderInstantie =
      this.positie && context?.leiderPositie
        ? this.positie === context.leiderPositie
        : true;
    const isDummyInstantie = Boolean(
      this.positie &&
        context?.dummyPositie &&
        this.positie === context.dummyPositie
    );
    const speeltNamensDummy = Boolean(
      actievePositie &&
        context?.dummyPositie &&
        actievePositie === context.dummyPositie
    );
    const isGedelegeerdeDummyBeurt = speeltNamensDummy && !isDummyInstantie;

    const gespeeldeSlagenAantal =
      context?.gespeeldeSlagen?.length ??
      (context?.trickNumber !== undefined
        ? Math.max(0, context.trickNumber - 1)
        : 0);

    const isKaartAlGespeeld = (k: Kaart): boolean =>
      huidigeSlag.some((hs) => zijnKaartenGelijk(hs, k)) ||
      (context?.gespeeldeSlagen ?? []).some(
        (slag) =>
          slag.kaarten?.some((item) => zijnKaartenGelijk(item.kaart, k)) ||
          (slag.winnendeKaart
            ? zijnKaartenGelijk(slag.winnendeKaart, k)
            : false)
      );

    const eigenResterendeHand =
      this.hand && this.hand.length > 0
        ? this.hand.filter((k) => !isKaartAlGespeeld(k))
        : [];

    const actieveHand = isGedelegeerdeDummyBeurt
      ? (context?.hand ??
          context?.dummy ??
          (context?.dummyPositie && context?.deal?.[context.dummyPositie]
            ? context.deal[context.dummyPositie].filter((k) => !isKaartAlGespeeld(k))
            : legaleKaarten))
      : (context?.hand ?? eigenResterendeHand);

    if (
      (isLeiderInstantie || isDummyInstantie) &&
      !context?.planVanAanpak &&
      (!this.planVanAanpak ||
        this.laatstGeplandeSlagenAantal !== gespeeldeSlagenAantal)
    ) {
      const leiderPos = context?.leiderPositie ?? this.positie ?? 'south';
      const dummyPos = context?.dummyPositie ?? 'north';

      const planLeiderHand = speeltNamensDummy
        ? isLeiderInstantie && eigenResterendeHand.length > 0
          ? eigenResterendeHand
          : (context?.deal?.[leiderPos] ?? []).filter((k) => !isKaartAlGespeeld(k))
        : actieveHand.length > 0
          ? actieveHand
          : legaleKaarten;

      const planDummyHand = speeltNamensDummy
        ? actieveHand.length > 0
          ? actieveHand
          : (context?.dummy ?? legaleKaarten)
        : (context?.dummy ??
            (context?.deal?.[dummyPos]
              ? context.deal[dummyPos].filter((k) => !isKaartAlGespeeld(k))
              : []));

      if (planLeiderHand.length > 0 && planDummyHand.length > 0) {
        const troef = context?.troef ?? this.opties?.troef;
        const contractMatch = context?.contract?.match(/^([1-7])/);
        const contractNiveau = contractMatch ? Number(contractMatch[1]) : 4;
        this.planVanAanpak = await genereerPlanVanAanpak({
          contract: {
            niveau: contractNiveau,
            kleur: troef,
            isSansAtout: !troef,
            leider: leiderPos,
          },
          leiderHand: planLeiderHand,
          dummyHand: planDummyHand,
          dummyPositie: dummyPos,
          gespeeldeSlagen: context?.gespeeldeSlagen,
          gespeeldeKaarten: huidigeSlag,
        });
        this.laatstGeplandeSlagenAantal = gespeeldeSlagenAantal;
      }
    }

    const effectiveLeads =
      context?.uitkomenEnSignaleren ?? this.opties?.uitkomenEnSignaleren;
    const effectiveUitkomsten =
      context?.uitkomsten ??
      context?.tegenspel ??
      this.opties?.uitkomsten ??
      this.opties?.tegenspel ??
      this.opties?.biedSysteem?.uitkomsten ??
      this.opties?.biedSysteem?.tegenspel;
    const resolvedSignalSystem =
      context?.signalSystem ??
      (effectiveLeads || effectiveUitkomsten
        ? bepaalSignalSystemUitConfig(
            effectiveLeads,
            this.opties?.signalSystem ?? 'STANDARD_HIGH_LOW',
            effectiveUitkomsten
          )
        : this.opties?.signalSystem);

    // Gebruik de gelaagde AI-pipeline met inline CardPlayTrace (Wettelijk filter -> Heuristieken -> Analytische hook)
    const { kaart, trace } = await evalueerSpeelKaartMetTrace({
      huidigeSlag,
      huidigeSlagSpelers: context?.huidigeSlagSpelers,
      legaleKaarten,
      hand:
        context?.hand ??
        (isGedelegeerdeDummyBeurt
          ? actieveHand.length > 0
            ? actieveHand
            : legaleKaarten
          : context?.gespeeldeSlagen !== undefined && actieveHand.length > 0
            ? actieveHand
            : undefined),
      troef: context?.troef ?? this.opties?.troef,
      positie: actievePositie,
      deal: context?.deal,
      gespeeldeSlagen: context?.gespeeldeSlagen,
      dummy: context?.dummy,
      dummyPositie: context?.dummyPositie,
      leiderPositie: context?.leiderPositie,
      analytischeKiezer,
      ddsOpties: effectieveDdsOpties,
      tactischeOpties: context?.tactischeOpties ?? effectieveDdsOpties.tactischeOpties,
      biedverloop: context?.biedverloop,
      planVanAanpak: context?.planVanAanpak ?? this.planVanAanpak,
      signalSystem: resolvedSignalSystem,
      uitkomenEnSignaleren: effectiveLeads,
      uitkomsten: effectiveUitkomsten,
      contract: context?.contract,
      trickNumber:
        context?.trickNumber ??
        (context?.gespeeldeSlagen ? context.gespeeldeSlagen.length + 1 : 1),
      geweigerdeClaimUitspel: context?.geweigerdeClaimUitspel,
      ...(context?.slaDdsTraceVerrijkingOver ?? this.opties?.slaDdsTraceVerrijkingOver
        ? { slaDdsTraceVerrijkingOver: true }
        : {}),
    });

    this.laatsteSpeelTrace = trace;
    this.opties?.onTraceGenerated?.(trace);

    const verstrekenMs =
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTijdMs;
    await this.pasSpeelPauzeToe(verstrekenMs);

    return kaart;
  }
}
