import { useMemo, useState, useEffect, type ReactElement } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import {
  BodType,
  Kleur,
  type Bid,
  type BiedContext,
} from '../../types/bidding';
import { checkBiedLegaliteit } from '../../engine/bidding';
import { getActiefJsonSysteem } from '../../engine/biddingEngine';
import { genereerBiedAnalyse } from '../../engine/biddingAnalysis';
import {
  BiddingHistory,
  bepaalBodRol,
  formatteerBod,
  magBodUitlegTonenInBiedscherm,
} from './BiddingHistory';
import { STANDAARD_TAAL, t as vertaal, useTranslation, type OndersteundeTaal } from '../../i18n';
import { formatWindrichting } from '../../i18n/bridgeFormat';
import type { BiddingTrace } from '../../engine/bridge/tracing';

import type { Hand, Deal } from '../../types/cards';
import type { BiedboxPositieOptie, BiedboxWeergaveOptie } from '../../utils/playerPreferences';
import { userPreferencesStore } from '../../stores/userPreferencesStore';
import { gebruikCompactBiedboxStandaard } from '../responsiveLayout';

export function bepaalIsDesktopBiedPaneelCompact(
  voorkeur: BiedboxWeergaveOptie = 'auto',
  viewportBreedte?: number,
  viewportHoogte?: number
): boolean {
  if (voorkeur === 'uitgeklapt') return false;
  if (voorkeur === 'compact') return true;
  if (viewportBreedte !== undefined && viewportHoogte !== undefined) {
    return gebruikCompactBiedboxStandaard(viewportBreedte, viewportHoogte);
  }
  if (typeof window !== 'undefined') {
    return gebruikCompactBiedboxStandaard(window.innerWidth, window.innerHeight);
  }
  return false;
}

export function getDesktopBiedPaneelContainerClass(
  isCompact: boolean,
  isBiedboxRechts: boolean = true
): string {
  const kolommen = isCompact
    ? isBiedboxRechts
      ? 'lg:grid-cols-[minmax(320px,420px)_minmax(320px,400px)]'
      : 'lg:grid-cols-[minmax(320px,400px)_minmax(320px,420px)]'
    : isBiedboxRechts
      ? 'lg:grid-cols-[minmax(340px,460px)_minmax(360px,460px)]'
      : 'lg:grid-cols-[minmax(360px,460px)_minmax(340px,460px)]';
  return isCompact
    ? `grid grid-cols-1 ${kolommen} items-start justify-center gap-3 w-full max-w-[860px] xl:max-w-[880px] mx-auto min-w-0 box-border`
    : `grid grid-cols-1 ${kolommen} items-stretch justify-center gap-3 sm:gap-4 w-full max-w-[940px] xl:max-w-[980px] 2xl:max-w-[1000px] mx-auto min-w-0 box-border`;
}

/**
 * Exacte desktop-hoogte van de Biedbox-controlekolom (header 37px + 6px gap + knoppenrijen),
 * zodat de eindcontract-bevestiging 0 px verspringt bij de overgang van bieden naar bevestigen.
 * Bij compacte weergave gebruiken we `min-h` zodat een hogere veilinghistorie wél mag meegroeien.
 */
export function getDesktopBiedboxHoogteClass(isCompact: boolean): string {
  return isCompact
    ? 'lg:min-h-[151px] xl:min-h-[163px]'
    : 'lg:h-[301px] xl:h-[303px] [@media(min-width:1536px)_and_(min-height:940px)]:h-[349px] [@media(min-width:1800px)_and_(min-height:1020px)]:h-[381px]';
}

export interface BiddingBoxProps {
  huidigeBiedingHistorie: readonly Bid[];
  aanDeBeurt: 'Noord' | 'Oost' | 'Zuid' | 'West' | string;
  onDoeBod: (bod: Bid) => void;
  gever?: 'Noord' | 'Oost' | 'Zuid' | 'West' | string;
  boardNumber?: number;
  vulnerability?: 'None' | 'NS' | 'EW' | 'All';
  onResetSpelNummer?: () => void;
  spelerLijnBadge?: string;
  isVergrendeld?: boolean;
  handen?: Partial<Record<'Noord' | 'Oost' | 'Zuid' | 'West', Hand>>;
  deal?: Deal;
  onSelectBod?: (bod: Bid, speler: 'Noord' | 'Oost' | 'Zuid' | 'West', index: number) => void;
  onInspectBod?: (bod: Bid, speler: 'Noord' | 'Oost' | 'Zuid' | 'West', index: number) => void;
  initialWeergave?: 'standaard' | 'compact';
  biedboxWeergave?: BiedboxWeergaveOptie;
  biedboxPositie?: BiedboxPositieOptie;
  onWisselBiedboxPositie?: () => void;
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West' | 'north' | 'east' | 'south' | 'west' | string;
  isSpelVoltooid?: boolean;
  isAnalyseTafel?: boolean;
  wedstrijdregels?: boolean;
  tegenstandersSysteemNaam?: string;
  eigenSysteemNaam?: string;
  isCompactLandscape?: boolean;
  isLandscapeLayout?: boolean;
  isFloatingLaken?: boolean;
  viewportBreedte?: number;
  viewportHoogte?: number;
  initialSelectedOpponentBidIndex?: number | null;
}

export interface BodUitlegPopoverData {
  isPartner: boolean;
  bod: Bid;
  bodLabel: string;
  spelerLabel: string;
  systeemNaam: string;
  regelNaam: string;
  publiekeUitleg: string;
}

export function bouwBodUitlegPopoverData(params: {
  selectedBidIndex: number | null;
  biedingen: readonly Bid[];
  gever?: string;
  mensPositie?: string;
  wedstrijdregels?: boolean;
  isSpelVoltooid?: boolean;
  isAnalyseTafel?: boolean;
  eigenSysteemNaam?: string;
  tegenstandersSysteemNaam?: string;
  taal?: OndersteundeTaal;
}): BodUitlegPopoverData | null {
  const {
    selectedBidIndex,
    biedingen,
    gever = 'Noord',
    mensPositie = 'Zuid',
    wedstrijdregels = false,
    isSpelVoltooid,
    isAnalyseTafel,
    eigenSysteemNaam,
    tegenstandersSysteemNaam,
    taal = STANDAARD_TAAL,
  } = params;

  if (
    selectedBidIndex === null ||
    selectedBidIndex < 0 ||
    selectedBidIndex >= biedingen.length
  ) {
    return null;
  }

  const bod = biedingen[selectedBidIndex];
  const normGever = normaliseerWindNl(gever);
  const startIdx = WINDRICHTINGEN_NL.indexOf(normGever);
  const spelerNl = WINDRICHTINGEN_NL[(startIdx + selectedBidIndex) % 4];
  const bodRol = bepaalBodRol(spelerNl, mensPositie);

  if (
    !magBodUitlegTonenInBiedscherm({
      speler: spelerNl,
      mensPositie,
      isSpelVoltooid,
      isAnalyseTafel,
      wedstrijdregels,
      isInlineMode: true,
    })
  ) {
    return null;
  }

  const isPartner = bodRol === 'partner';
  const spelerEn = spelerNlNaarEn(spelerNl);
  const spelerSysteem = getActiefJsonSysteem(spelerEn);

  const deelContext: BiedContext = {
    biedverloop: biedingen.slice(0, selectedBidIndex),
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    fase: selectedBidIndex === 0 ? 'opening' : 'eerste_antwoord',
  };
  const analyse = genereerBiedAnalyse(
    taal === 'nl' ? bod : { ...bod, analyse: undefined, uitleg: undefined },
    [],
    deelContext,
    spelerNl,
    undefined,
    taal
  );
  const trace = (bod.trace && typeof bod.trace === 'object'
    ? bod.trace
    : undefined) as BiddingTrace | undefined;

  const systeemNaam =
    (isPartner ? eigenSysteemNaam : tegenstandersSysteemNaam) ??
    trace?.systeemNaam ??
    analyse.herkomst.systeemNaam ??
    spelerSysteem.naam;
  const regelNaam =
    trace?.selectedBid?.triggeringRuleName ??
    analyse.herkomst.regelNaam ??
    analyse.herkomst.familieNaam ??
    vertaal('biedAnalyseModal.basisregelFallback', undefined, taal);
  let publiekeUitleg =
    trace?.selectedBid?.humanExplanation ??
    bod.uitleg ??
    analyse.uitleg ??
    analyse.herkomst.beschrijving ??
    vertaal('biedAnalyseModal.geenVoorwaarden', undefined, taal);
  if (publiekeUitleg.includes(' — ') && publiekeUitleg.includes('HCP')) {
    publiekeUitleg = publiekeUitleg.split(' — ')[0];
  }

  return {
    isPartner,
    bod,
    bodLabel: formatteerBod(bod, undefined, taal).tekst,
    spelerLabel: formatWindrichting(spelerEn, taal, { volledig: true }),
    systeemNaam,
    regelNaam,
    publiekeUitleg,
  };
}

const COMPACT_SUIT_TEST_IDS: Record<Kleur, string> = {
  [Kleur.Klaveren]: 'compact-suit-clubs',
  [Kleur.Ruiten]: 'compact-suit-diamonds',
  [Kleur.Harten]: 'compact-suit-hearts',
  [Kleur.Schoppen]: 'compact-suit-spades',
  [Kleur.SansAtout]: 'compact-suit-notrump',
};

const WINDRICHTINGEN_NL: readonly ('Noord' | 'Oost' | 'Zuid' | 'West')[] = [
  'Noord',
  'Oost',
  'Zuid',
  'West',
];

function normaliseerWindNl(
  speler: string | undefined
): 'Noord' | 'Oost' | 'Zuid' | 'West' {
  const s = (speler ?? 'Noord').trim().toLowerCase();
  if (s === 'oost' || s === 'east' || s === 'est' || s === 'e' || s === 'o') return 'Oost';
  if (s === 'zuid' || s === 'south' || s === 'sud' || s === 's' || s === 'z') return 'Zuid';
  if (s === 'west' || s === 'ouest' || s === 'w') return 'West';
  return 'Noord';
}

function spelerNlNaarEn(
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West'
): 'north' | 'east' | 'south' | 'west' {
  switch (speler) {
    case 'Noord':
      return 'north';
    case 'Oost':
      return 'east';
    case 'Zuid':
      return 'south';
    case 'West':
      return 'west';
  }
}

export function BiddingBox({
  huidigeBiedingHistorie,
  aanDeBeurt,
  onDoeBod,
  gever = 'Noord',
  boardNumber,
  vulnerability,
  onResetSpelNummer,
  spelerLijnBadge,
  isVergrendeld = false,
  handen,
  deal,
  onSelectBod,
  onInspectBod,
  initialWeergave,
  biedboxWeergave,
  biedboxPositie,
  onWisselBiedboxPositie,
  mensPositie = 'Zuid',
  isSpelVoltooid,
  isAnalyseTafel,
  wedstrijdregels,
  tegenstandersSysteemNaam,
  eigenSysteemNaam,
  isCompactLandscape = false,
  isLandscapeLayout,
  isFloatingLaken = false,
  viewportBreedte,
  viewportHoogte,
  initialSelectedOpponentBidIndex = null,
}: BiddingBoxProps): ReactElement {
  const { t, taal } = useTranslation();
  const normGever = normaliseerWindNl(gever);
  const normAanDeBeurt = normaliseerWindNl(aanDeBeurt);
  const normMensPositie = normaliseerWindNl(mensPositie);
  const isMensAanDeBeurtInBox = !isVergrendeld && normAanDeBeurt === normMensPositie;
  const isLandscapeFloating = isFloatingLaken && (isLandscapeLayout ?? isCompactLandscape);
  const compactKnopHoogteClass = isCompactLandscape
    ? 'h-8'
    : isFloatingLaken
      ? 'h-10 sm:h-11'
      : 'h-8 xl:h-9';

  const [storedBiedboxWeergave, setStoredBiedboxWeergave] = useState<BiedboxWeergaveOptie>(
    () => userPreferencesStore.haalVoorkeurenOp().biedboxWeergave ?? 'auto'
  );
  const [storedBiedboxPositie, setStoredBiedboxPositie] = useState<BiedboxPositieOptie>(
    () => userPreferencesStore.haalVoorkeurenOp().biedboxPositie ?? 'rechts'
  );
  const [storedWedstrijdregels, setStoredWedstrijdregels] = useState<boolean>(
    () => Boolean(userPreferencesStore.haalVoorkeurenOp().wedstrijdregels)
  );

  useEffect(() => {
    const huidig = userPreferencesStore.haalVoorkeurenOp();
    setStoredBiedboxWeergave(huidig.biedboxWeergave ?? 'auto');
    setStoredBiedboxPositie(huidig.biedboxPositie ?? 'rechts');
    setStoredWedstrijdregels(Boolean(huidig.wedstrijdregels));
    return userPreferencesStore.abonneer(() => {
      const nieuw = userPreferencesStore.haalVoorkeurenOp();
      setStoredBiedboxWeergave(nieuw.biedboxWeergave ?? 'auto');
      setStoredBiedboxPositie(nieuw.biedboxPositie ?? 'rechts');
      setStoredWedstrijdregels(Boolean(nieuw.wedstrijdregels));
    });
  }, []);

  const effectieveBiedboxWeergave: BiedboxWeergaveOptie =
    biedboxWeergave ?? storedBiedboxWeergave ?? 'auto';
  const effectieveBiedboxPositie: BiedboxPositieOptie =
    biedboxPositie ?? storedBiedboxPositie ?? 'rechts';
  const effectieveWedstrijdregels = wedstrijdregels ?? storedWedstrijdregels;
  const isBiedboxRechts = effectieveBiedboxPositie === 'rechts';

  const bepaalWeergaveModus = (voorkeur: BiedboxWeergaveOptie): 'standaard' | 'compact' => {
    if (initialWeergave !== undefined) {
      return initialWeergave;
    }
    if (voorkeur === 'uitgeklapt') {
      return 'standaard';
    }
    if (voorkeur === 'compact') {
      return 'compact';
    }
    if (isCompactLandscape || isFloatingLaken) {
      return 'compact';
    }
    if (viewportBreedte !== undefined && viewportHoogte !== undefined) {
      return gebruikCompactBiedboxStandaard(viewportBreedte, viewportHoogte)
        ? 'compact'
        : 'standaard';
    }
    if (typeof window !== 'undefined') {
      return gebruikCompactBiedboxStandaard(window.innerWidth, window.innerHeight)
        ? 'compact'
        : 'standaard';
    }
    return 'standaard';
  };

  const [weergaveModus, setWeergaveModus] = useState<'standaard' | 'compact'>(() =>
    bepaalWeergaveModus(effectieveBiedboxWeergave)
  );
  const [geselecteerdNiveau, setGeselecteerdNiveau] = useState<number | null>(null);
  const [geselecteerdTegenstanderBodIdx, setGeselecteerdTegenstanderBodIdx] = useState<number | null>(
    initialSelectedOpponentBidIndex
  );

  useEffect(() => {
    if (initialWeergave !== undefined) {
      setWeergaveModus(initialWeergave);
      return;
    }
    if (effectieveBiedboxWeergave === 'uitgeklapt') {
      setWeergaveModus('standaard');
      return;
    }
    if (effectieveBiedboxWeergave === 'compact') {
      setWeergaveModus('compact');
      return;
    }
    if (isCompactLandscape || isFloatingLaken) {
      setWeergaveModus('compact');
      return;
    }
    if (viewportBreedte !== undefined && viewportHoogte !== undefined) {
      setWeergaveModus(
        gebruikCompactBiedboxStandaard(viewportBreedte, viewportHoogte) ? 'compact' : 'standaard'
      );
      return;
    }
    if (typeof window !== 'undefined') {
      const updateModus = () => {
        if (gebruikCompactBiedboxStandaard(window.innerWidth, window.innerHeight)) {
          setWeergaveModus('compact');
        } else {
          setWeergaveModus('standaard');
        }
      };
      updateModus();
      window.addEventListener('resize', updateModus);
      return () => window.removeEventListener('resize', updateModus);
    }
    setWeergaveModus('standaard');
  }, [
    initialWeergave,
    effectieveBiedboxWeergave,
    isCompactLandscape,
    isFloatingLaken,
    viewportBreedte,
    viewportHoogte,
  ]);

  const denominaties = useMemo(
    () => [
      { kleur: Kleur.Klaveren, label: t('biddingBox.kleurKlaveren'), symbool: '♣', isRood: false },
      { kleur: Kleur.Ruiten, label: t('biddingBox.kleurRuiten'), symbool: '♦', isRood: true },
      { kleur: Kleur.Harten, label: t('biddingBox.kleurHarten'), symbool: '♥', isRood: true },
      { kleur: Kleur.Schoppen, label: t('biddingBox.kleurSchoppen'), symbool: '♠', isRood: false },
      {
        kleur: Kleur.SansAtout,
        label: t('biddingBox.kleurSansAtout'),
        symbool: taal === 'en' ? 'NT' : 'SA',
        isRood: false,
      },
    ],
    [t, taal]
  );

  // Construeer de BiedContext op basis van het verloop (exclusief voor engine-validatie)
  const context = useMemo<BiedContext>(() => {
    let isGedoubleerd = false;
    let isRegedoubleerd = false;

    // Bepaal de double/redouble status uit het actuele verloop
    for (let i = huidigeBiedingHistorie.length - 1; i >= 0; i--) {
      const b = huidigeBiedingHistorie[i];
      if (b.type === BodType.Bod) {
        break;
      }
      if (b.type === BodType.Double) {
        isGedoubleerd = true;
        break;
      }
      if (b.type === BodType.Redouble) {
        isGedoubleerd = true;
        isRegedoubleerd = true;
        break;
      }
    }

    return {
      biedverloop: [...huidigeBiedingHistorie],
      isAanBod: true,
      isGedoubleerd,
      isRegedoubleerd,
    };
  }, [huidigeBiedingHistorie]);

  // Speciale acties legaliteit via pure engine (volledig uitgeschakeld bij vergrendeling)
  const pasBod: Bid = { type: BodType.Pas };
  const dblBod: Bid = { type: BodType.Double };
  const rdblBod: Bid = { type: BodType.Redouble };

  const spelerEn =
    normAanDeBeurt === 'Oost'
      ? 'east'
      : normAanDeBeurt === 'West'
      ? 'west'
      : normAanDeBeurt === 'Zuid'
      ? 'south'
      : 'north';
  const isPasLegaal = !isVergrendeld && checkBiedLegaliteit(pasBod, context) === 'legaal';
  const isDblLegaal = !isVergrendeld && checkBiedLegaliteit(dblBod, context) === 'legaal';
  const isRdblLegaal = !isVergrendeld && checkBiedLegaliteit(rdblBod, context) === 'legaal';
  const aanDeBeurtLabel = formatWindrichting(spelerEn, taal, { volledig: true });

  const niveauLegaliteit = useMemo(() => {
    const map: Record<number, boolean> = {};
    for (let n = 1; n <= 7; n++) {
      map[n] =
        !isVergrendeld &&
        denominaties.some(
          (denom) =>
            checkBiedLegaliteit({ type: BodType.Bod, niveau: n, kleur: denom.kleur }, context) ===
            'legaal'
        );
    }
    return map;
  }, [denominaties, context, isVergrendeld]);

  const laagsteLegaleNiveau = useMemo(() => {
    for (let n = 1; n <= 7; n++) {
      if (niveauLegaliteit[n]) return n;
    }
    return 1;
  }, [niveauLegaliteit]);

  const actiefCompactNiveau =
    geselecteerdNiveau !== null && niveauLegaliteit[geselecteerdNiveau]
      ? geselecteerdNiveau
      : laagsteLegaleNiveau;

  // Compacte boduitleg-popover: tegenstanders altijd, partner alleen in oefenmodus (wedstrijdregels === false)
  const actieveTegenstanderPopover = useMemo(
    () =>
      bouwBodUitlegPopoverData({
        selectedBidIndex: geselecteerdTegenstanderBodIdx,
        biedingen: huidigeBiedingHistorie,
        gever: normGever,
        mensPositie,
        wedstrijdregels: effectieveWedstrijdregels,
        isSpelVoltooid,
        isAnalyseTafel,
        eigenSysteemNaam,
        tegenstandersSysteemNaam,
        taal,
      }),
    [
      geselecteerdTegenstanderBodIdx,
      huidigeBiedingHistorie,
      normGever,
      mensPositie,
      effectieveWedstrijdregels,
      isSpelVoltooid,
      isAnalyseTafel,
      eigenSysteemNaam,
      tegenstandersSysteemNaam,
      taal,
    ]
  );

  useEffect(() => {
    if (geselecteerdTegenstanderBodIdx !== null && actieveTegenstanderPopover === null) {
      setGeselecteerdTegenstanderBodIdx(null);
    }
  }, [geselecteerdTegenstanderBodIdx, actieveTegenstanderPopover]);

  const handleSelectBodMetPopover = (
    bod: Bid,
    speler: 'Noord' | 'Oost' | 'Zuid' | 'West',
    index: number
  ) => {
    const magTonen = magBodUitlegTonenInBiedscherm({
      speler,
      mensPositie,
      isSpelVoltooid,
      isAnalyseTafel,
      wedstrijdregels: effectieveWedstrijdregels,
      isInlineMode: true,
    });
    if (magTonen) {
      setGeselecteerdTegenstanderBodIdx((prev) => (prev === index ? null : index));
    } else {
      setGeselecteerdTegenstanderBodIdx(null);
    }
    onSelectBod?.(bod, speler, index);
  };

  const controlsColumn = (
    <div
      key="controls"
      data-testid="bidding-box-controls-column"
      className={
        isLandscapeFloating
          ? 'space-y-1.5 min-w-0'
          : isFloatingLaken
            ? 'order-2 space-y-1.5 min-w-0'
            : weergaveModus === 'compact'
              ? 'space-y-1.5 min-w-0 self-start'
              : 'space-y-1.5 min-w-0'
      }
    >
      <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800 gap-2 flex-nowrap min-h-[26px]">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t('biddingBox.titel')}
          </span>
          <span
            data-testid="bidding-box-beurt-status"
            className={`inline-flex items-center gap-1.5 ${
              isMensAanDeBeurtInBox ? '' : 'invisible'
            }`}
          >
            <span className="text-xs sm:text-sm text-slate-400">·</span>
            <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {t('biddingBox.aanDeBeurt')}{' '}
              <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                {aanDeBeurtLabel}
              </strong>
            </span>
          </span>
        </div>

        <button
          type="button"
          data-testid="biedbox-wissel-positie-btn"
          onClick={() => {
            if (onWisselBiedboxPositie) {
              onWisselBiedboxPositie();
            } else {
              userPreferencesStore.werkVoorkeurenBij({
                biedboxPositie: isBiedboxRechts ? 'links' : 'rechts',
              });
            }
          }}
          title={t('biddingBox.wisselPositieTooltip')}
          aria-label={t('biddingBox.wisselPositieTooltip')}
          className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:text-[#1E5631] hover:bg-slate-100 dark:text-slate-400 dark:hover:text-emerald-300 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
        </button>
      </div>

        {weergaveModus === 'compact' ? (
          <div data-testid="bidding-box-compact-rows" className="space-y-1.5">
            {/* Rij 1: Niveau 1 t/m 7 */}
            <div className="grid grid-cols-7 gap-1 font-mono tabular-nums">
              {[1, 2, 3, 4, 5, 6, 7].map((niveau) => {
                const isLegaal = niveauLegaliteit[niveau];
                const isGeselecteerd = isLegaal && actiefCompactNiveau === niveau;
                return (
                  <button
                    key={`compact-lvl-${niveau}`}
                    type="button"
                    data-testid={`compact-level-${niveau}`}
                    aria-pressed={isGeselecteerd}
                    disabled={!isLegaal}
                    onClick={() => setGeselecteerdNiveau(niveau)}
                    className={`${compactKnopHoogteClass} rounded-md font-extrabold text-sm sm:text-base border transition-all min-w-0 ${
                      isGeselecteerd
                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs ring-2 ring-emerald-300/60 cursor-pointer'
                        : isLegaal
                        ? 'bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700 hover:border-slate-400 cursor-pointer'
                        : 'bg-slate-100/50 dark:bg-slate-800/30 text-slate-400 border-slate-200/50 dark:border-slate-800 opacity-30 cursor-not-allowed'
                    }`}
                  >
                    {niveau}
                  </button>
                );
              })}
            </div>

            {/* Rij 2: Kleur / SA (♣, ♦, ♥, ♠, SA/NT) */}
            <div className="grid grid-cols-5 gap-1 font-mono">
              {denominaties.map((denom) => {
                const kandidaatBod: Bid = {
                  type: BodType.Bod,
                  niveau: actiefCompactNiveau,
                  kleur: denom.kleur,
                };
                const isLegaal =
                  !isVergrendeld && checkBiedLegaliteit(kandidaatBod, context) === 'legaal';
                return (
                  <button
                    key={`compact-suit-${denom.kleur}`}
                    type="button"
                    data-testid={COMPACT_SUIT_TEST_IDS[denom.kleur]}
                    disabled={!isLegaal}
                    onClick={() => onDoeBod(kandidaatBod)}
                    title={`${actiefCompactNiveau} ${denom.label}`}
                    className={`${compactKnopHoogteClass} px-1 text-center font-extrabold text-base sm:text-lg rounded-md border transition-all min-w-0 ${
                      denom.isRood
                        ? 'text-[#C81E1E] dark:text-red-400'
                        : 'text-slate-900 dark:text-slate-100'
                    } ${
                      isLegaal
                        ? 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-500 hover:shadow-xs cursor-pointer'
                        : 'bg-slate-100/60 dark:bg-slate-800/30 border-slate-200/60 dark:border-slate-800 opacity-25 cursor-not-allowed'
                    }`}
                  >
                    {denom.symbool}
                  </button>
                );
              })}
            </div>

            {/* Rij 3: Speciale biedingen (Pas, X, XX) */}
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => onDoeBod(pasBod)}
                disabled={!isPasLegaal}
                className={`${compactKnopHoogteClass} px-2 sm:px-3 rounded-lg font-extrabold text-sm sm:text-[15px] uppercase tracking-wide transition-all shadow-xs bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer active:scale-95 min-w-0`}
              >
                {t('biddingBox.pas')}
              </button>
              <button
                type="button"
                onClick={() => onDoeBod(dblBod)}
                disabled={!isDblLegaal}
                title={t('biddingBox.doubletTooltip')}
                aria-label={t('biddingBox.doubletTooltip')}
                className={`${compactKnopHoogteClass} px-2 sm:px-3 rounded-lg font-extrabold text-sm sm:text-[15px] uppercase tracking-wide transition-all shadow-xs bg-[#C81E1E] hover:bg-[#a61717] text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer active:scale-95 min-w-0`}
              >
                X
              </button>
              <button
                type="button"
                onClick={() => onDoeBod(rdblBod)}
                disabled={!isRdblLegaal}
                title={t('biddingBox.redoubletTooltip')}
                aria-label={t('biddingBox.redoubletTooltip')}
                className={`${compactKnopHoogteClass} px-2 sm:px-3 rounded-lg font-extrabold text-sm sm:text-[15px] uppercase tracking-wide transition-all shadow-xs bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer active:scale-95 min-w-0`}
              >
                XX
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Actieknoppen: Pas, X (Double), XX (Redouble) — strak op één lijn met het 7×5-raster */}
            <div data-testid="bidding-box-actierij" className="grid grid-cols-3 gap-0.5">
              <button
                type="button"
                onClick={() => onDoeBod(pasBod)}
                disabled={!isPasLegaal}
                className="h-[30px] xl:h-[32px] [@media(min-width:1536px)_and_(min-height:940px)]:h-[36px] [@media(min-width:1800px)_and_(min-height:1020px)]:h-[40px] px-2 rounded font-extrabold text-[clamp(0.875rem,0.95vw,1.0625rem)] leading-none uppercase tracking-wide transition-all shadow-xs bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer active:scale-95 min-w-0"
              >
                {t('biddingBox.pas')}
              </button>
              <button
                type="button"
                onClick={() => onDoeBod(dblBod)}
                disabled={!isDblLegaal}
                title={t('biddingBox.doubletTooltip')}
                aria-label={t('biddingBox.doubletTooltip')}
                className="h-[30px] xl:h-[32px] [@media(min-width:1536px)_and_(min-height:940px)]:h-[36px] [@media(min-width:1800px)_and_(min-height:1020px)]:h-[40px] px-2 rounded font-extrabold text-[clamp(0.875rem,0.95vw,1.0625rem)] leading-none uppercase tracking-wide transition-all shadow-xs bg-[#C81E1E] hover:bg-[#a61717] text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer active:scale-95 min-w-0"
              >
                X
              </button>
              <button
                type="button"
                onClick={() => onDoeBod(rdblBod)}
                disabled={!isRdblLegaal}
                title={t('biddingBox.redoubletTooltip')}
                aria-label={t('biddingBox.redoubletTooltip')}
                className="h-[30px] xl:h-[32px] [@media(min-width:1536px)_and_(min-height:940px)]:h-[36px] [@media(min-width:1800px)_and_(min-height:1020px)]:h-[40px] px-2 rounded font-extrabold text-[clamp(0.875rem,0.95vw,1.0625rem)] leading-none uppercase tracking-wide transition-all shadow-xs bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer active:scale-95 min-w-0"
              >
                XX
              </button>
            </div>

            {/* Biedmatrix: 7 rijen (niveaus 1 t/m 7) over 5 kolommen (♣, ♦, ♥, ♠, SA/NT) */}
            <div className="space-y-0.5 font-mono tabular-nums">
              {[1, 2, 3, 4, 5, 6, 7].map((niveau) => (
                <div key={niveau} className="grid grid-cols-5 gap-0.5">
                  {denominaties.map((denom) => {
                    const kandidaatBod: Bid = {
                      type: BodType.Bod,
                      niveau,
                      kleur: denom.kleur,
                    };

                    // Legaliteitscheck via pure engine functie
                    const isLegaal =
                      !isVergrendeld && checkBiedLegaliteit(kandidaatBod, context) === 'legaal';
                    const bodLabel = `${niveau}${denom.symbool}`;

                    return (
                      <button
                        key={`${niveau}-${denom.kleur}`}
                        type="button"
                        onClick={() => onDoeBod(kandidaatBod)}
                        disabled={!isLegaal}
                        title={`${niveau} ${denom.label}`}
                        className={`h-[30px] xl:h-[30px] [@media(min-width:1536px)_and_(min-height:940px)]:h-[36px] [@media(min-width:1800px)_and_(min-height:1020px)]:h-[40px] px-1 text-center font-extrabold text-[clamp(0.9375rem,1.05vw,1.1875rem)] leading-none rounded border transition-all min-w-0 ${
                          denom.isRood
                            ? 'text-[#C81E1E] dark:text-red-400'
                            : 'text-slate-900 dark:text-slate-100'
                        } ${
                          isLegaal
                            ? 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 hover:bg-emerald-50/60 dark:hover:bg-slate-700 hover:border-[#1E5631]/60 dark:hover:border-emerald-400/60 hover:shadow-xs active:translate-y-0 cursor-pointer'
                            : 'bg-slate-100/60 dark:bg-slate-800/30 border-slate-200/60 dark:border-slate-800 opacity-25 cursor-not-allowed'
                        }`}
                      >
                        {bodLabel}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
  );

  const historyColumn = isFloatingLaken ? (
    <div key="history" data-testid="bidding-box-history-column" className={`${isLandscapeFloating ? '' : 'order-1'} space-y-1.5 min-w-0`}>
      <BiddingHistory
        biedingen={huidigeBiedingHistorie}
        gever={normGever}
        aanDeBeurt={normAanDeBeurt}
        isCompact={true}
        isCompactLandscape={isLandscapeFloating}
        boardNumber={boardNumber}
        vulnerability={vulnerability}
        onResetSpelNummer={onResetSpelNummer}
        spelerLijnBadge={spelerLijnBadge}
        handen={handen}
        deal={deal}
        inlineSelectionMode={true}
        selectedBidIndex={geselecteerdTegenstanderBodIdx}
        onSelectBod={handleSelectBodMetPopover}
        onInspectBod={onInspectBod}
        mensPositie={mensPositie}
        isSpelVoltooid={isSpelVoltooid}
        isAnalyseTafel={isAnalyseTafel}
        wedstrijdregels={effectieveWedstrijdregels}
        tegenstandersSysteemNaam={tegenstandersSysteemNaam}
        eigenSysteemNaam={eigenSysteemNaam}
      />

      {actieveTegenstanderPopover && (
        <div
          data-testid={
            actieveTegenstanderPopover.isPartner
              ? 'partner-bid-uitleg-popover'
              : 'opponent-bid-uitleg-popover'
          }
          className="p-2.5 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-2 border-[#1E5631]/40 dark:border-amber-400/70 shadow-lg text-xs space-y-1"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-400 text-amber-950 dark:text-slate-950 font-mono font-bold text-[11px] border border-amber-300 dark:border-transparent">
                {actieveTegenstanderPopover.bodLabel}
              </span>
              <span className="font-bold text-[#1E5631] dark:text-emerald-300">
                {actieveTegenstanderPopover.spelerLabel}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-300">
                ·{' '}
                {t(
                  actieveTegenstanderPopover.isPartner
                    ? 'speeltafel.partnerSysteemuitlegTitel'
                    : 'speeltafel.publiekeSysteemuitlegTitel',
                  { systeem: actieveTegenstanderPopover.systeemNaam }
                )}
              </span>
            </div>
            <button
              type="button"
              data-testid="close-opponent-bid-popover-btn"
              onClick={() => setGeselecteerdTegenstanderBodIdx(null)}
              className="p-0.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
              title={t('speeltafel.sluit')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-200">
            {actieveTegenstanderPopover.regelNaam}
          </div>
          <div className="text-[11px] text-slate-700 dark:text-slate-200 leading-snug">
            {actieveTegenstanderPopover.publiekeUitleg}
          </div>
        </div>
      )}
    </div>
  ) : (
    <div
      key="history"
      data-testid="bidding-box-history-column"
      className={`min-w-0 ${
        weergaveModus === 'compact'
          ? 'self-start'
          : 'self-stretch relative min-h-[220px] lg:min-h-0'
      } ${
        isBiedboxRechts
          ? 'border-b lg:border-b-0 lg:border-r border-slate-100 dark:border-slate-800 pb-3 lg:pb-0 lg:pr-3'
          : 'border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 pt-3 lg:pt-0 lg:pl-3'
      }`}
    >
      <div
        className={
          weergaveModus === 'compact'
            ? ''
            : `flex flex-col min-h-0 h-full lg:absolute lg:inset-0 ${
                isBiedboxRechts ? 'lg:pr-3' : 'lg:pl-3'
              }`
        }
      >
        <BiddingHistory
          biedingen={huidigeBiedingHistorie}
          gever={normGever}
          aanDeBeurt={normAanDeBeurt}
          isCompact={false}
          desktopCompactHoogte={weergaveModus === 'compact'}
          fillHeight={weergaveModus !== 'compact'}
          boardNumber={boardNumber}
          vulnerability={vulnerability}
          onResetSpelNummer={onResetSpelNummer}
          spelerLijnBadge={spelerLijnBadge}
          handen={handen}
          deal={deal}
          onSelectBod={onSelectBod}
          onInspectBod={onInspectBod}
          mensPositie={mensPositie}
          isSpelVoltooid={isSpelVoltooid}
          isAnalyseTafel={isAnalyseTafel}
          wedstrijdregels={effectieveWedstrijdregels}
          tegenstandersSysteemNaam={tegenstandersSysteemNaam}
          eigenSysteemNaam={eigenSysteemNaam}
        />
      </div>
    </div>
  );

  return (
    <div
      data-testid="bidding-box-compact"
      data-floating-landscape={isLandscapeFloating ? 'true' : undefined}
      className={
        isLandscapeFloating
          ? 'grid grid-cols-1 sm:grid-cols-2 gap-2 items-start bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-2 sm:p-2.5 rounded-2xl border-2 border-emerald-700/60 dark:border-slate-700 shadow-2xl w-full max-w-full sm:max-w-3xl lg:max-w-4xl min-w-0 box-border mx-auto'
          : isFloatingLaken
            ? 'flex flex-col gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-2 sm:p-3 rounded-2xl border-2 border-emerald-700/60 dark:border-slate-700 shadow-2xl w-full max-w-full sm:max-w-xl min-w-0 box-border mx-auto'
            : weergaveModus === 'compact'
              ? `${getDesktopBiedPaneelContainerClass(true, isBiedboxRechts)} bg-white dark:bg-slate-900 p-2 sm:p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs`
              : `${getDesktopBiedPaneelContainerClass(false, isBiedboxRechts)} bg-white dark:bg-slate-900 p-2 sm:p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs`
      }
    >
      {isBiedboxRechts ? [historyColumn, controlsColumn] : [controlsColumn, historyColumn]}
    </div>
  );
}
