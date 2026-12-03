import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import type { NbbBscHomRapport } from '../../../engine/bidding/nbbBscHomValidator';
import { useTranslation } from '../../../i18n';
import { formatBod } from '../../../i18n/bridgeFormat';

interface NbbBscHomStatusBadgeProps {
  rapport: NbbBscHomRapport;
  testId?: string;
  compact?: boolean;
}

export function NbbBscHomStatusBadge({
  rapport,
  testId,
  compact = false,
}: NbbBscHomStatusBadgeProps) {
  const { t } = useTranslation();

  const label =
    rapport.status === 'bsc_en_hom'
      ? t('biedsysteem.nbbBscHom.badgeBscEnHom')
      : rapport.status === 'hom'
        ? t('biedsysteem.nbbBscHom.badgeHom')
        : rapport.status === 'bsc'
          ? t('biedsysteem.nbbBscHom.badgeBsc')
          : t('biedsysteem.nbbBscHom.badgeVrij');

  const isVrij = rapport.isVrij;

  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-1 text-[11px] whitespace-nowrap tabular-nums ${
        isVrij
          ? compact
            ? 'font-medium text-emerald-700 dark:text-emerald-400'
            : 'font-semibold px-2 py-0.5 rounded border bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700/60'
          : 'font-semibold px-2 py-0.5 rounded border bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-600/60'
      }`}
    >
      {isVrij ? (
        <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
      ) : (
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}

interface NbbBscHomUitlegBlokProps {
  defaultOpen?: boolean;
  testId?: string;
}

export function NbbBscHomUitlegBlok({
  defaultOpen = false,
  testId = 'nbb-bsc-hom-uitleg',
}: NbbBscHomUitlegBlokProps) {
  const { t } = useTranslation();

  return (
    <details
      open={defaultOpen}
      data-testid={testId}
      className="rounded-xl bg-slate-50 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/70 text-xs print:hidden"
    >
      <summary className="px-3.5 py-2.5 font-semibold text-slate-800 dark:text-slate-100 cursor-pointer select-none flex items-center gap-2 list-none">
        <Info className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
        <span>{t('biedsysteem.nbbBscHom.uitlegToggleKnop')}</span>
      </summary>
      <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-200/80 dark:border-slate-700/60 space-y-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-white">
            {t('biedsysteem.nbbBscHom.uitlegHomTitel')}
          </h4>
          <p>{t('biedsysteem.nbbBscHom.uitlegHomTekst')}</p>
        </div>
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-white">
            {t('biedsysteem.nbbBscHom.uitlegBscTitel')}
          </h4>
          <p>{t('biedsysteem.nbbBscHom.uitlegBscTekst')}</p>
        </div>
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-white">
            {t('biedsysteem.nbbBscHom.uitlegEenKlaverTitel')}
          </h4>
          <p>{t('biedsysteem.nbbBscHom.uitlegEenKlaverTekst')}</p>
        </div>
      </div>
    </details>
  );
}

interface NbbBscHomPanelProps {
  rapport: NbbBscHomRapport;
}

export function NbbBscHomPanel({ rapport }: NbbBscHomPanelProps) {
  const { t, taal } = useTranslation();

  const eenKlaverBadgeTekst =
    rapport.eenKlaver2025.redenCode === 'sterk_kunstmatig'
      ? t('biedsysteem.nbbBscHom.eenKlaverSterkKunstmatigBadge')
      : rapport.eenKlaver2025.redenCode === 'vijfkaart_andere_kleur'
        ? t('biedsysteem.nbbBscHom.eenKlaverNietNatuurlijkBadge')
        : rapport.eenKlaver2025.heeftEenKlaverOpening
          ? t('biedsysteem.nbbBscHom.eenKlaverNatuurlijkBadge')
          : null;

  return (
    <section
      data-testid="nbb-bsc-hom-status-card"
      role={rapport.isVrij ? 'status' : 'alert'}
      className={`rounded-xl border p-3.5 sm:p-4 space-y-2.5 text-xs print:hidden ${
        rapport.isVrij
          ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-100'
          : 'bg-amber-50 dark:bg-amber-950/45 border-amber-300 dark:border-amber-600/60 text-amber-950 dark:text-amber-100'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold">
          {rapport.isVrij ? (
            <CheckCircle2
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle
              className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
              aria-hidden="true"
            />
          )}
          <span>{t('biedsysteem.nbbBscHom.titel')}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <NbbBscHomStatusBadge rapport={rapport} testId="nbb-bsc-hom-status-badge" />
          {eenKlaverBadgeTekst && (
            <span
              data-testid="nbb-1c-criterium-badge"
              className={`text-[11px] font-medium px-2 py-0.5 rounded border whitespace-nowrap ${
                rapport.eenKlaver2025.isNatuurlijk2025
                  ? 'bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-300/80 dark:border-slate-700'
                  : 'bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-700/60'
              }`}
            >
              {eenKlaverBadgeTekst}
            </span>
          )}
        </div>
      </div>

      {rapport.isVrij ? (
        <p className="text-[11px] leading-relaxed text-emerald-900/90 dark:text-emerald-200/90 tabular-nums">
          {t('biedsysteem.nbbBscHom.statusVrijTekst', {
            count: rapport.aantalGecontroleerdeRegels,
          })}
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] font-medium text-amber-900 dark:text-amber-200 tabular-nums">
            {t('biedsysteem.nbbBscHom.statusWaarschuwingTekst', {
              count: rapport.bevindingen.length,
            })}
          </p>
          <ul data-testid="nbb-bsc-hom-bevindingen" className="space-y-1.5">
            {rapport.bevindingen.map((b) => (
              <li
                key={`${b.code}-${b.regelId}-${b.bod}`}
                data-testid={`nbb-bsc-hom-item-${b.code}`}
                className="rounded-lg bg-white/80 dark:bg-slate-900/60 border border-amber-200 dark:border-amber-700/50 px-2.5 py-2 space-y-0.5 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold uppercase tracking-wide px-1.5 py-0.25 rounded bg-amber-200/80 dark:bg-amber-800/70 text-amber-950 dark:text-amber-100 text-[10px]">
                    {b.categorie === 'HOM'
                      ? t('biedsysteem.nbbBscHom.categorieHom')
                      : t('biedsysteem.nbbBscHom.categorieBsc')}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {formatBod(b.bod, taal)}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {b.regelNaam}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {b.uitleg[taal]}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <NbbBscHomUitlegBlok testId="nbb-bsc-hom-uitleg" />
    </section>
  );
}
