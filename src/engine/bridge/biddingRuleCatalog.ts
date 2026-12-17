/**
 * BiddingRuleCatalog — Centrale registratie van biedregels, waarderingsmethodes
 * en conventies binnen de MyBridge biedmotor conform TRACING ARCHITECTURE.
 */

import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../../data/bidding';
import { getActiefJsonSysteem } from '../biddingEngine';
import { resolveBiedTekst, type BiedSysteem } from '../biddingSchema';
import { voegSysteemRegelsSamen } from '../jsonBiddingEngine';
import { userBiddingSystemStore } from '../../storage/userBiddingSystemStore';
import type { OndersteundeTaal } from '../../i18n';
import { formatBod } from '../../i18n/bridgeFormat';

export type RuleStatus = 'implemented' | 'planned';

export type CatalogCategory =
  | 'NBB_LESSONS'
  | 'EVALUATION'
  | 'CONVENTIONS'
  | 'DEFENSIVE_CONVENTIONS'
  | 'PLANNED_CONVENTIONS'
  | 'CUSTOM_SYSTEM_RULES';

export interface BiddingRuleCatalogItem {
  id: string;
  name: string;
  category: CatalogCategory;
  categoryLabel: string;
  status: RuleStatus;
  description: string;
  source: string;
  ruleCode?: string;
  implementedSession?: number;
  familieId?: string;
  familieNaam?: string;
  isCustomRule?: boolean;
}

export interface ResolvedRuleAndFamilyInfo {
  ruleId: string;
  ruleName: string;
  description: string;
  familieId?: string;
  familieNaam?: string;
  isCustomRule: boolean;
  isCustomFamily: boolean;
}

export const BIDDING_RULE_CATALOG: readonly BiddingRuleCatalogItem[] = [
  // 1. NBB Biedermeijer Groen Lesbrieven
  {
    id: 'NBB_GROEN_1_OPENING',
    name: 'NBB Biedermeijer Groen 1 — Opening 1-in-kleur & 1SA',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Natuurlijke openingen op 1-niveau: 15-17 SA met evenwichtige hand, of 12+ HCP (of distributioneel vanaf 11 HCP met ≥ 28 Zar-punten) tot 19 HCP met 4/5-kaart in kleur.',
    source: 'NBB Biedermeijer Groen lesbrief 1',
    ruleCode: 'NBB_GROEN_1_OPENING',
    implementedSession: 89,
  },
  {
    id: 'NBB_GROEN_2_ANTWOORDEN',
    name: 'NBB Biedermeijer Groen 2 — Bijbods & Herbiedingen van de Antwoorder',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Reacties op openingen en herbiedingen van de opener: valse voorkeur met doubleton, inviterende limietbiedingen en mancheforcing keuzes.',
    source: 'NBB Biedermeijer Groen lesbrief 2',
    ruleCode: 'NBB_GROEN_2_ANTWOORDEN',
    implementedSession: 98,
  },
  {
    id: 'NBB_GROEN_3_VOLGBOD',
    name: 'NBB Biedermeijer Groen 3 — Volgbod in een Kleur',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Volgbiedingen op 1- en 2-niveau gebaseerd op een goede 5-kaart en speelslagenkracht (Regel van Twee en Drie).',
    source: 'NBB Biedermeijer Groen lesbrief 3',
    ruleCode: 'NBB_GROEN_3_VOLGBOD',
    implementedSession: 99,
  },
  {
    id: 'NBB_GROEN_3_SPRONGVOLG',
    name: 'NBB Biedermeijer Groen 3 — Sprongvolgbod',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Constructief/intermediate sprongvolgbod met een goede 6-kaart en openingskracht (12-15 punten).',
    source: 'NBB Biedermeijer Groen lesbrief 3',
    ruleCode: 'NBB_GROEN_3_SPRONGVOLG',
    implementedSession: 99,
  },
  {
    id: 'NBB_GROEN_4_INFODOUBLET',
    name: 'NBB Biedermeijer Groen 4 — Informatiedoublet',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Informatiedoublet met openingskracht (13+ HCP), kortheid in de geopende kleur en steun/tolerantie voor alle ongeboden kleuren.',
    source: 'NBB Biedermeijer Groen lesbrief 4',
    ruleCode: 'NBB_GROEN_4_INFODOUBLET',
    implementedSession: 100,
  },
  {
    id: 'NBB_GROEN_4_VOLG_NT',
    name: 'NBB Biedermeijer Groen 4 — 1SA-volgbod',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: '1SA-volgbod met 15-17 HCP, evenwichtige verdeling en een zekere stop/dekking in de geopende vijandelijke kleur.',
    source: 'NBB Biedermeijer Groen lesbrief 4',
    ruleCode: 'NBB_GROEN_4_VOLG_NT',
    implementedSession: 100,
  },
  {
    id: 'NBB_GROEN_5_SLEM_EVALUATIE',
    name: 'NBB Biedermeijer Groen 5 — Slem-evaluatie & Biedgrenzen',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Evaluatie voor klein slem (32+ HCP NT / speelslagen met fit) en groot slem (36+ HCP NT / extreme fit).',
    source: 'NBB Biedermeijer Groen lesbrief 5',
    ruleCode: 'NBB_GROEN_5_SLEM_EVALUATIE',
    implementedSession: 109,
  },
  {
    id: 'NBB_GROEN_5_BLACKWOOD',
    name: 'NBB Biedermeijer Groen 5 — Blackwood 4SA & 5SA Heren Vragen',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Azen vragen via 4SA (5♣=0/4, 5♦=1, 5♥=2, 5♠=3) en vervolg 5SA Heren vragen wanneer alle Azen aanwezig zijn.',
    source: 'NBB Biedermeijer Groen lesbrief 5',
    ruleCode: 'NBB_GROEN_5_BLACKWOOD',
    implementedSession: 109,
  },
  {
    id: 'NBB_GROEN_5_GERBER',
    name: 'NBB Biedermeijer Groen 5 — Gerber 4♣ op 1SA/2SA opening',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Azen vragen via 4♣ direct na 1SA/2SA opening (4♦=0/4, 4♥=1, 4♠=2, 4SA=3 Azen); vervolg 4SA is afzwaai.',
    source: 'NBB Biedermeijer Groen lesbrief 5',
    ruleCode: 'NBB_GROEN_5_GERBER',
    implementedSession: 109,
  },
  {
    id: 'NBB_GROEN_5_CONTROLEBIEDINGEN',
    name: 'NBB Biedermeijer Groen 5 — Gemengde Controlebiedingen (Cuebids)',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Eerste en tweede controle (Aas, Heer, Singleton, Renonce) bieden op 4-niveau na vaststellen van een troeffit bij sleminteresse: 15+ HCP (of distributioneel 13–14 HCP met ≥ 31 Zar-punten).',
    source: 'NBB Biedermeijer Groen lesbrief 5',
    ruleCode: 'NBB_GROEN_5_CONTROLEBIEDINGEN',
    implementedSession: 109,
  },
  {
    id: 'NBB_GROEN_5_KWANTITATIEF_4SA',
    name: 'NBB Biedermeijer Groen 5 — Kwantitatieve 4SA na 1SA/2SA',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Uitnodiging tot 6SA via 4SA na 1SA/2SA opening; opener accepteert met 17 HCP of 16 HCP met 5-kaart.',
    source: 'NBB Biedermeijer Groen lesbrief 5',
    ruleCode: 'NBB_GROEN_5_KWANTITATIEF_4SA',
    implementedSession: 109,
  },

  // NBB Biedermeijer Blauw Lesbrieven
  {
    id: 'NBB_BLAUW_1_REVERSE',
    name: 'NBB Biedermeijer Blauw 1 — Reverse Bieden Verdelings- en Krachtvereiste',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Reverse vereist 5+ kaart in de 1e kleur en 4+ in de 2e hogere kleur, plus 16-19 HCP voor openaar (1-over-1), 15+ HCP (2-over-1) of 12+ HCP voor antwoorder.',
    source: 'NBB Biedermeijer Blauw lesbrief 1',
    ruleCode: 'NBB_BLAUW_1_REVERSE',
    implementedSession: 110,
  },
  {
    id: 'NBB_BLAUW_1_OPENAAR_REVERSE',
    name: 'NBB Biedermeijer Blauw 1 — Openaar Reverse & Vervolg Antwoorder',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Openaar reverse is 1-ronde forcing (1-over-1) of mancheforcing (2-over-1). Antwoorder kiest tussen 3♦/2SA (6-7 HCP), limietbod 3♥ (8-9 HCP) en manche/4e kleur (10+ HCP).',
    source: 'NBB Biedermeijer Blauw lesbrief 1',
    ruleCode: 'NBB_BLAUW_1_OPENAAR_REVERSE',
    implementedSession: 110,
  },
  {
    id: 'NBB_BLAUW_1_ANTWOORDER_REVERSE',
    name: 'NBB Biedermeijer Blauw 1 — Antwoorder Reverse & Preventieregel',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Antwoorder reverse toont 12+ HCP en 5-4 tweekleurenspel (mancheforcing). Met < 12 HCP geldt de preventieregel: 4-kaart hoog direct op 1-niveau bieden.',
    source: 'NBB Biedermeijer Blauw lesbrief 1',
    ruleCode: 'NBB_BLAUW_1_ANTWOORDER_REVERSE',
    implementedSession: 110,
  },
  {
    id: 'NBB_BLAUW_5_BALANCEN',
    name: 'NBB Biedermeijer Blauw 5 — Balancen & de Strijd om de Deelscore',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Competitief balancen in de uitpaspositie (heropeningsdoublet, kleurvolgbod, 1SA 11–14 HCP en Unusual 2SA voor beide lage kleuren), terughoudendheid in sandwichpositie, misfit-vuistregel ("zij geen fit, wij ook geen fit") en het liftprincipe.',
    source: 'NBB Biedermeijer Blauw lesbrief 5',
    ruleCode: 'NBB_BLAUW_5_BALANCEN',
    implementedSession: 396,
  },
  {
    id: 'NBB_BLAUW_6_UITNEMEN',
    name: 'NBB Biedermeijer Blauw 6 — Uitnemen (Redbod & Unusual 4SA)',
    category: 'NBB_LESSONS',
    categoryLabel: 'NBB Lesbrieven',
    status: 'implemented',
    description: 'Verantwoord redbieden (4♠, 5♣/5♦ en Unusual 4SA voor beide lage kleuren) tegen een vijandelijke manche bij gunstige kwetsbaarheid, 9+ troeffit, introefpotentieel en beperkt tegenspel.',
    source: 'NBB Biedermeijer Blauw lesbrief 6',
    ruleCode: 'NBB_BLAUW_6_UITNEMEN',
    implementedSession: 396,
  },

  // 2. Waardering & Handevaluatie
  {
    id: 'EVAL_HCP',
    name: 'Milton Work HCP Evaluatie',
    category: 'EVALUATION',
    categoryLabel: 'Waarderingsmethodes',
    status: 'implemented',
    description: 'Klassieke honneurwaardering: Aas = 4, Heer = 3, Vrouw = 2, Boer = 1.',
    source: 'Standaard Bridge Evaluatie',
    ruleCode: 'EVAL_HCP',
  },
  {
    id: 'ZAR_POINTS_EVAL',
    name: 'ZAR-punten Waardering',
    category: 'EVALUATION',
    categoryLabel: 'Waarderingsmethodes',
    status: 'implemented',
    description: 'Zar Petkov formule: HCP + controls + (L1 + L2) + (L1 - L4). Weegt distributiekracht mee bij 1-openingen (12+ HCP, of distributioneel vanaf 11 HCP met ≥ 28 Zar-punten) en bij controlebiedingen na troef-fit (15+ HCP, of distributioneel 13–14 HCP met ≥ 31 Zar-punten).',
    source: 'Zar Points Bridge Valuation System',
    ruleCode: 'ZAR_POINTS_EVAL',
    implementedSession: 104,
  },
  {
    id: 'EVAL_RULE_2_3',
    name: 'Regel van Twee en Drie',
    category: 'EVALUATION',
    categoryLabel: 'Waarderingsmethodes',
    status: 'implemented',
    description: 'Speelslagenkracht minus toegestane verliezen afhankelijk van kwetsbaarheid (3 down niet-kwetsbaar, 2 down kwetsbaar).',
    source: 'NBB Biedermeijer Groen lesbrief 3',
    ruleCode: 'EVAL_RULE_2_3',
    implementedSession: 99,
  },
  {
    id: 'EVAL_STOPPERS',
    name: 'Kleurstopper & Dekking Detectie',
    category: 'EVALUATION',
    categoryLabel: 'Waarderingsmethodes',
    status: 'implemented',
    description: 'Evaluatie van slagenwinst en dekkingen in vijandige kleuren voor sans-atout contracten (A, Kx, Qxx, Jxxx).',
    source: 'NBB Biedermeijer & WBF Law 18',
    ruleCode: 'EVAL_STOPPERS',
    implementedSession: 100,
  },

  // 3. Verdedigende Conventies & Storingen
  {
    id: 'CONV_LEBENSOHL',
    name: 'Lebensohl na 1SA met Vijandelijk Volgbod',
    category: 'DEFENSIVE_CONVENTIONS',
    categoryLabel: 'Verdedigende Conventies',
    status: 'implemented',
    description: '2SA relaisbod om onderscheid te maken tussen zwakke, inviterende en mancheforcing handen met of zonder dekking in de vijandige kleur.',
    source: 'Lebensohl Conventie (Sessie 75)',
    ruleCode: 'CONV_LEBENSOHL',
    implementedSession: 75,
  },
  {
    id: 'CONV_WEAK_TWO_INTERFERENCE',
    name: 'Tegenacties na Zwakke Twee Opening',
    category: 'DEFENSIVE_CONVENTIONS',
    categoryLabel: 'Verdedigende Conventies',
    status: 'implemented',
    description: 'Verdediging tegen preëmptieve openingen op 2-niveau: informatiedoublet, 2SA (16-18 met stop) en sprongcuebids.',
    source: 'Verdediging Zwakke Twee (Sessie 79)',
    ruleCode: 'CONV_WEAK_TWO_INTERFERENCE',
    implementedSession: 79,
  },
  {
    id: 'CONV_LANDY_DONT',
    name: 'Landy en D.O.N.T. tegen 1SA',
    category: 'DEFENSIVE_CONVENTIONS',
    categoryLabel: 'Verdedigende Conventies',
    status: 'implemented',
    description: 'Interventies tegen vijandelijke 1SA: 2♣ toont beide hoge kleuren (Landy) of D.O.N.T. signalering van tweekleurenhanden.',
    source: 'Landy & D.O.N.T. Conventies (Sessie 76)',
    ruleCode: 'CONV_LANDY_DONT',
    implementedSession: 76,
  },
  {
    id: 'CONV_MULTI_LANDY',
    name: 'Multi-Landy tegen 1SA',
    category: 'DEFENSIVE_CONVENTIONS',
    categoryLabel: 'Verdedigende Conventies',
    status: 'implemented',
    description: 'Geavanceerde 1SA-verstoring: 2♣ = beide hoge kleuren, 2♦ = 1 lange hoge kleur, 2♥/♠ = 5-kaart hoog met een 4-kaart lage kleur.',
    source: 'Multi-Landy Conventie (Sessie 77)',
    ruleCode: 'CONV_MULTI_LANDY',
    implementedSession: 77,
  },

  // 4. Standaard Biedconventies
  {
    id: 'CONV_STAYMAN',
    name: 'Stayman Conventie',
    category: 'CONVENTIONS',
    categoryLabel: 'Standaard Conventies',
    status: 'implemented',
    description: '2♣ bijbod na 1SA opening: vraagt naar een 4-kaart hoog (♥ of ♠) bij de openaar.',
    source: 'NBB Biedermeijer Stayman',
    ruleCode: 'CONV_STAYMAN',
  },
  {
    id: 'CONV_JACOBY_TRANSFERS',
    name: 'Jacoby Transfers na 1SA',
    category: 'CONVENTIONS',
    categoryLabel: 'Standaard Conventies',
    status: 'implemented',
    description: '2♦ toont 5+ harten, 2♥ toont 5+ schoppen; verplaatst het afspel naar de 1SA-opener.',
    source: 'NBB Biedermeijer Jacoby',
    ruleCode: 'CONV_JACOBY_TRANSFERS',
  },
  {
    id: 'CONV_FOURTH_SUIT',
    name: 'Vierde Kleur Forcing',
    category: 'CONVENTIONS',
    categoryLabel: 'Standaard Conventies',
    status: 'implemented',
    description: 'Bieden van de vierde ongeboden kleur als forcing bod wanneer de antwoorder nog geen sluitend contract kan bepalen.',
    source: 'NBB Biedermeijer Groen lesbrief 2',
    ruleCode: 'CONV_FOURTH_SUIT',
    implementedSession: 98,
  },
  {
    id: 'CONV_MUIDERBERG',
    name: 'Muiderberg Twee-opening',
    category: 'CONVENTIONS',
    categoryLabel: 'Standaard Conventies',
    status: 'implemented',
    description: '2♥ of 2♠ opening met 6-10 HCP, een 5-kaart in de geboden hoge kleur en een onbekende 4+-kaart in een lage kleur.',
    source: 'Nederlandse Muiderberg Conventie',
    ruleCode: 'CONV_MUIDERBERG',
  },
  {
    id: 'CONV_BLACKWOOD',
    name: 'Blackwood 4SA',
    category: 'CONVENTIONS',
    categoryLabel: 'Standaard Conventies',
    status: 'implemented',
    description: '4SA vraagt om het aantal azen bij partner: 5♣ = 0 of 4, 5♦ = 1, 5♥ = 2, 5♠ = 3.',
    source: 'Blackwood Slam Conventie',
    ruleCode: 'CONV_BLACKWOOD',
  },

  // 5. Geplande / Toekomstige Conventies (Wensenlijst)
  {
    id: 'CONV_RKCB_1430',
    name: 'Roman Keycard Blackwood (RKCB 1430 / 0314)',
    category: 'PLANNED_CONVENTIONS',
    categoryLabel: 'Geplande Conventies',
    status: 'planned',
    description: 'Sleemonderzoek met 5 sleutelkaarten (4 azen + troef Heer) en optionele troef Vrouw-vraag.',
    source: 'RKCB Standaard Conventie',
    ruleCode: 'CONV_RKCB_1430',
  },
  {
    id: 'CONV_SPLINTERS',
    name: 'Splinter Biedingen (Kortheid met Manchefit)',
    category: 'PLANNED_CONVENTIONS',
    categoryLabel: 'Geplande Conventies',
    status: 'planned',
    description: 'Onnodige dubbele sprong toont minstens 4-kaart steun en een singleton of renonce in de geboden kleur.',
    source: 'Splinter Bidding System',
    ruleCode: 'CONV_SPLINTERS',
  },
  {
    id: 'CONV_CHECKBACK_STAYMAN',
    name: 'Checkback Stayman (Twee-weg Checkback)',
    category: 'PLANNED_CONVENTIONS',
    categoryLabel: 'Geplande Conventies',
    status: 'planned',
    description: 'Conventie na 1x - 1y - 1SA herbieding om 3-kaart steun of een 5-kaart in de geantwoorde kleur op te sporen.',
    source: 'Two-Way Checkback Stayman',
    ruleCode: 'CONV_CHECKBACK_STAYMAN',
  },
  {
    id: 'CONV_INVERTED_MINORS',
    name: 'Inverted Minors (Omgekeerde Lagekleurverhogingen)',
    category: 'PLANNED_CONVENTIONS',
    categoryLabel: 'Geplande Conventies',
    status: 'planned',
    description: '1♣-2♣ of 1♦-2♦ is manche-inviterend (10+ HCP), terwijl 1♣-3♣ of 1♦-3♦ preëmptief en zwak is.',
    source: 'Inverted Minors Convention',
    ruleCode: 'CONV_INVERTED_MINORS',
  },
  {
    id: 'CONV_SUPPORT_DOUBLE',
    name: 'Support Double & Support Redouble',
    category: 'PLANNED_CONVENTIONS',
    categoryLabel: 'Geplande Conventies',
    status: 'planned',
    description: 'Doublet door opener na vijandelijke tussenkomst toont exact een 3-kaart fit in de kleur van de antwoorder.',
    source: 'Support Double System',
    ruleCode: 'CONV_SUPPORT_DOUBLE',
  },
  {
    id: 'CONV_MICHAELS_CUEBID',
    name: 'Michaels Cuebid',
    category: 'PLANNED_CONVENTIONS',
    categoryLabel: 'Geplande Conventies',
    status: 'planned',
    description: 'Direct cuebod van de geopende kleur toont een sterke of zwakke tweekleurenverdeling (bijv. 5-5 in de hoge kleuren na 1♣/1♦).',
    source: 'Michaels Cuebid Convention',
    ruleCode: 'CONV_MICHAELS_CUEBID',
  },
  {
    id: 'CONV_UNUSUAL_2NT',
    name: 'Unusual 2SA',
    category: 'PLANNED_CONVENTIONS',
    categoryLabel: 'Geplande Conventies',
    status: 'planned',
    description: 'Direct 2SA sprongbod na een openingsbod toont een 5-5 tweekleurenhand in de twee laagste ongeboden kleuren.',
    source: 'Unusual 2NT Convention',
    ruleCode: 'CONV_UNUSUAL_2NT',
  },
  {
    id: 'CONV_BERGEN_RAISES',
    name: 'Bergen Raises',
    category: 'PLANNED_CONVENTIONS',
    categoryLabel: 'Geplande Conventies',
    status: 'planned',
    description: 'Kunstmatige 3♣ en 3♦ antwoorden na 1♥ of 1♠ om constructieve 4-kaart fits (7-9 of 10-12 punten) te differentiëren.',
    source: 'Marty Bergen Raise System',
    ruleCode: 'CONV_BERGEN_RAISES',
  },
  {
    id: 'CONV_WALSH_RESPONSES',
    name: 'Walsh Responsstijl',
    category: 'PLANNED_CONVENTIONS',
    categoryLabel: 'Geplande Conventies',
    status: 'planned',
    description: 'Slaat een 4+ ruitenkleur over om direct een 4-kaart hoog te bieden na een 1♣-opening bij minder dan manchekracht.',
    source: 'Walsh Bidding Style',
    ruleCode: 'CONV_WALSH_RESPONSES',
  },
  {
    id: 'forcing-vangnet-troefsteun',
    name: 'Forcing-vangnet: Troefsteun op partners kleur',
    category: 'CONVENTIONS',
    categoryLabel: 'Forcing-vangnet',
    status: 'implemented',
    description: 'Verplichte vervolgbieding na een forcing bod van partner: steunt partners kleur met 3+ kaart troefsteun op het laagst beschikbare niveau of naar de manche.',
    source: 'MyBridge Bied-engine Forcing-vangnet (Sessie 223)',
    ruleCode: 'forcing-vangnet-troefsteun',
    implementedSession: 223,
    familieId: 'forcing-vangnet',
    familieNaam: 'Forcing-vangnet',
  },
  {
    id: 'forcing-vangnet-sa',
    name: 'Forcing-vangnet: Sans Atout met dekking',
    category: 'CONVENTIONS',
    categoryLabel: 'Forcing-vangnet',
    status: 'implemented',
    description: 'Verplichte vervolgbieding na een forcing bod van partner: biedt SA (1SA / 2SA / 3SA) met een gebalanceerde hand en dekking in de ongeboden kleuren.',
    source: 'MyBridge Bied-engine Forcing-vangnet (Sessie 223)',
    ruleCode: 'forcing-vangnet-sa',
    implementedSession: 223,
    familieId: 'forcing-vangnet',
    familieNaam: 'Forcing-vangnet',
  },
  {
    id: 'forcing-vangnet-herhaling',
    name: 'Forcing-vangnet: Herhaling eigen 5+ kaart of natuurlijk wachtbod',
    category: 'CONVENTIONS',
    categoryLabel: 'Forcing-vangnet',
    status: 'implemented',
    description: 'Verplichte vervolgbieding na een forcing bod van partner: herhaalt de eigen 5+ kaart kleur of biedt het goedkoopste natuurlijke wachtbod.',
    source: 'MyBridge Bied-engine Forcing-vangnet (Sessie 223)',
    ruleCode: 'forcing-vangnet-herhaling',
    implementedSession: 223,
    familieId: 'forcing-vangnet',
    familieNaam: 'Forcing-vangnet',
  },
  {
    id: 'forcing-vangnet-preference',
    name: 'Forcing-vangnet: Preference naar partners eerste kleur',
    category: 'CONVENTIONS',
    categoryLabel: 'Forcing-vangnet',
    status: 'implemented',
    description: 'Verplichte vervolgbieding na een forcing bod van partner: geeft preference naar partners eerste kleur op het laagst beschikbare niveau.',
    source: 'MyBridge Bied-engine Forcing-vangnet (Sessie 223)',
    ruleCode: 'forcing-vangnet-preference',
    implementedSession: 223,
    familieId: 'forcing-vangnet',
    familieNaam: 'Forcing-vangnet',
  },
];

interface BiddingRuleLocaleFields {
  name: string;
  categoryLabel: string;
  description: string;
  source: string;
}

const BIDDING_CATEGORY_LABELS: Readonly<
  Record<'en' | 'fr', Readonly<Record<CatalogCategory, string>>>
> = {
  en: {
    NBB_LESSONS: 'NBB Lessons',
    EVALUATION: 'Evaluation Methods',
    CONVENTIONS: 'Standard Conventions',
    DEFENSIVE_CONVENTIONS: 'Defensive Conventions',
    PLANNED_CONVENTIONS: 'Planned Conventions',
    CUSTOM_SYSTEM_RULES: 'Custom System Rules',
  },
  fr: {
    NBB_LESSONS: 'Leçons NBB',
    EVALUATION: "Méthodes d'évaluation",
    CONVENTIONS: 'Conventions standard',
    DEFENSIVE_CONVENTIONS: 'Conventions défensives',
    PLANNED_CONVENTIONS: 'Conventions prévues',
    CUSTOM_SYSTEM_RULES: 'Règles de système personnalisées',
  },
};

const BIDDING_RULE_TRANSLATIONS: Readonly<
  Record<'en' | 'fr', Readonly<Record<string, BiddingRuleLocaleFields>>>
> = {
  en: {
    NBB_GROEN_1_OPENING: {
      name: 'NBB Biedermeijer Green 1 — 1-of-a-Suit & 1NT Openings',
      categoryLabel: 'NBB Lessons',
      description: 'Natural 1-level openings: 15-17 NT with a balanced hand, or 12+ HCP (or distributional from 11 HCP with ≥ 28 Zar points) up to 19 HCP with a 4/5-card suit.',
      source: 'NBB Biedermeijer Green Lesson 1',
    },
    NBB_GROEN_2_ANTWOORDEN: {
      name: 'NBB Biedermeijer Green 2 — Responses & Responder Rebids',
      categoryLabel: 'NBB Lessons',
      description: 'Responses to openings and opener rebids: false preference with a doubleton, invitational limit bids, and game-forcing choices.',
      source: 'NBB Biedermeijer Green Lesson 2',
    },
    NBB_GROEN_3_VOLGBOD: {
      name: 'NBB Biedermeijer Green 3 — Suit Overcall',
      categoryLabel: 'NBB Lessons',
      description: '1- and 2-level overcalls based on a good 5-card suit and playing-trick strength (Rule of Two and Three).',
      source: 'NBB Biedermeijer Green Lesson 3',
    },
    NBB_GROEN_3_SPRONGVOLG: {
      name: 'NBB Biedermeijer Green 3 — Jump Overcall',
      categoryLabel: 'NBB Lessons',
      description: 'Constructive/intermediate jump overcall with a good 6-card suit and opening values (12-15 points).',
      source: 'NBB Biedermeijer Green Lesson 3',
    },
    NBB_GROEN_4_INFODOUBLET: {
      name: 'NBB Biedermeijer Green 4 — Takeout Double',
      categoryLabel: 'NBB Lessons',
      description: 'Takeout double with opening strength (13+ HCP), shortness in the opened suit, and support/tolerance for all unbid suits.',
      source: 'NBB Biedermeijer Green Lesson 4',
    },
    NBB_GROEN_4_VOLG_NT: {
      name: 'NBB Biedermeijer Green 4 — 1NT Overcall',
      categoryLabel: 'NBB Lessons',
      description: '1NT overcall with 15-17 HCP, balanced distribution, and a reliable stopper in the opponent’s opened suit.',
      source: 'NBB Biedermeijer Green Lesson 4',
    },
    NBB_GROEN_5_SLEM_EVALUATIE: {
      name: 'NBB Biedermeijer Green 5 — Slam Evaluation & Bidding Thresholds',
      categoryLabel: 'NBB Lessons',
      description: 'Evaluation for small slam (32+ HCP NT / playing tricks with a fit) and grand slam (36+ HCP NT / extreme fit).',
      source: 'NBB Biedermeijer Green Lesson 5',
    },
    NBB_GROEN_5_BLACKWOOD: {
      name: 'NBB Biedermeijer Green 5 — Blackwood 4NT & 5NT King Ask',
      categoryLabel: 'NBB Lessons',
      description: 'Asking for Aces via 4NT (5♣=0/4, 5♦=1, 5♥=2, 5♠=3) and 5NT King ask when all Aces are accounted for.',
      source: 'NBB Biedermeijer Green Lesson 5',
    },
    NBB_GROEN_5_GERBER: {
      name: 'NBB Biedermeijer Green 5 — Gerber 4♣ over 1NT/2NT Opening',
      categoryLabel: 'NBB Lessons',
      description: 'Asking for Aces via 4♣ directly over a 1NT/2NT opening (4♦=0/4, 4♥=1, 4♠=2, 4NT=3 Aces); 4NT sign-off.',
      source: 'NBB Biedermeijer Green Lesson 5',
    },
    NBB_GROEN_5_CONTROLEBIEDINGEN: {
      name: 'NBB Biedermeijer Green 5 — Mixed Control Bids (Cuebids)',
      categoryLabel: 'NBB Lessons',
      description: 'Bidding first- and second-round controls (Ace, King, singleton, void) at the 4-level once a trump fit is established with slam interest: 15+ HCP (or distributional 13–14 HCP with ≥ 31 Zar points).',
      source: 'NBB Biedermeijer Green Lesson 5',
    },
    NBB_GROEN_5_KWANTITATIEF_4SA: {
      name: 'NBB Biedermeijer Green 5 — Quantitative 4NT over 1NT/2NT',
      categoryLabel: 'NBB Lessons',
      description: 'Invitation to 6NT via 4NT over a 1NT/2NT opening; opener accepts with 17 HCP or 16 HCP with a 5-card suit.',
      source: 'NBB Biedermeijer Green Lesson 5',
    },
    NBB_BLAUW_1_REVERSE: {
      name: 'NBB Biedermeijer Blue 1 — Reverse Distribution & Strength Requirements',
      categoryLabel: 'NBB Lessons',
      description: 'A reverse requires 5+ cards in the first suit and 4+ in a higher second suit, plus 16-19 HCP for opener (1-over-1), 15+ HCP (2-over-1), or 12+ HCP for responder.',
      source: 'NBB Biedermeijer Blue Lesson 1',
    },
    NBB_BLAUW_1_OPENAAR_REVERSE: {
      name: 'NBB Biedermeijer Blue 1 — Opener Reverse & Responder Follow-up',
      categoryLabel: 'NBB Lessons',
      description: 'Opener’s reverse is one-round forcing (1-over-1) or game forcing (2-over-1). Responder chooses between 3♦/2NT (6-7 HCP), limit 3♥ (8-9 HCP), or game / 4th suit (10+ HCP).',
      source: 'NBB Biedermeijer Blue Lesson 1',
    },
    NBB_BLAUW_1_ANTWOORDER_REVERSE: {
      name: 'NBB Biedermeijer Blue 1 — Responder Reverse & Prevention Rule',
      categoryLabel: 'NBB Lessons',
      description: 'Responder’s reverse shows 12+ HCP and 5-4 two-suited shape (game forcing). With < 12 HCP apply the prevention rule: bid a 4-card major directly at the 1-level.',
      source: 'NBB Biedermeijer Blue Lesson 1',
    },
    NBB_BLAUW_5_BALANCEN: {
      name: 'NBB Biedermeijer Blue 5 — Balancing & Partscore Competition',
      categoryLabel: 'NBB Lessons',
      description: 'Active balancing in passout seat (reopening double, suit balance, 1NT 11–14 HCP and Unusual 2NT for both minors), discipline in sandwich position, misfit caution after 1NT, and the push principle.',
      source: 'NBB Biedermeijer Blue Lesson 5',
    },
    NBB_BLAUW_6_UITNEMEN: {
      name: 'NBB Biedermeijer Blue 6 — Sacrificing (Advance Save & Unusual 4NT)',
      categoryLabel: 'NBB Lessons',
      description: 'Sound sacrificing (4♠, 5♣/5♦ and Unusual 4NT for both minors) against an opposing game at favorable vulnerability with a 9+ trump fit, ruffing potential and limited defensive tricks.',
      source: 'NBB Biedermeijer Blue Lesson 6',
    },
    EVAL_HCP: {
      name: 'Milton Work HCP Evaluation',
      categoryLabel: 'Evaluation Methods',
      description: 'Classic high-card point valuation: Ace = 4, King = 3, Queen = 2, Jack = 1.',
      source: 'Standard Bridge Evaluation',
    },
    ZAR_POINTS_EVAL: {
      name: 'ZAR Points Valuation',
      categoryLabel: 'Evaluation Methods',
      description: 'Zar Petkov formula: HCP + controls + (L1 + L2) + (L1 - L4). Weights distributional strength for 1-level openings (12+ HCP, or distributional from 11 HCP with ≥ 28 Zar points) and control cuebids after a trump fit (15+ HCP, or distributional 13–14 HCP with ≥ 31 Zar points).',
      source: 'Zar Points Bridge Valuation System',
    },
    EVAL_RULE_2_3: {
      name: 'Rule of Two and Three',
      categoryLabel: 'Evaluation Methods',
      description: 'Playing tricks minus allowed losers depending on vulnerability (3 down not vulnerable, 2 down vulnerable).',
      source: 'NBB Biedermeijer Green Lesson 3',
    },
    EVAL_STOPPERS: {
      name: 'Suit Stopper & Guard Detection',
      categoryLabel: 'Evaluation Methods',
      description: 'Evaluation of trick potential and stoppers in opponent suits for No Trump contracts (A, Kx, Qxx, Jxxx).',
      source: 'NBB Biedermeijer & WBF Law 18',
    },
    CONV_LEBENSOHL: {
      name: 'Lebensohl after 1NT with Opponent Overcall',
      categoryLabel: 'Defensive Conventions',
      description: '2NT relay bid to distinguish weak, invitational, and game-forcing hands with or without a stopper in the opponent’s suit.',
      source: 'Lebensohl Convention (Session 75)',
    },
    CONV_WEAK_TWO_INTERFERENCE: {
      name: 'Defense against Weak Two Opening',
      categoryLabel: 'Defensive Conventions',
      description: 'Defense over 2-level preemptive openings: takeout double, 2NT (16-18 balanced with stopper), and jump cuebids.',
      source: 'Weak Two Defense (Session 79)',
    },
    CONV_LANDY_DONT: {
      name: 'Landy & D.O.N.T. against 1NT',
      categoryLabel: 'Defensive Conventions',
      description: 'Interventions over opponent’s 1NT: 2♣ shows both majors (Landy) or D.O.N.T. two-suited signaling.',
      source: 'Landy & D.O.N.T. Conventions (Session 76)',
    },
    CONV_MULTI_LANDY: {
      name: 'Multi-Landy against 1NT',
      categoryLabel: 'Defensive Conventions',
      description: 'Structured 1NT interference: 2♣ = both majors, 2♦ = single long major, 2♥/♠ = 5-card major with a 4-card minor.',
      source: 'Multi-Landy Convention (Session 77)',
    },
    CONV_STAYMAN: {
      name: 'Stayman Convention',
      categoryLabel: 'Standard Conventions',
      description: '2♣ response over a 1NT opening: asks opener for a 4-card major (♥ or ♠).',
      source: 'NBB Biedermeijer Stayman',
    },
    CONV_JACOBY_TRANSFERS: {
      name: 'Jacoby Transfers over 1NT',
      categoryLabel: 'Standard Conventions',
      description: '2♦ shows 5+ hearts, 2♥ shows 5+ spades; transfers declarer play to the 1NT opener.',
      source: 'NBB Biedermeijer Jacoby',
    },
    CONV_FOURTH_SUIT: {
      name: 'Fourth Suit Forcing',
      categoryLabel: 'Standard Conventions',
      description: 'Bidding the fourth unbid suit as an artificial forcing call when responder cannot yet determine the final contract.',
      source: 'NBB Biedermeijer Green Lesson 2',
    },
    CONV_MUIDERBERG: {
      name: 'Muiderberg Two-Opening',
      categoryLabel: 'Standard Conventions',
      description: '2♥ or 2♠ opening with 6-10 HCP, a 5-card major in the bid suit, and an unknown 4+-card minor.',
      source: 'Dutch Muiderberg Convention',
    },
    CONV_BLACKWOOD: {
      name: 'Blackwood 4NT',
      categoryLabel: 'Standard Conventions',
      description: '4NT asks partner for the number of Aces: 5♣ = 0 or 4, 5♦ = 1, 5♥ = 2, 5♠ = 3.',
      source: 'Blackwood Slam Convention',
    },
    CONV_RKCB_1430: {
      name: 'Roman Keycard Blackwood (RKCB 1430 / 0314)',
      categoryLabel: 'Planned Conventions',
      description: 'Slam exploration with 5 keycards (4 Aces + trump King) and optional trump Queen ask.',
      source: 'RKCB Standard Convention',
    },
    CONV_SPLINTERS: {
      name: 'Splinter Bids (Shortness with Game Fit)',
      categoryLabel: 'Planned Conventions',
      description: 'Unnecessary double jump shows at least 4-card trump support and a singleton or void in the bid suit.',
      source: 'Splinter Bidding System',
    },
    CONV_CHECKBACK_STAYMAN: {
      name: 'Checkback Stayman (Two-Way Checkback)',
      categoryLabel: 'Planned Conventions',
      description: 'Convention after 1x - 1y - 1NT rebid to locate 3-card support or a 5-card suit in responder’s major.',
      source: 'Two-Way Checkback Stayman',
    },
    CONV_INVERTED_MINORS: {
      name: 'Inverted Minors',
      categoryLabel: 'Planned Conventions',
      description: '1♣-2♣ or 1♦-2♦ is game-invitational (10+ HCP), whereas 1♣-3♣ or 1♦-3♦ is weak and preemptive.',
      source: 'Inverted Minors Convention',
    },
    CONV_SUPPORT_DOUBLE: {
      name: 'Support Double & Support Redouble',
      categoryLabel: 'Planned Conventions',
      description: 'Double by opener after opponent interference shows an exact 3-card fit in responder’s suit.',
      source: 'Support Double System',
    },
    CONV_MICHAELS_CUEBID: {
      name: 'Michaels Cuebid',
      categoryLabel: 'Planned Conventions',
      description: 'Direct cuebid of the opened suit shows a strong or weak two-suited hand (e.g. 5-5 in the majors over 1♣/1♦).',
      source: 'Michaels Cuebid Convention',
    },
    CONV_UNUSUAL_2NT: {
      name: 'Unusual 2NT',
      categoryLabel: 'Planned Conventions',
      description: 'Direct 2NT jump over an opening bid shows a 5-5 two-suiter in the two lowest unbid suits.',
      source: 'Unusual 2NT Convention',
    },
    CONV_BERGEN_RAISES: {
      name: 'Bergen Raises',
      categoryLabel: 'Planned Conventions',
      description: 'Artificial 3♣ and 3♦ responses over 1♥ or 1♠ to distinguish constructive 4-card raises (7-9 vs. 10-12 points).',
      source: 'Marty Bergen Raise System',
    },
    CONV_WALSH_RESPONSES: {
      name: 'Walsh Response Style',
      categoryLabel: 'Planned Conventions',
      description: 'Bypasses a 4+ diamond suit to bid a 4-card major immediately at the 1-level after a 1♣ opening with less than game values.',
      source: 'Walsh Bidding Style',
    },
    'forcing-vangnet-troefsteun': {
      name: 'Forcing Safety Net — Trump Support',
      categoryLabel: 'Forcing Safety Net',
      description: 'Never pass a forcing bid by partner: raise partner’s suit with 3+ card trump support at the lowest available level or to game.',
      source: 'Forcing Principle (Bidding Engine Safety Net)',
    },
    'forcing-vangnet-sa': {
      name: 'Forcing Safety Net — Notrump with Stoppers',
      categoryLabel: 'Forcing Safety Net',
      description: 'Never pass a forcing bid by partner: bid NT (1NT/2NT/3NT) with a balanced hand and stoppers in the unbid suits.',
      source: 'Forcing Principle (Bidding Engine Safety Net)',
    },
    'forcing-vangnet-herhaling': {
      name: 'Forcing Safety Net — Suit Rebid',
      categoryLabel: 'Forcing Safety Net',
      description: 'Never pass a forcing bid by partner: repeat your own 5+ card suit at the lowest available level.',
      source: 'Forcing Principle (Bidding Engine Safety Net)',
    },
    'forcing-vangnet-preference': {
      name: 'Forcing Safety Net — Natural Preference / Waiting Bid',
      categoryLabel: 'Forcing Safety Net',
      description: 'Never pass a forcing bid by partner: give preference to partner’s first suit or bid the cheapest natural waiting call.',
      source: 'Forcing Principle (Bidding Engine Safety Net)',
    },
  },
  fr: {
    NBB_GROEN_1_OPENING: {
      name: 'NBB Biedermeijer Vert 1 — Ouvertures au palier de 1 & 1SA',
      categoryLabel: 'Leçons NBB',
      description: 'Ouvertures naturelles au palier de 1 : 15-17 SA avec main régulière, ou 12+ H (ou distributionnel dès 11 H avec ≥ 28 points Zar) jusqu’à 19 H avec une couleur 4e/5e.',
      source: 'NBB Biedermeijer Vert leçon 1',
    },
    NBB_GROEN_2_ANTWOORDEN: {
      name: 'NBB Biedermeijer Vert 2 — Réponses & Redemandes du Répondant',
      categoryLabel: 'Leçons NBB',
      description: 'Réactions aux ouvertures et redemandes de l’ouvreur : fausse préférence avec doubleton, enchères limites propositionnelles et choix forcing de manche.',
      source: 'NBB Biedermeijer Vert leçon 2',
    },
    NBB_GROEN_3_VOLGBOD: {
      name: 'NBB Biedermeijer Vert 3 — Intervention à la Couleur',
      categoryLabel: 'Leçons NBB',
      description: 'Interventions aux paliers de 1 et 2 fondées sur une bonne 5e et la force en levées de jeu (Règle des Deux et Trois).',
      source: 'NBB Biedermeijer Vert leçon 3',
    },
    NBB_GROEN_3_SPRONGVOLG: {
      name: 'NBB Biedermeijer Vert 3 — Intervention à Saut',
      categoryLabel: 'Leçons NBB',
      description: 'Intervention à saut constructive/intermédiaire avec une bonne 6e et une force d’ouverture (12-15 points).',
      source: 'NBB Biedermeijer Vert leçon 3',
    },
    NBB_GROEN_4_INFODOUBLET: {
      name: 'NBB Biedermeijer Vert 4 — Contre d’Appel',
      categoryLabel: 'Leçons NBB',
      description: 'Contre d’appel avec force d’ouverture (13+ H), courte dans la couleur ouverte et soutien/tolérance pour toutes les autres couleurs.',
      source: 'NBB Biedermeijer Vert leçon 4',
    },
    NBB_GROEN_4_VOLG_NT: {
      name: 'NBB Biedermeijer Vert 4 — Intervention à 1SA',
      categoryLabel: 'Leçons NBB',
      description: 'Intervention à 1SA avec 15-17 H, main régulière et un arrêt sûr dans la couleur ouverte par l’adversaire.',
      source: 'NBB Biedermeijer Vert leçon 4',
    },
    NBB_GROEN_5_SLEM_EVALUATIE: {
      name: 'NBB Biedermeijer Vert 5 — Évaluation de Chelem & Seuils d’Enchères',
      categoryLabel: 'Leçons NBB',
      description: 'Évaluation pour petit chelem (32+ H à SA / levées de jeu avec fit) et grand chelem (36+ H à SA / fit exceptionnel).',
      source: 'NBB Biedermeijer Vert leçon 5',
    },
    NBB_GROEN_5_BLACKWOOD: {
      name: 'NBB Biedermeijer Vert 5 — Blackwood 4SA & 5SA aux Rois',
      categoryLabel: 'Leçons NBB',
      description: 'Demande aux As par 4SA (5♣=0/4, 5♦=1, 5♥=2, 5♠=3) suivie de 5SA aux Rois lorsque tous les As sont présents.',
      source: 'NBB Biedermeijer Vert leçon 5',
    },
    NBB_GROEN_5_GERBER: {
      name: 'NBB Biedermeijer Vert 5 — Gerber 4♣ sur Ouverture 1SA/2SA',
      categoryLabel: 'Leçons NBB',
      description: 'Demande aux As par 4♣ directement sur 1SA/2SA (4♦=0/4, 4♥=1, 4♠=2, 4SA=3 As) ; 4SA ensuite est un arrêt.',
      source: 'NBB Biedermeijer Vert leçon 5',
    },
    NBB_GROEN_5_CONTROLEBIEDINGEN: {
      name: 'NBB Biedermeijer Vert 5 — Enchères de Contrôle Mixtes (Cue-bids)',
      categoryLabel: 'Leçons NBB',
      description: 'Annonce des contrôles du premier et du second tour (As, Roi, singleton, chicane) au palier de 4 après fixation du fit avec intérêt de chelem : 15+ H (ou distributionnel 13–14 H avec ≥ 31 points Zar).',
      source: 'NBB Biedermeijer Vert leçon 5',
    },
    NBB_GROEN_5_KWANTITATIEF_4SA: {
      name: 'NBB Biedermeijer Vert 5 — 4SA Quantitatif sur 1SA/2SA',
      categoryLabel: 'Leçons NBB',
      description: 'Invitation à 6SA par 4SA après ouverture 1SA/2SA ; l’ouvreur accepte avec 17 H ou 16 H et une couleur 5e.',
      source: 'NBB Biedermeijer Vert leçon 5',
    },
    NBB_BLAUW_1_REVERSE: {
      name: 'NBB Biedermeijer Bleu 1 — Critères de Distribution et de Force du Bicolore Cher',
      categoryLabel: 'Leçons NBB',
      description: 'Un bicolore cher exige 5+ cartes dans la 1re couleur et 4+ dans une 2e plus chère, avec 16-19 H pour l’ouvreur (1-sur-1), 15+ H (2-sur-1) ou 12+ H pour le répondant.',
      source: 'NBB Biedermeijer Bleu leçon 1',
    },
    NBB_BLAUW_1_OPENAAR_REVERSE: {
      name: 'NBB Biedermeijer Bleu 1 — Bicolore Cher de l’Ouvreur & Suite du Répondant',
      categoryLabel: 'Leçons NBB',
      description: 'Le bicolore cher de l’ouvreur est forcing pour un tour (1-sur-1) ou forcing de manche (2-sur-1). Le répondant choisit entre 3♦/2SA (6-7 H), 3♥ limite (8-9 H) ou manche / 4e couleur (10+ H).',
      source: 'NBB Biedermeijer Bleu leçon 1',
    },
    NBB_BLAUW_1_ANTWOORDER_REVERSE: {
      name: 'NBB Biedermeijer Bleu 1 — Bicolore Cher du Répondant & Règle Préventive',
      categoryLabel: 'Leçons NBB',
      description: 'Le bicolore cher du répondant montre 12+ H et un bicolore 5-4 (forcing de manche). Avec < 12 H s’applique la règle préventive : nommer directement la majeure 4e au palier de 1.',
      source: 'NBB Biedermeijer Bleu leçon 1',
    },
    NBB_BLAUW_5_BALANCEN: {
      name: 'NBB Biedermeijer Bleu 5 — Réveil & Bataille des Partielles',
      categoryLabel: 'Leçons NBB',
      description: 'Réveil actif en 4e position (contre de réveil, intervention de réveil, 1SA 11–14 H et 2SA bicolore mineur), prudence en position de sandwich, règle du misfit après 1SA et principe du palier supérieur.',
      source: 'NBB Biedermeijer Bleu leçon 5',
    },
    NBB_BLAUW_6_UITNEMEN: {
      name: 'NBB Biedermeijer Bleu 6 — Défense (Sacrifice & 4SA Bicolore)',
      categoryLabel: 'Leçons NBB',
      description: 'Défense saine (4♠, 5♣/5♦ et 4SA bicolore mineur) contre une manche adverse en vulnérabilité favorable avec fit de 9+ atouts, potentiel de coupes et peu de levées défensives.',
      source: 'NBB Biedermeijer Bleu leçon 6',
    },
    EVAL_HCP: {
      name: 'Évaluation Milton Work (PH)',
      categoryLabel: "Méthodes d'évaluation",
      description: 'Évaluation classique des points d’honneurs : As = 4, Roi = 3, Dame = 2, Valet = 1.',
      source: 'Évaluation Bridge Standard',
    },
    ZAR_POINTS_EVAL: {
      name: 'Évaluation en Points ZAR',
      categoryLabel: "Méthodes d'évaluation",
      description: 'Formule de Zar Petkov : H + contrôles + (L1 + L2) + (L1 - L4). Pondère la force distributionnelle pour les ouvertures au palier de 1 (12+ H, ou distributionnel dès 11 H avec ≥ 28 points Zar) et les contrôles après fit (15+ H, ou distributionnel 13–14 H avec ≥ 31 points Zar).',
      source: 'Zar Points Bridge Valuation System',
    },
    EVAL_RULE_2_3: {
      name: 'Règle des Deux et Trois',
      categoryLabel: "Méthodes d'évaluation",
      description: 'Levées de jeu moins les levées de chute tolérées selon la vulnérabilité (3 de chute non vulnérable, 2 de chute vulnérable).',
      source: 'NBB Biedermeijer Vert leçon 3',
    },
    EVAL_STOPPERS: {
      name: 'Détection des Arrêts & Tenues',
      categoryLabel: "Méthodes d'évaluation",
      description: 'Évaluation du potentiel de levées et des arrêts dans les couleurs adverses pour les contrats à Sans-Atout (A, Rx, Dxx, Vxxx).',
      source: 'NBB Biedermeijer & WBF Law 18',
    },
    CONV_LEBENSOHL: {
      name: 'Lebensohl après 1SA et Intervention Adverse',
      categoryLabel: 'Conventions défensives',
      description: 'Relais à 2SA permettant de distinguer les mains faibles, propositionnelles et forcing de manche avec ou sans arrêt dans la couleur adverse.',
      source: 'Convention Lebensohl (Session 75)',
    },
    CONV_WEAK_TWO_INTERFERENCE: {
      name: 'Défense contre Ouverture Deux Faible',
      categoryLabel: 'Conventions défensives',
      description: 'Défense contre les barrages au palier de 2 : contre d’appel, 2SA (16-18 avec arrêt) et cue-bids à saut.',
      source: 'Défense Deux Faible (Session 79)',
    },
    CONV_LANDY_DONT: {
      name: 'Landy et D.O.N.T. contre 1SA',
      categoryLabel: 'Conventions défensives',
      description: 'Interventions contre 1SA adverse : 2♣ montre les deux majeures (Landy) ou signalisation bicolore D.O.N.T.',
      source: 'Conventions Landy & D.O.N.T. (Session 76)',
    },
    CONV_MULTI_LANDY: {
      name: 'Multi-Landy contre 1SA',
      categoryLabel: 'Conventions défensives',
      description: 'Intervention structurée sur 1SA : 2♣ = deux majeures, 2♦ = une longue majeure, 2♥/♠ = majeure 5e avec une mineure 4e.',
      source: 'Convention Multi-Landy (Session 77)',
    },
    CONV_STAYMAN: {
      name: 'Convention Stayman',
      categoryLabel: 'Conventions standard',
      description: 'Réponse à 2♣ sur ouverture 1SA : demande à l’ouvreur s’il possède une majeure 4e (♥ ou ♠).',
      source: 'NBB Biedermeijer Stayman',
    },
    CONV_JACOBY_TRANSFERS: {
      name: 'Texas Jacoby sur 1SA',
      categoryLabel: 'Conventions standard',
      description: '2♦ montre 5+ cœurs, 2♥ montre 5+ piques ; transfère le jeu de la carte à l’ouvreur d’1SA.',
      source: 'NBB Biedermeijer Jacoby',
    },
    CONV_FOURTH_SUIT: {
      name: 'Quatrième Couleur Forcing',
      categoryLabel: 'Conventions standard',
      description: 'Enchère artificielle forcing dans la quatrième couleur non nommée lorsque le répondant ne peut pas encore fixer le contrat final.',
      source: 'NBB Biedermeijer Vert leçon 2',
    },
    CONV_MUIDERBERG: {
      name: 'Ouverture Deux Muiderberg',
      categoryLabel: 'Conventions standard',
      description: 'Ouverture de 2♥ ou 2♠ avec 6-10 H, une majeure 5e dans la couleur nommée et une mineure 4e+ inconnue.',
      source: 'Convention néerlandaise Muiderberg',
    },
    CONV_BLACKWOOD: {
      name: 'Convention Blackwood 4SA',
      categoryLabel: 'Conventions standard',
      description: '4SA demande le nombre d’As au partenaire : 5♣ = 0 ou 4, 5♦ = 1, 5♥ = 2, 5♠ = 3.',
      source: 'Convention de chelem Blackwood',
    },
    CONV_RKCB_1430: {
      name: 'Blackwood aux 5 Clés (RKCB 1430 / 0314)',
      categoryLabel: 'Conventions prévues',
      description: 'Enquête de chelem avec 5 clés (4 As + Roi d’atout) et demande optionnelle de la Dame d’atout.',
      source: 'Convention standard RKCB',
    },
    CONV_SPLINTERS: {
      name: 'Enchères Splinter (Courte avec Fit de Manche)',
      categoryLabel: 'Conventions prévues',
      description: 'Un double saut non nécessaire montre au moins 4 atouts de soutien et un singleton ou chicane dans la couleur nommée.',
      source: 'Système Splinter',
    },
    CONV_CHECKBACK_STAYMAN: {
      name: 'Checkback Stayman (Double-Deux)',
      categoryLabel: 'Conventions prévues',
      description: 'Convention après 1x - 1y - 1SA pour retrouver un fit 3e ou une majeure 5e dans la main du répondant.',
      source: 'Two-Way Checkback Stayman',
    },
    CONV_INVERTED_MINORS: {
      name: 'Soutiens Mineurs Inversés',
      categoryLabel: 'Conventions prévues',
      description: '1♣-2♣ ou 1♦-2♦ est propositionnel à forcing (10+ H), tandis que 1♣-3♣ ou 1♦-3♦ est faible et barrage.',
      source: 'Convention Inverted Minors',
    },
    CONV_SUPPORT_DOUBLE: {
      name: 'Contre de Soutien & Surcontre de Soutien',
      categoryLabel: 'Conventions prévues',
      description: 'Le contre de l’ouvreur après intervention adverse garantit exactement 3 cartes de soutien dans la couleur du répondant.',
      source: 'Système Support Double',
    },
    CONV_MICHAELS_CUEBID: {
      name: 'Cue-bid Michaels',
      categoryLabel: 'Conventions prévues',
      description: 'Cue-bid direct de la couleur d’ouverture montrant un bicolore fort ou faible (ex. 5-5 majeur sur 1♣/1♦).',
      source: 'Convention Michaels Cuebid',
    },
    CONV_UNUSUAL_2NT: {
      name: '2SA Inhabituel',
      categoryLabel: 'Conventions prévues',
      description: 'Saut direct à 2SA sur une ouverture montrant un bicolore 5-5 dans les deux couleurs non nommées les plus économiques.',
      source: 'Convention Unusual 2NT',
    },
    CONV_BERGEN_RAISES: {
      name: 'Soutiens Bergen',
      categoryLabel: 'Conventions prévues',
      description: 'Réponses artificielles à 3♣ et 3♦ après 1♥ ou 1♠ pour distinguer les fits 4es constructifs (7-9 ou 10-12 points).',
      source: 'Système Marty Bergen',
    },
    CONV_WALSH_RESPONSES: {
      name: 'Style de Réponse Walsh',
      categoryLabel: 'Conventions prévues',
      description: 'Passe sous silence une couleur à carreau 4e+ pour nommer directement une majeure 4e sur 1♣ en dessous de la force de manche.',
      source: 'Style Walsh',
    },
    'forcing-vangnet-troefsteun': {
      name: 'Filet de sécurité Forcing — Soutien d’atout',
      categoryLabel: 'Filet de sécurité Forcing',
      description: 'Ne jamais passer sur une enchère forcing du partenaire : soutenir la couleur du partenaire avec 3+ cartes au palier le plus économique ou à la manche.',
      source: 'Principe Forcing (Filet de sécurité du moteur d’enchères)',
    },
    'forcing-vangnet-sa': {
      name: 'Filet de sécurité Forcing — Sans-Atout avec arrêts',
      categoryLabel: 'Filet de sécurité Forcing',
      description: 'Ne jamais passer sur une enchère forcing du partenaire : annoncer SA (1SA/2SA/3SA) avec une main régulière et des arrêts dans les couleurs non nommées.',
      source: 'Principe Forcing (Filet de sécurité du moteur d’enchères)',
    },
    'forcing-vangnet-herhaling': {
      name: 'Filet de sécurité Forcing — Répétition de couleur',
      categoryLabel: 'Filet de sécurité Forcing',
      description: 'Ne jamais passer sur une enchère forcing du partenaire : répéter sa propre couleur 5e+ au palier le plus économique.',
      source: 'Principe Forcing (Filet de sécurité du moteur d’enchères)',
    },
    'forcing-vangnet-preference': {
      name: 'Filet de sécurité Forcing — Préférence naturelle / Enchère d’attente',
      categoryLabel: 'Filet de sécurité Forcing',
      description: 'Ne jamais passer sur une enchère forcing du partenaire : donner la préférence à la première couleur du partenaire ou faire l’enchère naturelle la plus économique.',
      source: 'Principe Forcing (Filet de sécurité du moteur d’enchères)',
    },
  },
};

const BASIS_FAMILIE_NAAM_VERTALINGEN: Readonly<
  Record<'en' | 'fr', Readonly<Record<string, string>>>
> = {
  en: {
    '1SA-Behandeling': '1NT Responses',
    '2SA-Behandeling': '2NT Responses',
    'Natuurlijke Basissystemen': 'Natural Base Systems',
    'Competitief Bieden': 'Competitive Bidding',
    'Preëmpts': 'Preempts',
    'opening-1-vijfkaart-hoog': '5-Card Major Opening (1♥/1♠ = 5+)',
    'opening-1-montreal-4432': 'Montreal 1♣ (4432) & 1♦ = 4+ ♦',
    'opening-1-vierkaart-hoog': '4-Card Major Opening (1♥/1♠ = 4+)',
    'opening-1sa-15-17': 'Strong 1NT Opening (15–17 HCP)',
    'opening-1sa-12-14': 'Weak 1NT Opening (12–14 HCP)',
    'stayman-klassiek': 'Classic Stayman 2♣ over 1NT',
    'puppet-stayman-1sa': 'Puppet Stayman 2♣ over 1NT',
    'opening-2sa': '2NT Opening (20–22 HCP) & Transfers',
    'stayman-2sa-klassiek': 'Classic Stayman 3♣ over 2NT',
    'niemeijer-2sa': 'Niemeijer 3♣ over 2NT',
    'jacoby-transfers': 'Jacoby Transfers (2♦/2♥) & Super-Accept',
    'texas-transfers': 'Texas Transfers (4♦/4♥ over 1NT & 2NT)',
    'minor-transfers-uit': 'Minor Transfers Off (Natural)',
    'minor-transfers-2s-3c': 'Minor Transfers (2♠→3♣ / 3♣→3♦)',
    'minor-transfers-four-suit': 'Four-Suit Transfers (2♠→3♣ / 2NT→3♦)',
    'zwakke-twee': 'Weak Two Openings',
    'zwakke-twee-5-6-ogust': 'Weak Two 5/6 + Semiforcing 2♦ & Ogust',
    'sterke-2klaver': 'Strong 2♣ Opening',
    'minor-raises-natuurlijk': 'Natural Minor Raises (1♣–2♣ / 1♦–2♦)',
    'inverted-minors': 'Inverted Minors (2♣/2♦ = 10+ F, 3♣/3♦ = weak)',
    'major-raises-standaard': 'Standard Major Raises + Jacoby 2NT & Splinters',
    'bergen-raises': 'Bergen Raises (3♣/3♦/3♥/3♠) + Jacoby 2NT',
    'checkback-uit': 'Natural after 1x – 1y – 1NT (No Checkback)',
    'checkback-nmf': 'New Minor Forcing (NMF 2♣ / 2♦)',
    'xy-sa': 'XY-NT Convention (2♣ Relay / 2♦ GF)',
    gerber: 'Gerber Ace Ask (4♣ / 5♣)',
    rkcb: 'RKCB 4NT (Roman Key Card Blackwood)',
    'klassiek-blackwood': 'Classic Blackwood (4NT / 5NT)',
    avarelli: 'Avarelli 4NT',
    volgbieden: 'Suit Overcalls & 1NT Overcall',
    'zwakke-sprongvolgbiedingen': 'Weak Jump Overcalls (2- and 3-level)',
    'intermediate-sprongvolgbiedingen': 'Intermediate Jump Overcalls (11–14 HCP / Zar ≥ 26)',
    'michaels-unusual-2sa': 'Michaels Cuebid & Unusual 2NT',
    ghestem: 'Ghestem Two-Suited Overcalls',
    informatiedoublet: 'Takeout Double',
    'negatief-doublet': 'Negative Double (up to chosen level)',
    'steun-doublet': 'Support Double & Redouble (3-card support)',
    'responsief-doublet': 'Responsive Double',
    'heropenings-doublet': 'Reopening Double in 4th Seat',
    'maximaal-doublet': 'Maximal Double (Game Try)',
    'preempts-normaal': 'Standard Preempts (3- and 4-level)',
    'preempts-agressief': 'Aggressive Preempts (Rule of 2 & 3)',
    herbiedingen: 'Opener & Responder Rebids',
    reverse: 'Reverse Bidding',
    'vierde-kleur': 'Fourth Suit Forcing',
    lebensohl: 'Lebensohl over 1NT',
    'multi-landy': 'Multi-Landy (1NT Defense)',
    landy: 'Landy (1NT Defense)',
    cappelletti: 'Cappelletti (1NT Defense)',
    dont: 'DONT (1NT Defense)',
    'strafdoublet-1sa': 'Penalty Double over 1NT (Natural)',
    drury: 'Drury (3rd/4th-seat support over 1♥ / 1♠)',
    'transfer-walsh-1c': 'Transfer Walsh over 1♣ (1♦=♥, 1♥=♠, 1♠=no major)',
    'twee-over-een-gf': '2/1 Game Forcing (2-over-1 GF, 1NT & Jacoby 2NT)',
    'sef-sterke-opening': 'SEF Strong 2♣ / 2♦ Openings',
    roudi: 'Roudi 2♣ (French Checkback over 1NT)',
    'derde-kleur-forcing': 'Third Suit Forcing (2♦)',
    'benji-2c-2d': 'Benji Acol 2♣ / 2♦ (Strong Openings)',
    'sterke-2d-relais': 'Strong 2♦ (8/9 tricks, 2♥ relay)',
    'kwantitatief-4sa': 'Quantitative 4NT',
    'gemengde-cuebids': 'Mixed Control Bids (Cuebids)',
    'lightner-doublet': 'Lightner Double (Slam Lead Double)',
    'forcing-vangnet': 'Forcing Safety Net',
  },
  fr: {
    '1SA-Behandeling': 'Réponses sur 1SA',
    '2SA-Behandeling': 'Réponses sur 2SA',
    'Natuurlijke Basissystemen': 'Systèmes de base naturels',
    'Competitief Bieden': 'Enchères compétitives',
    'Preëmpts': 'Barrages',
    'opening-1-vijfkaart-hoog': 'Majeure 5e (1♥/1♠ = 5+)',
    'opening-1-montreal-4432': 'Montréal 1♣ (4432) & 1♦ = 4+ ♦',
    'opening-1-vierkaart-hoog': 'Majeure 4e (1♥/1♠ = 4+)',
    'opening-1sa-15-17': 'Ouverture 1SA fort (15–17 H)',
    'opening-1sa-12-14': 'Ouverture 1SA faible (12–14 H)',
    'stayman-klassiek': 'Stayman classique 2♣ sur 1SA',
    'puppet-stayman-1sa': 'Puppet Stayman 2♣ sur 1SA',
    'opening-2sa': 'Ouverture 2SA (20–22 H) & Texas',
    'stayman-2sa-klassiek': 'Stayman classique 3♣ sur 2SA',
    'niemeijer-2sa': 'Niemeijer 3♣ sur 2SA',
    'jacoby-transfers': 'Texas Jacoby (2♦/2♥) & Super-Acceptation',
    'texas-transfers': 'Texas directs (4♦/4♥ sur 1SA & 2SA)',
    'minor-transfers-uit': 'Sans Texas mineurs (Naturel)',
    'minor-transfers-2s-3c': 'Texas mineurs (2♠→3♣ / 3♣→3♦)',
    'minor-transfers-four-suit': 'Texas 4 couleurs (2♠→3♣ / 2SA→3♦)',
    'zwakke-twee': 'Ouvertures Deux Faibles',
    'zwakke-twee-5-6-ogust': 'Deux faible 5/6 + 2♦ semi-forcing & Ogust',
    'sterke-2klaver': 'Ouverture 2♣ fort',
    'minor-raises-natuurlijk': 'Soutiens mineurs naturels (1♣–2♣ / 1♦–2♦)',
    'inverted-minors': 'Soutiens mineurs inversés (2♣/2♦ = 10+ F, 3♣/3♦ = faible)',
    'major-raises-standaard': 'Soutiens majeurs standard + Jacoby 2SA & Splinters',
    'bergen-raises': 'Soutiens Bergen (3♣/3♦/3♥/3♠) + Jacoby 2SA',
    'checkback-uit': 'Naturel après 1x – 1y – 1SA (Sans Checkback)',
    'checkback-nmf': 'Roudi / New Minor Forcing (2♣ / 2♦)',
    'xy-sa': 'Convention XY-SA (Relais 2♣ / 2♦ FM)',
    gerber: 'Gerber aux As (4♣ / 5♣)',
    rkcb: 'RKCB 4SA (Blackwood aux 5 clés)',
    'klassiek-blackwood': 'Blackwood classique (4SA / 5SA)',
    avarelli: 'Avarelli 4SA',
    volgbieden: 'Interventions à la couleur & 1SA',
    'zwakke-sprongvolgbiedingen': 'Interventions faibles à saut (paliers 2 & 3)',
    'intermediate-sprongvolgbiedingen': 'Interventions intermédiaires à saut (11–14 H / Zar ≥ 26)',
    'michaels-unusual-2sa': 'Cue-bid Michaels & 2SA inhabituel',
    ghestem: 'Ghestem Bicolores',
    informatiedoublet: 'Contre d’appel',
    'negatief-doublet': 'Contre négatif (jusqu’au palier choisi)',
    'steun-doublet': 'Contre & Surcontre de soutien (3 cartes)',
    'responsief-doublet': 'Contre de réponse (Spoutnik)',
    'heropenings-doublet': 'Contre de réveil en 4e position',
    'maximaal-doublet': 'Contre maximal (essai de manche)',
    'preempts-normaal': 'Barrages classiques (paliers 3 & 4)',
    'preempts-agressief': 'Barrages agressifs (Règle de 2 & 3)',
    herbiedingen: 'Redemandes de l’ouvreur & du répondant',
    reverse: 'Bicolore cher (Reverse)',
    'vierde-kleur': 'Quatrième couleur forcing',
    lebensohl: 'Lebensohl sur 1SA',
    'multi-landy': 'Multi-Landy (Défense contre 1SA)',
    landy: 'Landy (Défense contre 1SA)',
    cappelletti: 'Cappelletti (Défense contre 1SA)',
    dont: 'DONT (Défense contre 1SA)',
    'strafdoublet-1sa': 'Contre punitif sur 1SA (Naturel)',
    drury: 'Drury (Soutien en 3e/4e sur 1♥ / 1♠)',
    'transfer-walsh-1c': 'Transfer Walsh sur 1♣ (1♦=♥, 1♥=♠, 1♠=sans majeure)',
    'twee-over-een-gf': '2/1 Forcing de Manche (2/1 FM, 1SA & Jacoby 2SA)',
    'sef-sterke-opening': 'SEF Ouvertures Fortes 2♣ / 2♦',
    roudi: 'Roudi 2♣ (Checkback sur 1SA)',
    'derde-kleur-forcing': '3e Couleur Forcing (2♦)',
    'benji-2c-2d': 'Benji Acol 2♣ / 2♦ (Ouvertures Fortes)',
    'sterke-2d-relais': '2♦ Fort (8/9 levées, relais 2♥)',
    'kwantitatief-4sa': '4SA quantitatif',
    'gemengde-cuebids': 'Enchères de contrôle mixtes (Cue-bids)',
    'lightner-doublet': 'Contre Lightner (entame chelem)',
    'forcing-vangnet': 'Filet de sécurité Forcing',
  },
};

export function localizeBiddingFamilyName(
  familieIdOrName: string,
  taal: OndersteundeTaal = 'nl'
): string {
  if (taal === 'nl') return familieIdOrName;
  return BASIS_FAMILIE_NAAM_VERTALINGEN[taal]?.[familieIdOrName] ?? familieIdOrName;
}

function localizeStaticBiddingCatalogItem(
  item: BiddingRuleCatalogItem,
  taal: OndersteundeTaal
): BiddingRuleCatalogItem {
  if (taal === 'nl') return item;
  const tr = BIDDING_RULE_TRANSLATIONS[taal]?.[item.id];
  const categoryLabel =
    BIDDING_CATEGORY_LABELS[taal]?.[item.category] ?? item.categoryLabel;
  if (!tr) {
    return {
      ...item,
      categoryLabel,
    };
  }
  return {
    ...item,
    name: tr.name,
    categoryLabel: tr.categoryLabel || categoryLabel,
    description: tr.description,
    source: tr.source,
    ...(item.familieId
      ? { familieNaam: localizeBiddingFamilyName(item.familieId, taal) }
      : {}),
  };
}

export function resolveSysteemVoorInspector(
  systeemId?: string,
  systeemOverride?: BiedSysteem
): BiedSysteem {
  if (systeemOverride) {
    return systeemOverride;
  }
  if (systeemId) {
    const opgeslagen =
      userBiddingSystemStore.haalSysteemOp(systeemId) ??
      INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === systeemId);
    if (opgeslagen) {
      return opgeslagen;
    }
  }
  return getActiefJsonSysteem();
}

/**
 * Zoekt een biedregel en haar bijbehorende conventiefamilie op in de volledige samengestelde
 * regelset (`ALLE_BASIS_REGELS` + `customRules` / `customRegels`) en familieset
 * (`ALLE_BASIS_FAMILIES` + `customFamilies`) van het opgegeven of actieve systeem.
 */
export function resolveBiddingRuleAndFamilyInfo(
  ruleId: string,
  systeem?: BiedSysteem,
  taal: OndersteundeTaal = 'nl'
): ResolvedRuleAndFamilyInfo | null {
  const actiefSysteem = resolveSysteemVoorInspector(undefined, systeem);
  const { alleRegels, customIds } = voegSysteemRegelsSamen(actiefSysteem, ALLE_BASIS_REGELS);
  const alleFamilies = [
    ...ALLE_BASIS_FAMILIES,
    ...(actiefSysteem.customFamilies ?? []),
  ];
  const customFamilyIds = new Set(
    (actiefSysteem.customFamilies ?? []).map((f) => f.id)
  );

  const jsonRegel = alleRegels.find((r) => r.id === ruleId);
  if (jsonRegel) {
    const familie = alleFamilies.find((f) => f.id === jsonRegel.familieId);
    const statischeVertaling =
      taal !== 'nl' ? BIDDING_RULE_TRANSLATIONS[taal]?.[jsonRegel.id] : undefined;
    const ruleName =
      statischeVertaling?.name ??
      (resolveBiedTekst(jsonRegel.naam, taal) || jsonRegel.id);
    const familieNaamRaw = familie
      ? resolveBiedTekst(familie.naam, taal) || familie.id
      : jsonRegel.familieId;
    const familieNaam =
      taal !== 'nl' && familie && typeof familie.naam === 'string'
        ? localizeBiddingFamilyName(familie.id, taal) ||
          localizeBiddingFamilyName(familieNaamRaw, taal)
        : localizeBiddingFamilyName(familieNaamRaw, taal);
    const isCustomFamily = customFamilyIds.has(jsonRegel.familieId);
    const isCustomRule = customIds.has(jsonRegel.id) || isCustomFamily;

    return {
      ruleId: jsonRegel.id,
      ruleName,
      description:
        statischeVertaling?.description ??
        (resolveBiedTekst(jsonRegel.beschrijving, taal) || ruleName),
      familieId: jsonRegel.familieId,
      familieNaam,
      isCustomRule,
      isCustomFamily,
    };
  }

  const statisch = BIDDING_RULE_CATALOG.find((r) => r.id === ruleId);
  if (statisch) {
    const gelokaliseerd = localizeStaticBiddingCatalogItem(statisch, taal);
    return {
      ruleId: gelokaliseerd.id,
      ruleName: gelokaliseerd.name,
      description: gelokaliseerd.description,
      familieId: gelokaliseerd.familieId,
      familieNaam: gelokaliseerd.familieNaam ?? gelokaliseerd.categoryLabel,
      isCustomRule: Boolean(gelokaliseerd.isCustomRule),
      isCustomFamily: false,
    };
  }

  return null;
}

export function getBiddingRuleCatalog(
  systeem?: BiedSysteem,
  taal: OndersteundeTaal = 'nl'
): readonly BiddingRuleCatalogItem[] {
  const baseCatalog =
    taal === 'nl'
      ? BIDDING_RULE_CATALOG
      : BIDDING_RULE_CATALOG.map((item) => localizeStaticBiddingCatalogItem(item, taal));

  if (!systeem) {
    return baseCatalog;
  }

  const customLijst = [
    ...(systeem.customRegels ?? []),
    ...(systeem.customRules ?? []),
  ];
  if (customLijst.length === 0) {
    return baseCatalog;
  }

  const alleFamilies = [
    ...ALLE_BASIS_FAMILIES,
    ...(systeem.customFamilies ?? []),
  ];

  const customItems: BiddingRuleCatalogItem[] = customLijst.map((regel) => {
    const familie = alleFamilies.find((f) => f.id === regel.familieId);
    const familieNaamRaw = familie
      ? resolveBiedTekst(familie.naam, taal) || familie.id
      : regel.familieId;
    const familieNaam =
      taal !== 'nl' && familie && typeof familie.naam === 'string'
        ? localizeBiddingFamilyName(familie.id, taal) ||
          localizeBiddingFamilyName(familieNaamRaw, taal)
        : localizeBiddingFamilyName(familieNaamRaw, taal);
    const regelNaam = resolveBiedTekst(regel.naam, taal) || regel.id;
    const bodWeergave = taal === 'nl' ? regel.bod : formatBod(regel.bod, taal);
    return {
      id: regel.id,
      name: `${regelNaam} (${bodWeergave})`,
      category: 'CUSTOM_SYSTEM_RULES',
      categoryLabel: familieNaam,
      status: 'implemented',
      description: resolveBiedTekst(regel.beschrijving, taal) || regelNaam,
      source: `${systeem.naam} — ${familieNaam}`,
      ruleCode: regel.id,
      familieId: regel.familieId,
      familieNaam,
      isCustomRule: true,
    };
  });

  return [...customItems, ...baseCatalog];
}

export function getImplementedRules(
  systeem?: BiedSysteem,
  taal: OndersteundeTaal = 'nl'
): BiddingRuleCatalogItem[] {
  return getBiddingRuleCatalog(systeem, taal).filter((item) => item.status === 'implemented');
}

export function getPlannedRules(
  systeem?: BiedSysteem,
  taal: OndersteundeTaal = 'nl'
): BiddingRuleCatalogItem[] {
  return getBiddingRuleCatalog(systeem, taal).filter((item) => item.status === 'planned');
}

export interface BiddingRuleCatalogStats {
  total: number;
  implemented: number;
  planned: number;
  implementedPercentage: number;
}

export function getBiddingRuleCatalogStats(
  systeem?: BiedSysteem,
  taal: OndersteundeTaal = 'nl'
): BiddingRuleCatalogStats {
  const catalog = getBiddingRuleCatalog(systeem, taal);
  const total = catalog.length;
  const implemented = catalog.filter((item) => item.status === 'implemented').length;
  const planned = catalog.filter((item) => item.status === 'planned').length;
  const implementedPercentage = total > 0 ? Math.round((implemented / total) * 100) : 0;

  return {
    total,
    implemented,
    planned,
    implementedPercentage,
  };
}

