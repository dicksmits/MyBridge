import { useState, useMemo, type ReactElement } from 'react';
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

export interface BiddingHistoryProps {
  biedingen: readonly Bid[];
  gever?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  aanDeBeurt?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  isCompact?: boolean;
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
  tegenstandersSysteemNaam?: string;
  eigenSysteemNaam?: string;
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
  tegenstandersSysteemNaam,
  eigenSysteemNaam,
}: BiddingHistoryProps): ReactElement {
  const { t, taal } = useTranslation();
  const [geselecteerdBod, setGeselecteerdBod] = useState<{
    bod: Bid;
    speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
    index: number;
  } | null>(null);

  const cellPadding = isCompact ? 'py-1 px-1.5' : 'py-2 px-2';

  // Bouw de veilingtabel per windrichting
  const veilingRijen = useMemo(() => {
    const startIdx = WINDRICHTINGEN.indexOf(gever);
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
  }, [biedingen, gever]);

  // Law 40 (Partnership Understandings): toon alleen uitleg bij daadwerkelijk gealerteerde biedingen (alert === true)
  const gealerteerdeBiedingen = useMemo(() => {
    const startIdx = WINDRICHTINGEN.indexOf(gever);
    return biedingen
      .map((bod, idx) => {
        const speler = WINDRICHTINGEN[(startIdx + idx) % 4];
        return { bod, speler, index: idx };
      })
      .filter((item) => Boolean(item.bod.alert));
  }, [biedingen, gever]);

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
      className="flex flex-col gap-2.5 w-full relative"
    >
      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
        <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t('biddingHistory.titel')}
        </span>
        <span className="text-[11px] text-slate-400 font-mono">
          {t('biddingHistory.geverPrefix', {
            gever: formatWindrichting(spelerNaarEngels(gever), taal, { volledig: true }),
          })}
        </span>
      </div>

      {/* Scrollbare overzichtscontainer voor langere veilingen */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-50/50 dark:bg-slate-800/40 max-h-52 overflow-y-auto">
        <table className="w-full text-center text-xs border-collapse">
          <thead className="sticky top-0 z-10">
            <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
              {WINDRICHTINGEN.map((w) => (
                <th
                  key={w}
                  className={`py-1.5 px-1 font-sans text-[11px] ${
                    aanDeBeurt === w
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
                          className={`${cellPadding} text-slate-300 dark:text-slate-600 select-none text-xs`}
                        >
                          —
                        </td>
                      );
                    }
                    const info = formatteerBod(slot.bod, kaartSet, taal);
                    const isActiveSlot =
                      inlineSelectionMode && selectedBidIndex === slot.index;
                    return (
                      <td
                        key={sIdx}
                        className={`${cellPadding} font-semibold text-xs ${info.kleurCode ?? ''} ${
                          isActiveSlot ? 'bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-inset ring-emerald-400 dark:ring-emerald-600' : ''
                        }`}
                      >
                        <div className="inline-flex items-center justify-center gap-1 w-full">
                          <button
                            type="button"
                            data-testid="bod-analyse-trigger"
                            onClick={() => handleBodClick(slot)}
                            className="w-full min-h-[38px] px-1.5 py-1 inline-flex items-center justify-center gap-1 group/btn hover:scale-105 transition-transform cursor-pointer rounded"
                          >
                            <span className="underline-offset-2 group-hover/btn:underline">
                              {info.tekst}
                            </span>
                            {slot.bod.alert && (
                              <span
                                className="inline-flex items-center justify-center w-3.5 h-3.5 text-[10px] font-bold bg-amber-500 text-white rounded-full shadow-xs"
                                title={
                                  slot.bod.uitleg ??
                                  t('tafelUi.alertStandaardTitel')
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

      {/* Alerts & Uitleg Tray (WBF Law 40) — uitsluitend voor gealerteerde biedingen */}
      {gealerteerdeBiedingen.length > 0 && (
        <div
          data-testid="bidding-alerts-tray"
          className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl space-y-1.5 text-xs"
        >
          <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
            <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] font-bold">
              !
            </span>
            <span>{t('tafelUi.alertsEnConventiesTitel')}</span>
          </div>
          <ul className="divide-y divide-amber-200/50 dark:divide-amber-800/50 max-h-28 overflow-y-auto">
            {gealerteerdeBiedingen.map((item, idx) => (
              <li
                key={idx}
                className="py-1 flex flex-col gap-0.5 hover:bg-amber-100/50 dark:hover:bg-amber-900/40 rounded-md px-1 cursor-pointer transition-colors"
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
                {item.bod.uitleg && (
                  <div className="text-amber-900 dark:text-amber-200 text-[11px] italic">
                    {item.bod.uitleg}
                  </div>
                )}
              </li>
            ))}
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
          mensPositie={mensPositie}
          tegenstandersSysteemNaam={tegenstandersSysteemNaam}
          eigenSysteemNaam={eigenSysteemNaam}
        />
      )}
    </div>
  );
}
