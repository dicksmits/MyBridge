import { useMemo, useState, useEffect, type ReactElement } from 'react';
import { X } from 'lucide-react';
import {
  BodType,
  Kleur,
  type Bid,
  type BiedContext,
} from '../../types/bidding';
import { checkBiedLegaliteit } from '../../engine/bidding';
import { getActiefJsonSysteem } from '../../engine/biddingEngine';
import { genereerBiedAnalyse } from '../../engine/biddingAnalysis';
import { BiddingHistory, formatteerBod } from './BiddingHistory';
import { useTranslation } from '../../i18n';
import { formatWindrichting } from '../../i18n/bridgeFormat';

import type { Hand, Deal } from '../../types/cards';

export interface BiddingBoxProps {
  huidigeBiedingHistorie: readonly Bid[];
  aanDeBeurt: 'Noord' | 'Oost' | 'Zuid' | 'West';
  onDoeBod: (bod: Bid) => void;
  gever?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  isVergrendeld?: boolean;
  handen?: Partial<Record<'Noord' | 'Oost' | 'Zuid' | 'West', Hand>>;
  deal?: Deal;
  onSelectBod?: (bod: Bid, speler: 'Noord' | 'Oost' | 'Zuid' | 'West', index: number) => void;
  onInspectBod?: (bod: Bid, speler: 'Noord' | 'Oost' | 'Zuid' | 'West', index: number) => void;
  initialWeergave?: 'standaard' | 'compact';
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West' | 'north' | 'east' | 'south' | 'west' | string;
  isSpelVoltooid?: boolean;
  isAnalyseTafel?: boolean;
  tegenstandersSysteemNaam?: string;
  eigenSysteemNaam?: string;
  isCompactLandscape?: boolean;
  isLandscapeLayout?: boolean;
  isFloatingLaken?: boolean;
  initialSelectedOpponentBidIndex?: number | null;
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
  isVergrendeld = false,
  handen,
  deal,
  onSelectBod,
  onInspectBod,
  initialWeergave,
  mensPositie = 'Zuid',
  isSpelVoltooid,
  isAnalyseTafel,
  tegenstandersSysteemNaam,
  eigenSysteemNaam,
  isCompactLandscape = false,
  isLandscapeLayout,
  isFloatingLaken = false,
  initialSelectedOpponentBidIndex = null,
}: BiddingBoxProps): ReactElement {
  const { t, taal } = useTranslation();
  const isLandscapeFloating = isFloatingLaken && (isLandscapeLayout ?? isCompactLandscape);
  const [weergaveModus, setWeergaveModus] = useState<'standaard' | 'compact'>(
    initialWeergave ?? (isCompactLandscape || isFloatingLaken ? 'compact' : 'standaard')
  );
  const [heeftHandmatigGekozen, setHeeftHandmatigGekozen] = useState<boolean>(
    initialWeergave !== undefined
  );
  const [geselecteerdNiveau, setGeselecteerdNiveau] = useState<number | null>(null);
  const [geselecteerdTegenstanderBodIdx, setGeselecteerdTegenstanderBodIdx] = useState<number | null>(
    initialSelectedOpponentBidIndex
  );

  useEffect(() => {
    if (!heeftHandmatigGekozen) {
      if (isCompactLandscape || isFloatingLaken) {
        setWeergaveModus('compact');
        return;
      }
      if (typeof window !== 'undefined') {
        const updateModus = () => {
          if (
            window.innerWidth < 900 ||
            window.innerHeight <= 820
          ) {
            setWeergaveModus('compact');
          }
        };
        updateModus();
        window.addEventListener('resize', updateModus);
        return () => window.removeEventListener('resize', updateModus);
      }
    }
  }, [heeftHandmatigGekozen, isCompactLandscape, isFloatingLaken]);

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
    aanDeBeurt === 'Oost'
      ? 'east'
      : aanDeBeurt === 'West'
      ? 'west'
      : aanDeBeurt === 'Zuid'
      ? 'south'
      : 'north';
  const isPasLegaal = !isVergrendeld && checkBiedLegaliteit(pasBod, context) === 'legaal';
  const isDblLegaal = !isVergrendeld && checkBiedLegaliteit(dblBod, context) === 'legaal';
  const isRdblLegaal = !isVergrendeld && checkBiedLegaliteit(rdblBod, context) === 'legaal';
  const actiefJsonSysteem = getActiefJsonSysteem(spelerEn);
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

  // Compacte tegenstander-boduitleg popover (alleen publieke systeemuitleg, geen kaarten van tegenstander)
  const actieveTegenstanderPopover = useMemo(() => {
    if (
      geselecteerdTegenstanderBodIdx === null ||
      geselecteerdTegenstanderBodIdx < 0 ||
      geselecteerdTegenstanderBodIdx >= huidigeBiedingHistorie.length
    ) {
      return null;
    }
    const bod = huidigeBiedingHistorie[geselecteerdTegenstanderBodIdx];
    const startIdx = WINDRICHTINGEN_NL.indexOf(gever);
    const spelerNl = WINDRICHTINGEN_NL[(startIdx + geselecteerdTegenstanderBodIdx) % 4];
    const mensNorm = (mensPositie ?? 'Zuid').trim().toLowerCase();
    const isMensNz = ['noord', 'zuid', 'north', 'south', 'n', 's'].includes(mensNorm);
    const isBodNz = spelerNl === 'Noord' || spelerNl === 'Zuid';
    const isTegenstander = isMensNz ? !isBodNz : isBodNz;
    if (!isTegenstander) {
      return null;
    }

    const deelContext: BiedContext = {
      biedverloop: huidigeBiedingHistorie.slice(0, geselecteerdTegenstanderBodIdx),
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
      fase: geselecteerdTegenstanderBodIdx === 0 ? 'opening' : 'eerste_antwoord',
    };
    const analyse = genereerBiedAnalyse(
      taal === 'nl' ? bod : { ...bod, analyse: undefined, uitleg: undefined },
      [],
      deelContext,
      spelerNl,
      undefined,
      taal
    );
    const systeemNaam =
      tegenstandersSysteemNaam ??
      analyse.herkomst.systeemNaam ??
      actiefJsonSysteem.naam;
    const regelNaam =
      analyse.herkomst.regelNaam ??
      analyse.herkomst.familieNaam ??
      t('biedAnalyseModal.basisregelFallback');
    let publiekeUitleg =
      bod.uitleg ??
      analyse.uitleg ??
      analyse.herkomst.beschrijving ??
      t('biedAnalyseModal.geenVoorwaarden');
    if (publiekeUitleg.includes(' — ') && publiekeUitleg.includes('HCP')) {
      publiekeUitleg = publiekeUitleg.split(' — ')[0];
    }

    return {
      bod,
      bodLabel: formatteerBod(bod, undefined, taal).tekst,
      spelerLabel: formatWindrichting(spelerNlNaarEn(spelerNl), taal, { volledig: true }),
      systeemNaam,
      regelNaam,
      publiekeUitleg,
    };
  }, [
    geselecteerdTegenstanderBodIdx,
    huidigeBiedingHistorie,
    gever,
    mensPositie,
    taal,
    tegenstandersSysteemNaam,
    actiefJsonSysteem.naam,
    t,
  ]);

  const handleSelectBodMetPopover = (
    bod: Bid,
    speler: 'Noord' | 'Oost' | 'Zuid' | 'West',
    index: number
  ) => {
    const mensNorm = (mensPositie ?? 'Zuid').trim().toLowerCase();
    const isMensNz = ['noord', 'zuid', 'north', 'south', 'n', 's'].includes(mensNorm);
    const isBodNz = speler === 'Noord' || speler === 'Zuid';
    const isTegenstander = isMensNz ? !isBodNz : isBodNz;
    if (isTegenstander) {
      setGeselecteerdTegenstanderBodIdx((prev) => (prev === index ? null : index));
    } else {
      setGeselecteerdTegenstanderBodIdx(null);
    }
    onSelectBod?.(bod, speler, index);
  };

  return (
    <div
      data-testid="bidding-box-compact"
      data-floating-landscape={isLandscapeFloating ? 'true' : undefined}
      className={
        isLandscapeFloating
          ? 'grid grid-cols-1 sm:grid-cols-[minmax(190px,0.9fr)_minmax(0,1.15fr)] gap-2.5 items-start bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-2 sm:p-2.5 rounded-2xl border-2 border-emerald-700/60 dark:border-slate-700 shadow-2xl w-full max-w-2xl mx-auto'
          : isFloatingLaken
            ? 'flex flex-col gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-2.5 sm:p-3 rounded-2xl border-2 border-emerald-700/60 dark:border-slate-700 shadow-2xl w-full max-w-md mx-auto'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs'
      }
    >
      {/* In zwevende laken-modus: compacte 4-koloms veilinghistorie BOVEN (portrait) of NAAST (landscape) de biedknoppen */}
      {isFloatingLaken && (
        <div className="space-y-1.5 min-w-0">
          <div className={isLandscapeFloating ? 'max-h-[128px] overflow-y-auto' : undefined}>
            <BiddingHistory
              biedingen={huidigeBiedingHistorie}
              gever={gever}
              aanDeBeurt={aanDeBeurt}
              isCompact={true}
              handen={handen}
              deal={deal}
              inlineSelectionMode={true}
              selectedBidIndex={geselecteerdTegenstanderBodIdx}
              onSelectBod={handleSelectBodMetPopover}
              onInspectBod={onInspectBod}
              mensPositie={mensPositie}
              isSpelVoltooid={isSpelVoltooid}
              isAnalyseTafel={isAnalyseTafel}
              tegenstandersSysteemNaam={tegenstandersSysteemNaam}
              eigenSysteemNaam={eigenSysteemNaam}
            />
          </div>

          {actieveTegenstanderPopover && (
            <div
              data-testid="opponent-bid-uitleg-popover"
              className="p-2.5 rounded-xl bg-slate-900 text-slate-100 border border-amber-400/70 shadow-lg text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-mono font-bold text-[11px]">
                    {actieveTegenstanderPopover.bodLabel}
                  </span>
                  <span className="font-bold text-emerald-300">
                    {actieveTegenstanderPopover.spelerLabel}
                  </span>
                  <span className="text-[10px] text-slate-300">
                    · {t('speeltafel.publiekeSysteemuitlegTitel', { systeem: actieveTegenstanderPopover.systeemNaam })}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="close-opponent-bid-popover-btn"
                  onClick={() => setGeselecteerdTegenstanderBodIdx(null)}
                  className="p-0.5 rounded text-slate-300 hover:text-white cursor-pointer"
                  title={t('speeltafel.sluit')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-[11px] font-semibold text-amber-200">
                {actieveTegenstanderPopover.regelNaam}
              </div>
              <div className="text-[11px] text-slate-200 leading-snug">
                {actieveTegenstanderPopover.publiekeUitleg}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Biedbox Matrix (Standaard of 3-rijen Compact) */}
      <div className={isFloatingLaken ? 'space-y-1.5' : 'lg:col-span-7 space-y-2.5'}>
        <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800 gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {t('biddingBox.titel')}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-600 dark:text-slate-300">
              {t('biddingBox.aanDeBeurt')}{' '}
              <strong className="text-emerald-700 dark:text-emerald-400 font-semibold">
                {aanDeBeurtLabel}
              </strong>
            </span>
            {isVergrendeld && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 animate-pulse">
                {t('biddingBox.vergrendeld')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div
              data-testid="bidding-box-mode-toggle"
              className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700"
            >
              <button
                type="button"
                data-testid="bidding-mode-standaard"
                aria-pressed={weergaveModus === 'standaard'}
                onClick={() => {
                  setHeeftHandmatigGekozen(true);
                  setWeergaveModus('standaard');
                }}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  weergaveModus === 'standaard'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t('biddingBox.weergaveStandaard')}
              </button>
              <button
                type="button"
                data-testid="bidding-mode-compact"
                aria-pressed={weergaveModus === 'compact'}
                onClick={() => {
                  setHeeftHandmatigGekozen(true);
                  setWeergaveModus('compact');
                }}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  weergaveModus === 'compact'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t('biddingBox.weergaveCompact')}
              </button>
            </div>

            <span
              data-testid="actief-biedsysteem-badge"
              className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
              title={t('biddingBox.actiefSysteemTooltip', { id: actiefJsonSysteem.id })}
            >
              {t('biddingBox.systeemPrefix')} {actiefJsonSysteem.naam}
            </span>
          </div>
        </div>

        {weergaveModus === 'compact' ? (
          <div data-testid="bidding-box-compact-rows" className="space-y-1.5">
            {/* Rij 1: Niveau 1 t/m 7 */}
            <div className="grid grid-cols-7 gap-1 font-mono">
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
                    className={`h-8 rounded-md font-bold text-xs sm:text-sm border transition-all ${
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
                    className={`h-8 px-1 text-center font-bold text-sm rounded-md border transition-all ${
                      denom.isRood
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-900 dark:text-slate-100'
                    } ${
                      isLegaal
                        ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-500 hover:shadow-xs cursor-pointer'
                        : 'bg-slate-100/50 dark:bg-slate-800/30 border-slate-200/50 dark:border-slate-800 opacity-30 cursor-not-allowed'
                    }`}
                  >
                    {denom.symbool}
                  </button>
                );
              })}
            </div>

            {/* Rij 3: Speciale biedingen (Pas, X, XX) */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onDoeBod(pasBod)}
                disabled={!isPasLegaal}
                className="h-8 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
              >
                {t('biddingBox.pas')}
              </button>
              <button
                type="button"
                onClick={() => onDoeBod(dblBod)}
                disabled={!isDblLegaal}
                title={t('biddingBox.doubletTooltip')}
                aria-label={t('biddingBox.doubletTooltip')}
                className="h-8 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-red-600 hover:bg-red-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
              >
                X
              </button>
              <button
                type="button"
                onClick={() => onDoeBod(rdblBod)}
                disabled={!isRdblLegaal}
                title={t('biddingBox.redoubletTooltip')}
                aria-label={t('biddingBox.redoubletTooltip')}
                className="h-8 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
              >
                XX
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Actieknoppen: Pas, X (Double), XX (Redouble) */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onDoeBod(pasBod)}
                disabled={!isPasLegaal}
                className="h-8 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
              >
                {t('biddingBox.pas')}
              </button>
              <button
                type="button"
                onClick={() => onDoeBod(dblBod)}
                disabled={!isDblLegaal}
                title={t('biddingBox.doubletTooltip')}
                aria-label={t('biddingBox.doubletTooltip')}
                className="h-8 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-red-600 hover:bg-red-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
              >
                X
              </button>
              <button
                type="button"
                onClick={() => onDoeBod(rdblBod)}
                disabled={!isRdblLegaal}
                title={t('biddingBox.redoubletTooltip')}
                aria-label={t('biddingBox.redoubletTooltip')}
                className="h-8 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
              >
                XX
              </button>
            </div>

            {/* Biedmatrix: 7 rijen (niveaus 1 t/m 7) over 5 kolommen (♣, ♦, ♥, ♠, SA/NT) */}
            <div className="space-y-1 font-mono">
              {[1, 2, 3, 4, 5, 6, 7].map((niveau) => (
                <div key={niveau} className="grid grid-cols-5 gap-1">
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
                        className={`h-7 px-1 text-center font-bold text-xs sm:text-sm rounded-md border transition-all ${
                          denom.isRood
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-900 dark:text-slate-100'
                        } ${
                          isLegaal
                            ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-500 hover:shadow-xs active:translate-y-0 cursor-pointer'
                            : 'bg-slate-100/50 dark:bg-slate-800/30 border-slate-200/50 dark:border-slate-800 opacity-30 cursor-not-allowed'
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

      {/* Rechter kolom (alleen buiten floating laken modus): Biedhistorie */}
      {!isFloatingLaken && (
        <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 lg:pl-4">
          <BiddingHistory
            biedingen={huidigeBiedingHistorie}
            gever={gever}
            aanDeBeurt={aanDeBeurt}
            isCompact={true}
            handen={handen}
            deal={deal}
            onSelectBod={onSelectBod}
            onInspectBod={onInspectBod}
            mensPositie={mensPositie}
            isSpelVoltooid={isSpelVoltooid}
            isAnalyseTafel={isAnalyseTafel}
            tegenstandersSysteemNaam={tegenstandersSysteemNaam}
            eigenSysteemNaam={eigenSysteemNaam}
          />
        </div>
      )}
    </div>
  );
}
