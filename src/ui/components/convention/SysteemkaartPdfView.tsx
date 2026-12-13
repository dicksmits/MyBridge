import { useEffect, useState, type ReactElement } from 'react';
import { Printer, X } from 'lucide-react';
import { useTranslation } from '../../../i18n';
import { MyBridgeIcon } from '../MyBridgeLogo';
import {
  bouwSysteemkaartPdfData,
  type SysteemkaartPdfData,
} from '../../../engine/systemCardHelpers';
import type { BiedSysteemProfiel } from '../../../engine/biddingSchema';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../../../data/bidding';

export type SysteemkaartPdfVariant = 'kort' | 'uitgebreid';

export interface SysteemkaartPdfViewProps {
  profiel?: BiedSysteemProfiel;
  data?: SysteemkaartPdfData;
  systeemNaamNZ?: string;
  systeemNaamOW?: string;
  initieleVariant?: SysteemkaartPdfVariant;
  variant?: SysteemkaartPdfVariant;
  onVariantWissel?: (variant: SysteemkaartPdfVariant) => void;
  onSluiten?: () => void;
}

function renderTekstMetKleurSymbolen(tekst: string): ReactElement {
  const delen = tekst.split(/([♠♥♦♣])/g);
  return (
    <>
      {delen.map((deel, idx) => {
        if (deel === '♥' || deel === '♦') {
          return (
            <span key={idx} className="text-red-600 font-semibold">
              {deel}
            </span>
          );
        }
        if (deel === '♠' || deel === '♣') {
          return (
            <span key={idx} className="text-slate-900 font-semibold">
              {deel}
            </span>
          );
        }
        return <span key={idx}>{deel}</span>;
      })}
    </>
  );
}

export function SysteemkaartPdfView({
  profiel,
  data,
  initieleVariant = 'uitgebreid',
  variant: gecontroleerdeVariant,
  onVariantWissel,
  onSluiten,
}: SysteemkaartPdfViewProps): ReactElement {
  const { t, taal } = useTranslation();
  const [interneVariant, setInterneVariant] =
    useState<SysteemkaartPdfVariant>(initieleVariant);

  useEffect(() => {
    setInterneVariant(initieleVariant);
  }, [initieleVariant]);

  const actieveVariant = gecontroleerdeVariant ?? interneVariant;

  const kiesVariant = (nieuw: SysteemkaartPdfVariant) => {
    setInterneVariant(nieuw);
    onVariantWissel?.(nieuw);
  };

  const pdf = profiel
    ? bouwSysteemkaartPdfData(profiel, { taal })
    : (data ??
      bouwSysteemkaartPdfData(INGEBOUWDE_JSON_SYSTEMEN[0], { taal }));

  return (
    <section
      data-testid="systeemkaart-print-weergave"
      className="bg-white text-slate-900 rounded-xl border border-slate-300 shadow-lg p-6 sm:p-8 space-y-5 max-w-[210mm] mx-auto print:max-w-none print:shadow-none print:border-0 print:p-0"
    >
      {/* Print-werkbalk (verborgen bij afdrukken) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 print:hidden">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 block">
            {t('systeemkaart.pdfTitel')} · A4 ·{' '}
            {actieveVariant === 'kort'
              ? t('systeemkaart.pdfKorteVersieBadge')
              : t('systeemkaart.pdfUitgebreideVersieBadge')}
          </span>
          <h3 className="text-lg font-bold text-slate-900">{pdf.systeemNaam}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={t('systeemkaart.pdfTitel')}
            className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5"
          >
            <button
              type="button"
              data-testid="btn-pdf-variant-kort"
              aria-pressed={actieveVariant === 'kort'}
              onClick={() => kiesVariant('kort')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                actieveVariant === 'kort'
                  ? 'bg-[#1E5631] text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {t('biedsysteem.korteSysteemkaartPdfKnop')}
            </button>
            <button
              type="button"
              data-testid="btn-pdf-variant-uitgebreid"
              aria-pressed={actieveVariant === 'uitgebreid'}
              onClick={() => kiesVariant('uitgebreid')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                actieveVariant === 'uitgebreid'
                  ? 'bg-[#1E5631] text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {t('biedsysteem.uitgebreideSysteemkaartPdfKnop')}
            </button>
          </div>

          <button
            type="button"
            data-testid="btn-uitvoeren-pdf-print"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
            className="px-3.5 py-2 text-xs font-semibold bg-[#1E5631] hover:bg-[#163E23] text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            {t('systeemkaart.pdfAfdrukkenKnop')}
          </button>
          {onSluiten && (
            <button
              type="button"
              data-testid="btn-sluit-pdf-weergave"
              onClick={onSluiten}
              className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              {t('systeemkaart.pdfSluitenKnop')}
            </button>
          )}
        </div>
      </div>

      {/* A4 Kopblok */}
      <header className="border-b-2 border-[#1E5631] pb-3 flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#1E5631]">
            {t('systeemkaart.pdfTitel')} ·{' '}
            {actieveVariant === 'kort'
              ? t('systeemkaart.pdfKorteVersieBadge')
              : t('systeemkaart.pdfUitgebreideVersieBadge')}
          </div>
          <h2 className="font-display text-xl font-bold text-[#163E23] tracking-tight">
            {pdf.systeemNaam}
          </h2>
          {pdf.beschrijving && (
            <p className="text-xs text-slate-600 mt-0.5">
              {renderTekstMetKleurSymbolen(pdf.beschrijving)}
            </p>
          )}
        </div>
        <MyBridgeIcon size={28} variant="badge" className="shrink-0 mt-0.5" />
      </header>

      {/* Hoofdkarakteristiek-strook */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs tabular-nums">
        <div>
          <span className="text-slate-500 block">
            {t('systeemkaart.pdfEenOpeningenEnHogeKleuren')}
          </span>
          <span className="font-semibold text-slate-900">
            {renderTekstMetKleurSymbolen(pdf.eenOpeningenTekst)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">{t('biedsysteem.saBereik')}</span>
          <span className="font-semibold text-slate-900">
            {pdf.karakteristiek.saBereik}
            {pdf.eenSaVijfKaartHoogTekst
              ? ` · ${t('systeemkaart.pdfVijfKaartHoogPrefix', { waarde: pdf.eenSaVijfKaartHoogTekst })}`
              : ''}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">{t('biedsysteem.tweeOpeningen')}</span>
          <span className="font-semibold text-slate-900">
            {renderTekstMetKleurSymbolen(pdf.karakteristiek.tweeOpeningen)}
          </span>
        </div>
      </div>

      {actieveVariant === 'kort' ? (
        /* Korte systeemkaart: uitsluitend hoofdonderdelen en hoofdkopjes (1–2 pagina's compact) */
        <div
          data-testid="systeemkaart-pdf-kort"
          className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs"
        >
          {pdf.hoofdstukken.map((hoofdstuk) => {
            const actieveFamilies = hoofdstuk.families.filter((f) => f.actief);
            return (
              <div
                key={hoofdstuk.id}
                data-testid={`pdf-kort-hoofdstuk-${hoofdstuk.nummer}`}
                className="border border-slate-300 rounded-lg p-3 space-y-2 break-inside-avoid"
              >
                <div className="border-b border-slate-200 pb-1.5">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                    {hoofdstuk.nummer}. {hoofdstuk.titel}
                  </h4>
                </div>

                {hoofdstuk.id === 'uitkomen-signaleren' ? (
                  <div className="space-y-2 text-[11px]">
                    <dl className="space-y-1">
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-600">{t('systeemkaart.uitkomstTegenKleur')}:</dt>
                        <dd className="font-medium text-slate-900 text-right">
                          {pdf.uitkomenEnSignaleren.uitkomstTegenKleur}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-600">{t('systeemkaart.uitkomstTegenSA')}:</dt>
                        <dd className="font-medium text-slate-900 text-right">
                          {pdf.uitkomenEnSignaleren.uitkomstTegenSA}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-600">{t('systeemkaart.aanloopSignaal')}:</dt>
                        <dd className="font-medium text-slate-900 text-right">
                          {pdf.uitkomenEnSignaleren.aanloopSignaal}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-600">{t('systeemkaart.afwerpSignaal')}:</dt>
                        <dd className="font-medium text-slate-900 text-right">
                          {pdf.uitkomenEnSignaleren.afwerpSignaal}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-600">{t('systeemkaart.tellenSignaal')}:</dt>
                        <dd className="font-medium text-slate-900 text-right">
                          {pdf.uitkomenEnSignaleren.tellenSignaal}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ) : (
                  <ul className="space-y-1 text-[11px] text-slate-800">
                    {actieveFamilies.map((fam) => (
                      <li key={fam.id} className="flex items-start justify-between gap-2">
                        <span className="font-semibold">
                          {renderTekstMetKleurSymbolen(fam.naam)}
                        </span>
                        {fam.optiesTekst && fam.optiesTekst.length > 0 && (
                          <span className="text-[10px] text-slate-500 text-right shrink-0">
                            {fam.optiesTekst.join(' · ')}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Uitgebreide systeemkaart: alle geactiveerde conventies, sub-opties, antwoorden en verdediging */
        <div
          data-testid="systeemkaart-pdf-uitgebreid"
          className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs"
        >
          {pdf.hoofdstukken.map((hoofdstuk) => (
            <div
              key={hoofdstuk.id}
              data-testid={`pdf-hoofdstuk-${hoofdstuk.nummer}`}
              className="border border-slate-300 rounded-lg p-3 space-y-2 break-inside-avoid"
            >
              <div className="border-b border-slate-200 pb-1.5">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                  {hoofdstuk.nummer}. {hoofdstuk.titel}
                </h4>
              </div>

              {hoofdstuk.id === 'uitkomen-signaleren' ? (
                <div className="space-y-2.5 text-[11px]">
                  <dl className="space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">{t('systeemkaart.uitkomstTegenKleur')}:</dt>
                      <dd className="font-medium text-slate-900 text-right">
                        {pdf.uitkomenEnSignaleren.uitkomstTegenKleur}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">{t('systeemkaart.uitkomstTegenSA')}:</dt>
                      <dd className="font-medium text-slate-900 text-right">
                        {pdf.uitkomenEnSignaleren.uitkomstTegenSA}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">
                        {taal === 'en'
                          ? 'NT Lead Method'
                          : taal === 'fr'
                            ? 'Méthode d’entame SA'
                            : 'SA-uitkomstmethode'}
                        :
                      </dt>
                      <dd className="font-semibold text-emerald-800 text-right">
                        {pdf.uitkomsten.saUitkomst === 'eerste-derde-vijfde'
                          ? taal === 'en'
                            ? '1st / 3rd / 5th'
                            : taal === 'fr'
                              ? '1re / 3e / 5e'
                              : '1e / 3e / 5e'
                          : taal === 'en'
                            ? '4th best'
                            : taal === 'fr'
                              ? '4e meilleure'
                              : '4e van boven'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">
                        {taal === 'en'
                          ? 'Trump Lead Method'
                          : taal === 'fr'
                            ? 'Méthode d’entame Atout'
                            : 'Troef-uitkomstmethode'}
                        :
                      </dt>
                      <dd className="font-semibold text-emerald-800 text-right">
                        {pdf.uitkomsten.troefUitkomst === 'eerste-derde-vijfde'
                          ? taal === 'en'
                            ? '1st / 3rd / 5th'
                            : taal === 'fr'
                              ? '1re / 3e / 5e'
                              : '1e / 3e / 5e'
                          : taal === 'en'
                            ? '4th best'
                            : taal === 'fr'
                              ? '4e meilleure'
                              : '4e van boven'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">{t('systeemkaart.aanloopSignaal')}:</dt>
                      <dd className="font-medium text-slate-900 text-right">
                        {pdf.uitkomenEnSignaleren.aanloopSignaal}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">{t('systeemkaart.afwerpSignaal')}:</dt>
                      <dd className="font-medium text-slate-900 text-right">
                        {pdf.uitkomenEnSignaleren.afwerpSignaal}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">{t('systeemkaart.tellenSignaal')}:</dt>
                      <dd className="font-medium text-slate-900 text-right">
                        {pdf.uitkomenEnSignaleren.tellenSignaal}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">{t('systeemkaart.pdfLavinthalBijIntroever')}:</dt>
                      <dd className="font-medium text-slate-900 text-right">
                        {pdf.uitkomenEnSignaleren.lavinthalBijAftroever
                          ? t('algemeen.ja')
                          : t('algemeen.nee')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">{t('systeemkaart.pdfSmithEchoTegenSa')}:</dt>
                      <dd className="font-medium text-slate-900 text-right">
                        {pdf.uitkomenEnSignaleren.smithEcho
                          ? t('algemeen.ja')
                          : t('algemeen.nee')}
                      </dd>
                    </div>
                  </dl>

                  {/* Vaste Kaartcombinatie-tabel (SA & Troef) */}
                  <div
                    data-testid="systeemkaart-combinatie-tabel"
                    className="border border-slate-200 rounded-md overflow-hidden"
                  >
                    <div className="bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                      {taal === 'en'
                        ? 'Opening Lead & Card Combination Table'
                        : taal === 'fr'
                          ? 'Tableau des entames et combinaisons de cartes'
                          : 'Uitkomst- & Kaartcombinatietabel'}
                    </div>
                    <table className="w-full text-[10px] border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                          <th className="px-2 py-1 font-semibold">
                            {taal === 'en'
                              ? 'Combination'
                              : taal === 'fr'
                                ? 'Combinaison'
                                : 'Combinatie'}
                          </th>
                          <th className="px-2 py-1 font-semibold">
                            {taal === 'en' ? 'vs NT' : taal === 'fr' ? 'vs SA' : 'Tegen SA'}
                          </th>
                          <th className="px-2 py-1 font-semibold">
                            {taal === 'en'
                              ? 'vs Trump'
                              : taal === 'fr'
                                ? 'vs Atout'
                                : 'Tegen Troef'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pdf.uitkomsten.combinatieRegels.map((regel) => (
                          <tr key={regel.patroon} className="align-top">
                            <td className="px-2 py-1 font-mono font-bold text-slate-900 whitespace-nowrap">
                              {regel.patroon}
                            </td>
                            <td className="px-2 py-1 text-slate-700">
                              {regel.saUitkomst[taal] ?? regel.saUitkomst.nl}
                            </td>
                            <td className="px-2 py-1 text-slate-700">
                              {regel.troefUitkomst[taal] ?? regel.troefUitkomst.nl}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {pdf.uitkomenEnSignaleren.opmerkingen && (
                    <div className="pt-1 border-t border-slate-100 text-[10px] text-slate-600">
                      {pdf.uitkomenEnSignaleren.opmerkingen}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {hoofdstuk.families.map((fam) => (
                    <div key={fam.id} className={fam.actief ? '' : 'opacity-50'}>
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>{renderTekstMetKleurSymbolen(fam.naam)}</span>
                        <span className="text-[10px] font-medium text-slate-500">
                          {fam.actief ? t('algemeen.ja') : t('algemeen.nee')}
                        </span>
                      </div>
                      {fam.actief && fam.optiesTekst && fam.optiesTekst.length > 0 && (
                        <div className="text-[10px] text-emerald-800 font-medium pl-2">
                          {fam.optiesTekst.join(' · ')}
                        </div>
                      )}
                      {fam.actief && fam.regels.length > 0 && (
                        <ul className="mt-1 space-y-0.5 pl-2 border-l border-slate-200">
                          {fam.regels.slice(0, 12).map((regel) => (
                            <li
                              key={regel.id}
                              className="flex items-baseline justify-between gap-2 text-[11px] text-slate-700"
                            >
                              <span className="truncate">
                                <span className="font-mono font-bold mr-1.5">
                                  {renderTekstMetKleurSymbolen(regel.bodLabel)}
                                </span>
                                {regel.alert && (
                                  <span className="text-[10px] font-bold text-amber-700 mr-1">
                                    [A]
                                  </span>
                                )}
                                <span>{renderTekstMetKleurSymbolen(regel.naam)}</span>
                              </span>
                              {(regel.hcpTekst || regel.kleurLengteTekst) && (
                                <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                                  {[regel.hcpTekst, regel.kleurLengteTekst]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {pdf.attributie && (
        <footer
          data-testid="systeemkaart-pdf-attributie"
          className="border-t border-slate-300 pt-3 mt-4 space-y-1 text-[10px] text-slate-600 break-inside-avoid"
        >
          <div className="font-bold uppercase tracking-wider text-slate-700">
            {t('systeemkaart.pdfAttributieKop')}
          </div>
          {pdf.attributie.nl && (
            <div>
              <strong className="text-slate-800">NL:</strong> {pdf.attributie.nl}
            </div>
          )}
          {pdf.attributie.en && (
            <div>
              <strong className="text-slate-800">EN:</strong> {pdf.attributie.en}
            </div>
          )}
          {pdf.attributie.fr && (
            <div>
              <strong className="text-slate-800">FR:</strong> {pdf.attributie.fr}
            </div>
          )}
        </footer>
      )}
    </section>
  );
}
