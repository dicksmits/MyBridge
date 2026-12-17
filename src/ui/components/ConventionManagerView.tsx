import { useState, useRef, useEffect, type ReactElement, type ChangeEvent, type FormEvent } from 'react';
import {
  type BiedSysteemDefinitie,
  type ConventieFamilie,
} from '../../types/bidding';
import {
  BESCHIKBARE_BIEDSYSTEMEN,
  getActiefBiedSysteem,
  setActiefBiedSysteem,
  getActiefJsonSysteem,
  setActiefJsonSysteem,
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
  maakBiedSysteem,
} from '../../engine/biddingEngine';
import {
  resolveBiedTekst,
  type BiedRegel,
  type BiedSysteemProfiel,
  type UitkomenEnSignalerenConfig,
  type UitkomstKleurStijl,
  type UitkomstSAStijl,
  type AhTegenKleurStijl,
  type AanloopStijl,
  type AfwerpStijl,
  type TellenStijl,
  normaliseerUitkomenEnSignaleren,
} from '../../engine/biddingSchema';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  CONVENTIE_CATALOGUS_CATEGORIEEN,
  CONVENTIE_CONFLICT_MATRIX,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
  bouwConventieCatalogus,
  genereerConventieCatalogusMarkdown,
  detecteerSysteemConflicten,
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
  haalAlleSysteemFamiliesOp,
  haalFamiliesVoorHoofdstuk,
  maakOfBewerkCustomFamilieInProfiel,
  verwijderCustomFamilieUitProfiel,
  maakOfBewerkCustomRegelInProfiel,
  verwijderCustomRegelUitProfiel,
  werkSysteemMetadataBijInProfiel,
  verwijderEigenSysteemVeilig,
  wisselFamilieOptieInProfiel,
  type DetailTabId,
  type SysteemConflict,
} from '../../engine/systemCardHelpers';
import { useTranslation } from '../../i18n';
import { formatBod } from '../../i18n/bridgeFormat';
import {
  SysteemkaartPdfView,
  type SysteemkaartPdfVariant,
} from './convention/SysteemkaartPdfView';
import { ConventieJsonEditor } from './convention/ConventieJsonEditor';
import { ConventieBibliotheekView } from './convention/ConventieBibliotheekView';
import { CustomConventionsPanel } from './convention/CustomConventionsPanel';
import {
  NbbBscHomPanel,
  NbbBscHomStatusBadge,
  NbbBscHomUitlegBlok,
} from './convention/NbbBscHomPanel';
import { valideerNbbBscHom2025 } from '../../engine/bidding/nbbBscHomValidator';
import {
  VOORBEELD_BIEDSYSTEMEN,
  downloadVoorbeeldBiedSysteem,
} from '../../data/examplesRegistry';

export {
  SYSTEEMKAART_HOOFDSTUKKEN,
  CONVENTIE_CATALOGUS_CATEGORIEEN,
  CONVENTIE_CONFLICT_MATRIX,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
  bouwConventieCatalogus,
  genereerConventieCatalogusMarkdown,
  detecteerSysteemConflicten,
  maakOfBewerkCustomFamilieInProfiel,
  verwijderCustomFamilieUitProfiel,
  maakOfBewerkCustomRegelInProfiel,
  verwijderCustomRegelUitProfiel,
  werkSysteemMetadataBijInProfiel,
  verwijderEigenSysteemVeilig,
  wisselFamilieOptieInProfiel,
  type SysteemConflict,
};

export type KleurNaam = 'klaveren' | 'ruiten' | 'harten' | 'schoppen';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../../data/bidding';
import {
  UserBiddingSystemStore,
  userBiddingSystemStore,
} from '../../storage/userBiddingSystemStore';
import { userPreferencesStore } from '../../stores/userPreferencesStore';
import {
  voegSysteemRegelsSamen,
  isFamilieActiefVoorSysteem,
} from '../../engine/jsonBiddingEngine';
import {
  ShieldCheck,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  X,
  Database,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Upload,
  Download,
  RotateCcw,
  Trash2,
  Printer,
  Plus,
  Sliders,
  FileText,
  FolderOpen,
  Code2,
  Pencil,
  MoreVertical,
} from 'lucide-react';

export interface InfoTooltipProps {
  tekst?: string | null;
  titel?: string;
  testId?: string;
  initieelOpen?: boolean;
}

export function InfoTooltip({
  tekst,
  titel,
  testId,
  initieelOpen = false,
}: InfoTooltipProps): ReactElement | null {
  const { t } = useTranslation();
  const [gepind, setGepind] = useState<boolean>(initieelOpen);
  const [zweeft, setZweeft] = useState<boolean>(false);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const open = gepind || zweeft;

  useEffect(() => {
    if (!gepind || typeof document === 'undefined') return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setGepind(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGepind(false);
        setZweeft(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [gepind]);

  const tooltipTekst = typeof tekst === 'string' ? tekst.trim() : '';
  if (!tooltipTekst) return null;

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center align-middle shrink-0"
      onMouseEnter={() => setZweeft(true)}
      onMouseLeave={() => setZweeft(false)}
    >
      <button
        type="button"
        data-testid={testId}
        aria-label={titel ? t('biedsysteem.uitlegPrefix', { titel }) : t('biedsysteem.uitlegLabel')}
        aria-expanded={open}
        onFocus={() => setZweeft(true)}
        onBlur={() => setZweeft(false)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setGepind((prev) => !prev);
        }}
        className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
          open
            ? 'bg-emerald-600 text-white border border-emerald-600'
            : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 hover:text-emerald-800 dark:hover:text-emerald-200'
        }`}
      >
        ?
      </button>
      {open && (
        <span
          role="tooltip"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="absolute left-0 top-full mt-1.5 w-64 sm:w-72 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl text-[11px] font-normal text-slate-700 dark:text-slate-200 leading-relaxed z-40 text-left whitespace-pre-line"
        >
          {titel && (
            <span className="block font-semibold text-slate-900 dark:text-white mb-0.5">
              {titel}
            </span>
          )}
          {tooltipTekst}
        </span>
      )}
    </span>
  );
}

export interface SysteemkaartFaseDefinitie {
  nummer: 1 | 2 | 3 | 4 | 5;
  id: string;
  titel: string;
  subtitel: string;
  familieIds: string[];
}

export const SYSTEEMKAART_FASEN: readonly SysteemkaartFaseDefinitie[] = [
  {
    nummer: 1,
    id: 'algemeen-openingen',
    titel: 'Algemeen & Openingstijl',
    subtitel: '1SA-puntenrange, 2SA-opening, 4- of 5-kaart hoog, Montreal 4-4-3-2, sterke 2♣ en Zar-punten',
    familieIds: [
      'opening-1sa-15-17',
      'opening-1sa-12-14',
      'opening-2sa',
      'gambling-3sa',
      'opening-1-vijfkaart-hoog',
      'opening-1-montreal-4432',
      'opening-1-vierkaart-hoog',
      'sterke-2klaver',
      'sef-sterke-opening',
      'benji-2c-2d',
      'sterke-2d-relais',
    ],
  },
  {
    nummer: 2,
    id: 'bijbiedingen-herbiedingen',
    titel: 'Bijbiedingen & Herbiedingen',
    subtitel: 'Stayman / Puppet Stayman, Niemeijer, Jacoby / Texas / Minor Transfers, Raises, Checkback / XY-SA / Roudi, Herbiedingen, Reverse en 3e / 4e kleur',
    familieIds: [
      'stayman-klassiek',
      'puppet-stayman-1sa',
      'stayman-2sa-klassiek',
      'niemeijer-2sa',
      'jacoby-transfers',
      'texas-transfers',
      'minor-transfers-uit',
      'minor-transfers-2s-3c',
      'minor-transfers-four-suit',
      'minor-raises-natuurlijk',
      'inverted-minors',
      'major-raises-standaard',
      'bergen-raises',
      'checkback-uit',
      'checkback-nmf',
      'xy-sa',
      'roudi',
      'drury',
      'transfer-walsh-1c',
      'twee-over-een-gf',
      'derde-kleur-forcing',
      'herbiedingen',
      'reverse',
      'vierde-kleur',
    ],
  },
  {
    nummer: 3,
    id: 'volgbiedingen-preempts',
    titel: 'Volgbiedingen & Informatiedoublet',
    subtitel:
      '1- en 2-niveau kleurvolgbod, Take-out doublet, Zwakke Twee, Ogust, Muiderberg en 3-niveau preëmpts',
    familieIds: [
      'volgbieden',
      'zwakke-sprongvolgbiedingen',
      'intermediate-sprongvolgbiedingen',
      'michaels-unusual-2sa',
      'ghestem',
      'informatiedoublet',
      'negatief-doublet',
      'steun-doublet',
      'responsief-doublet',
      'heropenings-doublet',
      'maximaal-doublet',
      'muiderberg',
      'multi-2d',
      'zwakke-twee',
      'zwakke-twee-5-6-ogust',
      'preempts-normaal',
      'preempts-agressief',
      'verdediging-multi-muiderberg',
      'truscott-jordan-2sa',
    ],
  },
  {
    nummer: 4,
    id: 'verdediging-1sa',
    titel: 'Verdediging tegen 1SA',
    subtitel: 'Multi-Landy, Landy, Cappelletti, DONT, Strafdoublet tegen 1SA en Lebensohl na tussenbod op 1SA',
    familieIds: ['multi-landy', 'landy', 'cappelletti', 'dont', 'strafdoublet-1sa', 'lebensohl'],
  },
  {
    nummer: 5,
    id: 'slembieden',
    titel: 'Slembieden',
    subtitel: 'RKCB 4SA, Klassiek Blackwood, Avarelli 4SA, Gerber 4♣, Kwantitatieve 4SA, Gemengde Cuebids en Lightner Doublet',
    familieIds: [
      'rkcb',
      'klassiek-blackwood',
      'avarelli',
      'gerber',
      'kwantitatief-4sa',
      'gemengde-cuebids',
      'lightner-doublet',
    ],
  },
] as const;

export interface RegelParameterWijziging {
  minHcp?: number;
  maxHcp?: number;
  kleur?: KleurNaam;
  minKaartLengte?: number;
  beschrijving?: string;
  naam?: string;
}

/**
 * Past parametrische wijzigingen (minHcp, maxHcp, kaartlengte, beschrijving) toe op een eigen systeemprofiel
 * via delta-opslag (`ruleOverrides`) en bewaart het resultaat in UserBiddingSystemStore.
 */
export function pasRegelParameterToeOpProfiel(
  profiel: BiedSysteemProfiel,
  regelId: string,
  wijziging: RegelParameterWijziging,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const basisRegel = ALLE_BASIS_REGELS.find((r) => r.id === regelId);
  const bestaandeOverride = profiel.ruleOverrides?.[regelId] ?? {};
  const bestaandeCondities = {
    ...(basisRegel?.condities ?? {}),
    ...(bestaandeOverride.condities ?? {}),
  };

  if (wijziging.minHcp !== undefined || wijziging.maxHcp !== undefined) {
    const huidigHcp = bestaandeOverride.condities?.hcp ?? basisRegel?.condities.hcp ?? {};
    bestaandeCondities.hcp = {
      ...huidigHcp,
      ...(wijziging.minHcp !== undefined ? { min: wijziging.minHcp } : {}),
      ...(wijziging.maxHcp !== undefined ? { max: wijziging.maxHcp } : {}),
    };
  }

  if (wijziging.kleur && wijziging.minKaartLengte !== undefined) {
    const huidigKleur =
      bestaandeOverride.condities?.kleurLengte ?? basisRegel?.condities.kleurLengte ?? {};
    bestaandeCondities.kleurLengte = {
      ...huidigKleur,
      [wijziging.kleur]: {
        ...(huidigKleur[wijziging.kleur] ?? {}),
        min: wijziging.minKaartLengte,
      },
    };
  }

  const nieuweOverride: Partial<BiedRegel> = {
    ...bestaandeOverride,
    condities: bestaandeCondities,
    ...(wijziging.beschrijving !== undefined ? { beschrijving: wijziging.beschrijving } : {}),
    ...(wijziging.naam !== undefined ? { naam: wijziging.naam } : {}),
  };

  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    ruleOverrides: {
      ...(profiel.ruleOverrides ?? {}),
      [regelId]: nieuweOverride,
    },
  };

  return store.slaGebruikersSysteemOp(bijgewerkt);
}

export interface NieuweCustomRegelInvoer {
  id: string;
  naam: string;
  familieId: string;
  biedFase: BiedRegel['biedFase'];
  bod: string;
  prioriteit: number;
  minHcp?: number;
  maxHcp?: number;
  beschrijving?: string;
  alert?: boolean;
}

/**
 * Voegt een nieuwe eigen biedregel toe aan `customRules` van een eigen systeemprofiel
 * en valideert + bewaart deze via UserBiddingSystemStore.
 */
export function voegCustomRegelToeAanProfiel(
  profiel: BiedSysteemProfiel,
  invoer: NieuweCustomRegelInvoer,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const regelId = invoer.id.trim();
  const regelNaam = invoer.naam.trim();
  const nieuweRegel: BiedRegel = {
    id: regelId,
    naam: regelNaam,
    beschrijving: invoer.beschrijving?.trim() || regelNaam,
    familieId: invoer.familieId,
    biedFase: invoer.biedFase,
    prioriteit: invoer.prioriteit,
    condities: {
      ...(invoer.minHcp !== undefined || invoer.maxHcp !== undefined
        ? {
            hcp: {
              ...(invoer.minHcp !== undefined ? { min: invoer.minHcp } : {}),
              ...(invoer.maxHcp !== undefined ? { max: invoer.maxHcp } : {}),
            },
          }
        : {}),
    },
    bod: invoer.bod.trim().toUpperCase(),
    ...(invoer.alert ? { alert: true } : {}),
    standaardActief: true,
  };

  const bestaandeCustom = (profiel.customRules ?? []).filter((r) => r.id !== regelId);
  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    customRules: [...bestaandeCustom, nieuweRegel],
  };

  return store.slaGebruikersSysteemOp(bijgewerkt);
}

/**
 * Schakelt een conventiefamilie aan of uit in een systeemprofiel.
 * Slaat bij een eigen systeemprofiel het resultaat op in UserBiddingSystemStore.
 */
export function wisselFamilieInProfiel(
  profiel: BiedSysteemProfiel,
  familieId: string,
  actief: boolean,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const alleFamilies = haalAlleSysteemFamiliesOp(profiel);
  const doelFamilie = alleFamilies.find((f) => f.id === familieId);
  const nieuweActieveFamilies: Record<string, boolean> = {
    ...profiel.actieveFamilies,
    [familieId]: actief,
  };

  if (actief && doelFamilie?.exclusieveGroep) {
    for (const andere of alleFamilies) {
      if (andere.exclusieveGroep === doelFamilie.exclusieveGroep && andere.id !== familieId) {
        nieuweActieveFamilies[andere.id] = false;
      }
    }
  }

  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    actieveFamilies: nieuweActieveFamilies,
  };

  if (!profiel.isReadOnly && !profiel.isStandaard && !profiel.ingebouwd) {
    return store.slaGebruikersSysteemOp(bijgewerkt);
  }
  return bijgewerkt;
}

function formatHcpSamenvatting(regel: BiedRegel): string | null {
  const hcp = regel.condities.hcp;
  if (hcp && (hcp.min !== undefined || hcp.max !== undefined)) {
    if (hcp.min !== undefined && hcp.max !== undefined) {
      return `${hcp.min}–${hcp.max} HCP`;
    }
    if (hcp.min !== undefined) {
      return `${hcp.min}+ HCP`;
    }
    if (hcp.max !== undefined) {
      return `max ${hcp.max} HCP`;
    }
  }
  if (regel.condities.anyOf) {
    for (const tak of regel.condities.anyOf) {
      if (tak.hcp?.min !== undefined && tak.hcp?.max !== undefined) {
        return `${tak.hcp.min}–${tak.hcp.max} HCP`;
      }
      if (tak.hcp?.min !== undefined) {
        return `${tak.hcp.min}+ HCP`;
      }
    }
  }
  return null;
}

function formatKaartlengteSamenvatting(regel: BiedRegel): string | null {
  const kl = regel.condities.kleurLengte;
  if (!kl) return null;
  const symbolen: Record<KleurNaam, string> = {
    schoppen: '♠',
    harten: '♥',
    ruiten: '♦',
    klaveren: '♣',
  };
  const delen: string[] = [];
  for (const [kleur, range] of Object.entries(kl) as Array<[KleurNaam, { min?: number; max?: number }]>) {
    if (range?.min !== undefined) {
      delen.push(`${range.min}+ ${symbolen[kleur]}`);
    }
  }
  return delen.length > 0 ? delen.join(', ') : null;
}

function bepaalEffectieve1SARange(regels: BiedRegel[]): string {
  const sa1517 = regels.find((r) => r.id === 'opening-1sa-15-17');
  if (sa1517?.condities.hcp?.min !== undefined && sa1517.condities.hcp.max !== undefined) {
    return `${sa1517.condities.hcp.min}–${sa1517.condities.hcp.max} HCP`;
  }
  const sa1214 = regels.find((r) => r.id === 'opening-1sa-12-14');
  if (sa1214?.condities.hcp?.min !== undefined && sa1214.condities.hcp.max !== undefined) {
    return `${sa1214.condities.hcp.min}–${sa1214.condities.hcp.max} HCP`;
  }
  return '15–17 HCP';
}

export function selecteerBiedSysteemEnOpenSpeeltafel(
  systeemId: string,
  onGaNaarSpeeltafel?: (profiel: BiedSysteemProfiel) => void,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const gevonden = store.haalSysteemOp(systeemId);
  if (!gevonden) {
    throw new Error(`Biedsysteem met ID "${systeemId}" niet gevonden in de store.`);
  }
  setActiefJsonSysteem(gevonden);
  userPreferencesStore.stelActiefSysteemIn(gevonden.id, {
    nz: gevonden.id,
    ow: gevonden.id,
  });
  onGaNaarSpeeltafel?.(gevonden);
  return gevonden;
}

export interface ConventionManagerViewProps {
  actiefSysteem?: BiedSysteemDefinitie;
  geselecteerdJsonSysteemId?: string;
  initieleWeergave?: 'overzicht' | 'detail' | 'volledig';
  initieleOverzichtTab?: 'systemen' | 'conventies' | 'voorbeeldsystemen' | 'eigen-conventies';
  initieelOpenActiesMenuId?: string;
  initieleConventieId?: string;
  initieelConventieJsonOpen?: boolean;
  initieelDetailTab?: DetailTabId;
  toonRegelDetailsStandaard?: boolean;
  toonPrintWeergaveStandaard?: boolean;
  importFoutMelding?: string;
  onSysteemWissel?: (systeem: BiedSysteemDefinitie) => void;
  onGaNaarSpeeltafel?: (profiel: BiedSysteemProfiel) => void;
  onFamilieToggle?: (familieId: string, ingeschakeld: boolean) => void;
  onSluiten?: () => void;
}

export function ConventionManagerView({
  actiefSysteem: propsSysteem,
  geselecteerdJsonSysteemId,
  initieleWeergave = 'volledig',
  initieleOverzichtTab = 'systemen',
  initieelOpenActiesMenuId,
  initieleConventieId,
  initieelConventieJsonOpen = false,
  initieelDetailTab = '1-niveau-antwoorden',
  toonRegelDetailsStandaard = false,
  toonPrintWeergaveStandaard = false,
  importFoutMelding: initieleImportFout,
  onSysteemWissel,
  onGaNaarSpeeltafel,
  onFamilieToggle,
  onSluiten,
}: ConventionManagerViewProps): ReactElement {
  const { t, taal } = useTranslation();

  const [eigenSystemen, setEigenSystemen] = useState<BiedSysteemProfiel[]>(() =>
    userBiddingSystemStore.laadAlleGebruikersSystemen()
  );

  const [systeem, setSysteem] = useState<BiedSysteemDefinitie>(
    () => propsSysteem ?? getActiefBiedSysteem()
  );

  const [jsonSysteem, setJsonSysteem] = useState<BiedSysteemProfiel>(() => {
    if (geselecteerdJsonSysteemId) {
      const gevonden = userBiddingSystemStore.haalSysteemOp(geselecteerdJsonSysteemId);
      if (gevonden) return gevonden;
    }
    if (propsSysteem?.id) {
      const directGevonden = userBiddingSystemStore.haalSysteemOp(propsSysteem.id);
      if (directGevonden) return directGevonden;
    }
    if (propsSysteem?.id === 'acol') {
      return (
        INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard') ?? getActiefJsonSysteem()
      );
    }
    if (propsSysteem?.id === 'biedermeijer_rood') {
      return (
        INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen') ??
        getActiefJsonSysteem()
      );
    }
    return getActiefJsonSysteem();
  });

  const [weergave, setWeergave] = useState<'overzicht' | 'detail' | 'volledig'>(initieleWeergave);
  const [actieveOverzichtTab, setActieveOverzichtTab] = useState<
    'systemen' | 'conventies' | 'voorbeeldsystemen' | 'eigen-conventies'
  >(initieleOverzichtTab);
  const [openActiesMenuId, setOpenActiesMenuId] = useState<string | null>(
    initieelOpenActiesMenuId ?? null
  );
  const openMenuContainerRef = useRef<HTMLDivElement | null>(null);
  const [actieveDetailTab, setActieveDetailTab] = useState<DetailTabId>(initieelDetailTab);
  const [bevestigVerwijderId, setBevestigVerwijderId] = useState<string | null>(null);
  const [kloonDoelId, setKloonDoelId] = useState<string | null>(null);
  const [hernoemDoelId, setHernoemDoelId] = useState<string | null>(null);
  const [hernoemWaarde, setHernoemWaarde] = useState<string>('');
  const [bewerkSysteemNaam, setBewerkSysteemNaam] = useState<string>(() => jsonSysteem.naam);
  const [leadsForm, setLeadsForm] = useState<UitkomenEnSignalerenConfig>(() =>
    bepaalStandaardUitkomenEnSignaleren(jsonSysteem)
  );

  useEffect(() => {
    if (!openActiesMenuId || typeof document === 'undefined') return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        openMenuContainerRef.current &&
        !openMenuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenActiesMenuId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenActiesMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openActiesMenuId]);

  const [systeemIdNZ, setSysteemIdNZState] = useState<string>(() => getActiefSysteemIdNZ());
  const [systeemIdOW, setSysteemIdOWState] = useState<string>(() => getActiefSysteemIdOW());

  const [toonKloonInvoer, setToonKloonInvoer] = useState<boolean>(false);
  const [kloonNaam, setKloonNaam] = useState<string>(
    () => `${jsonSysteem.naam} ${t('biedsysteem.kopieSuffix')}`
  );
  const [importFout, setImportFout] = useState<string | null>(initieleImportFout ?? null);
  const [actieMelding, setActieMelding] = useState<string | null>(null);
  const [toonRegelDetails, setToonRegelDetails] = useState<boolean>(toonRegelDetailsStandaard);
  const [toonPrintWeergave, setToonPrintWeergave] = useState<boolean>(toonPrintWeergaveStandaard);
  const [pdfVariant, setPdfVariant] = useState<SysteemkaartPdfVariant>('uitgebreid');

  const [uitgeklapteFamilies, setUitgeklapteFamilies] = useState<Record<string, boolean>>({
    '1sa_antwoorden': true,
  });
  const [uitgeklapteJsonFamilies, setUitgeklapteJsonFamilies] = useState<Record<string, boolean>>({});
  const [bewerkRegelId, setBewerkRegelId] = useState<string | null>(null);
  const [editMinHcp, setEditMinHcp] = useState<string>('');
  const [editMaxHcp, setEditMaxHcp] = useState<string>('');
  const [editBeschrijving, setEditBeschrijving] = useState<string>('');

  // Custom regel formulier state
  const [customId, setCustomId] = useState<string>('');
  const [customNaam, setCustomNaam] = useState<string>('');
  const [customFamilieId, setCustomFamilieId] = useState<string>('opening-1sa-15-17');
  const [customBiedFase, setCustomBiedFase] = useState<BiedRegel['biedFase']>('opening');
  const [customBod, setCustomBod] = useState<string>('2D');
  const [customPrioriteit, setCustomPrioriteit] = useState<string>('85');
  const [customMinHcp, setCustomMinHcp] = useState<string>('18');
  const [customMaxHcp, setCustomMaxHcp] = useState<string>('19');
  const [customBeschrijving, setCustomBeschrijving] = useState<string>('');
  const [customAlert, setCustomAlert] = useState<boolean>(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isStandaardSysteem =
    jsonSysteem.isReadOnly === true ||
    jsonSysteem.isStandaard === true ||
    jsonSysteem.ingebouwd === true;

  const { regels: effectieveRegels, validatie } = resolveBiedSysteemRegels(jsonSysteem);
  const { alleRegels: samengevoegdeSysteemRegels } = voegSysteemRegelsSamen(
    jsonSysteem,
    ALLE_BASIS_REGELS
  );
  const conflicten = detecteerSysteemConflicten(jsonSysteem, taal);
  const nbbBscHomRapport = valideerNbbBscHom2025({
    systeem: jsonSysteem,
    regels: effectieveRegels,
    families: haalAlleSysteemFamiliesOp(jsonSysteem),
    taal,
  });
  const alleBeschikbareSystemen = [...INGEBOUWDE_JSON_SYSTEMEN, ...eigenSystemen];

  const verversEigenSystemen = () => {
    setEigenSystemen(userBiddingSystemStore.laadAlleGebruikersSystemen());
  };

  const handleKiesEnSpeelSysteem = (systeemId: string) => {
    try {
      const gekozen = selecteerBiedSysteemEnOpenSpeeltafel(
        systeemId,
        onGaNaarSpeeltafel,
        userBiddingSystemStore
      );
      setJsonSysteem(gekozen);
      setSysteemIdNZState(getActiefSysteemIdNZ());
      setSysteemIdOWState(getActiefSysteemIdOW());
      setKloonNaam(`${gekozen.naam} ${t('biedsysteem.kopieSuffix')}`);
      setImportFout(null);
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.systeemKiezenMislukt')
      );
    }
  };

  const handleSysteemKiezen = (systeemId: string) => {
    const gekozenLegacy = BESCHIKBARE_BIEDSYSTEMEN.find((s) => s.id === systeemId);
    if (gekozenLegacy) {
      setSysteem(gekozenLegacy);
      setActiefBiedSysteem(gekozenLegacy);
      const nieuwJson = getActiefJsonSysteem();
      setJsonSysteem(nieuwJson);
      setSysteemIdNZState(getActiefSysteemIdNZ());
      setSysteemIdOWState(getActiefSysteemIdOW());
      setKloonNaam(`${nieuwJson.naam} ${t('biedsysteem.kopieSuffix')}`);
      onSysteemWissel?.(gekozenLegacy);
      onGaNaarSpeeltafel?.(nieuwJson);
      return;
    }
    handleKiesEnSpeelSysteem(systeemId);
  };

  const handleJsonSysteemKiezen = (jsonId: string) => {
    const gekozen = userBiddingSystemStore.haalSysteemOp(jsonId);
    if (!gekozen) return;
    setJsonSysteem(gekozen);
    setActiefJsonSysteem(gekozen);
    userPreferencesStore.stelActiefSysteemIn(gekozen.id, {
      nz: gekozen.id,
      ow: gekozen.id,
    });
    setSysteemIdNZState(getActiefSysteemIdNZ());
    setSysteemIdOWState(getActiefSysteemIdOW());
    setKloonNaam(`${gekozen.naam} ${t('biedsysteem.kopieSuffix')}`);
    setImportFout(null);
  };

  const handleKiesSysteemNZ = (id: string) => {
    setActiefSysteemIdNZ(id);
    setSysteemIdNZState(getActiefSysteemIdNZ());
  };

  const handleKiesSysteemOW = (id: string) => {
    setActiefSysteemIdOW(id);
    setSysteemIdOWState(getActiefSysteemIdOW());
  };

  const handleKloonSysteem = () => {
    try {
      const doelNaam =
        kloonNaam.trim() || `${jsonSysteem.naam} ${t('biedsysteem.kopieSuffix')}`;
      const gekloond = userBiddingSystemStore.kloneBiedSysteem(jsonSysteem.id, doelNaam);
      verversEigenSystemen();
      setJsonSysteem(gekloond);
      setActiefJsonSysteem(gekloond);
      setToonKloonInvoer(false);
      setImportFout(null);
      setActieMelding(
        t('biedsysteem.meldingen.eigenSysteemAangemaakt', { naam: gekloond.naam })
      );
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.klonenMislukt')
      );
    }
  };

  const handleExporteerJson = () => {
    try {
      const jsonStr = userBiddingSystemStore.exporteerSysteemNaarJson(jsonSysteem.id);
      if (typeof window !== 'undefined' && typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${jsonSysteem.id}.json`;
        link.click();
        URL.revokeObjectURL(url);
      }
      setActieMelding(
        t('biedsysteem.meldingen.systeemGeexporteerd', { naam: jsonSysteem.naam })
      );
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.exporterenMislukt')
      );
    }
  };

  const handleImportBestand = (e: ChangeEvent<HTMLInputElement>) => {
    const bestand = e.target.files?.[0];
    e.target.value = '';
    if (!bestand) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const inhoud = typeof reader.result === 'string' ? reader.result : '';
        const geimporteerd = userBiddingSystemStore.importeerSysteemUitJson(inhoud);
        verversEigenSystemen();
        setJsonSysteem(geimporteerd);
        setActiefJsonSysteem(geimporteerd);
        setImportFout(null);
        setActieMelding(
          t('biedsysteem.meldingen.systeemGeimporteerd', { naam: geimporteerd.naam })
        );
      } catch (err) {
        setImportFout(
          err instanceof Error ? err.message : t('biedsysteem.meldingen.ongeldigJsonImport')
        );
      }
    };
    reader.readAsText(bestand);
  };

  const handleLaadVoorbeeldSysteem = (voorbeeldData: unknown) => {
    try {
      const geimporteerd = userBiddingSystemStore.importeerSysteemUitJson(
        JSON.stringify(voorbeeldData)
      );
      verversEigenSystemen();
      setJsonSysteem(geimporteerd);
      setActiefJsonSysteem(geimporteerd);
      setActiefSysteemIdNZ(geimporteerd.id);
      setActiefSysteemIdOW(geimporteerd.id);
      setSysteemIdNZState(getActiefSysteemIdNZ());
      setSysteemIdOWState(getActiefSysteemIdOW());
      setImportFout(null);
      setActieMelding(
        t('biedsysteem.meldingen.voorbeeldsysteemToegevoegd', { naam: geimporteerd.naam })
      );
    } catch (err) {
      setImportFout(
        err instanceof Error
          ? err.message
          : t('biedsysteem.meldingen.voorbeeldsysteemLadenMislukt')
      );
    }
  };

  const handleHernoemSysteemOpOverzicht = (profiel: BiedSysteemProfiel) => {
    try {
      const bijgewerkt = werkSysteemMetadataBijInProfiel(profiel, {
        naam: hernoemWaarde,
      });
      verversEigenSystemen();
      if (jsonSysteem.id === profiel.id) {
        setJsonSysteem(bijgewerkt);
        setActiefJsonSysteem(bijgewerkt);
        setBewerkSysteemNaam(bijgewerkt.naam);
      }
      setHernoemDoelId(null);
      setImportFout(null);
      setActieMelding(
        t('biedsysteem.meldingen.systeemNaamGewijzigd', { naam: bijgewerkt.naam })
      );
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  const handleHerstelStandaard = () => {
    if (isStandaardSysteem) return;
    try {
      const hersteld = userBiddingSystemStore.herstelNaarStandaard(jsonSysteem.id);
      verversEigenSystemen();
      setJsonSysteem(hersteld);
      setActiefJsonSysteem(hersteld);
      setImportFout(null);
      setActieMelding(t('biedsysteem.meldingen.systeemHersteld', { naam: hersteld.naam }));
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.herstellenMislukt')
      );
    }
  };

  const handleVerwijderSysteem = () => {
    if (isStandaardSysteem) return;
    try {
      const verwijderdeNaam = jsonSysteem.naam;
      userBiddingSystemStore.verwijderGebruikersSysteem(jsonSysteem.id);
      verversEigenSystemen();
      const standaard = INGEBOUWDE_JSON_SYSTEMEN[0];
      setJsonSysteem(standaard);
      setActiefJsonSysteem(standaard);
      setImportFout(null);
      setActieMelding(
        t('biedsysteem.meldingen.eigenSysteemVerwijderd', { naam: verwijderdeNaam })
      );
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.verwijderenMislukt')
      );
    }
  };

  const handleToggleJsonFamilie = (familieId: string) => {
    const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
    const huidigeStatus = isFamilieActiefVoorSysteem(jsonSysteem, familieId, alleFamilies);
    try {
      const geüpdatet = wisselFamilieInProfiel(jsonSysteem, familieId, !huidigeStatus);
      verversEigenSystemen();
      setJsonSysteem(geüpdatet);
      setActiefJsonSysteem(geüpdatet);
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.familieWijzigenMislukt')
      );
    }
  };

  const handleWisselFamilieOptie = (familieId: string, optieKey: string, waarde: string) => {
    try {
      const geüpdatet = wisselFamilieOptieInProfiel(jsonSysteem, familieId, optieKey, waarde);
      verversEigenSystemen();
      setJsonSysteem(geüpdatet);
      setActiefJsonSysteem(geüpdatet);
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.optieWijzigenMislukt')
      );
    }
  };

  const handleStartBewerkRegel = (regel: BiedRegel) => {
    setBewerkRegelId(regel.id);
    setEditMinHcp(regel.condities.hcp?.min !== undefined ? String(regel.condities.hcp.min) : '');
    setEditMaxHcp(regel.condities.hcp?.max !== undefined ? String(regel.condities.hcp.max) : '');
    setEditBeschrijving(
      resolveBiedTekst(regel.beschrijving, taal) || resolveBiedTekst(regel.naam, taal)
    );
  };

  const handleSlaRegelOverrideOp = (regelId: string) => {
    try {
      const minVal = editMinHcp.trim() !== '' ? Number(editMinHcp) : undefined;
      const maxVal = editMaxHcp.trim() !== '' ? Number(editMaxHcp) : undefined;
      const bijgewerkt = pasRegelParameterToeOpProfiel(jsonSysteem, regelId, {
        ...(minVal !== undefined && !Number.isNaN(minVal) ? { minHcp: minVal } : {}),
        ...(maxVal !== undefined && !Number.isNaN(maxVal) ? { maxHcp: maxVal } : {}),
        beschrijving: editBeschrijving.trim(),
      });
      verversEigenSystemen();
      setJsonSysteem(bijgewerkt);
      setActiefJsonSysteem(bijgewerkt);
      setBewerkRegelId(null);
      setImportFout(null);
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.regelAanpassingMislukt')
      );
    }
  };

  const handleVoegCustomRegelToe = (e: FormEvent) => {
    e.preventDefault();
    try {
      const id = customId.trim() || `custom-${Date.now()}`;
      const naam =
        customNaam.trim() || t('biedsysteem.meldingen.eigenRegelNaamStandaard', { bod: customBod });
      const bijgewerkt = voegCustomRegelToeAanProfiel(jsonSysteem, {
        id,
        naam,
        familieId: customFamilieId,
        biedFase: customBiedFase,
        bod: customBod,
        prioriteit: Number(customPrioriteit) || 80,
        minHcp: customMinHcp.trim() !== '' ? Number(customMinHcp) : undefined,
        maxHcp: customMaxHcp.trim() !== '' ? Number(customMaxHcp) : undefined,
        beschrijving: customBeschrijving.trim() || naam,
        alert: customAlert,
      });
      verversEigenSystemen();
      setJsonSysteem(bijgewerkt);
      setActiefJsonSysteem(bijgewerkt);
      setCustomId('');
      setCustomNaam('');
      setCustomBeschrijving('');
      setImportFout(null);
      setActieMelding(t('biedsysteem.meldingen.eigenRegelToegevoegd', { naam }));
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.eigenRegelMislukt')
      );
    }
  };

  const handleToggleFamilie = (familieId: string) => {
    const targetFamilie = systeem.families.find((f) => f.id === familieId);
    if (!targetFamilie) return;

    const nieuweStatus = !targetFamilie.ingeschakeld;
    const geüpdatet = maakBiedSysteem(systeem, {
      [nieuweStatus ? 'ingeschakeldeFamilies' : 'uitgeschakeldeFamilies']: [familieId],
    });

    setSysteem(geüpdatet);
    setActiefBiedSysteem(geüpdatet);
    onFamilieToggle?.(familieId, nieuweStatus);
    onSysteemWissel?.(geüpdatet);
  };

  const toggleUitklappen = (familieId: string) => {
    setUitgeklapteFamilies((prev) => ({
      ...prev,
      [familieId]: !prev[familieId],
    }));
  };

  const handleToggleGerber = () => {
    const geüpdatet: BiedSysteemDefinitie = {
      ...systeem,
      basisParameters: {
        ...systeem.basisParameters,
        useGerber: !(systeem.basisParameters.useGerber ?? false),
      },
    };
    setSysteem(geüpdatet);
    setActiefBiedSysteem(geüpdatet);
    onSysteemWissel?.(geüpdatet);
  };

  const effectieve1SARange =
    propsSysteem?.id === 'acol'
      ? `${systeem.basisParameters.saMinHcp}–${systeem.basisParameters.saMaxHcp} HCP`
      : bepaalEffectieve1SARange(effectieveRegels);

  const speelt4KaartHoog =
    propsSysteem?.id === 'acol'
      ? true
      : effectieveRegels.some((r) => r.id === 'opening-1h-4krt' || r.id === 'opening-1s-4krt') &&
        systeem.basisParameters.vierKaartHoog;

  const synchroniseerActiefProfiel = (profiel: BiedSysteemProfiel, melding?: string) => {
    verversEigenSystemen();
    setJsonSysteem(profiel);
    setActiefJsonSysteem(profiel);
    setBewerkSysteemNaam(profiel.naam);
    setLeadsForm(bepaalStandaardUitkomenEnSignaleren(profiel));
    setImportFout(null);
    if (melding) setActieMelding(melding);
  };

  const handleOpenSysteemDetail = (profiel: BiedSysteemProfiel, tab?: DetailTabId) => {
    const huidigActief = getActiefJsonSysteem();
    const teOpenen = huidigActief.id === profiel.id ? huidigActief : profiel;
    synchroniseerActiefProfiel(teOpenen);
    setKloonNaam(`${teOpenen.naam} ${t('biedsysteem.kopieSuffix')}`);
    setToonPrintWeergave(false);
    setBevestigVerwijderId(null);
    setKloonDoelId(null);
    if (tab) setActieveDetailTab(tab);
    setWeergave('detail');
  };

  const handleOpenPdfVoorSysteem = (
    profiel: BiedSysteemProfiel,
    variant: SysteemkaartPdfVariant = 'uitgebreid'
  ) => {
    synchroniseerActiefProfiel(profiel);
    setPdfVariant(variant);
    setToonPrintWeergave(true);
  };

  const handleKloonVanuitId = (bronId: string, doelNaam: string, openInDetail = true) => {
    try {
      const bron = userBiddingSystemStore.haalSysteemOp(bronId);
      const naam =
        doelNaam.trim() ||
        `${bron?.naam ?? jsonSysteem.naam} ${t('biedsysteem.kopieSuffix')}`;
      let gekloond = userBiddingSystemStore.kloneBiedSysteem(bronId, naam);
      if (bronId === jsonSysteem.id && jsonSysteem.familieKeuzes) {
        gekloond = userBiddingSystemStore.slaGebruikersSysteemOp({
          ...gekloond,
          familieKeuzes: {
            ...(gekloond.familieKeuzes ?? {}),
            ...jsonSysteem.familieKeuzes,
          },
        });
      }
      synchroniseerActiefProfiel(
        gekloond,
        t('biedsysteem.meldingen.eigenSysteemAangemaakt', { naam: gekloond.naam })
      );
      setToonKloonInvoer(false);
      setKloonDoelId(null);
      if (openInDetail) {
        setWeergave('detail');
      }
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.klonenMislukt')
      );
    }
  };

  const handleExporteerVoorId = (systeemId: string, naam: string) => {
    try {
      const jsonStr = userBiddingSystemStore.exporteerSysteemNaarJson(systeemId);
      if (
        typeof window !== 'undefined' &&
        typeof Blob !== 'undefined' &&
        typeof URL.createObjectURL === 'function'
      ) {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${systeemId}.json`;
        link.click();
        URL.revokeObjectURL(url);
      }
      setActieMelding(t('biedsysteem.meldingen.systeemGeexporteerd', { naam }));
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.exporterenMislukt')
      );
    }
  };

  const handleVerwijderMetFallback = (systeemId: string) => {
    try {
      const doel = userBiddingSystemStore.haalSysteemOp(systeemId);
      verwijderEigenSysteemVeilig(systeemId);
      verversEigenSystemen();
      setSysteemIdNZState(getActiefSysteemIdNZ());
      setSysteemIdOWState(getActiefSysteemIdOW());
      const standaard = INGEBOUWDE_JSON_SYSTEMEN[0];
      synchroniseerActiefProfiel(
        standaard,
        t('biedsysteem.meldingen.eigenSysteemVerwijderd', { naam: doel?.naam ?? systeemId })
      );
      setBevestigVerwijderId(null);
      if (weergave === 'detail') {
        setWeergave('overzicht');
      }
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('biedsysteem.meldingen.verwijderenMislukt')
      );
    }
  };

  const handleSlaSysteemNaamOp = () => {
    if (isStandaardSysteem) return;
    try {
      const bijgewerkt = werkSysteemMetadataBijInProfiel(jsonSysteem, {
        naam: bewerkSysteemNaam,
      });
      synchroniseerActiefProfiel(
        bijgewerkt,
        t('biedsysteem.meldingen.systeemNaamGewijzigd', { naam: bijgewerkt.naam })
      );
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  const handleSlaUitkomenEnSignalerenOp = (e: FormEvent) => {
    e.preventDefault();
    if (isStandaardSysteem) return;
    try {
      const bijgewerkt = werkSysteemMetadataBijInProfiel(jsonSysteem, {
        uitkomenEnSignaleren: leadsForm,
      });
      synchroniseerActiefProfiel(
        bijgewerkt,
        t('biedsysteem.meldingen.hoofdstuk6Opgeslagen', {
          titel: t('systeemkaart.hoofdstuk6Titel'),
        })
      );
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  const updateGestructureerdVeld = <K extends keyof UitkomenEnSignalerenConfig>(
    veld: K,
    waarde: UitkomenEnSignalerenConfig[K]
  ) => {
    setLeadsForm((prev) => {
      const updated = { ...prev, [veld]: waarde };
      return normaliseerUitkomenEnSignaleren(updated, true);
    });
  };

  const nzSysteemNaam =
    alleBeschikbareSystemen.find((s) => s.id === systeemIdNZ)?.naam ?? systeemIdNZ;
  const owSysteemNaam =
    alleBeschikbareSystemen.find((s) => s.id === systeemIdOW)?.naam ?? systeemIdOW;

  if (weergave === 'overzicht') {
    const isSecundairSysteem = (p: BiedSysteemProfiel): boolean =>
      p.categorie === 'internationaal' || p.secundair === true;
    const primaireStandaardSystemen = INGEBOUWDE_JSON_SYSTEMEN.filter(
      (p) => !isSecundairSysteem(p)
    );
    const secundaireStandaardSystemen = INGEBOUWDE_JSON_SYSTEMEN.filter((p) =>
      isSecundairSysteem(p)
    );

    const renderSysteemKaart = (profiel: BiedSysteemProfiel) => {
      const kar = berekenSysteemKarakteristiek(profiel, taal);
      const profielBscHomRapport = valideerNbbBscHom2025({
        systeem: profiel,
        families: haalAlleSysteemFamiliesOp(profiel),
        taal,
      });
      const isStandaard = kar.isStandaard;
      const isGeimporteerd =
        !isStandaard &&
        (profiel.id.startsWith('import-') ||
          VOORBEELD_BIEDSYSTEMEN.some((v) => v.id === profiel.id) ||
          (!profiel.id.startsWith('gebruiker-') && !profiel.bronSysteemId));
      const actiefVoorNZ = systeemIdNZ === profiel.id;
      const actiefVoorOW = systeemIdOW === profiel.id;
      const attributie = profiel.attributie ?? profiel.metadata?.attributie;
      const beschrijvingTekst = profiel.beschrijving
        ? resolveBiedTekst(profiel.beschrijving, taal)
        : '';
      const attributieRegels = attributie
        ? [
            attributie.nl ? `NL: ${attributie.nl}` : null,
            attributie.en ? `EN: ${attributie.en}` : null,
            attributie.fr ? `FR: ${attributie.fr}` : null,
          ]
            .filter(Boolean)
            .join('\n')
        : '';
      const tooltipTekst = [beschrijvingTekst, attributieRegels].filter(Boolean).join('\n\n');

      const isMenuOpen = openActiesMenuId === profiel.id;
      const saKort = `${kar.saBereik.replace(/\s*HCP$/i, '').trim()} ${taal === 'en' ? 'NT' : 'SA'}`;
      const aantalConventiesTekst = `${kar.belangrijksteConventies.length} ${t('biedsysteem.conventiesLabel').toLowerCase()}`;

      return (
        <article
          key={profiel.id}
          data-testid={`systeem-overzicht-kaart-${profiel.id}`}
          className="bg-slate-50 dark:bg-slate-800/55 border border-slate-200 dark:border-slate-700/70 rounded-xl px-3.5 py-2.5 space-y-2"
        >
          <div
            data-testid={`systeem-kaart-kop-${profiel.id}`}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                  {resolveBiedTekst(profiel.naamI18n ?? profiel.naam, taal)}
                </h3>
                {tooltipTekst && (
                  <InfoTooltip
                    titel={resolveBiedTekst(profiel.naamI18n ?? profiel.naam, taal)}
                    tekst={tooltipTekst}
                    testId={`info-tooltip-systeem-${profiel.id}`}
                  />
                )}
                <span
                  data-testid={
                    isStandaard
                      ? `badge-systeem-standaard-${profiel.id}`
                      : isGeimporteerd
                        ? `badge-systeem-geimporteerd-${profiel.id}`
                        : `badge-systeem-eigen-${profiel.id}`
                  }
                  className={`text-[11px] whitespace-nowrap ${
                    isStandaard
                      ? 'font-medium text-slate-500 dark:text-slate-400'
                      : isGeimporteerd
                        ? 'font-semibold px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300'
                        : 'font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {isStandaard
                    ? t('biedsysteem.standaardBadge')
                    : isGeimporteerd
                      ? t('biedsysteem.geimporteerdBadge')
                      : t('biedsysteem.eigenBadgeKort')}
                </span>
                <NbbBscHomStatusBadge
                  rapport={profielBscHomRapport}
                  testId={`nbb-bsc-hom-badge-${profiel.id}`}
                  compact
                />
                {actiefVoorOW && (
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                    · {t('biedsysteem.kortOW')}
                  </span>
                )}
              </div>

              {/* Compacte samenvatting op één regel */}
              <div
                data-testid={`systeem-kaart-samenvatting-${profiel.id}`}
                className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-100">{saKort}</span>
                <span aria-hidden="true">·</span>
                <span>{kar.hogeKleuren}</span>
                <span aria-hidden="true">·</span>
                <span>{kar.tweeOpeningen}</span>
                <span aria-hidden="true">·</span>
                <span
                  title={kar.belangrijksteConventies.join(' · ')}
                  className="text-slate-500 dark:text-slate-400"
                >
                  {aantalConventiesTekst}
                </span>
              </div>
            </div>

            {/* Maximaal 2 zichtbare actieknoppen/status + ⋮-actiemenu */}
            <div className="flex items-center gap-2 shrink-0">
              {actiefVoorNZ ? (
                <span
                  data-testid={`badge-actief-nz-${profiel.id}`}
                  className="px-2.5 py-1 text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700/70 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t('biedsysteem.actiefNZBadge')}</span>
                </span>
              ) : (
                <button
                  type="button"
                  data-testid={`btn-kies-en-speel-${profiel.id}`}
                  onClick={() => handleKiesEnSpeelSysteem(profiel.id)}
                  className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t('biedsysteem.kiesEnSpeel')}</span>
                </button>
              )}

              <button
                type="button"
                data-testid={`btn-open-systeem-${profiel.id}`}
                onClick={() => handleOpenSysteemDetail(profiel)}
                className="px-2.5 py-1 text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{t('biedsysteem.openenKnop')}</span>
              </button>

              <div
                ref={isMenuOpen ? openMenuContainerRef : undefined}
                className="relative"
              >
                <button
                  type="button"
                  data-testid={`btn-meer-acties-${profiel.id}`}
                  aria-haspopup="menu"
                  aria-expanded={isMenuOpen}
                  aria-label={`${t('biedsysteem.meerActiesLabel')} ${resolveBiedTekst(profiel.naamI18n ?? profiel.naam, taal)}`}
                  onClick={() =>
                    setOpenActiesMenuId((prev) => (prev === profiel.id ? null : profiel.id))
                  }
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {isMenuOpen && (
                  <div
                    role="menu"
                    data-testid={`systeem-acties-menu-${profiel.id}`}
                    className="absolute right-0 top-full mt-1.5 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1 z-30"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      data-testid={`btn-pdf-kort-${profiel.id}`}
                      onClick={() => {
                        setOpenActiesMenuId(null);
                        handleOpenPdfVoorSysteem(profiel, 'kort');
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      <span>{t('biedsysteem.korteSysteemkaartPdfKnop')}</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid={`btn-pdf-systeem-${profiel.id}`}
                      onClick={() => {
                        setOpenActiesMenuId(null);
                        handleOpenPdfVoorSysteem(profiel, 'uitgebreid');
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      <span>{t('biedsysteem.uitgebreideSysteemkaartPdfKnop')}</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid={`btn-kloon-systeem-${profiel.id}`}
                      onClick={() => {
                        setOpenActiesMenuId(null);
                        setKloonNaam(`${profiel.naam} ${t('biedsysteem.kopieSuffix')}`);
                        setKloonDoelId((prev) => (prev === profiel.id ? null : profiel.id));
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      <span>{t('biedsysteem.kloonKnop')}</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid={`btn-exporteer-systeem-${profiel.id}`}
                      onClick={() => {
                        setOpenActiesMenuId(null);
                        handleExporteerVoorId(profiel.id, profiel.naam);
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      <span>{t('biedsysteem.exporteerJsonKnop')}</span>
                    </button>

                    {!isStandaard && (
                      <>
                        <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                        <button
                          type="button"
                          role="menuitem"
                          data-testid={`btn-hernoem-systeem-${profiel.id}`}
                          onClick={() => {
                            setOpenActiesMenuId(null);
                            setHernoemWaarde(profiel.naam);
                            setHernoemDoelId((prev) => (prev === profiel.id ? null : profiel.id));
                          }}
                          className="w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                          <span>{t('biedsysteem.hernoemKnop')}</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          data-testid={`btn-verwijder-systeem-${profiel.id}`}
                          onClick={() => {
                            setOpenActiesMenuId(null);
                            setBevestigVerwijderId(profiel.id);
                          }}
                          aria-label={`${t('biedsysteem.verwijderSysteemKnop')} ${profiel.naam}`}
                          className="w-full px-3 py-2 text-left text-xs text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/60 flex items-center gap-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('biedsysteem.verwijderSysteemKnop')}</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Inline hernoemen */}
          {!isStandaard && hernoemDoelId === profiel.id && (
            <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                data-testid={`input-hernoem-systeem-${profiel.id}`}
                value={hernoemWaarde}
                onChange={(e) => setHernoemWaarde(e.target.value)}
                aria-label={t('biedsysteem.systeemNaamLabel')}
                className="flex-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-3 py-1.5"
              />
              <button
                type="button"
                data-testid={`btn-bevestig-hernoem-${profiel.id}`}
                onClick={() => handleHernoemSysteemOpOverzicht(profiel)}
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer whitespace-nowrap"
              >
                {t('biedsysteem.systeemNaamOpslaan')}
              </button>
              <button
                type="button"
                onClick={() => setHernoemDoelId(null)}
                className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
              >
                {t('algemeen.annuleren')}
              </button>
            </div>
          )}

          {/* Inline kloon-invoer */}
          {kloonDoelId === profiel.id && (
            <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={kloonNaam}
                onChange={(e) => setKloonNaam(e.target.value)}
                className="flex-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-3 py-1.5"
              />
              <button
                type="button"
                onClick={() => handleKloonVanuitId(profiel.id, kloonNaam, true)}
                className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer whitespace-nowrap"
              >
                {t('algemeen.bevestigen')}
              </button>
              <button
                type="button"
                onClick={() => setKloonDoelId(null)}
                className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
              >
                {t('algemeen.annuleren')}
              </button>
            </div>
          )}

          {/* Inline bevestiging voor verwijderen */}
          {!isStandaard && bevestigVerwijderId === profiel.id && (
            <div
              data-testid={`bevestig-verwijderen-${profiel.id}`}
              className="pt-2.5 border-t border-red-200 dark:border-red-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-red-700 dark:text-red-200"
            >
              <span>
                {t('biedsysteem.bevestigVerwijderenVraag', { naam: profiel.naam })}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid={`btn-bevestig-verwijderen-${profiel.id}`}
                  onClick={() => handleVerwijderMetFallback(profiel.id)}
                  className="px-3 py-1 bg-red-600 dark:bg-red-700 hover:bg-red-500 dark:hover:bg-red-600 text-white font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {t('algemeen.bevestigen')}
                </button>
                <button
                  type="button"
                  onClick={() => setBevestigVerwijderId(null)}
                  className="px-3 py-1 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {t('algemeen.annuleren')}
                </button>
              </div>
            </div>
          )}
        </article>
      );
    };

    return (
      <div
        data-testid="convention-manager-view"
        className="max-w-5xl mx-auto p-4 sm:p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 space-y-4"
      >
        {/* Rustige underline-tabbalk (Biedsystemen, Conventies, Voorbeeldsystemen) + ?-tooltip */}
        <div
          data-testid="biedsysteem-overzicht-tabbalk"
          className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 print:hidden"
        >
          <nav
            role="tablist"
            aria-label={t('biedsysteem.overzichtTitel')}
            className="inline-flex flex-wrap items-center gap-1 sm:gap-2 max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={actieveOverzichtTab === 'systemen'}
              data-testid="overzicht-tab-systemen"
              onClick={() => setActieveOverzichtTab('systemen')}
              className={`min-h-[40px] inline-flex items-center px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                actieveOverzichtTab === 'systemen'
                  ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              {t('biedsysteem.overzichtTitel')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={actieveOverzichtTab === 'conventies'}
              data-testid="overzicht-tab-conventies"
              onClick={() => setActieveOverzichtTab('conventies')}
              className={`min-h-[40px] inline-flex items-center px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                actieveOverzichtTab === 'conventies'
                  ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              {t('biedsysteem.conventiesTab')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={actieveOverzichtTab === 'voorbeeldsystemen'}
              data-testid="overzicht-tab-voorbeeldsystemen"
              onClick={() => setActieveOverzichtTab('voorbeeldsystemen')}
              className={`min-h-[40px] inline-flex items-center px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                actieveOverzichtTab === 'voorbeeldsystemen'
                  ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              {t('biedsysteem.voorbeeldsystemenTab')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={actieveOverzichtTab === 'eigen-conventies'}
              data-testid="overzicht-tab-eigen-conventies"
              onClick={() => setActieveOverzichtTab('eigen-conventies')}
              className={`min-h-[40px] inline-flex items-center px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                actieveOverzichtTab === 'eigen-conventies'
                  ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              {t('biedsysteem.eigenConventiesTab')}
            </button>
          </nav>

          <div className="flex items-center gap-2 mb-1 shrink-0">
            <InfoTooltip
              titel={t('biedsysteem.overzichtTitel')}
              tekst={t('biedsysteem.overzichtSubtitel')}
              testId="info-tooltip-overzicht"
            />
            {onSluiten && (
              <button
                type="button"
                onClick={onSluiten}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                aria-label={t('algemeen.sluiten')}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Meldingen */}
        {importFout && (
          <div
            data-testid="import-foutmelding"
            role="alert"
            className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-200 text-xs flex items-start justify-between gap-3 print:hidden"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <span>{importFout}</span>
            </div>
            <button
              type="button"
              onClick={() => setImportFout(null)}
              className="text-red-700 dark:text-red-300 hover:text-red-900 dark:hover:text-white cursor-pointer"
              aria-label={t('algemeen.sluiten')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {actieMelding && (
          <div
            data-testid="actie-melding"
            className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between gap-2 print:hidden"
          >
            <span>{actieMelding}</span>
            <button
              type="button"
              onClick={() => setActieMelding(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-white cursor-pointer"
              aria-label={t('algemeen.sluiten')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Optionele A4 Systeemkaart (PDF) weergave */}
        {toonPrintWeergave && (
          <SysteemkaartPdfView
            profiel={jsonSysteem}
            systeemNaamNZ={nzSysteemNaam}
            systeemNaamOW={owSysteemNaam}
            variant={pdfVariant}
            onVariantWissel={setPdfVariant}
            onSluiten={() => setToonPrintWeergave(false)}
          />
        )}

        {actieveOverzichtTab === 'conventies' ? (
          /* Tab 2: Conventiebibliotheek & Bieddefinities */
          <ConventieBibliotheekView
            initieleConventieId={initieleConventieId}
            initieelJsonOpen={initieelConventieJsonOpen}
          />
        ) : actieveOverzichtTab === 'eigen-conventies' ? (
          /* Tab 4: Modulaire Eigen Conventies (JSON) */
          <CustomConventionsPanel />
        ) : actieveOverzichtTab === 'voorbeeldsystemen' ? (
          /* Tab 3: Voorbeeldsystemen inladen */
          <section
            data-testid="sectie-voorbeeldsystemen"
            className="space-y-3 print:hidden"
          >
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {t('biedsysteem.voorbeeldsystemenLadenTitel')}
              </p>
              <InfoTooltip
                titel={t('biedsysteem.voorbeeldsystemenTooltipTitel')}
                tekst={t('biedsysteem.voorbeeldsystemenTooltipTekst')}
                testId="info-tooltip-voorbeeldsystemen"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {VOORBEELD_BIEDSYSTEMEN.map((sys) => {
                const isPrecision = sys.id === 'modern-standard-precision';
                const sysBeschrijving =
                  taal === 'nl'
                    ? sys.korteBeschrijving
                    : resolveBiedTekst(sys.data.beschrijving, taal) || sys.korteBeschrijving;
                return (
                  <article
                    key={sys.id}
                    className="bg-slate-50 dark:bg-slate-800/55 border border-slate-200 dark:border-slate-700/70 rounded-xl p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {sys.titel}
                      </h4>
                      <InfoTooltip
                        titel={sys.titel}
                        tekst={sysBeschrijving}
                        testId={`info-tooltip-voorbeeld-${sys.id}`}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid={
                          isPrecision
                            ? 'btn-laad-voorbeeld-precision'
                            : 'btn-laad-voorbeeld-bridge-tv'
                        }
                        onClick={() => handleLaadVoorbeeldSysteem(sys.data)}
                        className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('biedsysteem.toevoegenKnop')}</span>
                      </button>
                      <button
                        type="button"
                        data-testid={
                          isPrecision
                            ? 'btn-download-voorbeeld-precision'
                            : 'btn-download-voorbeeld-bridge-tv'
                        }
                        onClick={() => downloadVoorbeeldBiedSysteem(sys.id)}
                        className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('biedsysteem.downloadJsonKnop')}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : (
          /* Tab 1: Actieve systeemkeuze (NZ / OW) + Importeer JSON + Eigen/Geïmporteerd vs Standaard */
          <div className="space-y-5 print:hidden">
            {/* Actieve systeemkeuze Wij (NZ) / Zij (OW) + Importeer JSON */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-xl px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="overview-select-nz"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    {t('biedsysteem.onsSysteemNZ')}
                  </label>
                  <select
                    id="overview-select-nz"
                    data-testid="select-systeem-nz"
                    value={systeemIdNZ}
                    onChange={(e) => handleKiesSysteemNZ(e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    {alleBeschikbareSystemen.map((s) => (
                      <option key={s.id} value={s.id}>
                        {resolveBiedTekst(s.naamI18n ?? s.naam, taal)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="overview-select-ow"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    {t('biedsysteem.tegenpartijOW')}
                  </label>
                  <select
                    id="overview-select-ow"
                    data-testid="select-systeem-ow"
                    value={systeemIdOW}
                    onChange={(e) => handleKiesSysteemOW(e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    {alleBeschikbareSystemen.map((s) => (
                      <option key={s.id} value={s.id}>
                        {resolveBiedTekst(s.naamI18n ?? s.naam, taal)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportBestand}
                  className="hidden"
                  data-testid="input-importeer-json"
                />
                <button
                  type="button"
                  data-testid="btn-importeer-json"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {t('biedsysteem.importeerJsonKnop')}
                </button>
              </div>
            </div>

            {/* Sectie 1: Eigen & Geïmporteerde systemen (bovenin) */}
            <section data-testid="sectie-eigen-systemen" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 tabular-nums">
                  {t('biedsysteem.eigenEnGeimporteerdeSystemen')} ({eigenSystemen.length})
                </h3>
              </div>
              {eigenSystemen.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/35 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5">
                  {t('biedsysteem.geenEigenSystemenHint')}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5">
                  {eigenSystemen.map(renderSysteemKaart)}
                </div>
              )}
            </section>

            {/* Sectie 2: Standaardsystemen (onderin) */}
            <section className="space-y-2.5 pt-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 tabular-nums">
                {t('biedsysteem.standaardSystemenSectie')} ({primaireStandaardSystemen.length})
              </h3>
              <div data-testid="sectie-primaire-systemen" className="grid grid-cols-1 gap-2.5">
                {primaireStandaardSystemen.map(renderSysteemKaart)}
              </div>
            </section>

            {secundaireStandaardSystemen.length > 0 && (
              <section data-testid="sectie-internationale-systemen" className="space-y-2.5 pt-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('biedsysteem.overigeInternationaleSystemen')}
                </h3>
                <div className="grid grid-cols-1 gap-2.5">
                  {secundaireStandaardSystemen.map(renderSysteemKaart)}
                </div>
              </section>
            )}

            <div className="pt-1">
              <NbbBscHomUitlegBlok testId="nbb-bsc-hom-overzicht-uitleg" />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (weergave === 'detail') {
    const detailKarakteristiek = berekenSysteemKarakteristiek(jsonSysteem, taal);
    const huidigHoofdstuk = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === actieveDetailTab);

    return (
      <div
        data-testid="convention-manager-view"
        className="max-w-5xl mx-auto p-4 sm:p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 space-y-5"
      >
        {/* Detailscherm Header */}
        <header className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="btn-terug-naar-overzicht"
              onClick={() => {
                setToonPrintWeergave(false);
                setWeergave('overzicht');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('biedsysteem.terugNaarOverzicht')}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="btn-pdf-kort-detail"
                onClick={() => {
                  setPdfVariant('kort');
                  setToonPrintWeergave(true);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                {t('biedsysteem.korteSysteemkaartPdfKnop')}
              </button>
              <button
                type="button"
                data-testid="btn-print-systeemkaart"
                onClick={() => {
                  setPdfVariant('uitgebreid');
                  setToonPrintWeergave(true);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                {t('biedsysteem.uitgebreideSysteemkaartPdfKnop')}
              </button>
              <button
                type="button"
                data-testid="btn-klone-systeem"
                onClick={() =>
                  handleKloonVanuitId(
                    jsonSysteem.id,
                    `${jsonSysteem.naam} ${t('biedsysteem.kopieSuffix')}`,
                    true
                  )
                }
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                {t('biedsysteem.kloonKnop')}
              </button>
              <button
                type="button"
                data-testid="btn-exporteer-json"
                onClick={() => handleExporteerVoorId(jsonSysteem.id, jsonSysteem.naam)}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                {t('biedsysteem.exporteerJsonKnop')}
              </button>
              {!isStandaardSysteem && (
                <>
                  <button
                    type="button"
                    data-testid="btn-herstel-standaard"
                    onClick={handleHerstelStandaard}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t('algemeen.herstellen')}
                  </button>
                  <button
                    type="button"
                    data-testid={`btn-verwijder-systeem-${jsonSysteem.id}`}
                    onClick={() => setBevestigVerwijderId(jsonSysteem.id)}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/70 text-red-600 dark:text-red-300 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('biedsysteem.verwijderSysteemKnop')}
                  </button>
                </>
              )}
            </div>
          </div>

          {!isStandaardSysteem && bevestigVerwijderId === jsonSysteem.id && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 flex items-center justify-between gap-2 text-xs text-red-800 dark:text-red-200">
              <span>{t('biedsysteem.bevestigVerwijderenVraag', { naam: jsonSysteem.naam })}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleVerwijderMetFallback(jsonSysteem.id)}
                  className="px-3 py-1 bg-red-600 dark:bg-red-700 hover:bg-red-500 dark:hover:bg-red-600 text-white font-semibold rounded cursor-pointer"
                >
                  {t('algemeen.bevestigen')}
                </button>
                <button
                  type="button"
                  onClick={() => setBevestigVerwijderId(null)}
                  className="px-3 py-1 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded cursor-pointer"
                >
                  {t('algemeen.annuleren')}
                </button>
              </div>
            </div>
          )}

          {/* Systeemtitel (bewerkbaar voor eigen systemen) + kernkarakteristiek */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              {isStandaardSysteem ? (
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">{resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam, taal)}</h2>
                  {jsonSysteem.beschrijving && (
                    <InfoTooltip
                      titel={resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam, taal)}
                      tekst={resolveBiedTekst(jsonSysteem.beschrijving, taal)}
                      testId="info-tooltip-detail-systeem"
                    />
                  )}
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    · {t('biedsysteem.standaardBadge')}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex-1 min-w-[220px]">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
                      <span>{t('biedsysteem.systeemNaamLabel')}</span>
                      {jsonSysteem.beschrijving && (
                        <InfoTooltip
                          titel={jsonSysteem.naam}
                          tekst={resolveBiedTekst(jsonSysteem.beschrijving, taal)}
                          testId="info-tooltip-detail-systeem"
                        />
                      )}
                    </span>
                    <input
                      type="text"
                      data-testid="input-systeem-naam"
                      value={bewerkSysteemNaam}
                      onChange={(e) => setBewerkSysteemNaam(e.target.value)}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </label>
                  <button
                    type="button"
                    data-testid="btn-opslaan-systeem-naam"
                    onClick={handleSlaSysteemNaamOp}
                    className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    {t('biedsysteem.systeemNaamOpslaan')}
                  </button>
                </div>
              )}
            </div>

            {isStandaardSysteem ? (
              <div className="text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {t('biedsysteem.aantalRegels', { aantal: detailKarakteristiek.actieveRegelsAantal })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">{detailKarakteristiek.saBereik}</strong>
                <span aria-hidden="true">·</span>
                <span>{detailKarakteristiek.hogeKleuren}</span>
                <span aria-hidden="true">·</span>
                <span>{t('biedsysteem.aantalRegels', { aantal: detailKarakteristiek.actieveRegelsAantal })}</span>
              </div>
            )}
          </div>
        </header>

        {/* Meldingen & Conflicten */}
        {importFout && (
          <div
            data-testid="import-foutmelding"
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-200 text-xs flex items-center justify-between gap-3 print:hidden"
          >
            <span>{importFout}</span>
            <button type="button" onClick={() => setImportFout(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {actieMelding && (
          <div
            data-testid="actie-melding"
            className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between print:hidden"
          >
            <span>{actieMelding}</span>
            <button type="button" onClick={() => setActieMelding(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {conflicten.length > 0 && (
          <div
            data-testid="systeem-conflict-waarschuwing"
            role="alert"
            className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-600/50 space-y-1 text-xs text-amber-900 dark:text-amber-100 print:hidden"
          >
            {conflicten.map((c) => (
              <div key={c.id}>
                <strong className="text-amber-950 dark:text-amber-200">{c.titel}:</strong> {c.uitleg}
              </div>
            ))}
          </div>
        )}

        <NbbBscHomPanel rapport={nbbBscHomRapport} />

        {toonPrintWeergave && (
          <SysteemkaartPdfView
            profiel={jsonSysteem}
            systeemNaamNZ={nzSysteemNaam}
            systeemNaamOW={owSysteemNaam}
            variant={pdfVariant}
            onVariantWissel={setPdfVariant}
            onSluiten={() => setToonPrintWeergave(false)}
          />
        )}

        {isStandaardSysteem ? (
          /* Vaste standaardsystemen: rustige samenvatting + uitsluitend toegestane varianten + duidelijke kloonknop */
          <div className="space-y-4 print:hidden">
            <section
              data-testid="vast-systeem-samenvatting"
              className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4 text-xs"
            >
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-700/60 pb-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {t('biedsysteem.vasteSamenvattingTitel')}
                </h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('biedsysteem.saBereik')}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{detailKarakteristiek.saBereik}</span>
                </div>
                <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('biedsysteem.hogeKleuren')}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{detailKarakteristiek.hogeKleuren}</span>
                </div>
                <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('biedsysteem.tweeOpeningen')}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{detailKarakteristiek.tweeOpeningen}</span>
                </div>
                <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('biedsysteem.conventiesLabel')}</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {detailKarakteristiek.belangrijksteConventies.slice(0, 5).join(' · ') || '—'}
                  </span>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-2.5">
                <h4 className="font-semibold text-slate-800 dark:text-slate-200">
                  {t('systeemkaart.hoofdstuk6Titel')}
                </h4>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.uitkomstTegenKleur')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.uitkomstTegenKleur}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.uitkomstTegenSA')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.uitkomstTegenSA}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.aanloopSignaal')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.aanloopSignaal}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.afwerpSignaal')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.afwerpSignaal}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.tellenSignaal')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.tellenSignaal}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {t('biedsysteem.smithEchoTegenSaLabel')}
                    </dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">
                      {leadsForm.smithEcho ? t('algemeen.ja') : t('algemeen.nee')}
                    </dd>
                  </div>
                </dl>

                {(() => {
                  const actieveUitkomsten = bepaalStandaardUitkomsten(jsonSysteem);
                  return (
                    <div
                      data-testid="uitkomsten-combinatie-tabel-card"
                      className="border border-slate-200 dark:border-slate-700/80 rounded-lg overflow-hidden"
                    >
                      <div className="bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
                        <span>
                          {taal === 'en'
                            ? 'Opening Lead & Card Combination Table'
                            : taal === 'fr'
                              ? 'Tableau des entames et combinaisons de cartes'
                              : 'Uitkomst- & Kaartcombinatietabel'}
                        </span>
                        <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                          {t('systeemkaartExtra.saKortLabel')}:{' '}
                          {t(`systeemkaartExtra.uitkomsten.${actieveUitkomsten.saUitkomst}`)} ·{' '}
                          {t('systeemkaartExtra.troefKortLabel')}:{' '}
                          {t(`systeemkaartExtra.uitkomsten.${actieveUitkomsten.troefUitkomst}`)}
                        </span>
                      </div>
                      <table className="w-full text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-left">
                            <th className="px-2.5 py-1.5 font-semibold">
                              {taal === 'en'
                                ? 'Combination'
                                : taal === 'fr'
                                  ? 'Combinaison'
                                  : 'Combinatie'}
                            </th>
                            <th className="px-2.5 py-1.5 font-semibold">
                              {taal === 'en' ? 'vs NT' : taal === 'fr' ? 'vs SA' : 'Tegen SA'}
                            </th>
                            <th className="px-2.5 py-1.5 font-semibold">
                              {taal === 'en'
                                ? 'vs Trump'
                                : taal === 'fr'
                                  ? 'vs Atout'
                                  : 'Tegen Troef'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {actieveUitkomsten.combinatieRegels.map((regel) => (
                            <tr key={regel.patroon} className="align-top">
                              <td className="px-2.5 py-1 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {regel.patroon}
                              </td>
                              <td className="px-2.5 py-1 text-slate-700 dark:text-slate-300">
                                {regel.saUitkomst[taal] ?? regel.saUitkomst.nl}
                              </td>
                              <td className="px-2.5 py-1 text-slate-700 dark:text-slate-300">
                                {regel.troefUitkomst[taal] ?? regel.troefUitkomst.nl}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>
            </section>

            {/* Uitsluitend expliciet vrijgegeven systeem-varianten */}
            <section
              data-testid="vaste-systeem-varianten"
              className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {t('biedsysteem.vrijgegevenVariantenTitel')}
              </h3>
              {(() => {
                const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
                const heeft1SA1517 = isFamilieActiefVoorSysteem(
                  jsonSysteem,
                  'opening-1sa-15-17',
                  alleFamilies
                );
                const heeftRkcb = isFamilieActiefVoorSysteem(jsonSysteem, 'rkcb', alleFamilies);
                const vijfKaartHoogKeuze =
                  jsonSysteem.familieKeuzes?.['opening-1sa-15-17']?.vijfKaartHoog ?? 'ja';
                const rkcbVariantKeuze =
                  jsonSysteem.familieKeuzes?.['rkcb']?.variant ?? '1430';

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {heeft1SA1517 && (
                      <label className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {t('biedsysteem.eenSaVijfKaartHoogLabel')}
                          </span>
                          <InfoTooltip
                            titel={t('biedsysteem.eenSaVijfKaartHoogLabel')}
                            tekst={t('biedsysteem.eenSaVijfKaartTooltipTekst')}
                            testId="info-tooltip-variant-vijfkaart-hoog"
                          />
                        </div>
                        <select
                          data-testid="json-familie-optie-opening-1sa-15-17-vijfKaartHoog"
                          value={vijfKaartHoogKeuze}
                          onChange={(e) =>
                            handleWisselFamilieOptie(
                              'opening-1sa-15-17',
                              'vijfKaartHoog',
                              e.target.value
                            )
                          }
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-2.5 py-1.5 cursor-pointer shrink-0"
                        >
                          <option value="ja">{t('biedsysteem.welToegestaan')}</option>
                          <option value="nee">{t('biedsysteem.nietToegestaan')}</option>
                        </select>
                      </label>
                    )}

                    {heeftRkcb && (
                      <label className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {t('biedsysteem.rkcbSchemaLabel')}
                          </span>
                          <InfoTooltip
                            titel={t('biedsysteem.rkcbSchemaLabel')}
                            tekst={t('biedsysteem.rkcbSchemaTooltipTekst')}
                            testId="info-tooltip-variant-rkcb"
                          />
                        </div>
                        <select
                          data-testid="json-familie-optie-rkcb-variant"
                          value={rkcbVariantKeuze}
                          onChange={(e) =>
                            handleWisselFamilieOptie('rkcb', 'variant', e.target.value)
                          }
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-2.5 py-1.5 cursor-pointer shrink-0"
                        >
                          <option value="1430">1430</option>
                          <option value="3041">3041</option>
                        </select>
                      </label>
                    )}

                    {!heeft1SA1517 && !heeftRkcb && (
                      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-slate-700 dark:text-slate-300 md:col-span-2">
                        {t('biedsysteem.standaardVariantenHint', {
                          saBereik: detailKarakteristiek.saBereik,
                          hogeKleuren: detailKarakteristiek.hogeKleuren,
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
            </section>

            {/* Duidelijke oproep om te klonen */}
            <div
              data-testid="standaard-systeem-melding"
              className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="text-slate-700 dark:text-slate-200">
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {t('biedsysteem.alleenLezenEditorTitel')}
                </strong>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('biedsysteem.alleenLezenEditorMelding')}
                </p>
              </div>
              <button
                type="button"
                data-testid="btn-kloon-om-aan-te-passen"
                onClick={() =>
                  handleKloonVanuitId(
                    jsonSysteem.id,
                    `${jsonSysteem.naam} ${t('biedsysteem.kopieSuffix')}`,
                    true
                  )
                }
                className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                {t('biedsysteem.kloonOmAanTePassenKnop')}
              </button>
            </div>
          </div>
        ) : (
          <>
        {/* 7 Tabbladen: 6 Systeemkaart-hoofdstukken + Editor (rustige underline-stijl) */}
        <nav
          role="tablist"
          aria-label={t('biedsysteem.systeemkaart')}
          className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800 print:hidden"
        >
          {SYSTEEMKAART_HOOFDSTUKKEN.map((h) => {
            const actief = actieveDetailTab === h.id;
            return (
              <button
                key={h.id}
                type="button"
                role="tab"
                aria-selected={actief}
                data-testid={`detail-tab-${h.id}`}
                onClick={() => setActieveDetailTab(h.id)}
                className={`min-h-[38px] inline-flex items-center px-2.5 py-2 text-xs font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap ${
                  actief
                    ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {h.nummer}. {t(h.titelSleutel)}
              </button>
            );
          })}
          <button
            type="button"
            role="tab"
            aria-selected={actieveDetailTab === 'editor'}
            data-testid="detail-tab-editor"
            onClick={() => setActieveDetailTab('editor')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap ${
              actieveDetailTab === 'editor'
                ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <Code2 className="w-3.5 h-3.5 shrink-0" />
            {t('systeemkaart.editorTabTitel')}
          </button>
        </nav>

        {/* Tabblad inhoud */}
        <div className="print:hidden">
          {actieveDetailTab === 'editor' ? (
            <ConventieJsonEditor
              profiel={jsonSysteem}
              onProfielBijgewerkt={(nieuw, melding) => synchroniseerActiefProfiel(nieuw, melding)}
              onFout={(msg) => setImportFout(msg)}
              onKloonVerzoek={() =>
                handleKloonVanuitId(
                  jsonSysteem.id,
                  `${jsonSysteem.naam} ${t('biedsysteem.kopieSuffix')}`,
                  true
                )
              }
            />
          ) : actieveDetailTab === 'uitkomen-signaleren' ? (
            <div className="bg-slate-50 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700/60 pb-2.5">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {t('systeemkaart.hoofdstuk6Subtitel')}
                </p>
                <InfoTooltip
                  titel={`6. ${t('systeemkaart.hoofdstuk6Titel')}`}
                  tekst={t('systeemkaart.hoofdstuk6Subtitel')}
                  testId="info-tooltip-hoofdstuk-6"
                />
              </div>

              {isStandaardSysteem ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.uitkomstTegenKleur')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.uitkomstKleurStijl ?? '4e-van-boven'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.uitkomstTegenKleur}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.uitkomstTegenSA')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.uitkomstSAStijl ?? '4e-van-boven'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.uitkomstTegenSA}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.aanloopSignaal')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.aanloopStijl ?? 'hoog-aan'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.aanloopSignaal}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.afwerpSignaal')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.afwerpStijl ?? 'hoog-aan'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.afwerpSignaal}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.tellenSignaal')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.tellenStijl ?? 'hoog-even'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.tellenSignaal}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">
                          {t('biedsysteem.uitkomenEditor.lavinthalBijIntroever')}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-mono ${leadsForm.lavinthalBijAftroever ? 'bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>
                          {leadsForm.lavinthalBijAftroever
                            ? t('biedsysteem.uitkomenEditor.actief')
                            : t('biedsysteem.uitkomenEditor.nietIngesteld')}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">
                        {leadsForm.lavinthalBijAftroever
                          ? t('biedsysteem.uitkomenEditor.lavinthalAanTekst')
                          : t('biedsysteem.uitkomenEditor.lavinthalUitTekst')}
                      </dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">
                          {t('biedsysteem.uitkomenEditor.smithEchoTegenSa')}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-mono ${leadsForm.smithEcho ? 'bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>
                          {leadsForm.smithEcho
                            ? t('biedsysteem.uitkomenEditor.actief')
                            : t('biedsysteem.uitkomenEditor.nietIngesteld')}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">
                        {leadsForm.smithEcho
                          ? t('biedsysteem.uitkomenEditor.smithAanTekst')
                          : t('biedsysteem.uitkomenEditor.smithUitTekst')}
                      </dd>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        handleKloonVanuitId(
                          jsonSysteem.id,
                          `${resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam, taal)} ${t('biedsysteem.kopieSuffix')}`,
                          true
                        )
                      }
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      {t('biedsysteem.kloonVoorEditorKnop')}
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  data-testid="uitkomen-signaleren-editor"
                  onSubmit={handleSlaUitkomenEnSignalerenOp}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        {t('biedsysteem.uitkomenEditor.uitkomststijlKleur')}
                      </span>
                      <select
                        data-testid="select-uitkomst-kleur-stijl"
                        value={leadsForm.uitkomstKleurStijl ?? '4e-van-boven'}
                        onChange={(e) =>
                          updateGestructureerdVeld('uitkomstKleurStijl', e.target.value as UitkomstKleurStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="4e-van-boven">
                          {t('biedsysteem.uitkomenEditor.kleur4eVanBoven')}
                        </option>
                        <option value="1-3-5">{t('biedsysteem.uitkomenEditor.kleur135')}</option>
                        <option value="hoogste-kleintje-plaatje">
                          {t('biedsysteem.uitkomenEditor.kleurHoogsteKleintjePlaatje')}
                        </option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        {t('biedsysteem.uitkomenEditor.honneursTegenTroef')}
                      </span>
                      <select
                        data-testid="select-ah-tegen-kleur"
                        value={leadsForm.ahTegenKleur ?? 'aas-van-ah'}
                        onChange={(e) =>
                          updateGestructureerdVeld('ahTegenKleur', e.target.value as AhTegenKleurStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="aas-van-ah">
                          {t('biedsysteem.uitkomenEditor.aasVanAh')}
                        </option>
                        <option value="heer-van-ah">
                          {t('biedsysteem.uitkomenEditor.heerVanAh')}
                        </option>
                        <option value="heer-van-ah-sec">
                          {t('biedsysteem.uitkomenEditor.heerVanAhSec')}
                        </option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        {t('biedsysteem.uitkomenEditor.uitkomststijlSa')}
                      </span>
                      <select
                        data-testid="select-uitkomst-sa-stijl"
                        value={leadsForm.uitkomstSAStijl ?? '4e-van-boven'}
                        onChange={(e) =>
                          updateGestructureerdVeld('uitkomstSAStijl', e.target.value as UitkomstSAStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="4e-van-boven">
                          {t('biedsysteem.uitkomenEditor.sa4eVanBoven')}
                        </option>
                        <option value="kleintje-plaatje-2e-slecht">
                          {t('biedsysteem.uitkomenEditor.saKleintjePlaatje2eSlecht')}
                        </option>
                        <option value="mud">{t('biedsysteem.uitkomenEditor.saMud')}</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        {t('biedsysteem.uitkomenEditor.aanloopSignaalLabel')}
                      </span>
                      <select
                        data-testid="select-aanloop-stijl"
                        value={leadsForm.aanloopStijl ?? 'hoog-aan'}
                        onChange={(e) =>
                          updateGestructureerdVeld('aanloopStijl', e.target.value as AanloopStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="hoog-aan">
                          {t('biedsysteem.uitkomenEditor.aanloopHoogAan')}
                        </option>
                        <option value="laag-aan">
                          {t('biedsysteem.uitkomenEditor.aanloopLaagAan')}
                        </option>
                        <option value="oneven-aan">
                          {t('biedsysteem.uitkomenEditor.aanloopOnevenAan')}
                        </option>
                        <option value="schiedams">
                          {t('biedsysteem.uitkomenEditor.aanloopSchiedams')}
                        </option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        {t('biedsysteem.uitkomenEditor.afwerpSignaalLabel')}
                      </span>
                      <select
                        data-testid="select-afwerp-stijl"
                        value={leadsForm.afwerpStijl ?? 'hoog-aan'}
                        onChange={(e) =>
                          updateGestructureerdVeld('afwerpStijl', e.target.value as AfwerpStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="hoog-aan">
                          {t('biedsysteem.uitkomenEditor.afwerpHoogAan')}
                        </option>
                        <option value="laag-aan">
                          {t('biedsysteem.uitkomenEditor.afwerpLaagAan')}
                        </option>
                        <option value="oneven-aan">
                          {t('biedsysteem.uitkomenEditor.afwerpOnevenAan')}
                        </option>
                        <option value="schiedams">
                          {t('biedsysteem.uitkomenEditor.afwerpSchiedams')}
                        </option>
                        <option value="lavinthal">
                          {t('biedsysteem.uitkomenEditor.afwerpLavinthal')}
                        </option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        {t('biedsysteem.uitkomenEditor.tellenSignaalLabel')}
                      </span>
                      <select
                        data-testid="select-tellen-stijl"
                        value={leadsForm.tellenStijl ?? 'hoog-even'}
                        onChange={(e) =>
                          updateGestructureerdVeld('tellenStijl', e.target.value as TellenStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="hoog-even">
                          {t('biedsysteem.uitkomenEditor.tellenHoogEven')}
                        </option>
                        <option value="laag-even">
                          {t('biedsysteem.uitkomenEditor.tellenLaagEven')}
                        </option>
                      </select>
                    </label>

                    <div className="sm:col-span-2 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid="checkbox-lavinthal-aftroever"
                          checked={leadsForm.lavinthalBijAftroever ?? false}
                          onChange={(e) =>
                            updateGestructureerdVeld('lavinthalBijAftroever', e.target.checked)
                          }
                          className="rounded border-slate-300 dark:border-slate-700 text-emerald-500 focus:ring-emerald-400"
                        />
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          {t('biedsysteem.uitkomenEditor.lavinthalCheckbox')}
                        </span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid="checkbox-smith-echo"
                          checked={leadsForm.smithEcho ?? false}
                          onChange={(e) =>
                            updateGestructureerdVeld('smithEcho', e.target.checked)
                          }
                          className="rounded border-slate-300 dark:border-slate-700 text-emerald-500 focus:ring-emerald-400"
                        />
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          {t('biedsysteem.uitkomenEditor.smithCheckbox')}
                        </span>
                      </label>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60">
                    <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      {t('biedsysteem.uitkomenEditor.systeemkaartTekstTitel')}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.uitkomstTegenKleur')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.uitkomstTegenKleur}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, uitkomstTegenKleur: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="block">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.uitkomstTegenSA')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.uitkomstTegenSA}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, uitkomstTegenSA: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="block">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.aanloopSignaal')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.aanloopSignaal}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, aanloopSignaal: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="block">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.afwerpSignaal')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.afwerpSignaal}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, afwerpSignaal: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.tellenSignaal')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.tellenSignaal}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, tellenSignaal: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      data-testid="btn-opslaan-uitkomen-signaleren"
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      {t('systeemkaart.opslaanAfspraken')}
                    </button>
                  </div>
                </form>
              )}

              {(() => {
                const actieveUitkomsten = bepaalStandaardUitkomsten(jsonSysteem);
                return (
                  <div
                    data-testid="uitkomsten-combinatie-tabel-card"
                    className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/80 rounded-lg overflow-hidden"
                  >
                    <div className="bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
                      <span>
                        {taal === 'en'
                          ? 'Opening Lead & Card Combination Table'
                          : taal === 'fr'
                            ? 'Tableau des entames et combinaisons de cartes'
                            : 'Uitkomst- & Kaartcombinatietabel'}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                        {t('systeemkaartExtra.saKortLabel')}:{' '}
                        {t(`systeemkaartExtra.uitkomsten.${actieveUitkomsten.saUitkomst}`)} ·{' '}
                        {t('systeemkaartExtra.troefKortLabel')}:{' '}
                        {t(`systeemkaartExtra.uitkomsten.${actieveUitkomsten.troefUitkomst}`)}
                      </span>
                    </div>
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-left">
                          <th className="px-2.5 py-1.5 font-semibold">
                            {taal === 'en'
                              ? 'Combination'
                              : taal === 'fr'
                                ? 'Combinaison'
                                : 'Combinatie'}
                          </th>
                          <th className="px-2.5 py-1.5 font-semibold">
                            {taal === 'en' ? 'vs NT' : taal === 'fr' ? 'vs SA' : 'Tegen SA'}
                          </th>
                          <th className="px-2.5 py-1.5 font-semibold">
                            {taal === 'en'
                              ? 'vs Trump'
                              : taal === 'fr'
                                ? 'vs Atout'
                                : 'Tegen Troef'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {actieveUitkomsten.combinatieRegels.map((regel) => (
                          <tr key={regel.patroon} className="align-top">
                            <td className="px-2.5 py-1 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              {regel.patroon}
                            </td>
                            <td className="px-2.5 py-1 text-slate-700 dark:text-slate-300">
                              {regel.saUitkomst[taal] ?? regel.saUitkomst.nl}
                            </td>
                            <td className="px-2.5 py-1 text-slate-700 dark:text-slate-300">
                              {regel.troefUitkomst[taal] ?? regel.troefUitkomst.nl}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          ) : huidigHoofdstuk ? (
            <div className="bg-slate-50 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700/60 pb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t(huidigHoofdstuk.subtitelSleutel)}
                  </p>
                  <InfoTooltip
                    titel={`${huidigHoofdstuk.nummer}. ${t(huidigHoofdstuk.titelSleutel)}`}
                    tekst={t(huidigHoofdstuk.subtitelSleutel)}
                    testId={`info-tooltip-hoofdstuk-${huidigHoofdstuk.nummer}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setToonRegelDetails((v) => !v)}
                  className="px-2.5 py-1 text-xs bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer shrink-0"
                >
                  {toonRegelDetails ? t('systeemkaart.weergaveCompact') : t('systeemkaart.weergaveDetails')}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {haalFamiliesVoorHoofdstuk(jsonSysteem, huidigHoofdstuk).map((jf) => {
                  const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
                  const actief = isFamilieActiefVoorSysteem(jsonSysteem, jf.id, alleFamilies);
                  const familieRegels = samengevoegdeSysteemRegels.filter(
                    (r) => r.familieId === jf.id
                  );
                  const open = toonRegelDetails || !!uitgeklapteJsonFamilies[jf.id];
                  const familieNaam = resolveBiedTekst(jf.naam, taal);
                  const familieBeschrijving = jf.beschrijving
                    ? resolveBiedTekst(jf.beschrijving, taal)
                    : '';

                  return (
                    <div
                      key={jf.id}
                      data-testid={`json-familie-${jf.id}`}
                      className={`border rounded-lg p-3 space-y-2 ${
                        actief
                          ? 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-700/80'
                          : 'bg-slate-100 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {familieNaam}
                          </span>
                          {familieBeschrijving && (
                            <InfoTooltip
                              titel={familieNaam}
                              tekst={familieBeschrijving}
                              testId={`info-tooltip-familie-${jf.id}`}
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            data-testid={`json-familie-toggle-${jf.id}`}
                            onClick={() => handleToggleJsonFamilie(jf.id)}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              actief
                                ? 'bg-emerald-100 dark:bg-emerald-600/30 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {actief ? t('systeemkaart.statusAan') : t('systeemkaart.statusUit')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setUitgeklapteJsonFamilies((prev) => ({
                                ...prev,
                                [jf.id]: !prev[jf.id],
                              }))
                            }
                            className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
                            aria-label={familieNaam}
                          >
                            {open ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {jf.opties && Object.keys(jf.opties).length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {Object.entries(jf.opties).map(([optieKey, optieDef]) => {
                            const huidigeKeuze =
                              jsonSysteem.familieKeuzes?.[jf.id]?.[optieKey] ?? optieDef.standaard;
                            return (
                              <label
                                key={optieKey}
                                className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300"
                              >
                                <span className="text-slate-500 dark:text-slate-400">
                                  {resolveBiedTekst(optieDef.label, taal)}:
                                </span>
                                <select
                                  data-testid={`json-familie-optie-${jf.id}-${optieKey}`}
                                  value={huidigeKeuze}
                                  onChange={(e) =>
                                    handleWisselFamilieOptie(jf.id, optieKey, e.target.value)
                                  }
                                  className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-[11px] rounded px-2 py-0.5 cursor-pointer"
                                >
                                  {optieDef.keuzes.map((keuze) => (
                                    <option key={keuze} value={keuze}>
                                      {keuze}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {open && familieRegels.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                          {familieRegels.map((r) => {
                            const regelNaam = resolveBiedTekst(r.naam, taal);
                            const regelBeschrijving = r.beschrijving
                              ? resolveBiedTekst(r.beschrijving, taal)
                              : '';
                            return (
                              <div
                                key={r.id}
                                className="p-2 rounded bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0 flex items-center gap-1.5">
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {regelNaam}
                                  </span>
                                  {regelBeschrijving && regelBeschrijving !== regelNaam && (
                                    <InfoTooltip
                                      titel={regelNaam}
                                      tekst={regelBeschrijving}
                                      testId={`info-tooltip-regel-${r.id}`}
                                    />
                                  )}
                                </div>
                                <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-slate-800 font-mono text-emerald-800 dark:text-emerald-300 font-semibold shrink-0">
                                  {formatBod(r.bod, taal)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="convention-manager-view"
      className="max-w-5xl mx-auto p-4 sm:p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {t('biedsysteem.volledigWeergave.titel')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('biedsysteem.volledigWeergave.subtitel')}
          </p>
        </div>
        {onSluiten && (
          <button
            type="button"
            onClick={onSluiten}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label={t('algemeen.sluiten')}
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Onderdeel 1: Systeemkiezer, Beheerbalk & Tafelkoppeling (NZ / OW) */}
      <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-200 dark:border-slate-700/60 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="json-systeem-select"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
            >
              {t('biedsysteem.volledigWeergave.geselecteerdSysteem')}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="json-systeem-select"
                data-testid="json-systeem-select"
                value={jsonSysteem.id}
                onChange={(e) => handleJsonSysteemKiezen(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
              >
                <optgroup label={t('biedsysteem.volledigWeergave.standaardGroep')}>
                  {INGEBOUWDE_JSON_SYSTEMEN.map((s) => (
                    <option key={s.id} value={s.id}>
                      {resolveBiedTekst(s.naamI18n ?? s.naam, taal)} ({t('biedsysteem.standaardBadge')})
                    </option>
                  ))}
                </optgroup>
                {eigenSystemen.length > 0 && (
                  <optgroup label={t('biedsysteem.volledigWeergave.eigenGroep')}>
                    {eigenSystemen.map((s) => (
                      <option key={s.id} value={s.id}>
                        {resolveBiedTekst(s.naamI18n ?? s.naam, taal)} ({t('biedsysteem.eigenBadgeKort')})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              <select
                id="systeem-select"
                data-testid="systeem-select"
                value={systeem.id}
                onChange={(e) => handleSysteemKiezen(e.target.value)}
                aria-label={t('biedsysteem.volledigWeergave.basisprofielAria')}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs rounded-lg px-2.5 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
              >
                {BESCHIKBARE_BIEDSYSTEMEN.map((s) => (
                  <option key={s.id} value={s.id}>
                    {resolveBiedTekst(s.naam, taal)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Beheer-actieknoppen */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="btn-klone-systeem"
              onClick={() => {
                setKloonNaam(`${resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam, taal)} ${t('biedsysteem.kopieSuffix')}`);
                setToonKloonInvoer((v) => !v);
              }}
              className="px-3 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              {t('biedsysteem.kopieerSysteem')}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportBestand}
              className="hidden"
              data-testid="input-importeer-json"
            />
            <button
              type="button"
              data-testid="btn-importeer-json"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              {t('algemeen.importeren')}
            </button>

            <button
              type="button"
              data-testid="btn-exporteer-json"
              onClick={handleExporteerJson}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {t('algemeen.exporteren')}
            </button>

            <button
              type="button"
              data-testid="btn-herstel-standaard"
              disabled={isStandaardSysteem}
              onClick={handleHerstelStandaard}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('algemeen.herstellen')}
            </button>

            <button
              type="button"
              data-testid="btn-verwijder-systeem"
              disabled={isStandaardSysteem}
              onClick={handleVerwijderSysteem}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/60 disabled:opacity-40 disabled:cursor-not-allowed text-red-600 dark:text-red-300 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t('algemeen.verwijderen')}
            </button>

            <button
              type="button"
              data-testid="btn-print-systeemkaart"
              onClick={() => setToonPrintWeergave((v) => !v)}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              {t('algemeen.afdrukken')}
            </button>
          </div>
        </div>

        {/* Inline invoer voor klonen */}
        {toonKloonInvoer && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              data-testid="input-klone-naam"
              value={kloonNaam}
              onChange={(e) => setKloonNaam(e.target.value)}
              placeholder={t('biedsysteem.volledigWeergave.kloonPlaceholder')}
              className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="button"
              data-testid="btn-bevestig-klone"
              onClick={handleKloonSysteem}
              className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('biedsysteem.volledigWeergave.kopieOpslaan')}
            </button>
          </div>
        )}

        {/* Aparte snelkeuze voor de actieve speltafel: Ons systeem (NZ) vs Tegenpartij (OW) */}
        <div
          data-testid="tafel-systeem-koppeling"
          className="pt-3 border-t border-slate-200 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <div className="bg-white dark:bg-slate-900/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                {t('biedsysteem.onsSysteemNZ')}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('biedsysteem.volledigWeergave.onsSysteemSub')}
              </span>
            </div>
            <select
              data-testid="select-systeem-nz"
              value={systeemIdNZ}
              onChange={(e) => handleKiesSysteemNZ(e.target.value)}
              aria-label={t('biedsysteem.onsSysteemNZ')}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              {alleBeschikbareSystemen.map((s) => (
                <option key={s.id} value={s.id}>
                  {resolveBiedTekst(s.naamI18n ?? s.naam, taal)}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white dark:bg-slate-900/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                {t('biedsysteem.tegenpartijOW')}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('biedsysteem.volledigWeergave.tegenpartijSub')}
              </span>
            </div>
            <select
              data-testid="select-systeem-ow"
              value={systeemIdOW}
              onChange={(e) => handleKiesSysteemOW(e.target.value)}
              aria-label={t('biedsysteem.tegenpartijOW')}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              {alleBeschikbareSystemen.map((s) => (
                <option key={s.id} value={s.id}>
                  {resolveBiedTekst(s.naamI18n ?? s.naam, taal)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Samenvatting kernparameters (Algemeen & Openingstijl) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-200 dark:border-slate-700/50 text-xs tabular-nums">
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40">
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
              {t('biedsysteem.hogeKleuren')}
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {speelt4KaartHoog
                ? t('biedsysteem.vierKaartHoogLabel')
                : t('biedsysteem.vijfKaartHoogLabel')}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40">
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
              {t('biedsysteem.saBereik')}
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">{effectieve1SARange}</span>
          </div>
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40">
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
              {t('biedsysteem.volledigWeergave.openingskracht')}
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {t('biedsysteem.volledigWeergave.openingskrachtWaarde', {
                minHcp: systeem.basisParameters.minHcpVoorOpening ?? 12,
              })}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40">
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
              {t('biedsysteem.volledigWeergave.systeemstatus')}
            </span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isStandaardSysteem
                ? t('biedsysteem.volledigWeergave.standaardsjabloon')
                : t('biedsysteem.eigenBadge')}
            </span>
          </div>

          {/* Gerber 4♣ Optionele Schakelaar */}
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40 flex items-center justify-between col-span-2 sm:col-span-4 mt-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {t('biedsysteem.volledigWeergave.gerberConventie')}
              </span>
              <span className="text-slate-500 dark:text-slate-400 text-2xs">
                {t('biedsysteem.volledigWeergave.gerberUitleg')}
              </span>
            </div>
            <button
              type="button"
              data-testid="toggle-use-gerber"
              onClick={handleToggleGerber}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                systeem.basisParameters.useGerber ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
              aria-label={t('biedsysteem.volledigWeergave.toggleGerberAria')}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  systeem.basisParameters.useGerber ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Meldingen: Importfout, Actiebevestiging, Standaardsysteem-notificatie & Conflictdetectie */}
      {importFout && (
        <div
          data-testid="import-foutmelding"
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-200 text-xs flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block text-red-900 dark:text-red-100">
                {t('biedsysteem.volledigWeergave.foutTitel')}
              </strong>
              <span>{importFout}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setImportFout(null)}
            className="text-red-700 dark:text-red-300 hover:text-red-900 dark:hover:text-white cursor-pointer"
            aria-label={t('biedsysteem.volledigWeergave.sluitFoutmelding')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actieMelding && (
        <div
          data-testid="actie-melding"
          className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between"
        >
          <span>{actieMelding}</span>
          <button
            type="button"
            onClick={() => setActieMelding(null)}
            className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-white cursor-pointer"
            aria-label={t('biedsysteem.volledigWeergave.sluitMelding')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isStandaardSysteem && (
        <div
          data-testid="standaard-systeem-melding"
          className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="text-slate-700 dark:text-slate-200">
            <strong className="font-semibold text-slate-900 dark:text-white">
              {t('biedsysteem.alleenLezenEditorTitel')}
            </strong>
            <p className="text-slate-500 dark:text-slate-400 mt-0.5">
              {t('biedsysteem.volledigWeergave.standaardBeheerSub')}
            </p>
          </div>
          <button
            type="button"
            data-testid="btn-direct-kopieren"
            onClick={handleKloonSysteem}
            className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            {t('biedsysteem.volledigWeergave.directKopieKnop')}
          </button>
        </div>
      )}

      {conflicten.length > 0 && (
        <div
          data-testid="systeem-conflict-waarschuwing"
          role="alert"
          className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-600/50 space-y-2 text-xs"
        >
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {t('biedsysteem.volledigWeergave.conflictdetectie', {
                count: conflicten.length,
                eenheid:
                  conflicten.length > 1
                    ? t('biedsysteem.volledigWeergave.aandachtspuntMeervoud')
                    : t('biedsysteem.volledigWeergave.aandachtspuntEnkel'),
              })}
            </span>
          </div>
          <div className="space-y-1.5 text-amber-900 dark:text-amber-100/90">
            {conflicten.map((c) => (
              <div key={c.id} data-testid={`conflict-item-${c.id}`}>
                <strong className="font-semibold text-amber-950 dark:text-amber-200">{c.titel}:</strong> {c.uitleg}
              </div>
            ))}
          </div>
        </div>
      )}

      <NbbBscHomPanel rapport={nbbBscHomRapport} />

      {/* Optionele WBF / NBB Systeemkaart Printweergave */}
      {toonPrintWeergave && (
        <div
          data-testid="systeemkaart-print-weergave"
          className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {t('biedsysteem.volledigWeergave.systeemkaartHeader', { naam: resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam, taal) })}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && typeof window.print === 'function') {
                  window.print();
                }
              }}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('systeemkaart.pdfAfdrukkenKnop')}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SYSTEEMKAART_FASEN.map((fase) => {
              const faseSleutelTitel =
                fase.nummer === 1
                  ? t('biedsysteem.volledigWeergave.fase1Titel')
                  : fase.nummer === 2
                    ? t('biedsysteem.volledigWeergave.fase2Titel')
                    : fase.nummer === 3
                      ? t('biedsysteem.volledigWeergave.fase3Titel')
                      : fase.nummer === 4
                        ? t('biedsysteem.volledigWeergave.fase4Titel')
                        : t('biedsysteem.volledigWeergave.fase5Titel');
              return (
                <div key={fase.id} className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1">
                    {fase.nummer}. {faseSleutelTitel}
                  </div>
                  <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                    {fase.familieIds.map((fid) => {
                      const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
                      const fam = alleFamilies.find((f) => f.id === fid);
                      if (!fam) return null;
                      const aan = isFamilieActiefVoorSysteem(jsonSysteem, fid, alleFamilies);
                      return (
                        <li key={fid} className="flex items-center justify-between gap-2">
                          <span>{resolveBiedTekst(fam.naam, taal)}</span>
                          <span className={aan ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-slate-400 dark:text-slate-500'}>
                            {aan
                              ? t('biedsysteem.volledigWeergave.actiefKort')
                              : t('biedsysteem.volledigWeergave.uitKort')}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Onderdeel 2 & 3: Gestructureerde 5-Fasen Systeemkaart & Interactieve Editor */}
      <div
        data-testid="json-bibliotheek-sectie"
        className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200 dark:border-slate-700/60 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700/50 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-400 border border-sky-300 dark:border-sky-500/30">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t('biedsysteem.volledigWeergave.systeemkaart5Fasen', { naam: resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam, taal) })}
                </h3>
                <span
                  data-testid="json-validatie-badge"
                  className={`inline-flex items-center gap-1 text-2xs px-2 py-0.5 rounded border ${
                    validatie.isGeldig
                      ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30'
                      : 'bg-red-100 dark:bg-red-500/15 text-red-800 dark:text-red-300 border-red-300 dark:border-red-500/30'
                  }`}
                >
                  {validatie.isGeldig ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  {validatie.isGeldig
                    ? t('biedsysteem.volledigWeergave.valideSamenvatting', {
                        families: ALLE_BASIS_FAMILIES.length,
                        regels: effectieveRegels.length,
                      })
                    : t('biedsysteem.volledigWeergave.validatieFouten', {
                        count: validatie.fouten.length,
                      })}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {resolveBiedTekst(jsonSysteem.beschrijving, taal) ||
                  t('biedsysteem.volledigWeergave.standaardBeschrijving')}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="toggle-geavanceerd-regeldetails"
            onClick={() => setToonRegelDetails((v) => !v)}
            className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sliders className="w-3.5 h-3.5" />
            {toonRegelDetails
              ? t('biedsysteem.volledigWeergave.geavanceerdVerbergen')
              : t('biedsysteem.volledigWeergave.geavanceerdTonen')}
          </button>
        </div>

        {/* De 5 natuurlijke bridge-biedfasen */}
        <div className="space-y-5">
          {SYSTEEMKAART_FASEN.map((fase) => {
            const faseFamilies = fase.familieIds
              .map((fid) => ALLE_BASIS_FAMILIES.find((f) => f.id === fid))
              .filter((f): f is NonNullable<typeof f> => Boolean(f));
            const faseTitel =
              fase.nummer === 1
                ? t('biedsysteem.volledigWeergave.fase1Titel')
                : fase.nummer === 2
                  ? t('biedsysteem.volledigWeergave.fase2Titel')
                  : fase.nummer === 3
                    ? t('biedsysteem.volledigWeergave.fase3Titel')
                    : fase.nummer === 4
                      ? t('biedsysteem.volledigWeergave.fase4Titel')
                      : t('biedsysteem.volledigWeergave.fase5Titel');
            const faseSubtitel =
              fase.nummer === 1
                ? t('biedsysteem.volledigWeergave.fase1Subtitel')
                : fase.nummer === 2
                  ? t('biedsysteem.volledigWeergave.fase2Subtitel')
                  : fase.nummer === 3
                    ? t('biedsysteem.volledigWeergave.fase3Subtitel')
                    : fase.nummer === 4
                      ? t('biedsysteem.volledigWeergave.fase4Subtitel')
                      : t('biedsysteem.volledigWeergave.fase5Subtitel');

            return (
              <div
                key={fase.id}
                data-testid={`systeemkaart-fase-${fase.nummer}`}
                className="bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {fase.nummer}. {faseTitel}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{faseSubtitel}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {faseFamilies.map((jf) => {
                    const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
                    const actief = isFamilieActiefVoorSysteem(jsonSysteem, jf.id, alleFamilies);
                    const familieRegels = samengevoegdeSysteemRegels.filter(
                      (r) => r.familieId === jf.id
                    );
                    const open =
                      toonRegelDetails || !!uitgeklapteJsonFamilies[jf.id];
                    const famNaam = resolveBiedTekst(jf.naam, taal);

                    return (
                      <div
                        key={jf.id}
                        data-testid={`json-familie-${jf.id}`}
                        className={`border rounded-lg p-3 space-y-2 transition-colors ${
                          actief
                            ? 'bg-slate-50 dark:bg-slate-900/80 border-slate-200 dark:border-slate-700/80'
                            : 'bg-slate-100 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800/60 opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {famNaam}
                              </span>
                              <InfoTooltip
                                titel={famNaam}
                                tekst={resolveBiedTekst(jf.beschrijving, taal)}
                                testId={`info-tooltip-volledig-familie-${jf.id}`}
                              />
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              {t('biedsysteem.volledigWeergave.biedafsprakenCount', {
                                count: familieRegels.length,
                              })}
                              {toonRegelDetails ? ` · ${jf.id}` : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              data-testid={`json-familie-toggle-${jf.id}`}
                              onClick={() => handleToggleJsonFamilie(jf.id)}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                                actief
                                  ? 'bg-emerald-100 dark:bg-emerald-600/30 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                              }`}
                            >
                              {actief ? t('systeemkaart.statusAan') : t('systeemkaart.statusUit')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setUitgeklapteJsonFamilies((prev) => ({
                                  ...prev,
                                  [jf.id]: !prev[jf.id],
                                }))
                              }
                              className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
                              aria-label={t('biedsysteem.volledigWeergave.toonBiedregelsAria', {
                                naam: famNaam,
                              })}
                            >
                              {open ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {jf.opties && Object.keys(jf.opties).length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {Object.entries(jf.opties).map(([optieKey, optieDef]) => {
                              const huidigeKeuze =
                                jsonSysteem.familieKeuzes?.[jf.id]?.[optieKey] ?? optieDef.standaard;
                              return (
                                <label
                                  key={optieKey}
                                  className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300"
                                >
                                  <span className="text-slate-500 dark:text-slate-400">
                                    {resolveBiedTekst(optieDef.label, taal)}:
                                  </span>
                                  <select
                                    data-testid={`json-familie-optie-${jf.id}-${optieKey}`}
                                    value={huidigeKeuze}
                                    onChange={(e) =>
                                      handleWisselFamilieOptie(jf.id, optieKey, e.target.value)
                                    }
                                    className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-[11px] rounded px-2 py-0.5 cursor-pointer"
                                  >
                                    {optieDef.keuzes.map((keuze) => (
                                      <option key={keuze} value={keuze}>
                                        {keuze}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {open && familieRegels.length > 0 && (
                          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                            {familieRegels.map((r) => {
                              const hcpTekst = formatHcpSamenvatting(r);
                              const lengteTekst = formatKaartlengteSamenvatting(r);
                              const isAanHetBewerken = bewerkRegelId === r.id;

                              return (
                                <div
                                  key={r.id}
                                  className="p-2 rounded bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 space-y-1.5 text-[11px]"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                                        {resolveBiedTekst(r.naam, taal)}
                                      </span>
                                      {r.beschrijving && (
                                        <span className="text-slate-500 dark:text-slate-400 block">
                                          {resolveBiedTekst(r.beschrijving, taal)}
                                        </span>
                                      )}
                                      <div className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                        {[
                                          hcpTekst,
                                          lengteTekst,
                                          toonRegelDetails ? `id: ${r.id}` : null,
                                          toonRegelDetails ? `prio: ${r.prioriteit}` : null,
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-slate-800 font-mono text-emerald-800 dark:text-emerald-300 font-semibold">
                                        {formatBod(r.bod, taal)}
                                      </span>
                                      {!isStandaardSysteem && (
                                        <button
                                          type="button"
                                          data-testid={`btn-bewerk-regel-${r.id}`}
                                          onClick={() =>
                                            isAanHetBewerken
                                              ? setBewerkRegelId(null)
                                              : handleStartBewerkRegel(r)
                                          }
                                          className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent cursor-pointer whitespace-nowrap"
                                        >
                                          {isAanHetBewerken
                                            ? t('biedsysteem.volledigWeergave.sluitKnop')
                                            : t('biedsysteem.volledigWeergave.pasAanKnop')}
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {!isStandaardSysteem && isAanHetBewerken && (
                                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                      <label className="block">
                                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
                                          {t('systeemkaart.minHcpLabel')}
                                        </span>
                                        <input
                                          type="number"
                                          value={editMinHcp}
                                          onChange={(e) => setEditMinHcp(e.target.value)}
                                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                                        />
                                      </label>
                                      <label className="block">
                                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
                                          {t('systeemkaart.maxHcpLabel')}
                                        </span>
                                        <input
                                          type="number"
                                          value={editMaxHcp}
                                          onChange={(e) => setEditMaxHcp(e.target.value)}
                                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                                        />
                                      </label>
                                      <label className="block sm:col-span-3">
                                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
                                          {t('biedsysteem.volledigWeergave.nlOmschrijving')}
                                        </span>
                                        <div className="flex gap-2">
                                          <input
                                            type="text"
                                            value={editBeschrijving}
                                            onChange={(e) => setEditBeschrijving(e.target.value)}
                                            className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => handleSlaRegelOverrideOp(r.id)}
                                            className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer whitespace-nowrap"
                                          >
                                            {t('algemeen.opslaan')}
                                          </button>
                                        </div>
                                      </label>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Custom Regel Formulier (alleen voor bewerkbare eigen systemen) */}
        {!isStandaardSysteem && (
          <form
            data-testid="custom-regel-formulier"
            onSubmit={handleVoegCustomRegelToe}
            className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {t('biedsysteem.volledigWeergave.eigenRegelToevoegenAan', {
                    naam: resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam, taal),
                  })}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('biedsysteem.volledigWeergave.eigenRegelValidatieInfo')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">
                  {t('biedsysteem.volledigWeergave.naamVanAfspraak')}
                </span>
                <input
                  type="text"
                  data-testid="input-custom-naam"
                  value={customNaam}
                  onChange={(e) => setCustomNaam(e.target.value)}
                  placeholder={t('biedsysteem.volledigWeergave.naamPlaceholder')}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">
                  {t('systeemkaart.conventieFamilieLabel')}
                </span>
                <select
                  data-testid="select-custom-familie"
                  value={customFamilieId}
                  onChange={(e) => setCustomFamilieId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                >
                  {ALLE_BASIS_FAMILIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {resolveBiedTekst(f.naam, taal)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">
                  {t('systeemkaart.biedfaseLabel')}
                </span>
                <select
                  value={customBiedFase}
                  onChange={(e) => setCustomBiedFase(e.target.value as BiedRegel['biedFase'])}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                >
                  <option value="opening">{t('systeemkaart.faseOpening')}</option>
                  <option value="antwoord">{t('systeemkaart.faseAntwoord')}</option>
                  <option value="herbieding">{t('systeemkaart.faseHerbieding')}</option>
                  <option value="volgbod">{t('systeemkaart.faseVolgbod')}</option>
                  <option value="competitief">{t('systeemkaart.faseCompetitief')}</option>
                  <option value="slem">{t('systeemkaart.faseSlem')}</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">
                  {t('biedsysteem.volledigWeergave.bodMetVoorbeeld')}
                </span>
                <input
                  type="text"
                  data-testid="input-custom-bod"
                  value={customBod}
                  onChange={(e) => setCustomBod(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
                />
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">
                  {t('systeemkaart.minHcpLabel')}
                </span>
                <input
                  type="number"
                  value={customMinHcp}
                  onChange={(e) => setCustomMinHcp(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">
                  {t('systeemkaart.maxHcpLabel')}
                </span>
                <input
                  type="number"
                  value={customMaxHcp}
                  onChange={(e) => setCustomMaxHcp(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">
                  {t('biedsysteem.volledigWeergave.prioriteitBereik')}
                </span>
                <input
                  type="number"
                  value={customPrioriteit}
                  onChange={(e) => setCustomPrioriteit(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </label>

              <div className="flex items-end">
                <button
                  type="submit"
                  data-testid="btn-voeg-custom-regel-toe"
                  className="w-full px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t('systeemkaart.regelOpslaanKnop')}
                </button>
              </div>
            </div>

            {toonRegelDetails && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="block">
                  <span className="text-slate-500 dark:text-slate-400 block mb-1">
                    {t('biedsysteem.volledigWeergave.technischRegelId')}
                  </span>
                  <input
                    type="text"
                    value={customId}
                    onChange={(e) => setCustomId(e.target.value)}
                    placeholder={t('biedsysteem.volledigWeergave.technischRegelIdPlaceholder')}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
                  />
                </label>
                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customAlert}
                    onChange={(e) => setCustomAlert(e.target.checked)}
                  />
                  <span className="text-slate-700 dark:text-slate-300">
                    {t('biedsysteem.volledigWeergave.alertplichtigLaw40')}
                  </span>
                </label>
              </div>
            )}
          </form>
        )}
      </div>

      {/* Overzicht Conventiebundels (snelschakelaars voor 1SA-behandeling, Muiderberg, etc.) */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
          {t('biedsysteem.volledigWeergave.sneloverzichtBasisbundels', { naam: resolveBiedTekst(systeem.naam, taal) })}
        </h3>
        <div className="space-y-2.5">
          {systeem.families.map((familie: ConventieFamilie) => {
            const isUitgeklapt = !!uitgeklapteFamilies[familie.id];
            return (
              <div
                key={familie.id}
                data-testid={`familie-card-${familie.id}`}
                className={`rounded-xl border transition-colors ${
                  familie.ingeschakeld
                    ? 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
                    : 'bg-slate-100 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-75'
                }`}
              >
                <div className="p-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      data-testid={`familie-toggle-${familie.id}`}
                      onClick={() => handleToggleFamilie(familie.id)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                        familie.ingeschakeld ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                      aria-label={t('systeemkaartExtra.schakelOptieAria', {
                        naam: resolveBiedTekst(familie.naam, taal),
                      })}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          familie.ingeschakeld ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white text-sm">
                          {resolveBiedTekst(familie.naam, taal)}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          ·{' '}
                          {familie.ingeschakeld
                            ? t('biedsysteem.volledigWeergave.ingeschakeld')
                            : t('biedsysteem.volledigWeergave.uitgeschakeld')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {resolveBiedTekst(familie.beschrijving, taal)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleUitklappen(familie.id)}
                    className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700/50 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-xs whitespace-nowrap shrink-0"
                    aria-label={t('biedsysteem.volledigWeergave.toonRegelsAria')}
                  >
                    <span>{t('biedsysteem.aantalRegels', { aantal: familie.regels.length })}</span>
                    {isUitgeklapt ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {isUitgeklapt && familie.regels.length > 0 && (
                  <div className="px-4 pb-3.5 pt-2 border-t border-slate-200 dark:border-slate-700/40 space-y-1.5">
                    {familie.regels.map((regel) => (
                      <div
                        key={regel.id}
                        className="bg-white dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {resolveBiedTekst(regel.naam, taal)}
                          </span>
                          {regel.alert && (
                            <span className="text-amber-700 dark:text-amber-300 text-2xs font-semibold">
                              · Alert
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 flex items-center gap-2 text-2xs">
                          {regel.uitleg && <span>{resolveBiedTekst(regel.uitleg, taal)}</span>}
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                            {t('biedsysteem.volledigWeergave.bodPrefix')} {regel.bod.niveau}{' '}
                            {regel.bod.kleur ?? t('biedsysteem.volledigWeergave.pasTekst')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
