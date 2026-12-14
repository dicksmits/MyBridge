import { useMemo, useState, type ReactElement } from 'react';
import { Code2, Search, ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslation } from '../../../i18n';
import {
  CONVENTIE_CATEGORIEEN,
  filterConventieBibliotheekItems,
  haalConventieBibliotheekItems,
  type ConventieBibliotheekItem,
  type ConventieCategorieId,
} from '../../../engine/conventieBibliotheekHelpers';

export interface ConventieBibliotheekViewProps {
  initieleConventieId?: string;
  initieelJsonOpen?: boolean;
}

function renderTekstMetKleurSymbolen(tekst: string): ReactElement {
  const delen = tekst.split(/([♠♥♦♣])/g);
  return (
    <>
      {delen.map((deel, idx) => {
        if (deel === '♥' || deel === '♦') {
          return (
            <span key={idx} className="text-red-600 dark:text-red-400 font-semibold">
              {deel}
            </span>
          );
        }
        if (deel === '♠' || deel === '♣') {
          return (
            <span key={idx} className="text-slate-900 dark:text-slate-100 font-semibold">
              {deel}
            </span>
          );
        }
        return <span key={idx}>{deel}</span>;
      })}
    </>
  );
}

export function ConventieBibliotheekView({
  initieleConventieId = 'stayman-klassiek',
  initieelJsonOpen = false,
}: ConventieBibliotheekViewProps): ReactElement {
  const { t, taal } = useTranslation();
  const [zoekterm, setZoekterm] = useState<string>('');
  const [categorieFilter, setCategorieFilter] = useState<ConventieCategorieId | 'alle'>('alle');
  const [geselecteerdeId, setGeselecteerdeId] = useState<string>(initieleConventieId);
  const [toonRuweJson, setToonRuweJson] = useState<boolean>(initieelJsonOpen);

  const alleItems = useMemo(() => haalConventieBibliotheekItems(taal), [taal]);
  const gefilterdeItems = useMemo(
    () => filterConventieBibliotheekItems(alleItems, zoekterm, categorieFilter),
    [alleItems, zoekterm, categorieFilter]
  );

  const geselecteerdItem: ConventieBibliotheekItem | undefined =
    gefilterdeItems.find((item) => item.familie.id === geselecteerdeId) ??
    gefilterdeItems[0] ??
    alleItems.find((item) => item.familie.id === geselecteerdeId) ??
    alleItems[0];

  const categorieOpties = CONVENTIE_CATEGORIEEN[taal];

  return (
    <section
      data-testid="sectie-conventies-bibliotheek"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 print:hidden"
    >
      {/* Linker kolom: Zoekbalk, categoriefilter & conventielijst */}
      <div className="lg:col-span-5 flex flex-col gap-3 bg-slate-50 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/70 rounded-xl p-3">
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              data-testid="conventie-zoek-input"
              value={zoekterm}
              onChange={(e) => setZoekterm(e.target.value)}
              placeholder={t('biedsysteem.conventieZoekPlaceholder')}
              aria-label={t('biedsysteem.conventieZoekPlaceholder')}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <select
            data-testid="conventie-categorie-filter"
            value={categorieFilter}
            onChange={(e) =>
              setCategorieFilter(e.target.value as ConventieCategorieId | 'alle')
            }
            aria-label={t('biedsysteem.alleCategorieen')}
            className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="alle">
              {t('biedsysteem.alleCategorieen')} ({alleItems.length})
            </option>
            {categorieOpties.map((cat) => {
              const aantal = alleItems.filter((i) => i.categorie === cat.id).length;
              return (
                <option key={cat.id} value={cat.id}>
                  {cat.label} ({aantal})
                </option>
              );
            })}
          </select>
        </div>

        <div
          data-testid="conventie-bibliotheek-lijst"
          role="listbox"
          aria-label={t('biedsysteem.conventiesTab')}
          className="space-y-1.5 max-h-[34rem] overflow-y-auto pr-0.5"
        >
          {gefilterdeItems.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 p-3 text-center">
              {t('biedsysteem.conventieBibliotheek.geenResultaten')}
            </p>
          ) : (
            gefilterdeItems.map((item) => {
              const isActief = geselecteerdItem?.familie.id === item.familie.id;
              return (
                <button
                  key={item.familie.id}
                  type="button"
                  role="option"
                  aria-selected={isActief}
                  data-testid={`conventie-lijst-item-${item.familie.id}`}
                  onClick={() => {
                    setGeselecteerdeId(item.familie.id);
                    setToonRuweJson(false);
                  }}
                  className={`w-full text-left rounded-lg px-3 py-2 border transition-colors cursor-pointer space-y-1 ${
                    isActief
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500/70 text-slate-900 dark:text-white'
                      : 'bg-white dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold leading-snug">
                      {renderTekstMetKleurSymbolen(item.naam)}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0 mt-0.5">
                      {item.regels.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      {item.categorieLabel}
                    </span>
                    {item.actieveSysteemBadges.map((badge) => (
                      <span
                        key={badge}
                        className={`text-[10px] font-medium px-1.5 py-0.5 rounded border whitespace-nowrap ${
                          badge === 'Bridge TV'
                            ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                            : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        }`}
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Rechter kolom: Conventie-definitie, geformatteerde biedregels & inklapbare JSON */}
      <div
        data-testid="conventie-detail-paneel"
        className="lg:col-span-7 bg-slate-50 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/70 rounded-xl p-4 space-y-4"
      >
        {geselecteerdItem ? (
          <>
            <header className="space-y-2 border-b border-slate-200 dark:border-slate-700/60 pb-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    {geselecteerdItem.categorieLabel}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    {renderTekstMetKleurSymbolen(geselecteerdItem.naam)}
                  </h3>
                </div>

                <button
                  type="button"
                  data-testid="btn-toggle-conventie-ruwe-json"
                  aria-expanded={toonRuweJson}
                  onClick={() => setToonRuweJson((v) => !v)}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>
                    {toonRuweJson
                      ? t('biedsysteem.verbergRuweJsonKnop')
                      : t('biedsysteem.bekijkRuweJsonKnop')}
                  </span>
                  {toonRuweJson ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {geselecteerdItem.beschrijving && (
                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  {renderTekstMetKleurSymbolen(geselecteerdItem.beschrijving)}
                </p>
              )}

              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                <span className="font-semibold">
                  {t('biedsysteem.conventieBibliotheek.standaardActiefIn')}{' '}
                </span>
                {geselecteerdItem.actieveSysteemVolledig.length > 0
                  ? geselecteerdItem.actieveSysteemVolledig.join(' · ')
                  : t('biedsysteem.conventieBibliotheek.optioneleModule')}
              </div>

              {geselecteerdItem.opties.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {geselecteerdItem.opties.map((opt) => (
                    <div
                      key={opt.sleutel}
                      className="text-[11px] bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1 text-slate-700 dark:text-slate-200"
                    >
                      <span className="font-semibold">{opt.label}:</span>{' '}
                      <span>{opt.keuzes.join(' / ')}</span>{' '}
                      <span className="text-slate-500 dark:text-slate-400">
                        ({t('biedsysteem.conventieBibliotheek.standaardWaardePrefix', { waarde: opt.standaard })})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </header>

            {toonRuweJson && (
              <pre
                data-testid="conventie-ruwe-json"
                className="p-3 rounded-lg bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-800 text-[11px] font-mono overflow-x-auto max-h-72 leading-relaxed"
              >
                {geselecteerdItem.ruweJson}
              </pre>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 tabular-nums">
                  {t('biedsysteem.conventieBibliotheek.biedsequentiesEnRegels', {
                    count: geselecteerdItem.regels.length,
                  })}
                </h4>
              </div>

              {geselecteerdItem.regels.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  {t('biedsysteem.conventieBibliotheek.geenLosseRegels')}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80">
                  <table
                    data-testid="conventie-regels-tabel"
                    className="w-full text-left border-collapse text-xs"
                  >
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-300">
                        <th className="py-2 px-2.5 font-semibold">
                          {t('biedsysteem.conventieBibliotheek.kolomSituatie')}
                        </th>
                        <th className="py-2 px-2.5 font-semibold whitespace-nowrap">
                          {t('biedsysteem.conventieBibliotheek.kolomBod')}
                        </th>
                        <th className="py-2 px-2.5 font-semibold">
                          {t('biedsysteem.conventieBibliotheek.kolomVoorwaarden')}
                        </th>
                        <th className="py-2 px-2.5 font-semibold">
                          {t('biedsysteem.conventieBibliotheek.kolomBetekenis')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                      {geselecteerdItem.regels.map((regel) => (
                        <tr
                          key={regel.id}
                          className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-2 px-2.5 text-[11px] text-slate-600 dark:text-slate-300 min-w-[110px]">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {renderTekstMetKleurSymbolen(regel.situatie)}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {regel.faseLabel}
                              {regel.variantLabel ? ` · ${regel.variantLabel}` : ''}
                            </div>
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
                              {renderTekstMetKleurSymbolen(regel.bodLabel)}
                            </span>
                            {regel.alert && (
                              <span
                                className="ml-1 text-[10px] font-bold text-amber-700 dark:text-amber-300"
                                title={t('biedsysteem.conventieBibliotheek.alertplichtigTitle')}
                              >
                                [A]
                              </span>
                            )}
                            {regel.forcingLabel && (
                              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                                {regel.forcingLabel}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2.5 text-[11px] text-slate-700 dark:text-slate-200 tabular-nums min-w-[120px]">
                            {renderTekstMetKleurSymbolen(regel.voorwaarden)}
                          </td>
                          <td className="py-2 px-2.5 text-[11px] text-slate-700 dark:text-slate-200 leading-snug">
                            <div className="font-medium text-slate-900 dark:text-white">
                              {renderTekstMetKleurSymbolen(regel.naam)}
                            </div>
                            {regel.uitleg && regel.uitleg !== regel.naam && (
                              <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                                {renderTekstMetKleurSymbolen(regel.uitleg)}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
