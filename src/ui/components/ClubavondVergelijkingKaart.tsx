import { useState, type ReactElement } from 'react';
import { BarChart3, ChevronDown, ChevronUp, Scale, Trophy } from 'lucide-react';
import type { RrsFrequencyRow } from '../../utils/importers/rrsImporter';
import {
  berekenPlaatsingInFrequentiestaat,
  vergelijkClubavondResultaat,
  type ClubavondEigenResultaatInvoer,
  type ClubavondSpelReferentie,
  type ClubavondVergelijkingStatus,
} from '../../engine/tournament/clubavondReplay';
import type { SpelerLijn } from '../../engine/tournament/multiplexClubRotation';
import { useTranslation, type OndersteundeTaal } from '../../i18n';
import {
  formatBod,
  formatLijn,
  formatWindrichting,
  isRondgepastTekst,
  stripContractLeiderSuffix,
} from '../../i18n/bridgeFormat';

const VERGELIJKING_TEKSTEN = {
  nl: {
    titel: 'Vergelijking met clubzitting',
    paarPrefix: 'Paar',
    lijnPrefix: 'Lijn',
    jouwResultaat: 'Jouw resultaat',
    clubzittingResultaat: 'Clubzittingresultaat',
    slagenKort: 'sl.',
    plaats: 'Plaats',
    geenEigenResultaat: 'Speel dit spel of kies een contract om te vergelijken.',
    geenClubResultaat: 'Geen originele paarscore in deze clubzitting.',
    rondgepast: 'Rondgepast',
    statusBeter: 'Beter',
    statusGelijk: 'Gelijk',
    statusMinder: 'Minder',
    frequentietabel: 'Frequentietabel',
    scoreNs: 'Score NZ',
    scoreOw: 'Score OW',
    aantal: 'Aantal',
    pctNs: '% NZ',
    pctOw: '% OW',
    jijBadge: 'Jij',
    clubBadge: 'Zitting',
  },
  en: {
    titel: 'Club Session Comparison',
    paarPrefix: 'Pair',
    lijnPrefix: 'Section',
    jouwResultaat: 'Your result',
    clubzittingResultaat: 'Club session result',
    slagenKort: 'tr.',
    plaats: 'Rank',
    geenEigenResultaat: 'Play this board or choose a contract to compare.',
    geenClubResultaat: 'No original pair score in this club session.',
    rondgepast: 'Passed out',
    statusBeter: 'Better',
    statusGelijk: 'Equal',
    statusMinder: 'Lower',
    frequentietabel: 'Frequency Table',
    scoreNs: 'Score NS',
    scoreOw: 'Score EW',
    aantal: 'Freq',
    pctNs: '% NS',
    pctOw: '% EW',
    jijBadge: 'You',
    clubBadge: 'Session',
  },
  fr: {
    titel: 'Comparaison séance club',
    paarPrefix: 'Paire',
    lijnPrefix: 'Ligne',
    jouwResultaat: 'Votre résultat',
    clubzittingResultaat: 'Résultat séance club',
    slagenKort: 'lev.',
    plaats: 'Rang',
    geenEigenResultaat: 'Jouez cette donne ou choisissez un contrat pour comparer.',
    geenClubResultaat: 'Aucun score de paire original dans cette séance club.',
    rondgepast: 'Passe générale',
    statusBeter: 'Mieux',
    statusGelijk: 'Égal',
    statusMinder: 'Moins bien',
    frequentietabel: 'Table de fréquences',
    scoreNs: 'Score NS',
    scoreOw: 'Score EO',
    aantal: 'Fréq',
    pctNs: '% NS',
    pctOw: '% EO',
    jijBadge: 'Vous',
    clubBadge: 'Séance',
  },
} as const;

export function formatClubavondScore(score: number | undefined): string {
  if (score === undefined || Number.isNaN(score)) return '—';
  if (score > 0) return `+${score}`;
  return String(score);
}

export function formatClubavondPctVerschil(verschilPct: number | undefined): string | null {
  if (verschilPct === undefined || Number.isNaN(verschilPct) || Math.abs(verschilPct) < 0.05) {
    return null;
  }
  return verschilPct > 0 ? `+${verschilPct.toFixed(1)}%` : `${verschilPct.toFixed(1)}%`;
}

export function formatClubavondContract(
  contract: string | undefined,
  taal: OndersteundeTaal
): string {
  if (!contract) return '—';
  // Strip eventuele 'door Noord' / 'by North' / 'par Nord' toevoeging zodat leider nooit dubbel staat
  const schoon = stripContractLeiderSuffix(contract);
  if (!schoon || schoon === '-' || schoon === '?') return '—';
  const upper = schoon.toUpperCase();
  if (
    isRondgepastTekst(schoon) ||
    upper === 'PASS' ||
    upper === 'PAS' ||
    upper === 'PASSE' ||
    upper === 'AP'
  ) {
    return VERGELIJKING_TEKSTEN[taal]?.rondgepast ?? VERGELIJKING_TEKSTEN.nl.rondgepast;
  }
  const match = /^([1-7]\s*(?:NT|SA|[SHDC♠♥♦♣]))\s*(XX|X|RD|D)?$/i.exec(schoon);
  if (match) {
    const basis = formatBod(match[1], taal);
    const dbl = match[2] ? match[2].toUpperCase() : '';
    if (dbl === 'XX' || dbl === 'RD') return `${basis}XX`;
    if (dbl === 'X' || dbl === 'D') return `${basis}X`;
    return basis;
  }
  return formatBod(schoon, taal);
}

export function haalVergelijkingStatusStijl(status: ClubavondVergelijkingStatus): string {
  if (status === 'beter') {
    return 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
  }
  if (status === 'minder') {
    return 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  }
  return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
}

export function haalVergelijkingStatusLabel(
  status: ClubavondVergelijkingStatus,
  taal: OndersteundeTaal
): string {
  const txt = VERGELIJKING_TEKSTEN[taal] ?? VERGELIJKING_TEKSTEN.nl;
  if (status === 'beter') return txt.statusBeter;
  if (status === 'minder') return txt.statusMinder;
  return txt.statusGelijk;
}

export interface ClubavondFrequentietabelProps {
  frequenties: readonly RrsFrequencyRow[];
  richting: SpelerLijn;
  eigenScoreNs?: number;
  clubavondScoreNs?: number;
  testId?: string;
}

export function ClubavondFrequentietabel({
  frequenties,
  richting,
  eigenScoreNs,
  clubavondScoreNs,
  testId,
}: ClubavondFrequentietabelProps): ReactElement | null {
  const { taal } = useTranslation();
  const txt = VERGELIJKING_TEKSTEN[taal] ?? VERGELIJKING_TEKSTEN.nl;

  if (frequenties.length === 0) return null;

  const heeftExacteEigenRij =
    eigenScoreNs !== undefined && frequenties.some((r) => r.scoreNs === eigenScoreNs);

  interface TabelRij {
    key: string;
    scoreNs: number;
    freq: number | null;
    pctNs: number;
    pctEw: number;
    isEigen: boolean;
    isClub: boolean;
  }

  const basisRijen: TabelRij[] = frequenties.map((row) => ({
    key: `f-${row.scoreNs}-${row.freq}`,
    scoreNs: row.scoreNs,
    freq: row.freq,
    pctNs: row.pctNs,
    pctEw: row.pctEw,
    isEigen: eigenScoreNs !== undefined && row.scoreNs === eigenScoreNs,
    isClub: clubavondScoreNs !== undefined && row.scoreNs === clubavondScoreNs,
  }));

  if (eigenScoreNs !== undefined && !heeftExacteEigenRij) {
    const plaatsingNs = berekenPlaatsingInFrequentiestaat(frequenties, eigenScoreNs, 'NS');
    const plaatsingEw = berekenPlaatsingInFrequentiestaat(frequenties, eigenScoreNs, 'EW');
    if (plaatsingNs && plaatsingEw) {
      basisRijen.push({
        key: `eigen-${eigenScoreNs}`,
        scoreNs: eigenScoreNs,
        freq: null,
        pctNs: plaatsingNs.eigenPct,
        pctEw: plaatsingEw.eigenPct,
        isEigen: true,
        isClub: false,
      });
    }
  }

  const gesorteerdeRijen = [...basisRijen].sort((a, b) => b.scoreNs - a.scoreNs);

  return (
    <div
      data-testid={testId}
      className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
    >
      <table className="w-full text-[11px] tabular-nums border-collapse">
        <thead>
          <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
            <th className="py-1.5 px-2 text-right font-semibold">{txt.scoreNs}</th>
            <th className="py-1.5 px-2 text-right font-semibold">{txt.scoreOw}</th>
            <th className="py-1.5 px-2 text-center font-semibold">{txt.aantal}</th>
            <th className="py-1.5 px-2 text-right font-semibold">{txt.pctNs}</th>
            <th className="py-1.5 px-2 text-right font-semibold">{txt.pctOw}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {gesorteerdeRijen.map((row) => {
            const rowBg = row.isEigen
              ? 'bg-emerald-50/80 dark:bg-emerald-950/40 font-semibold'
              : row.isClub
                ? 'bg-indigo-50/70 dark:bg-indigo-950/35'
                : 'bg-white dark:bg-slate-900';

            return (
              <tr key={row.key} className={rowBg}>
                <td
                  className={`py-1.5 px-2 text-right ${
                    richting === 'NS'
                      ? 'text-slate-900 dark:text-slate-100 font-semibold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span className="inline-flex items-center justify-end gap-1">
                    {row.isEigen && (
                      <span className="px-1 py-0.25 rounded text-[9px] font-bold bg-emerald-700 text-white">
                        {txt.jijBadge}
                      </span>
                    )}
                    {row.isClub && (
                      <span className="px-1 py-0.25 rounded text-[9px] font-bold bg-indigo-600 text-white">
                        {txt.clubBadge}
                      </span>
                    )}
                    <span>{formatClubavondScore(row.scoreNs)}</span>
                  </span>
                </td>
                <td
                  className={`py-1.5 px-2 text-right ${
                    richting === 'EW'
                      ? 'text-slate-900 dark:text-slate-100 font-semibold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {formatClubavondScore(-row.scoreNs)}
                </td>
                <td className="py-1.5 px-2 text-center text-slate-700 dark:text-slate-300">
                  {row.freq !== null ? `${row.freq}×` : '—'}
                </td>
                <td
                  className={`py-1.5 px-2 text-right ${
                    richting === 'NS'
                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {row.pctNs.toFixed(1)}%
                </td>
                <td
                  className={`py-1.5 px-2 text-right ${
                    richting === 'EW'
                      ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {row.pctEw.toFixed(1)}%
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export interface ClubavondVergelijkingKaartProps {
  referentie: ClubavondSpelReferentie;
  eigenResultaat?: ClubavondEigenResultaatInvoer | null;
  initialFreqOpen?: boolean;
  testId?: string;
}

export function ClubavondVergelijkingKaart({
  referentie,
  eigenResultaat = null,
  initialFreqOpen = false,
  testId = 'clubavond-vergelijking-kaart',
}: ClubavondVergelijkingKaartProps): ReactElement {
  const { taal } = useTranslation();
  const txt = VERGELIJKING_TEKSTEN[taal] ?? VERGELIJKING_TEKSTEN.nl;
  const [freqOpen, setFreqOpen] = useState<boolean>(initialFreqOpen);

  const vergelijking = eigenResultaat
    ? vergelijkClubavondResultaat({
        richting: referentie.richting,
        spelerPaarLabel: referentie.spelerPaarLabel,
        lijn: referentie.lijn,
        eigenResultaat,
        clubavondResultaat: referentie.origineelResultaat,
        frequenties: referentie.frequenties,
      })
    : null;

  const clubPlaatsing =
    vergelijking?.clubavondPlaatsing ??
    (referentie.origineelResultaat?.scoreNs !== undefined
      ? berekenPlaatsingInFrequentiestaat(
          referentie.frequenties,
          referentie.origineelResultaat.scoreNs,
          referentie.richting
        )
      : undefined);

  const paarTitel = referentie.lijn
    ? `${txt.paarPrefix} ${referentie.spelerPaarLabel} · ${txt.lijnPrefix} ${referentie.lijn}`
    : `${txt.paarPrefix} ${referentie.spelerPaarLabel}`;

  const richtingLabel = formatLijn(referentie.richting, taal);
  const club = referentie.origineelResultaat;
  const clubEigenScore =
    club?.eigenScore ??
    (club?.scoreNs !== undefined
      ? referentie.richting === 'EW'
        ? -club.scoreNs
        : club.scoreNs
      : undefined);
  const clubEigenPct = club?.eigenPct ?? clubPlaatsing?.eigenPct;
  const pctDeltaTekst = formatClubavondPctVerschil(vergelijking?.verschilPct);

  return (
    <section
      data-testid={testId}
      className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
    >
      {/* Kopregel met paar, lijn, richting en vergelijkingsstatus */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
            <Scale className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>{txt.titel}</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums truncate">
            <span className="font-semibold text-slate-800 dark:text-slate-100">{paarTitel}</span>
            {referentie.spelerNamen ? ` (${referentie.spelerNamen})` : ''}
            {' · '}
            <span className="font-semibold">{richtingLabel}</span>
          </p>
        </div>

        {vergelijking && vergelijking.status !== 'onbekend' && (
          <span
            data-testid={`${testId}-status`}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums shrink-0 ${haalVergelijkingStatusStijl(
              vergelijking.status
            )}`}
          >
            <span>{haalVergelijkingStatusLabel(vergelijking.status, taal)}</span>
            {vergelijking.verschilScore !== undefined && vergelijking.verschilScore !== 0 && (
              <span>
                ({formatClubavondScore(vergelijking.verschilScore)}
                {pctDeltaTekst ? ` · ${pctDeltaTekst}` : ''})
              </span>
            )}
          </span>
        )}
      </div>

      {/* Twee-koloms vergelijking: Jouw resultaat vs. Clubzittingresultaat */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Jouw resultaat */}
        <div className="p-2.5 rounded-lg border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1 min-h-[76px]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
            {txt.jouwResultaat} ({richtingLabel})
          </div>
          {vergelijking ? (
            <>
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {formatClubavondContract(vergelijking.eigenResultaat.contract, taal)}
                  {vergelijking.eigenResultaat.declarer
                    ? ` ${formatWindrichting(vergelijking.eigenResultaat.declarer, taal)}`
                    : ''}
                  {vergelijking.eigenResultaat.tricksMade !== undefined
                    ? ` · ${vergelijking.eigenResultaat.tricksMade} ${txt.slagenKort}`
                    : ''}
                </span>
                <span className="text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
                  {formatClubavondScore(vergelijking.eigenResultaat.eigenScore)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                <span>
                  {vergelijking.eigenResultaat.eigenPct !== undefined
                    ? `${vergelijking.eigenResultaat.eigenPct.toFixed(1)}%`
                    : `${richtingLabel}`}
                </span>
                {vergelijking.eigenPlaatsing && (
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                    <Trophy className="w-3 h-3 text-amber-500 shrink-0" />
                    <span>
                      {txt.plaats} {vergelijking.eigenPlaatsing.rangNummer} /{' '}
                      {vergelijking.eigenPlaatsing.totaalParen}
                    </span>
                  </span>
                )}
              </div>
            </>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {txt.geenEigenResultaat}
            </p>
          )}
        </div>

        {/* Origineel clubzittingresultaat */}
        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 space-y-1 min-h-[76px]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {txt.clubzittingResultaat} ({richtingLabel})
          </div>
          {club ? (
            <>
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {formatClubavondContract(club.contract, taal)}
                  {club.declarer ? ` ${formatWindrichting(club.declarer, taal)}` : ''}
                  {club.tricksMade !== undefined ? ` · ${club.tricksMade} ${txt.slagenKort}` : ''}
                </span>
                <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                  {formatClubavondScore(clubEigenScore)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                <span>
                  {clubEigenPct !== undefined ? `${clubEigenPct.toFixed(1)}%` : richtingLabel}
                </span>
                {clubPlaatsing && (
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {txt.plaats} {clubPlaatsing.rangNummer} / {clubPlaatsing.totaalParen}
                  </span>
                )}
              </div>
            </>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {txt.geenClubResultaat}
            </p>
          )}
        </div>
      </div>

      {/* Uitklapbare frequentietabel uit de clubzitting */}
      {referentie.frequenties.length > 0 && (
        <div className="space-y-2">
          <button
            type="button"
            data-testid={`${testId}-freq-toggle`}
            onClick={() => setFreqOpen((prev) => !prev)}
            aria-expanded={freqOpen}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="tabular-nums">
                {txt.frequentietabel} ({referentie.frequenties.length})
              </span>
            </span>
            {freqOpen ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            )}
          </button>

          {freqOpen && (
            <ClubavondFrequentietabel
              frequenties={referentie.frequenties}
              richting={referentie.richting}
              eigenScoreNs={eigenResultaat?.scoreNs}
              clubavondScoreNs={club?.scoreNs}
              testId={`${testId}-freq-tabel`}
            />
          )}
        </div>
      )}
    </section>
  );
}
