import { type ReactElement } from 'react';
import type { FinalContract, BodKleur } from '../../types/bidding';
import type { Vulnerability } from '../../types/dealer';
import type { ContractScore } from '../../types/scoring';
import type { CompletedTrick, SpelerWindrichting } from '../../types/gameHistory';
import { calculateScore } from '../../engine/scoring';
import { Trophy, RotateCcw, AlertTriangle, CheckCircle2, Eye, Flag, ListOrdered } from 'lucide-react';
import { useTranslation, type OndersteundeTaal } from '../../i18n';
import { formatHonneur, formatWindrichting } from '../../i18n/bridgeFormat';
import {
  getStoredPreferences,
  getWeergaveSpelerNaam,
  type KaartSetOptie,
} from '../../utils/playerPreferences';
import { getSuitColorClass, getSuitSymbol } from '../../utils/suitColors';

export interface ScoreScreenClaimStatus {
  isGoedgekeurd: boolean;
  toelichting?: string;
}

export interface ScoreScreenProps {
  contract: FinalContract;
  tricksMade: number;
  vulnerability?: Vulnerability;
  boardNumber?: number;
  scoreResultaat?: ContractScore;
  claimStatus?: ScoreScreenClaimStatus | null;
  isSpelerProfiel?: boolean;
  onNieuwSpel: () => void;
  onBekijkAnalyse?: () => void;
  onTerugNaarToernooi?: () => void;
  isToernooiModus?: boolean;
  isClubzitting?: boolean;
  spelerLijn?: 'NS' | 'EW';
  onBekijkLaatsteSlag?: () => void;
  volgendSpelLabel?: string;
  onNieuweDeal?: () => void;
  nieuweDealLabel?: string;
}

export interface ResultaatSlagenOverzichtProps {
  slagen: readonly CompletedTrick[];
  kaartSet?: KaartSetOptie;
}

const SLAGEN_KOLOMMEN: readonly SpelerWindrichting[] = ['Noord', 'Oost', 'Zuid', 'West'];

const VOLLEDIGE_HONNEUR_NAMEN: Readonly<
  Record<OndersteundeTaal, Readonly<Record<'A' | 'K' | 'Q' | 'J', string>>>
> = {
  nl: { A: 'Aas', K: 'Heer', Q: 'Vrouw', J: 'Boer' },
  en: { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack' },
  fr: { A: 'As', K: 'Roi', Q: 'Dame', J: 'Valet' },
};

function formatVolledigeRangNaam(rang: string, taal: OndersteundeTaal): string {
  const norm = rang.trim().toUpperCase();
  const map = VOLLEDIGE_HONNEUR_NAMEN[taal] ?? VOLLEDIGE_HONNEUR_NAMEN.nl;
  if (norm === 'A' || norm === 'K' || norm === 'Q' || norm === 'J') {
    return map[norm];
  }
  return norm === 'T' ? '10' : norm;
}

/**
 * ResultaatSlagenOverzicht — Rustig, licht slagenoverzicht voor het Speler-profiel
 * op het resultaatscherm (zonder rol-kiezers, sub-tabs of DDS-analyse).
 * Gebruikt `table-fixed` en `tabular-nums` voor strikte Zero Layout Shift.
 */
export function ResultaatSlagenOverzicht({
  slagen,
  kaartSet,
}: ResultaatSlagenOverzichtProps): ReactElement {
  const { t, taal } = useTranslation();

  return (
    <section
      data-testid="resultaat-slagenoverzicht"
      aria-label={t('scoreScreen.slagenoverzichtTitel')}
      className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-sm overflow-hidden flex flex-col"
    >
      {/* Duidelijke kaartkop */}
      <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ListOrdered className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
            {t('scoreScreen.slagenoverzichtTitel')}
          </h3>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
          {t('scoreScreen.slagenAantalKort', { count: slagen.length })}
        </span>
      </div>

      {/* Tabel met vaste kolombreedtes */}
      {slagen.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-slate-600 dark:text-slate-400">
          {t('scoreScreen.geenSlagenGespeeld')}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed border-collapse text-xs tabular-nums">
            <thead>
              <tr className="bg-slate-100/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                <th className="py-2.5 px-1.5 w-8 text-center font-mono text-slate-600 dark:text-slate-300">
                  #
                </th>
                <th className="py-2.5 px-1 w-9 text-center">
                  {t('scoreScreen.uitkomstKolom')}
                </th>
                {SLAGEN_KOLOMMEN.map((speler) => (
                  <th key={speler} className="py-2.5 px-1 text-center font-bold">
                    {formatWindrichting(speler, taal)}
                  </th>
                ))}
                <th className="py-2.5 px-1 w-11 text-center">
                  {t('scoreScreen.winnaarKolom')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 bg-white dark:bg-slate-900">
              {slagen.map((slag) => {
                const uitkomstSpeler = slag.uitkomst ?? slag.kaarten[0]?.speler;
                const uitkomstKort = uitkomstSpeler
                  ? formatWindrichting(uitkomstSpeler, taal)
                  : '–';
                const winnaarKort = formatWindrichting(slag.winnaar, taal);

                return (
                  <tr
                    key={slag.slagNummer}
                    className="odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <td className="py-2 px-1.5 text-center font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {slag.slagNummer}
                    </td>
                    <td className="py-2 px-1 text-center font-bold text-slate-700 dark:text-slate-200">
                      {uitkomstKort}
                    </td>
                    {SLAGEN_KOLOMMEN.map((speler) => {
                      const gespeeld = slag.kaarten.find((k) => k.speler === speler);
                      if (!gespeeld) {
                        return (
                          <td
                            key={speler}
                            className="py-2 px-1 text-center text-slate-400 dark:text-slate-600"
                          >
                            –
                          </td>
                        );
                      }

                      const isWinnaar = slag.winnaar === speler;
                      const isUitkomst = uitkomstSpeler === speler;
                      const suitSymbool = getSuitSymbol(gespeeld.kaart.kleur);
                      const suitKleur = getSuitColorClass(gespeeld.kaart.kleur, kaartSet);
                      const rangKort = formatHonneur(gespeeld.kaart.rang, taal);
                      const rangVolledig = formatVolledigeRangNaam(gespeeld.kaart.rang, taal);
                      const spelerVolledig = formatWindrichting(speler, taal, { volledig: true });

                      return (
                        <td
                          key={speler}
                          title={`${spelerVolledig}: ${suitSymbool} ${rangVolledig}`}
                          aria-label={`${spelerVolledig}: ${suitSymbool} ${rangVolledig}`}
                          className={`py-2 px-1 text-center ${
                            isWinnaar
                              ? 'bg-emerald-100/80 dark:bg-emerald-950/60 font-bold ring-1 ring-inset ring-emerald-300/80 dark:ring-emerald-700/70'
                              : 'font-semibold text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          <span
                            className={`inline-flex items-center justify-center gap-0.5 ${suitKleur} ${
                              isUitkomst ? 'underline decoration-slate-400 dark:decoration-slate-500 underline-offset-2' : ''
                            }`}
                          >
                            <span>{suitSymbool}</span>
                            <span>{rangKort}</span>
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2 px-1 text-center">
                      <span className="inline-flex items-center justify-center min-w-[1.5rem] px-1.5 py-0.5 rounded bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-bold text-[11px]">
                        {winnaarKort}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Subtiele honneurlegenda in de actieve taal */}
      <div className="px-3 py-2 bg-slate-100/70 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 text-center">
        {t('scoreScreen.honneurLegenda')}
      </div>
    </section>
  );
}

/**
 * ScoreScreen — Eindscherm & Scoretelling conform WBF Laws of Duplicate Bridge 2017:
 * // Law 77 (Duplicate Bridge Scoring Table)
 * // Law 78 (Methods of Scoring and Scoring Tables)
 */
export function ScoreScreen({
  contract,
  tricksMade,
  vulnerability = 'None',
  boardNumber,
  scoreResultaat,
  claimStatus,
  isSpelerProfiel = false,
  onNieuwSpel,
  onBekijkAnalyse,
  onTerugNaarToernooi,
  isToernooiModus,
  spelerLijn = 'NS',
  onBekijkLaatsteSlag,
  volgendSpelLabel,
  onNieuweDeal,
  nieuweDealLabel,
}: ScoreScreenProps): ReactElement {
  const { t, taal } = useTranslation();
  const voorkeuren = getStoredPreferences();
  const weergaveSpelerNaam = getWeergaveSpelerNaam(voorkeuren, taal);
  // Pure berekening van score via de bridge-engine indien niet vooraf meegegeven
  const berekend = scoreResultaat ?? calculateScore(contract, tricksMade, vulnerability);
  const leiderLabel = formatWindrichting(contract.declarer, taal, { volledig: true });
  const benodigdeSlagen = contract.level + 6;
  const isGemaakt = berekend.contractMade;
  const verschil = berekend.tricksDifference;

  const suitSymbolen: Record<BodKleur, string> = {
    spades: '♠',
    hearts: '♥',
    diamonds: '♦',
    clubs: '♣',
    notrump: taal === 'en' ? 'NT' : 'SA',
  };
  const suitSymbool = suitSymbolen[contract.suit];

  const dubbelTeken = contract.isRedouble ? ' XX' : contract.isDouble ? ' X' : '';
  const contractTitel = `${contract.level}${suitSymbool}${dubbelTeken}`;

  const kwetsbaarheidLabel =
    vulnerability === 'NS'
      ? t('speeltafel.kwetsbaarheidNS')
      : vulnerability === 'EW'
      ? t('speeltafel.kwetsbaarheidEW')
      : vulnerability === 'All'
      ? t('speeltafel.kwetsbaarheidAll')
      : t('speeltafel.kwetsbaarheidNone');

  const geformatteerdeScore = berekend.score >= 0 ? `+${berekend.score}` : String(berekend.score);
  const toonClaimInKop = Boolean(claimStatus?.isGoedgekeurd);

  return (
    <div
      data-testid="scorescreen-container"
      className="p-5 sm:p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm text-slate-900 dark:text-slate-100 max-w-2xl mx-auto space-y-5"
    >
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
              {t('scoreScreen.einduitslagBadge')}
            </span>

            {boardNumber !== undefined && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 tabular-nums">
                {t('scoreScreen.spelLabel')} #{boardNumber}
              </span>
            )}

            {toonClaimInKop && (
              <span
                data-testid="scorescreen-claim-status"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70"
              >
                <Flag className="w-3 h-3 shrink-0" />
                <span>{t('scoreScreen.claimGeaccepteerdBadge')}</span>
              </span>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('scoreScreen.contractKop', { contract: contractTitel, leider: leiderLabel })}
          </h2>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('scoreScreen.kwetsbaarLabel')}:{' '}
            <strong className="text-slate-700 dark:text-slate-200 font-semibold">
              {kwetsbaarheidLabel}
            </strong>
          </p>

          {toonClaimInKop && claimStatus?.toelichting && (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {claimStatus.toelichting}
            </p>
          )}
        </div>

        {/* Status Badge */}
        <div
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border font-bold text-sm shrink-0 tabular-nums ${
            isGemaakt
              ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-500/40 text-rose-800 dark:text-rose-300'
          }`}
        >
          {isGemaakt ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{t('scoreScreen.contractGemaakt', { score: geformatteerdeScore })}</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{t('scoreScreen.contractDown', { score: berekend.score })}</span>
            </>
          )}
        </div>
      </div>

      {/* Resultaat Hoofdkaart */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Slagen Resultaat */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 text-center space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            {t('scoreScreen.behaaldeSlagen')}
          </span>
          <div className="text-2xl font-mono font-bold text-slate-900 dark:text-white tabular-nums">
            {t('scoreScreen.slagenVerhouding', { behaald: tricksMade, benodigd: benodigdeSlagen })}
          </div>
          <div className="text-xs font-medium tabular-nums">
            {verschil > 0 && (
              <span className="text-emerald-700 dark:text-emerald-400">
                {t(
                  verschil > 1 ? 'scoreScreen.overslagMeervoud' : 'scoreScreen.overslagEnkel',
                  { aantal: verschil }
                )}
              </span>
            )}
            {verschil === 0 && (
              <span className="text-emerald-700 dark:text-emerald-400">
                {t('scoreScreen.preciesGemaakt')}
              </span>
            )}
            {verschil < 0 && (
              <span className="text-rose-600 dark:text-rose-400">
                {t('scoreScreen.aantalDown', { aantal: Math.abs(verschil) })}
              </span>
            )}
          </div>
        </div>

        {/* Totaalscore Leider */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 text-center space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            {t('scoreScreen.scoreLeider', { leider: leiderLabel })}
          </span>
          <div
            className={`text-2xl font-mono font-bold tabular-nums ${
              berekend.score >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {berekend.score > 0 ? `+${berekend.score}` : berekend.score}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {berekend.isVulnerable ? t('scoreScreen.kwetsbaar') : t('scoreScreen.nietKwetsbaar')}
          </div>
        </div>

        {/* Duplicate Bridge Matchpoint Stand */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 text-center space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            {t('scoreScreen.duplicateUitslag')}
          </span>
          <div className="text-xs font-mono pt-1 space-y-1 tabular-nums">
            <div className="flex justify-between px-2 text-emerald-700 dark:text-emerald-300">
              <span>
                {t('scoreScreen.noordZuid')}
                {spelerLijn !== 'EW' ? ` (${weergaveSpelerNaam})` : ''}
              </span>
              <strong>{berekend.nsScore > 0 ? `+${berekend.nsScore}` : berekend.nsScore}</strong>
            </div>
            <div className="flex justify-between px-2 text-amber-700 dark:text-amber-300">
              <span>
                {t('scoreScreen.oostWest')}
                {spelerLijn === 'EW' ? ` (${weergaveSpelerNaam})` : ''}
              </span>
              <strong>{berekend.ewScore > 0 ? `+${berekend.ewScore}` : berekend.ewScore}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Score Breakdown Details */}
      <div className="p-4 rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          <span>{t('scoreScreen.specificatieTitel')}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs tabular-nums">
          {/* Slagenscore */}
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800">
            <div className="text-slate-500 dark:text-slate-400 text-[11px]">
              {t('scoreScreen.slagenscore')}
            </div>
            <div className="text-slate-900 dark:text-white font-mono font-bold text-sm">
              {berekend.breakdown.trickScore}
            </div>
          </div>

          {/* Overslagenscore */}
          {berekend.breakdown.overtrickScore > 0 && (
            <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                {t('scoreScreen.overslagen')}
              </div>
              <div className="text-emerald-700 dark:text-emerald-400 font-mono font-bold text-sm">
                +{berekend.breakdown.overtrickScore}
              </div>
            </div>
          )}

          {/* Manchebonus */}
          {berekend.breakdown.gameBonus > 0 && (
            <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                {t('scoreScreen.manchebonus')}
              </div>
              <div className="text-emerald-700 dark:text-emerald-400 font-mono font-bold text-sm">
                +{berekend.breakdown.gameBonus}
              </div>
            </div>
          )}

          {/* Deelscorebonus */}
          {berekend.breakdown.partscoreBonus > 0 && (
            <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                {t('scoreScreen.deelscorebonus')}
              </div>
              <div className="text-emerald-700 dark:text-emerald-400 font-mono font-bold text-sm">
                +{berekend.breakdown.partscoreBonus}
              </div>
            </div>
          )}

          {/* Slembonus */}
          {berekend.breakdown.slamBonus > 0 && (
            <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                {t('scoreScreen.slembonus')}
              </div>
              <div className="text-amber-600 dark:text-amber-400 font-mono font-bold text-sm">
                +{berekend.breakdown.slamBonus}
              </div>
            </div>
          )}

          {/* Insultbonus */}
          {berekend.breakdown.insultBonus > 0 && (
            <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                {t('scoreScreen.gedoubleerdBonus')}
              </div>
              <div className="text-emerald-700 dark:text-emerald-400 font-mono font-bold text-sm">
                +{berekend.breakdown.insultBonus}
              </div>
            </div>
          )}

          {/* Strafpunten voor down */}
          {berekend.breakdown.penaltyScore > 0 && (
            <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800">
              <div className="text-rose-600 dark:text-rose-400 text-[11px]">
                {t('scoreScreen.strafpuntenDown')}
              </div>
              <div className="text-rose-600 dark:text-rose-400 font-mono font-bold text-sm">
                -{berekend.breakdown.penaltyScore}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Actieknoppen */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={onNieuwSpel}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 font-semibold text-sm rounded-xl transition-colors shadow-2xs cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>
            {volgendSpelLabel ??
              (isSpelerProfiel ? t('scoreScreen.nieuwSpelKort') : t('scoreScreen.nieuwSpelKnop'))}
          </span>
        </button>

        {onNieuweDeal && (
          <button
            type="button"
            data-testid="eindscore-nieuwe-deal-btn"
            onClick={onNieuweDeal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-semibold text-sm rounded-xl transition-colors cursor-pointer"
          >
            <span>{nieuweDealLabel ?? t('speeltafel.pbnReeksNieuweDealKnop')}</span>
          </button>
        )}

        {onTerugNaarToernooi && isToernooiModus !== false && (
          <button
            type="button"
            data-testid="terug-naar-toernooi-btn"
            onClick={onTerugNaarToernooi}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm rounded-xl transition-colors shadow-xs cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            <span>{t('scoreScreen.overzichtKnop')}</span>
          </button>
        )}

        {!isSpelerProfiel && onBekijkLaatsteSlag && (
          <button
            type="button"
            data-testid="bekijk-laatste-slag-btn"
            onClick={onBekijkLaatsteSlag}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 font-semibold text-sm rounded-xl transition-colors shadow-2xs cursor-pointer"
          >
            <Eye className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>{t('speeltafel.bekijkLaatsteSlag')}</span>
          </button>
        )}

        {onBekijkAnalyse && (
          <button
            type="button"
            data-testid="bekijk-biedverloop-analyse-btn"
            onClick={onBekijkAnalyse}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl transition-colors shadow-xs cursor-pointer"
          >
            <span data-testid="bekijk-analyse-btn" className="inline-flex items-center gap-2">
              <Eye className="w-4 h-4" />
              <span>
                {isSpelerProfiel
                  ? t('scoreScreen.analyseKnop')
                  : t('scoreScreen.bekijkBiedverloopAnalyseKnop')}
              </span>
              <span className="sr-only">{t('scoreScreen.bekijkAnalyseSr')}</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
