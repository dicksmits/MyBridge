import { useMemo, useState, useEffect, type ReactElement } from 'react';
import {
  BodType,
  Kleur,
  type Bid,
  type BiedContext,
} from '../../types/bidding';
import { checkBiedLegaliteit } from '../../engine/bidding';
import { getActiefJsonSysteem } from '../../engine/biddingEngine';
import { BiddingHistory } from './BiddingHistory';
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
}

const COMPACT_SUIT_TEST_IDS: Record<Kleur, string> = {
  [Kleur.Klaveren]: 'compact-suit-clubs',
  [Kleur.Ruiten]: 'compact-suit-diamonds',
  [Kleur.Harten]: 'compact-suit-hearts',
  [Kleur.Schoppen]: 'compact-suit-spades',
  [Kleur.SansAtout]: 'compact-suit-notrump',
};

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
  mensPositie,
  isSpelVoltooid,
  isAnalyseTafel,
  tegenstandersSysteemNaam,
  eigenSysteemNaam,
  isCompactLandscape = false,
}: BiddingBoxProps): ReactElement {
  const { t, taal } = useTranslation();
  const [weergaveModus, setWeergaveModus] = useState<'standaard' | 'compact'>(
    initialWeergave ?? (isCompactLandscape ? 'compact' : 'standaard')
  );
  const [heeftHandmatigGekozen, setHeeftHandmatigGekozen] = useState<boolean>(
    initialWeergave !== undefined
  );
  const [geselecteerdNiveau, setGeselecteerdNiveau] = useState<number | null>(null);

  useEffect(() => {
    if (!heeftHandmatigGekozen) {
      if (isCompactLandscape) {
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
  }, [heeftHandmatigGekozen, isCompactLandscape]);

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

  return (
    <div
      data-testid="bidding-box-compact"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs"
    >
      {/* Linker kolom: Biedbox Matrix (Standaard of 3-rijen Compact) */}
      <div className="lg:col-span-7 space-y-2.5">
        <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800 gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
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
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 animate-pulse">
                {t('biddingBox.vergrendeld')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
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
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
              title={t('biddingBox.actiefSysteemTooltip', { id: actiefJsonSysteem.id })}
            >
              {t('biddingBox.systeemPrefix')} {actiefJsonSysteem.naam}
            </span>
          </div>
        </div>

        {weergaveModus === 'compact' ? (
          <div data-testid="bidding-box-compact-rows" className="space-y-2">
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
                    className={`h-9 px-1 text-center font-bold text-sm rounded-md border transition-all ${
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

      {/* Rechter kolom: Biedhistorie (Veilingverloop per Windrichting via BiddingHistory) */}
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
    </div>
  );
}
