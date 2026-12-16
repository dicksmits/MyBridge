import { useState, type ReactElement } from 'react';
import { BookOpen, Copy, Eye, EyeOff, FlaskConical, Play, Plus } from 'lucide-react';
import {
  CUSTOM_CONVENTION_EXAMPLES,
  resolveVoorbeeldDefinitieVoorTaal,
  type CustomConventionExample,
  type CustomConventionExampleCategory,
} from '../../../data/customConventionExamples';
import { useTranslation } from '../../../i18n';

export interface CustomConventionExamplesSectionProps {
  opgeslagenIds: ReadonlySet<string>;
  onKopieerNaarEditor: (voorbeeld: CustomConventionExample) => void;
  onVoegToe: (voorbeeld: CustomConventionExample) => void;
  onLaadEnActiveer?: (voorbeeld: CustomConventionExample) => void;
  onLaadInSandbox: (voorbeeld: CustomConventionExample) => void;
}

function categorieLabelSleutel(cat: CustomConventionExampleCategory): string {
  switch (cat) {
    case 'nt_responses':
      return 'eigenConventies.voorbeeldCategorieNt';
    case 'constructive':
      return 'eigenConventies.voorbeeldCategorieConstructief';
    case 'club_agreement':
    default:
      return 'eigenConventies.voorbeeldCategorieClub';
  }
}

export function CustomConventionExamplesSection({
  opgeslagenIds,
  onKopieerNaarEditor,
  onVoegToe,
  onLaadEnActiveer,
  onLaadInSandbox,
}: CustomConventionExamplesSectionProps): ReactElement {
  const { t, taal } = useTranslation();
  const [openPreviewId, setOpenPreviewId] = useState<string | null>(null);

  return (
    <div
      data-testid="custom-convention-examples"
      className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/80 space-y-3.5"
    >
      <div className="space-y-0.5">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            {t('eigenConventies.voorbeeldenTitel')}
          </h4>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          {t('eigenConventies.voorbeeldenSubtitel')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {CUSTOM_CONVENTION_EXAMPLES.map((voorbeeld) => {
          const isOpen = openPreviewId === voorbeeld.id;
          const alOpgeslagen = opgeslagenIds.has(voorbeeld.definition.id);
          const titel = voorbeeld.title[taal] ?? voorbeeld.title.nl;
          const samenvatting = voorbeeld.summary[taal] ?? voorbeeld.summary.nl;
          const previewDefinitie = resolveVoorbeeldDefinitieVoorTaal(voorbeeld, taal);

          return (
            <article
              key={voorbeeld.id}
              data-testid={`example-card-${voorbeeld.id}`}
              className="p-3.5 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h5 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {titel}
                  </h5>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    {t(categorieLabelSleutel(voorbeeld.category))}
                  </span>
                  {alOpgeslagen && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/60 text-[11px] font-semibold text-[#1E5631] dark:text-emerald-300">
                      {t('eigenConventies.voorbeeldAlToegevoegdBadge')}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {samenvatting}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>
                    {t('eigenConventies.prioriteitLabel')}: {voorbeeld.definition.priority}
                  </span>
                  <span>·</span>
                  <span>
                    {t('eigenConventies.regelsLabel', {
                      aantal: voorbeeld.definition.rules.length,
                    })}
                  </span>
                </div>
              </div>

              {isOpen && (
                <pre
                  data-testid={`example-json-preview-${voorbeeld.id}`}
                  className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-800 dark:text-slate-200 overflow-x-auto max-h-52"
                >
                  {JSON.stringify(previewDefinitie, null, 2)}
                </pre>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  data-testid={`example-preview-${voorbeeld.id}`}
                  onClick={() => setOpenPreviewId(isOpen ? null : voorbeeld.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  {isOpen ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isOpen
                      ? t('eigenConventies.voorbeeldVerbergenKnop')
                      : t('eigenConventies.voorbeeldBekijkenKnop')}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid={`example-copy-${voorbeeld.id}`}
                  onClick={() => onKopieerNaarEditor(voorbeeld)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('eigenConventies.voorbeeldKopierenKnop')}</span>
                </button>

                <button
                  type="button"
                  data-testid={`example-load-sandbox-${voorbeeld.id}`}
                  onClick={() => onLaadInSandbox(voorbeeld)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400" />
                  <span>{t('eigenConventies.voorbeeldTestenKnop')}</span>
                </button>

                <button
                  type="button"
                  data-testid={`example-add-${voorbeeld.id}`}
                  onClick={() => onVoegToe(voorbeeld)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('eigenConventies.voorbeeldToevoegenKnop')}</span>
                </button>

                {onLaadEnActiveer && (
                  <button
                    type="button"
                    data-testid={`example-activate-${voorbeeld.id}`}
                    onClick={() => onLaadEnActiveer(voorbeeld)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E5631] hover:bg-[#174426] text-white text-xs font-semibold transition-colors cursor-pointer ml-auto"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{t('eigenConventies.voorbeeldLadenEnActiverenKnop')}</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
