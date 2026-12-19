import { useState, useMemo, useEffect, useRef, type ReactElement } from 'react';
import {
  BodType,
  Kleur,
  type Bid,
  type BiedContext,
  type BiedAnalyse,
} from '../../types/bidding';
import type { Hand, Deal } from '../../types/cards';
import { genereerBiedAnalyse } from '../../engine/biddingAnalysis';
import { BiddingAnalysisModal } from './BiddingAnalysisModal';
import type { KaartSetOptie } from '../../utils/playerPreferences';
import { getSuitColorClass } from '../../utils/suitColors';
import { STANDAARD_TAAL, useTranslation, type OndersteundeTaal } from '../../i18n';
import { formatWindrichting } from '../../i18n/bridgeFormat';
import { userPreferencesStore } from '../../stores/userPreferencesStore';

export interface BiddingHistoryProps {
  biedingen: readonly Bid[];
  gever?: 'Noord' | 'Oost' | 'Zuid' | 'West' | string;
  aanDeBeurt?: 'Noord' | 'Oost' | 'Zuid' | 'West' | string;
  isCompact?: boolean;
  isCompactLandscape?: boolean;
  desktopCompactHoogte?: boolean;
  boardNumber?: number;
  vulnerability?: 'None' | 'NS' | 'EW' | 'All';
  onResetSpelNummer?: () => void;
  spelerLijnBadge?: string;
  handen?: Partial<Record<'Noord' | 'Oost' | 'Zuid' | 'West', Hand>>;
  deal?: Deal;
  kaartSet?: KaartSetOptie;
  inlineSelectionMode?: boolean;
  selectedBidIndex?: number | null;
  onSelectBod?: (bod: Bid, speler: 'Noord' | 'Oost' | 'Zuid' | 'West', index: number) => void;
  onInspectBod?: (bod: Bid, speler: 'Noord' | 'Oost' | 'Zuid' | 'West', index: number) => void;
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West' | 'north' | 'east' | 'south' | 'west' | string;
  isSpelVoltooid?: boolean;
  isAnalyseTafel?: boolean;
  wedstrijdregels?: boolean;
  initialSelectedBidIndex?: number | null;
  tegenstandersSysteemNaam?: string;
  eigenSysteemNaam?: string;
}

export type BodRol = 'tegenstander' | 'partner' | 'eigen';

export function bepaalBodRol(speler: string, mensPositie: string = 'Zuid'): BodRol {
  const normSpeler = normaliseerWindNl(speler);
  const normMens = normaliseerWindNl(mensPositie);
  const isMensNz = normMens === 'Noord' || normMens === 'Zuid';
  const isBodNz = normSpeler === 'Noord' || normSpeler === 'Zuid';
  if (isMensNz ? !isBodNz : isBodNz) {
    return 'tegenstander';
  }
  return normSpeler === normMens ? 'eigen' : 'partner';
}

export function magBodUitlegTonenInBiedscherm(params: {
  speler: string;
  mensPositie?: string;
  isSpelVoltooid?: boolean;
  isAnalyseTafel?: boolean;
  wedstrijdregels?: boolean;
  isInlineMode?: boolean;
}): boolean {
  const isActiefSpel = params.isSpelVoltooid === false && !params.isAnalyseTafel;
  if (!isActiefSpel) {
    return true;
  }
  const rol = bepaalBodRol(params.speler, params.mensPositie ?? 'Zuid');
  if (rol === 'tegenstander') {
    return true;
  }
  if (rol === 'partner') {
    return !Boolean(params.wedstrijdregels);
  }
  return false;
}

export function magAlertUitlegTonenInBiedscherm(params: {
  speler: string;
  mensPositie?: string;
  isSpelVoltooid?: boolean;
  isAnalyseTafel?: boolean;
  wedstrijdregels?: boolean;
}): boolean {
  const isActiefSpel = params.isSpelVoltooid === false && !params.isAnalyseTafel;
  if (!isActiefSpel) {
    return true;
  }
  const rol = bepaalBodRol(params.speler, params.mensPositie ?? 'Zuid');
  if (rol === 'tegenstander') {
    return true;
  }
  return !Boolean(params.wedstrijdregels);
}

const DENOMINATIES: { kleur: Kleur; label: string; symbool: string; isRood: boolean }[] = [
  { kleur: Kleur.Klaveren, label: 'Klaveren', symbool: '♣', isRood: false },
  { kleur: Kleur.Ruiten, label: 'Ruiten', symbool: '♦', isRood: true },
  { kleur: Kleur.Harten, label: 'Harten', symbool: '♥', isRood: true },
  { kleur: Kleur.Schoppen, label: 'Schoppen', symbool: '♠', isRood: false },
  { kleur: Kleur.SansAtout, label: 'Sans Atout', symbool: 'SA', isRood: false },
];

const WINDRICHTINGEN: ('Noord' | 'Oost' | 'Zuid' | 'West')[] = [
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

function spelerNaarEngels(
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

export function formatteerBod(
  bod: Bid,
  kaartSet?: KaartSetOptie,
  taal: OndersteundeTaal = STANDAARD_TAAL
): { tekst: string; isRood: boolean; kleurCode?: string } {
  if (bod.type === BodType.Pas) {
    const pasTekst = taal === 'en' ? 'Pass' : taal === 'fr' ? 'Passe' : 'Pas';
    return { tekst: pasTekst, isRood: false, kleurCode: 'text-emerald-700 dark:text-emerald-400' };
  }
  if (bod.type === BodType.Double) {
    return { tekst: 'X', isRood: true, kleurCode: 'text-red-600 dark:text-red-400 font-bold' };
  }
  if (bod.type === BodType.Redouble) {
    return { tekst: 'XX', isRood: false, kleurCode: 'text-blue-600 dark:text-blue-400 font-bold' };
  }
  const denom = DENOMINATIES.find((d) => d.kleur === bod.kleur);
  const symbool =
    bod.kleur === Kleur.SansAtout
      ? taal === 'en'
        ? 'NT'
        : 'SA'
      : denom
      ? denom.symbool
      : '';
  const isRood = denom ? denom.isRood : false;
  return {
    tekst: `${bod.niveau}${symbool}`,
    isRood,
    kleurCode: getSuitColorClass(bod.kleur, kaartSet),
  };
}

interface BodSlotItem {
  bod: Bid;
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  index: number;
}

export function BiddingHistory({
  biedingen,
  gever = 'Noord',
  aanDeBeurt,
  isCompact = true,
  isCompactLandscape = false,
  desktopCompactHoogte = false,
  boardNumber,
  vulnerability,
  onResetSpelNummer,
  spelerLijnBadge,
  handen,
  deal,
  kaartSet,
  inlineSelectionMode = false,
  selectedBidIndex = null,
  onSelectBod,
  onInspectBod,
  mensPositie = 'Zuid',
  isSpelVoltooid,
  isAnalyseTafel,
  wedstrijdregels,
  initialSelectedBidIndex = null,
  tegenstandersSysteemNaam,
  eigenSysteemNaam,
}: BiddingHistoryProps): ReactElement {
  const { t, taal } = useTranslation();
  const normGever = normaliseerWindNl(gever);
  const normAanDeBeurt = aanDeBeurt ? normaliseerWindNl(aanDeBeurt) : undefined;
  const [storedWedstrijdregels, setStoredWedstrijdregels] = useState<boolean>(
    () => Boolean(userPreferencesStore.haalVoorkeurenOp().wedstrijdregels)
  );
  useEffect(() => {
    if (wedstrijdregels !== undefined) return;
    setStoredWedstrijdregels(Boolean(userPreferencesStore.haalVoorkeurenOp().wedstrijdregels));
    return userPreferencesStore.abonneer(() => {
      setStoredWedstrijdregels(Boolean(userPreferencesStore.haalVoorkeurenOp().wedstrijdregels));
    });
  }, [wedstrijdregels]);
  const effectieveWedstrijdregels = wedstrijdregels ?? storedWedstrijdregels;

  const [geselecteerdBod, setGeselecteerdBod] = useState<{
    bod: Bid;
    speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
    index: number;
  } | null>(() => {
    if (
      inlineSelectionMode ||
      initialSelectedBidIndex === null ||
      initialSelectedBidIndex === undefined ||
      initialSelectedBidIndex < 0 ||
      initialSelectedBidIndex >= biedingen.length
    ) {
      return null;
    }
    const startIdx = WINDRICHTINGEN.indexOf(normGever);
    const speler = WINDRICHTINGEN[(startIdx + initialSelectedBidIndex) % 4];
    return {
      bod: biedingen[initialSelectedBidIndex],
      speler,
      index: initialSelectedBidIndex,
    };
  });

  const cellPadding = isCompact || desktopCompactHoogte ? 'py-1 px-1.5' : 'py-1.5 px-2';

  const kwetsbaarheidTekst =
    vulnerability === 'NS'
      ? t('speeltafel.kwetsbaarheidNS')
      : vulnerability === 'EW'
        ? t('speeltafel.kwetsbaarheidEW')
        : vulnerability === 'All'
          ? t('speeltafel.kwetsbaarheidAll')
          : t('speeltafel.kwetsbaarheidNone');

  // Bouw de veilingtabel per windrichting
  const veilingRijen = useMemo(() => {
    const startIdx = WINDRICHTINGEN.indexOf(normGever);
    const slots: (BodSlotItem | null)[] = [];

    // Vul eventuele lege plekken vóór de gever aan
    for (let i = 0; i < startIdx; i++) {
      slots.push(null);
    }

    biedingen.forEach((bod, idx) => {
      const speler = WINDRICHTINGEN[(startIdx + idx) % 4];
      slots.push({ bod, speler, index: idx });
    });

    // Verdeel in rijen van 4 (Noord, Oost, Zuid, West)
    const rijen: (BodSlotItem | null)[][] = [];
    for (let i = 0; i < slots.length; i += 4) {
      const rij = slots.slice(i, i + 4);
      while (rij.length < 4) {
        rij.push(null);
      }
      rijen.push(rij);
    }
    return rijen;
  }, [biedingen, normGever]);

  // Law 40 (Partnership Understandings): toon alleen uitleg bij daadwerkelijk gealerteerde biedingen (alert === true)
  const gealerteerdeBiedingen = useMemo(() => {
    const startIdx = WINDRICHTINGEN.indexOf(normGever);
    return biedingen
      .map((bod, idx) => {
        const speler = WINDRICHTINGEN[(startIdx + idx) % 4];
        return { bod, speler, index: idx };
      })
      .filter((item) => Boolean(item.bod.alert));
  }, [biedingen, normGever]);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const alertsListRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [biedingen.length, veilingRijen.length]);

  useEffect(() => {
    const list = alertsListRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
  }, [gealerteerdeBiedingen.length]);

  const handleBodClick = (
    item: BodSlotItem
  ) => {
    if (!inlineSelectionMode) {
      setGeselecteerdBod(item);
    }
    onSelectBod?.(item.bod, item.speler, item.index);
    onInspectBod?.(item.bod, item.speler, item.index);
  };

  // Bereken of haal de actieve analyse op voor de geselecteerde bieding
  const actieveAnalyse = useMemo<BiedAnalyse | null>(() => {
    if (!geselecteerdBod) return null;
    const { bod, speler, index } = geselecteerdBod;
    const isActiefSpel = isSpelVoltooid === false && !isAnalyseTafel;

    if (bod.analyse && (bod.analyse.taal ?? 'nl') === taal) {
      if (isActiefSpel) {
        return {
          ...bod.analyse,
          hand: [],
          beoordeling: {
            ...bod.analyse.beoordeling,
            hcp: 0,
            zarPunten: 0,
            controls: 0,
            gorenPunten: 0,
            distributiepunten: 0,
            kortepunten: 0,
            vorm: '—',
          },
        };
      }
      return bod.analyse;
    }

    // Tijdens actief spel nooit de geheime handkaarten van speler/tegenstander doorgeven
    const hand: Hand = isActiefSpel
      ? []
      : (handen?.[speler] ?? (deal ? deal[spelerNaarEngels(speler)] : undefined) ?? []);

    const context: BiedContext = {
      biedverloop: biedingen.slice(0, index),
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
      fase: index === 0 ? 'opening' : 'eerste_antwoord',
    };

    const genBod: Bid =
      taal === 'nl'
        ? bod
        : {
            ...bod,
            analyse: undefined,
            uitleg: undefined,
          };

    const res = genereerBiedAnalyse(genBod, hand, context, speler, undefined, taal);
    if (isActiefSpel) {
      return {
        ...res,
        hand: [],
        beoordeling: {
          ...res.beoordeling,
          hcp: 0,
          zarPunten: 0,
          controls: 0,
          gorenPunten: 0,
          distributiepunten: 0,
          kortepunten: 0,
          vorm: '—',
        },
      };
    }
    return res;
  }, [geselecteerdBod, handen, deal, biedingen, taal, isSpelVoltooid, isAnalyseTafel]);

  return (
    <div
      data-testid="bidding-history-table"
      className={`flex flex-col ${desktopCompactHoogte ? 'gap-1.5' : 'gap-2'} ${
        !isCompact
          ? desktopCompactHoogte
            ? 'xl:max-h-[220px] overflow-y-auto'
            : '[@media(min-width:1280px)_and_(max-height:1199px)]:max-h-[280px] 2xl:max-h-[460px] overflow-y-auto'
          : ''
      } w-full max-w-full min-w-0 relative`}
    >
      <div className={`flex items-center justify-between gap-2 flex-wrap ${desktopCompactHoogte ? 'pb-1' : 'pb-1.5'} border-b border-slate-100 dark:border-slate-800`}>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t('biddingHistory.titel')}
          </span>
          {spelerLijnBadge && (
            <span
              data-testid="gametable-speler-lijn-badge"
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-[11px] font-bold shadow-2xs"
            >
              {spelerLijnBadge}
            </span>
          )}
        </div>
        <div
          data-testid="bidding-history-meta"
          className="inline-flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums"
        >
          {boardNumber !== undefined && (
            <>
              <span className="font-bold text-slate-800 dark:text-slate-100">
                {t('speeltafel.spelNummer', { nummer: boardNumber })}
              </span>
              {onResetSpelNummer && boardNumber > 1 && (
                <button
                  type="button"
                  data-testid="reset-spelnummer-btn"
                  onClick={onResetSpelNummer}
                  title={t('speeltafel.resetSpelNummerTooltip')}
                  aria-label={t('speeltafel.resetSpelNummerTooltip')}
                  className="inline-flex items-center justify-center w-4 h-4 rounded text-[10px] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer transition-colors"
                >
                  ↺
                </button>
              )}
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
            </>
          )}
          {vulnerability !== undefined && (
            <>
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold ${
                  vulnerability === 'None'
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200'
                    : 'bg-red-600 text-white'
                }`}
              >
                {kwetsbaarheidTekst}
              </span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <span>
            {t('biddingHistory.geverPrefix', {
              gever: formatWindrichting(spelerNaarEngels(normGever), taal, { volledig: true }),
            })}
          </span>
        </div>
      </div>

      {/* Vaste scrollbare overzichtscontainer zodat extra biedrondes de layout nooit verschuiven (Zero Layout Shift) */}
      <div
        ref={scrollContainerRef}
        data-testid="bidding-history-scroll-container"
        className={`shrink-0 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-50/50 dark:bg-slate-800/40 ${
          isCompactLandscape
            ? 'h-32 sm:h-52 max-h-64'
            : isCompact
              ? 'h-44 sm:h-60 max-h-72 [@media(max-height:700px)]:h-36'
              : desktopCompactHoogte
                ? 'h-36 sm:h-40 max-h-44 xl:h-[116px] xl:max-h-[120px]'
                : 'h-64 sm:h-72 max-h-80 [@media(min-width:1280px)_and_(max-height:1199px)]:!h-36 [@media(min-width:1280px)_and_(max-height:1199px)]:!max-h-40 2xl:h-80 2xl:max-h-96'
        } overflow-y-auto`}
      >
        <table className="w-full table-fixed text-center text-xs sm:text-sm border-collapse tabular-nums">
          <thead className="sticky top-0 z-10">
            <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
              {WINDRICHTINGEN.map((w) => (
                <th
                  key={w}
                  className={`py-1.5 px-1 font-sans text-[11px] sm:text-xs ${
                    normAanDeBeurt === w
                      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300 font-bold'
                      : ''
                  }`}
                >
                  {formatWindrichting(spelerNaarEngels(w), taal, { volledig: true })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 font-mono">
            {veilingRijen.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-5 text-slate-400 italic text-xs font-sans"
                >
                  {t('biddingHistory.geenBiedingen')}
                </td>
              </tr>
            ) : (
              veilingRijen.map((rij, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  {rij.map((slot, sIdx) => {
                    if (!slot) {
                      return (
                        <td
                          key={sIdx}
                          className={`${cellPadding} text-slate-300 dark:text-slate-600 select-none text-xs sm:text-sm`}
                        >
                          —
                        </td>
                      );
                    }
                    const info = formatteerBod(slot.bod, kaartSet, taal);
                    const isActiveSlot =
                      inlineSelectionMode && selectedBidIndex === slot.index;
                    const bodRol = bepaalBodRol(slot.speler, mensPositie);
                    const isUitlegBeschikbaar = magBodUitlegTonenInBiedscherm({
                      speler: slot.speler,
                      mensPositie,
                      isSpelVoltooid,
                      isAnalyseTafel,
                      wedstrijdregels: effectieveWedstrijdregels,
                      isInlineMode: inlineSelectionMode,
                    });
                    const kanToonAlertUitleg = magAlertUitlegTonenInBiedscherm({
                      speler: slot.speler,
                      mensPositie,
                      isSpelVoltooid,
                      isAnalyseTafel,
                      wedstrijdregels: effectieveWedstrijdregels,
                    });
                    const spelerVolledig = formatWindrichting(
                      spelerNaarEngels(slot.speler),
                      taal,
                      { volledig: true }
                    );
                    const bodTooltip = isUitlegBeschikbaar
                      ? t('biddingHistory.klikVoorBieduitlegTooltip', {
                          speler: spelerVolledig,
                          bod: info.tekst,
                        })
                      : bodRol === 'partner'
                        ? t('biddingHistory.partnerGeenUitlegWedstrijdTooltip')
                        : t('biddingHistory.eigenBodGeenUitlegTooltip');
                    return (
                      <td
                        key={sIdx}
                        className={`${cellPadding} font-bold text-sm sm:text-base ${info.kleurCode ?? ''} ${
                          isActiveSlot ? 'bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-inset ring-emerald-400 dark:ring-emerald-600' : ''
                        }`}
                      >
                        <div className="inline-flex items-center justify-center gap-1 w-full">
                          <button
                            type="button"
                            data-testid="bod-analyse-trigger"
                            data-bieder={slot.speler}
                            data-uitleg-beschikbaar={isUitlegBeschikbaar ? 'true' : 'false'}
                            title={bodTooltip}
                            aria-label={bodTooltip}
                            onClick={() => handleBodClick(slot)}
                            className={`w-full min-h-[32px] sm:min-h-[34px] px-1.5 py-0.5 inline-flex items-center justify-center gap-1 group/btn transition-all rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]/50 ${
                              isUitlegBeschikbaar
                                ? 'cursor-pointer hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40 hover:scale-105'
                                : inlineSelectionMode
                                  ? 'cursor-default'
                                  : 'cursor-pointer'
                            }`}
                          >
                            <span
                              className={
                                isUitlegBeschikbaar
                                  ? 'underline decoration-dotted decoration-slate-400/80 dark:decoration-slate-500 underline-offset-4 group-hover/btn:decoration-solid group-hover/btn:decoration-[#1E5631] dark:group-hover/btn:decoration-emerald-400'
                                  : undefined
                              }
                            >
                              {info.tekst}
                            </span>
                            {slot.bod.alert && (
                              <span
                                className="inline-flex items-center justify-center w-3.5 h-3.5 text-[10px] font-bold bg-amber-500 text-white rounded-full shadow-xs"
                                title={
                                  kanToonAlertUitleg
                                    ? (slot.bod.uitleg ?? t('tafelUi.alertStandaardTitel'))
                                    : t('tafelUi.alertStandaardTitel')
                                }
                              >
                                !
                              </span>
                            )}
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Alerts & Uitleg Tray (WBF Law 40) — uitsluitend gealerteerde biedingen; privé-uitleg van partner verborgen bij wedstrijdregels */}
      {gealerteerdeBiedingen.length > 0 && (
        <div
          data-testid="bidding-alerts-tray"
          className="p-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl space-y-1 text-xs shrink-0"
        >
          <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
            <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] font-bold">
              !
            </span>
            <span>{t('tafelUi.alertsEnConventiesTitel')}</span>
          </div>
          <ul
            ref={alertsListRef}
            className="divide-y divide-amber-200/50 dark:divide-amber-800/50 max-h-24 xl:max-h-[58px] overflow-y-auto"
          >
            {gealerteerdeBiedingen.map((item, idx) => {
              const kanToonAlertUitlegItem = magAlertUitlegTonenInBiedscherm({
                speler: item.speler,
                mensPositie,
                isSpelVoltooid,
                isAnalyseTafel,
                wedstrijdregels: effectieveWedstrijdregels,
              });
              const kanKlikItem = magBodUitlegTonenInBiedscherm({
                speler: item.speler,
                mensPositie,
                isSpelVoltooid,
                isAnalyseTafel,
                wedstrijdregels: effectieveWedstrijdregels,
                isInlineMode: inlineSelectionMode,
              });
              return (
                <li
                  key={idx}
                  className={`py-1 flex flex-col gap-0.5 rounded-md px-1 transition-colors ${
                    kanKlikItem
                      ? 'hover:bg-amber-100/50 dark:hover:bg-amber-900/40 cursor-pointer'
                      : 'cursor-default'
                  }`}
                  onClick={() => handleBodClick(item)}
                >
                  <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-100">
                    <span className="font-mono">
                      {formatteerBod(item.bod, kaartSet, taal).tekst}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                      {formatWindrichting(spelerNaarEngels(item.speler), taal, { volledig: true })}
                    </span>
                  </div>
                  {kanToonAlertUitlegItem && item.bod.uitleg && (
                    <div className="text-amber-900 dark:text-amber-200 text-[11px] italic">
                      {item.bod.uitleg}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Interactieve Bied-Analyse Modal */}
      {!inlineSelectionMode && geselecteerdBod && actieveAnalyse && (
        <BiddingAnalysisModal
          analyse={actieveAnalyse}
          bod={geselecteerdBod.bod}
          onClose={() => setGeselecteerdBod(null)}
          isSpelVoltooid={isSpelVoltooid}
          isAnalyseTafel={isAnalyseTafel}
          wedstrijdregels={effectieveWedstrijdregels}
          mensPositie={mensPositie}
          tegenstandersSysteemNaam={tegenstandersSysteemNaam}
          eigenSysteemNaam={eigenSysteemNaam}
        />
      )}
    </div>
  );
}
