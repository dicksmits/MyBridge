import { type ReactElement } from 'react';
import type { FinalContract, BodKleur } from '../../types/bidding';
import type { Vulnerability } from '../../types/dealer';
import type { ContractScore } from '../../types/scoring';
import { calculateScore } from '../../engine/scoring';
import { Trophy, RotateCcw, AlertTriangle, CheckCircle2, Eye } from 'lucide-react';
import { useTranslation } from '../../i18n';
import { formatWindrichting } from '../../i18n/bridgeFormat';
import { getStoredPreferences, getWeergaveSpelerNaam } from '../../utils/playerPreferences';

export interface ScoreScreenProps {
  contract: FinalContract;
  tricksMade: number;
  vulnerability?: Vulnerability;
  scoreResultaat?: ContractScore;
  onNieuwSpel: () => void;
  onBekijkAnalyse?: () => void;
  onTerugNaarToernooi?: () => void;
  isToernooiModus?: boolean;
  onBekijkLaatsteSlag?: () => void;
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
  scoreResultaat,
  onNieuwSpel,
  onBekijkAnalyse,
  onTerugNaarToernooi,
  isToernooiModus,
  onBekijkLaatsteSlag,
}: ScoreScreenProps): ReactElement {
  const { t, taal } = useTranslation();
  const weergaveSpelerNaam = getWeergaveSpelerNaam(getStoredPreferences(), taal);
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

  return (
    <div
      data-testid="scorescreen-container"
      className="p-6 sm:p-8 bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl text-slate-100 max-w-2xl mx-auto space-y-6"
    >
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="inline-block px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            {t('scoreScreen.einduitslagBadge')}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
            {t('scoreScreen.contractKop', { contract: contractTitel, leider: leiderLabel })}
          </h2>
          <p className="text-xs text-slate-400">
            {t('scoreScreen.kwetsbaarheidPrefix')}{' '}
            <strong className="text-slate-300">{kwetsbaarheidLabel}</strong>
          </p>
        </div>

        {/* Status Badge */}
        <div
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl border font-bold text-sm shadow-md ${
            isGemaakt
              ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'
              : 'bg-rose-950/80 border-rose-500/50 text-rose-300'
          }`}
        >
          {isGemaakt ? (
            <>
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span>{t('scoreScreen.contractGemaakt', { score: geformatteerdeScore })}</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-5 h-5 text-rose-400" />
              <span>{t('scoreScreen.contractDown', { score: berekend.score })}</span>
            </>
          )}
        </div>
      </div>

      {/* Resultaat Hoofdkaart */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Slagen Resultaat */}
        <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/80 text-center space-y-1">
          <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            {t('scoreScreen.behaaldeSlagen')}
          </span>
          <div className="text-2xl font-mono font-bold text-white">
            {t('scoreScreen.slagenVerhouding', { behaald: tricksMade, benodigd: benodigdeSlagen })}
          </div>
          <div className="text-xs font-medium">
            {verschil > 0 && (
              <span className="text-emerald-400">
                {t(
                  verschil > 1 ? 'scoreScreen.overslagMeervoud' : 'scoreScreen.overslagEnkel',
                  { aantal: verschil }
                )}
              </span>
            )}
            {verschil === 0 && (
              <span className="text-emerald-400">{t('scoreScreen.preciesGemaakt')}</span>
            )}
            {verschil < 0 && (
              <span className="text-rose-400">
                {t('scoreScreen.aantalDown', { aantal: Math.abs(verschil) })}
              </span>
            )}
          </div>
        </div>

        {/* Totaalscore Leider */}
        <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/80 text-center space-y-1">
          <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            {t('scoreScreen.scoreLeider', { leider: leiderLabel })}
          </span>
          <div
            className={`text-2xl font-mono font-bold ${
              berekend.score >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {berekend.score > 0 ? `+${berekend.score}` : berekend.score}
          </div>
          <div className="text-[11px] text-slate-400">
            {berekend.isVulnerable ? t('scoreScreen.kwetsbaar') : t('scoreScreen.nietKwetsbaar')}
          </div>
        </div>

        {/* Duplicate Bridge Matchpoint Stand */}
        <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/80 text-center space-y-1">
          <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            {t('scoreScreen.duplicateUitslag')}
          </span>
          <div className="text-xs font-mono pt-1 space-y-1">
            <div className="flex justify-between px-2 text-emerald-300">
              <span>{t('scoreScreen.noordZuid')} ({weergaveSpelerNaam})</span>
              <strong>{berekend.nsScore > 0 ? `+${berekend.nsScore}` : berekend.nsScore}</strong>
            </div>
            <div className="flex justify-between px-2 text-amber-300">
              <span>{t('scoreScreen.oostWest')}</span>
              <strong>{berekend.ewScore > 0 ? `+${berekend.ewScore}` : berekend.ewScore}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Score Breakdown Details */}
      <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/60 space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          <span>{t('scoreScreen.specificatieTitel')}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          {/* Slagenscore */}
          <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-slate-400 text-[11px]">{t('scoreScreen.slagenscore')}</div>
            <div className="text-white font-mono font-bold text-sm">
              {berekend.breakdown.trickScore}
            </div>
          </div>

          {/* Overslagenscore */}
          {berekend.breakdown.overtrickScore > 0 && (
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 text-[11px]">{t('scoreScreen.overslagen')}</div>
              <div className="text-emerald-400 font-mono font-bold text-sm">
                +{berekend.breakdown.overtrickScore}
              </div>
            </div>
          )}

          {/* Manchebonus */}
          {berekend.breakdown.gameBonus > 0 && (
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 text-[11px]">{t('scoreScreen.manchebonus')}</div>
              <div className="text-emerald-400 font-mono font-bold text-sm">
                +{berekend.breakdown.gameBonus}
              </div>
            </div>
          )}

          {/* Deelscorebonus */}
          {berekend.breakdown.partscoreBonus > 0 && (
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 text-[11px]">{t('scoreScreen.deelscorebonus')}</div>
              <div className="text-emerald-400 font-mono font-bold text-sm">
                +{berekend.breakdown.partscoreBonus}
              </div>
            </div>
          )}

          {/* Slembonus */}
          {berekend.breakdown.slamBonus > 0 && (
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 text-[11px]">{t('scoreScreen.slembonus')}</div>
              <div className="text-amber-400 font-mono font-bold text-sm">
                +{berekend.breakdown.slamBonus}
              </div>
            </div>
          )}

          {/* Insultbonus */}
          {berekend.breakdown.insultBonus > 0 && (
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 text-[11px]">{t('scoreScreen.gedoubleerdBonus')}</div>
              <div className="text-emerald-400 font-mono font-bold text-sm">
                +{berekend.breakdown.insultBonus}
              </div>
            </div>
          )}

          {/* Strafpunten voor down */}
          {berekend.breakdown.penaltyScore > 0 && (
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-rose-400 text-[11px]">{t('scoreScreen.strafpuntenDown')}</div>
              <div className="text-rose-400 font-mono font-bold text-sm">
                -{berekend.breakdown.penaltyScore}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Actieknoppen */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={onNieuwSpel}
          className="inline-flex items-center gap-2 px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-sm rounded-xl transition-all shadow-md cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{t('scoreScreen.nieuwSpelKnop')}</span>
        </button>

        {onTerugNaarToernooi && isToernooiModus !== false && (
          <button
            type="button"
            data-testid="terug-naar-toernooi-btn"
            onClick={onTerugNaarToernooi}
            className="inline-flex items-center gap-2 px-6 py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm rounded-xl transition-all shadow-lg hover:shadow-amber-900/40 cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            <span>{t('scoreScreen.terugNaarToernooiKnop')}</span>
          </button>
        )}

        {onBekijkLaatsteSlag && (
          <button
            type="button"
            data-testid="bekijk-laatste-slag-btn"
            onClick={onBekijkLaatsteSlag}
            className="inline-flex items-center gap-2 px-6 py-3 bg-slate-700 hover:bg-slate-600 text-slate-100 border border-slate-600 font-bold text-sm rounded-xl transition-all shadow-md cursor-pointer"
          >
            <Eye className="w-4 h-4 text-amber-400" />
            <span>{t('speeltafel.bekijkLaatsteSlag')}</span>
          </button>
        )}

        {onBekijkAnalyse && (
          <button
            type="button"
            data-testid="bekijk-biedverloop-analyse-btn"
            onClick={onBekijkAnalyse}
            className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-xl transition-all shadow-lg hover:shadow-emerald-900/40 cursor-pointer"
          >
            <span data-testid="bekijk-analyse-btn" className="inline-flex items-center gap-2">
              <Eye className="w-4 h-4" />
              <span>{t('scoreScreen.bekijkBiedverloopAnalyseKnop')}</span>
              <span className="sr-only">{t('scoreScreen.bekijkAnalyseSr')}</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
