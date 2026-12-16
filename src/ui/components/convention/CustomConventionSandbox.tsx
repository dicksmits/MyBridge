import { useEffect, useMemo, useState, type ReactElement } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Shuffle,
  ShieldAlert,
} from 'lucide-react';
import type {
  ConventionDefinition,
  ConventionSeatRole,
} from '../../../types/customConventions';
import {
  genereerSandboxHand,
  testCustomConventionsInSandbox,
  type SandboxHandInput,
  type SandboxVulnerability,
} from '../../../engine/customConventionSandbox';
import { useTranslation } from '../../../i18n';
import { formatBod } from '../../../i18n/bridgeFormat';

export interface CustomConventionSandboxScenario {
  hand: SandboxHandInput;
  auctionText: string;
  vulnerability: SandboxVulnerability;
}

export interface CustomConventionSandboxProps {
  actieveConventies: readonly ConventionDefinition[];
  conceptConventie?: ConventionDefinition | null;
  externScenario?: (CustomConventionSandboxScenario & { versie: number }) | null;
}

const STANDAARD_HAND: SandboxHandInput = {
  S: 'KJ84',
  H: 'Q95',
  D: 'A73',
  C: '842',
};

function telKaartenInHandInput(hand: SandboxHandInput): number {
  const tel = (s: string) =>
    s
      .trim()
      .toUpperCase()
      .replace(/10/g, 'T')
      .replace(/[\s,.-]/g, '').length;
  return tel(hand.S) + tel(hand.H) + tel(hand.D) + tel(hand.C);
}

function rolSleutel(rol: ConventionSeatRole): string {
  switch (rol) {
    case 'opener':
      return 'eigenConventies.sandboxRolOpener';
    case 'responder':
      return 'eigenConventies.sandboxRolResponder';
    case 'overcaller':
      return 'eigenConventies.sandboxRolOvercaller';
    case 'advancer':
      return 'eigenConventies.sandboxRolAdvancer';
  }
}

export function CustomConventionSandbox({
  actieveConventies,
  conceptConventie = null,
  externScenario = null,
}: CustomConventionSandboxProps): ReactElement {
  const { t, taal } = useTranslation();

  const [handInput, setHandInput] = useState<SandboxHandInput>(STANDAARD_HAND);
  const [auctionText, setAuctionText] = useState<string>(() =>
    taal === 'en' ? '1NT - Pass' : taal === 'fr' ? '1SA - Passe' : '1SA - Pas'
  );
  const [vulnerability, setVulnerability] = useState<SandboxVulnerability>('none');

  useEffect(() => {
    if (!externScenario) return;
    setHandInput({ ...externScenario.hand });
    setAuctionText(externScenario.auctionText);
    setVulnerability(externScenario.vulnerability);
  }, [externScenario]);

  const teTestenConventies = useMemo(() => {
    const ingeschakeld = actieveConventies.filter((c) => c.enabled);
    if (!conceptConventie) return ingeschakeld;
    const conceptActief: ConventionDefinition = { ...conceptConventie, enabled: true };
    const zonderZelfdeId = ingeschakeld.filter((c) => c.id !== conceptActief.id);
    return [conceptActief, ...zonderZelfdeId];
  }, [actieveConventies, conceptConventie]);

  const resultaat = useMemo(
    () =>
      testCustomConventionsInSandbox({
        handInput,
        auctionText,
        vulnerability,
        conventions: teTestenConventies,
        taal,
      }),
    [handInput, auctionText, vulnerability, teTestenConventies, taal]
  );

  const aantalKaarten = telKaartenInHandInput(handInput);

  const veilingPresets: Array<{ id: string; label: string; value: string }> = [
    { id: 'opening', label: t('eigenConventies.sandboxPresetOpening'), value: '' },
    {
      id: '1nt',
      label: t('eigenConventies.sandboxPresetNa1Sa'),
      value: taal === 'en' ? '1NT - Pass' : taal === 'fr' ? '1SA - Passe' : '1SA - Pas',
    },
    {
      id: 'fsf',
      label: t('eigenConventies.sandboxPresetVierdeKleur'),
      value:
        taal === 'en'
          ? '1♣ - Pass - 1♥ - Pass - 1♠ - Pass'
          : taal === 'fr'
            ? '1♣ - Passe - 1♥ - Passe - 1♠ - Passe'
            : '1♣ - Pas - 1♥ - Pas - 1♠ - Pas',
    },
    {
      id: '1c',
      label: t('eigenConventies.sandboxPresetNa1Klaveren'),
      value: taal === 'en' ? '1♣ - Pass' : taal === 'fr' ? '1♣ - Passe' : '1♣ - Pas',
    },
    {
      id: '2c',
      label: t('eigenConventies.sandboxPresetNa2Klaveren'),
      value: taal === 'en' ? '2♣ - Pass' : taal === 'fr' ? '2♣ - Passe' : '2♣ - Pas',
    },
  ];

  const handleSuitChange = (suit: keyof SandboxHandInput, value: string) => {
    setHandInput((prev) => ({ ...prev, [suit]: value }));
  };

  const handleGenereerHand = () => {
    setHandInput(genereerSandboxHand());
  };

  const suitVelden: Array<{
    key: keyof SandboxHandInput;
    symbool: string;
    kleurClass: string;
  }> = [
    { key: 'S', symbool: '♠', kleurClass: 'text-slate-900 dark:text-slate-100' },
    { key: 'H', symbool: '♥', kleurClass: 'text-red-600 dark:text-red-400' },
    { key: 'D', symbool: '♦', kleurClass: 'text-red-600 dark:text-red-400' },
    { key: 'C', symbool: '♣', kleurClass: 'text-slate-900 dark:text-slate-100' },
  ];

  return (
    <div
      data-testid="custom-convention-sandbox"
      className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4"
    >
      {/* Koptekst */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {t('eigenConventies.sandboxTitel')}
            </h4>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {t('eigenConventies.sandboxSubtitel')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 tabular-nums">
            {t('eigenConventies.sandboxBereikActief', {
              aantal: actieveConventies.filter((c) => c.enabled).length,
            })}
          </span>
          {conceptConventie && (
            <span className="inline-flex items-center px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/60 text-[11px] font-semibold text-[#1E5631] dark:text-emerald-300">
              {t('eigenConventies.sandboxBereikMetConcept')}
            </span>
          )}
        </div>
      </div>

      {/* Invoer: Testhand + Biedverloop + Kwetsbaarheid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Linkerkolom: Testhand */}
        <div className="lg:col-span-6 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {t('eigenConventies.sandboxHandLabel')}
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-semibold tabular-nums ${
                  aantalKaarten === 13
                    ? 'text-[#1E5631] dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {t('eigenConventies.sandboxKaartenTeller', { aantal: aantalKaarten })}
              </span>
              <button
                type="button"
                data-testid="sandbox-random-hand-btn"
                onClick={handleGenereerHand}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Shuffle className="w-3 h-3 text-[#1E5631] dark:text-emerald-400" />
                <span>{t('eigenConventies.sandboxWillekeurigeHandKnop')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {suitVelden.map(({ key, symbool, kleurClass }) => (
              <label
                key={key}
                className="flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-[#1E5631]/40 focus-within:border-[#1E5631]"
              >
                <span className={`text-sm font-bold leading-none ${kleurClass}`} aria-hidden="true">
                  {symbool}
                </span>
                <input
                  type="text"
                  data-testid={`sandbox-suit-${key}`}
                  aria-label={symbool}
                  value={handInput[key]}
                  onChange={(e) => handleSuitChange(key, e.target.value)}
                  spellCheck={false}
                  className="w-full bg-transparent text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none uppercase"
                />
              </label>
            ))}
          </div>

          {resultaat.ok && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {t('eigenConventies.sandboxHcpSamenvatting', {
                hcp: resultaat.handSummary.hcp,
                totaal: resultaat.handSummary.totalPoints,
                verdeling: resultaat.handSummary.distribution.join('-'),
              })}
              {' · '}
              {t('eigenConventies.sandboxRolLabel')}: {t(rolSleutel(resultaat.seatRole))}
            </p>
          )}
        </div>

        {/* Rechterkolom: Biedverloop & Kwetsbaarheid */}
        <div className="lg:col-span-6 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2 space-y-1">
              <label
                htmlFor="sandbox-auction-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t('eigenConventies.sandboxVeilingLabel')}
              </label>
              <input
                id="sandbox-auction-input"
                type="text"
                data-testid="sandbox-auction-input"
                value={auctionText}
                onChange={(e) => setAuctionText(e.target.value)}
                placeholder={t('eigenConventies.sandboxVeilingPlaceholder')}
                spellCheck={false}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E5631]/40 focus:border-[#1E5631]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="sandbox-vulnerability-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t('eigenConventies.sandboxKwetsbaarheidLabel')}
              </label>
              <select
                id="sandbox-vulnerability-select"
                data-testid="sandbox-vulnerability-select"
                value={vulnerability}
                onChange={(e) => setVulnerability(e.target.value as SandboxVulnerability)}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1E5631]/40 focus:border-[#1E5631] cursor-pointer"
              >
                <option value="none">{t('eigenConventies.sandboxKwetsNone')}</option>
                <option value="we">{t('eigenConventies.sandboxKwetsWe')}</option>
                <option value="they">{t('eigenConventies.sandboxKwetsThey')}</option>
                <option value="both">{t('eigenConventies.sandboxKwetsBoth')}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              {t('eigenConventies.sandboxVeilingPresetsLabel')}
            </span>
            {veilingPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`sandbox-preset-${preset.id}`}
                onClick={() => setAuctionText(preset.value)}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Direct resultaatblok met vaste minimale hoogte tegen layout shift */}
      <div
        data-testid="sandbox-result-card"
        className="min-h-[96px] rounded-xl p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
      >
        {!resultaat.ok ? (
          <div
            data-testid="sandbox-result-error"
            role="alert"
            className="flex items-start gap-2 text-xs text-red-800 dark:text-red-200"
          >
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{resultaat.error}</span>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('eigenConventies.sandboxGekozenBodLabel')}:
                </span>
                <span
                  data-testid="sandbox-result-bid"
                  className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-sm font-bold text-slate-900 dark:text-white tabular-nums"
                >
                  {formatBod(resultaat.bid, taal)}
                </span>

                <span
                  data-testid="sandbox-result-legality"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                    resultaat.isLegal
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700/60 text-[#1E5631] dark:text-emerald-300'
                      : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-700/60 text-red-700 dark:text-red-300'
                  }`}
                >
                  {resultaat.isLegal ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  <span>
                    {resultaat.isLegal
                      ? t('eigenConventies.sandboxLegaalBadge')
                      : t('eigenConventies.sandboxIllegaalBadge')}
                  </span>
                </span>

                <span
                  data-testid="sandbox-result-alert"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                    resultaat.alert
                      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {resultaat.alert && <ShieldAlert className="w-3 h-3" />}
                  <span>
                    {resultaat.alert
                      ? t('eigenConventies.sandboxAlertBadge')
                      : t('eigenConventies.sandboxGeenAlertBadge')}
                  </span>
                </span>
              </div>

              <span
                data-testid="sandbox-result-source"
                className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                  resultaat.source === 'custom'
                    ? 'bg-[#1E5631] border-[#1E5631] text-white'
                    : 'bg-slate-200/80 dark:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200'
                }`}
              >
                {resultaat.source === 'custom'
                  ? t('eigenConventies.sandboxResultaatEigenBadge')
                  : t('eigenConventies.sandboxResultaatStandaardBadge')}
              </span>
            </div>

            {resultaat.source === 'custom' && resultaat.matchedConvention ? (
              <div className="text-xs text-slate-700 dark:text-slate-200 space-y-0.5">
                <p>
                  <strong className="font-semibold">
                    {t('eigenConventies.sandboxConventieLabel')}:
                  </strong>{' '}
                  {resultaat.matchedConvention.name} ({t('eigenConventies.prioriteitLabel')}{' '}
                  <span className="tabular-nums">{resultaat.matchedConvention.priority}</span>) ·{' '}
                  <strong className="font-semibold">
                    {t('eigenConventies.sandboxRegelLabel')}:
                  </strong>{' '}
                  {resultaat.matchedConvention.ruleName}
                </p>
                <p>
                  <strong className="font-semibold">
                    {t('eigenConventies.sandboxUitlegLabel')}:
                  </strong>{' '}
                  {resultaat.explanation}
                </p>
              </div>
            ) : (
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                <p>{t('eigenConventies.sandboxGeenMatchUitleg')}</p>
                {resultaat.explanation && (
                  <p className="text-slate-700 dark:text-slate-200">
                    <strong className="font-semibold">
                      {t('eigenConventies.sandboxUitlegLabel')}:
                    </strong>{' '}
                    {resultaat.explanation}
                    {resultaat.standardRuleName ? ` (${resultaat.standardRuleName})` : ''}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
