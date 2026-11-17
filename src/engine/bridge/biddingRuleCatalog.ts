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
    description: 'Natuurlijke openingen op 1-niveau: 15-17 SA met evenwichtige hand, of 12-19 HCP met 4/5-kaart in kleur.',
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
    description: 'Eerste en tweede controle (Aas, Heer, Singleton, Renonce) bieden op 4-niveau na vaststellen van een troeffit.',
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
    description: 'Zar Petkov formule: HCP + controls + (L1 + L2) + (L1 - L4). Geeft geavanceerd inzicht in distributiekracht bij openingen (26+ ZAR).',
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
];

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
  systeem?: BiedSysteem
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
    const ruleName = resolveBiedTekst(jsonRegel.naam) || jsonRegel.id;
    const familieNaam = familie
      ? resolveBiedTekst(familie.naam) || familie.id
      : jsonRegel.familieId;
    const isCustomFamily = customFamilyIds.has(jsonRegel.familieId);
    const isCustomRule = customIds.has(jsonRegel.id) || isCustomFamily;

    return {
      ruleId: jsonRegel.id,
      ruleName,
      description: resolveBiedTekst(jsonRegel.beschrijving) || ruleName,
      familieId: jsonRegel.familieId,
      familieNaam,
      isCustomRule,
      isCustomFamily,
    };
  }

  const statisch = BIDDING_RULE_CATALOG.find((r) => r.id === ruleId);
  if (statisch) {
    return {
      ruleId: statisch.id,
      ruleName: statisch.name,
      description: statisch.description,
      familieId: statisch.familieId,
      familieNaam: statisch.familieNaam ?? statisch.categoryLabel,
      isCustomRule: Boolean(statisch.isCustomRule),
      isCustomFamily: false,
    };
  }

  return null;
}

export function getBiddingRuleCatalog(
  systeem?: BiedSysteem
): readonly BiddingRuleCatalogItem[] {
  if (!systeem) {
    return BIDDING_RULE_CATALOG;
  }

  const customLijst = [
    ...(systeem.customRegels ?? []),
    ...(systeem.customRules ?? []),
  ];
  if (customLijst.length === 0) {
    return BIDDING_RULE_CATALOG;
  }

  const alleFamilies = [
    ...ALLE_BASIS_FAMILIES,
    ...(systeem.customFamilies ?? []),
  ];

  const customItems: BiddingRuleCatalogItem[] = customLijst.map((regel) => {
    const familie = alleFamilies.find((f) => f.id === regel.familieId);
    const familieNaam = familie
      ? resolveBiedTekst(familie.naam) || familie.id
      : regel.familieId;
    const regelNaam = resolveBiedTekst(regel.naam) || regel.id;
    return {
      id: regel.id,
      name: `${regelNaam} (${regel.bod})`,
      category: 'CUSTOM_SYSTEM_RULES',
      categoryLabel: familieNaam,
      status: 'implemented',
      description: resolveBiedTekst(regel.beschrijving) || regelNaam,
      source: `${systeem.naam} — ${familieNaam}`,
      ruleCode: regel.id,
      familieId: regel.familieId,
      familieNaam,
      isCustomRule: true,
    };
  });

  return [...customItems, ...BIDDING_RULE_CATALOG];
}

export function getImplementedRules(systeem?: BiedSysteem): BiddingRuleCatalogItem[] {
  return getBiddingRuleCatalog(systeem).filter((item) => item.status === 'implemented');
}

export function getPlannedRules(systeem?: BiedSysteem): BiddingRuleCatalogItem[] {
  return getBiddingRuleCatalog(systeem).filter((item) => item.status === 'planned');
}

export interface BiddingRuleCatalogStats {
  total: number;
  implemented: number;
  planned: number;
  implementedPercentage: number;
}

export function getBiddingRuleCatalogStats(systeem?: BiedSysteem): BiddingRuleCatalogStats {
  const catalog = getBiddingRuleCatalog(systeem);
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

