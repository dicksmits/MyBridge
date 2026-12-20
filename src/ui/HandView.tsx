import { useEffect, useState, type ReactElement } from 'react';
import { Kleur, KLEUR_VERTALINGEN, Rang, type Hand, type Kaart } from '../types/cards';
import { evaluerenHand } from '../engine/evaluator';
import {
  formatDdsKaartTooltip,
  type DdsKaartEvaluatie,
} from '../engine/ddsCardEvaluation';
import {
  KLEUR_SYMBOLEN,
  KLEUR_NAMEN,
  KLEUR_VOLGORDE,
  RANG_VOLGORDE,
} from './bridgeConstants';
import {
  type KaartSetOptie,
  type KaartWeergaveModus,
  getWeergaveSpelerNaam,
} from '../utils/playerPreferences';
import { userPreferencesStore } from '../stores/userPreferencesStore';
import { useTranslation } from '../i18n';
import {
  formatHonneur,
  formatRangVolledig,
  formatWindrichting,
} from '../i18n/bridgeFormat';
import { getSuitColorClass } from '../utils/suitColors';
import { getCardAssetPath } from '../utils/cardAssets';

export interface HandViewProps {
  hand: Hand;
  windrichting: 'Noord' | 'Oost' | 'Zuid' | 'West';
  actief?: boolean;
  onKaartKlik?: (kaart: Kaart) => void;
  geselecteerdeKaart?: Kaart | null;
  kaartEvaluaties?: Record<string, DdsKaartEvaluatie>;
  toonDdsMarkering?: boolean;
  ddsAlleenBijInteractie?: boolean;
  onKaartHover?: (kaart: Kaart | null) => void;
  hoveredKaart?: Kaart | null;
  kaartSet?: KaartSetOptie;
  kaartWeergaveModus?: KaartWeergaveModus;
  rolLabel?: 'Leider' | 'Dummy' | null;
  opEenRij?: boolean;
  compact?: boolean;
  rustigeWeergave?: boolean;
}

export interface KleurKaartGroep {
  kleur: Kleur;
  kaarten: Kaart[];
}

/**
 * Groepeert een reeds gesorteerde (of ongesorteerde) hand in niet-lege groepen per kleur
 * met behoud van de volgorde waarin de kleuren in de hand voorkomen (of KLEUR_VOLGORDE).
 */
export function groepeerKaartenPerKleur(hand: readonly Kaart[]): KleurKaartGroep[] {
  const groepen: KleurKaartGroep[] = [];
  const map = new Map<Kleur, Kaart[]>();

  for (const kaart of hand) {
    let lijst = map.get(kaart.kleur);
    if (!lijst) {
      lijst = [];
      map.set(kaart.kleur, lijst);
      groepen.push({ kleur: kaart.kleur, kaarten: lijst });
    }
    lijst.push(kaart);
  }
  return groepen;
}

function normalizeRang(rang: Rang | string): Rang {
  return rang === 'T' ? Rang.Tien : (rang as Rang);
}

export function HandView({
  hand,
  windrichting,
  actief = false,
  onKaartKlik,
  geselecteerdeKaart = null,
  kaartEvaluaties,
  toonDdsMarkering = false,
  ddsAlleenBijInteractie = false,
  onKaartHover,
  hoveredKaart = null,
  kaartSet,
  kaartWeergaveModus,
  rolLabel = null,
  opEenRij = false,
  compact,
  rustigeWeergave = false,
}: HandViewProps): ReactElement {
  const isCompact = compact ?? !opEenRij;
  const { t, taal } = useTranslation();
  const [storedPrefs, setStoredPrefs] = useState(() =>
    userPreferencesStore.haalVoorkeurenOp()
  );
  const [mislukteAssets, setMislukteAssets] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setStoredPrefs(userPreferencesStore.haalVoorkeurenOp());
    return userPreferencesStore.abonneer(() => {
      setStoredPrefs(userPreferencesStore.haalVoorkeurenOp());
    });
  }, []);

  const activeKaartSet: KaartSetOptie =
    kaartSet ?? storedPrefs.kaartSet ?? 'set1-2color';
  const activeKaartWeergaveModus: KaartWeergaveModus =
    kaartWeergaveModus ?? storedPrefs.kaartWeergaveModus ?? 'gespreid';
  const isOverlappend = activeKaartWeergaveModus === 'overlappend';
  const activeTaal = taal;

  // Normaliseer PBN 'T' naar Rang.Tien vóór evaluatie (voorkomt NaN op HCP/ZAR)
  const genormaliseerdeHand = hand.map((k) => ({
    kleur: k.kleur,
    rang: normalizeRang(k.rang),
  }));

  // Pure engine evaluatie aanroepen
  const beoordeling = evaluerenHand(genormaliseerdeHand);

  // Groepeer kaarten per kleur
  const kaartenPerKleur: Record<Kleur, Kaart[]> = {
    [Kleur.Schoppen]: [],
    [Kleur.Harten]: [],
    [Kleur.Ruiten]: [],
    [Kleur.Klaveren]: [],
  };

  for (const kaart of hand) {
    kaartenPerKleur[kaart.kleur].push(kaart);
  }

  // Sorteer binnen elke kleur hoog naar laag
  for (const kleur of KLEUR_VOLGORDE) {
    kaartenPerKleur[kleur].sort(
      (a, b) =>
        RANG_VOLGORDE[normalizeRang(b.rang)] -
        RANG_VOLGORDE[normalizeRang(a.rang)]
    );
  }

  const alleKaartenGesorteerd: Kaart[] = KLEUR_VOLGORDE.flatMap(
    (kleur) => kaartenPerKleur[kleur]
  );
  const kleurGroepenOpRij = groepeerKaartenPerKleur(alleKaartenGesorteerd);

  const renderKaartKnop = (k: Kaart, isOverlappedRight = false) => {
    const normRang = normalizeRang(k.rang);
    const gelokaliseerdeRangLetter = formatHonneur(normRang, activeTaal);
    const kleurNaam =
      KLEUR_VERTALINGEN[activeTaal]?.[k.kleur]?.naam ?? KLEUR_NAMEN[k.kleur];
    const rangNaam = formatRangVolledig(normRang, activeTaal);
    const kaartNaam = t('handWerkplaats.handView.rangVanKleur', {
      rang: rangNaam,
      kleur: kleurNaam,
    });
    const suitColorClass = getSuitColorClass(k.kleur, activeKaartSet);
    const symbool = KLEUR_SYMBOLEN[k.kleur];
    const genormaliseerdeKaart: Kaart = {
      kleur: k.kleur,
      rang: normRang,
    };
    const assetPath = getCardAssetPath(
      genormaliseerdeKaart,
      activeKaartSet,
      activeTaal
    );

    const isSelected =
      geselecteerdeKaart?.kleur === k.kleur &&
      normalizeRang(geselecteerdeKaart.rang) === normRang;
    const isHovered =
      hoveredKaart?.kleur === k.kleur &&
      normalizeRang(hoveredKaart.rang) === normRang;

    const ddsEval =
      kaartEvaluaties?.[`${k.kleur}-${k.rang}`] ??
      kaartEvaluaties?.[`${k.kleur}-${normRang}`];

    const isNietLegaal = Boolean(actief && ddsEval && !ddsEval.isLegaal);

    const localizedDdsTooltip = ddsEval
      ? formatDdsKaartTooltip(ddsEval, activeTaal)
      : '';
    const knopTitel = ddsEval ? `${kaartNaam} — ${localizedDdsTooltip}` : kaartNaam;

    const badgeColorClass = !ddsEval
      ? ''
      : ddsEval.contractVerschil !== undefined &&
          ddsEval.contractVerschil !== null
        ? ddsEval.contractVerschil >= 0
          ? 'bg-emerald-600 text-white'
          : ddsEval.contractVerschil === -1
            ? 'bg-orange-600 text-white'
            : 'bg-rose-600 text-white'
        : ddsEval.isOptimaal
          ? 'bg-emerald-600 text-white'
          : ddsEval.isUitschot
            ? 'bg-orange-600 text-white'
            : 'bg-slate-600 text-white';

    const kaartMaatClass = isCompact
      ? isOverlappend
        ? 'w-[37px] h-[58px] sm:w-[44px] sm:h-[68px] lg:w-[37px] lg:h-[58px] 2xl:w-[44px] 2xl:h-[68px]'
        : 'w-[30px] h-[46px] sm:w-[34px] sm:h-[52px] lg:w-[37px] lg:h-[58px] 2xl:w-[44px] 2xl:h-[68px]'
      : isOverlappend
        ? 'w-[37px] h-[58px] sm:w-[55px] sm:h-[86px] md:w-[66px] md:h-[102px] lg:w-[44px] lg:h-[68px] 2xl:w-[58px] 2xl:h-[90px]'
        : 'w-[34px] h-[52px] sm:w-[41px] sm:h-16 md:w-[44px] md:h-[68px] 2xl:w-[51px] 2xl:h-20';
    const isAfbeeldingFout = Boolean(mislukteAssets[assetPath]);
    const isInteractief = Boolean(onKaartKlik || onKaartHover);
    const randClass = isAfbeeldingFout
      ? isSelected
        ? 'bg-white border border-amber-500 ring-2 ring-amber-400 -translate-y-0.5 z-20'
        : isHovered
          ? 'bg-white border border-amber-400 ring-2 ring-amber-400 -translate-y-0.5 z-20'
          : 'bg-white border border-slate-300 shadow-2xs'
      : isSelected
        ? 'bg-transparent border-0 p-0 ring-2 ring-amber-400 -translate-y-0.5 z-20'
        : isHovered
          ? 'bg-transparent border-0 p-0 ring-2 ring-amber-400 -translate-y-0.5 z-20'
          : 'bg-transparent border-0 p-0';

    return (
      <button
        key={`${k.kleur}-${k.rang}`}
        type="button"
        onClick={() => onKaartKlik?.(k)}
        onMouseEnter={() => onKaartHover?.(k)}
        onMouseLeave={() => onKaartHover?.(null)}
        disabled={!onKaartKlik && !onKaartHover}
        data-testid={`kaart-knop-${k.kleur}-${k.rang}`}
        className={`relative ${kaartMaatClass} shrink-0 rounded-md select-none transition-transform hover:z-30 opacity-100 ${
          isAfbeeldingFout ? 'overflow-hidden' : 'overflow-visible'
        } ${randClass} ${
          isNietLegaal ? 'brightness-[0.82] saturate-75' : ''
        } ${
          isInteractief
            ? 'cursor-pointer hover:-translate-y-0.5 hover:ring-2 hover:ring-amber-400'
            : 'cursor-default'
        }`}
        title={knopTitel}
      >
        {/* Fallback-tekst achter de SVG (verborgen tot onError) */}
        <span
          className={`absolute top-0.5 ${
            isCompact ? 'left-0.5 text-[9px]' : 'left-1 text-[10px]'
          } z-0 flex flex-col items-center leading-none font-bold ${suitColorClass} ${
            isAfbeeldingFout ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <span>{gelokaliseerdeRangLetter}</span>
          <span>{symbool}</span>
        </span>

        <img
          src={assetPath}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-fill bg-transparent pointer-events-none block relative z-10 rounded-[inherit]"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            setMislukteAssets((prev) => (prev[assetPath] ? prev : { ...prev, [assetPath]: true }));
          }}
        />

        {toonDdsMarkering &&
          ddsEval &&
          ddsEval.isLegaal &&
          (!ddsAlleenBijInteractie || isHovered || isSelected) && (
            <span
              data-testid="dds-kaart-badge"
              className={`absolute ${
                isOverlappedRight ? 'bottom-0.5 left-0.5' : 'top-0.5 right-0.5'
              } z-20 px-1 py-[1px] rounded text-[9px] font-mono font-extrabold leading-none shadow-sm border border-white/80 pointer-events-none tabular-nums ${badgeColorClass}`}
              title={localizedDdsTooltip}
            >
              {ddsEval.badgeTekst}
            </span>
          )}
      </button>
    );
  };

  const bepaalKleurRijOverlapClass = (aantal: number): string => {
    if (isOverlappend) {
      if (aantal <= 1) return 'gap-0';
      if (aantal <= 3) return '-space-x-4 sm:-space-x-5 lg:-space-x-4';
      if (aantal === 4) return '-space-x-5 sm:-space-x-6 lg:-space-x-4.5';
      if (aantal === 5) return '-space-x-5.5 sm:-space-x-7 lg:-space-x-5';
      if (aantal === 6) return '-space-x-6 sm:-space-x-7.5 lg:-space-x-6';
      return '-space-x-6.5 sm:-space-x-8 lg:-space-x-6.5';
    }
    if (aantal <= 3) return 'gap-1';
    if (aantal === 4) return '-space-x-2 sm:-space-x-2.5';
    if (aantal === 5) return '-space-x-3.5 sm:-space-x-4';
    if (aantal === 6) return '-space-x-4.5 sm:-space-x-5';
    if (aantal === 7) return '-space-x-5.5 sm:-space-x-6';
    return '-space-x-6 sm:-space-x-6.5';
  };

  const gelokaliseerdeWindrichting = formatWindrichting(
    windrichting,
    activeTaal,
    { volledig: true }
  );
  const gelokaliseerdeRolLabel =
    rolLabel === 'Leider'
      ? t('handWerkplaats.handView.leider')
      : rolLabel === 'Dummy'
        ? t('handWerkplaats.handView.dummy')
        : null;

  return (
    <div
      className={`rounded-xl border ${
        isCompact
          ? isOverlappend
            ? 'p-1.5 sm:p-2.5'
            : 'p-2 sm:p-2.5'
          : isOverlappend
            ? 'p-1.5 sm:p-3'
            : 'p-2 sm:p-3'
      } bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs transition-colors min-w-0 flex flex-col justify-between ${
        actief
          ? 'border-amber-500/80 dark:border-amber-400/70 shadow-md ring-1 ring-amber-400/50'
          : 'border-slate-200 dark:border-slate-700 shadow-xs ring-1 ring-transparent'
      }`}
    >
      <div>
        {/* Rustige, botsingsvrije header met windrichting, subtiele visuele beurt-indicator (goud statuspuntje), rol en HCP */}
        <div className="flex flex-wrap md:flex-nowrap items-center justify-between pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800 gap-x-2 gap-y-0.5 min-h-[26px]">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
            <span
              data-testid="hand-beurt-indicator"
              aria-hidden="true"
              className={`inline-block w-2 h-2 rounded-full bg-amber-400 shrink-0 transition-opacity ${
                actief ? 'opacity-100' : 'opacity-0'
              }`}
            />
            <span
              className={`text-xs sm:text-sm tracking-tight whitespace-nowrap ${
                actief
                  ? 'font-bold text-amber-700 dark:text-amber-300'
                  : 'font-semibold text-slate-900 dark:text-slate-100'
              }`}
            >
              {windrichting === 'Zuid' && !rustigeWeergave
                ? `${gelokaliseerdeWindrichting} (${getWeergaveSpelerNaam(storedPrefs, activeTaal)})`
                : gelokaliseerdeWindrichting}
            </span>
            {gelokaliseerdeRolLabel && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${
                  rolLabel === 'Leider'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-sky-100 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800'
                }`}
              >
                {gelokaliseerdeRolLabel}
              </span>
            )}
            {!rustigeWeergave && hand.length < 13 && (
              <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 whitespace-nowrap">
                ({t('speeltafel.aantalKaarten', { aantal: hand.length })})
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap shrink-0">
            <span>
              <strong className="text-slate-900 dark:text-slate-100">{beoordeling.hcp}</strong> HCP
            </span>
            {!rustigeWeergave && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span>{beoordeling.vorm}</span>
              </>
            )}
          </div>
        </div>

        {opEenRij ? (
          /* Kaarten op 1 rij gegroepeerd per kleur (♠, ♥, ♦, ♣): in overlappende modus benutten mobile & tablet portrait de vrijgekomen ruimte voor grotere kaarten (desktop lg: blijft gelijk) */
          <div
            data-testid={`handview-een-rij-${windrichting.toLowerCase()}`}
            data-kaart-weergave={activeKaartWeergaveModus}
            className={`flex items-center justify-center flex-nowrap ${
              isOverlappend
                ? 'gap-0.5 sm:gap-1.5 md:gap-2 lg:gap-1.5'
                : 'gap-1.5 sm:gap-2.5'
            } py-0.5 ${
              isCompact
                ? isOverlappend
                  ? 'h-[62px] sm:h-[72px] lg:h-[62px] 2xl:h-[72px]'
                  : 'h-[50px] sm:h-[56px] lg:h-[62px] 2xl:h-[72px]'
                : isOverlappend
                  ? 'h-[62px] sm:h-[90px] md:h-[106px] lg:h-[72px] 2xl:h-[96px]'
                  : 'h-[56px] sm:h-[68px] md:h-[72px] 2xl:h-[86px]'
            } max-w-2xl mx-auto 2xl:max-w-4xl overflow-hidden`}
          >
            {kleurGroepenOpRij.length === 0 ? (
              <span className="text-slate-400 font-mono text-xs">-</span>
            ) : (
              kleurGroepenOpRij.map((groep) => (
                <div
                  key={groep.kleur}
                  data-suit-group={groep.kleur}
                  className={`inline-flex items-center flex-nowrap ${
                    isOverlappend
                      ? '-space-x-6.5 sm:-space-x-8 md:-space-x-10 lg:-space-x-6'
                      : '-space-x-3 sm:-space-x-2 lg:-space-x-1.5'
                  }`}
                >
                  {groep.kaarten.map((k, idx) =>
                    renderKaartKnop(
                      k,
                      idx < groep.kaarten.length - 1
                    )
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
          /* Kaartenweergave in 4 rijen met vaste rijhoogte gelijk aan de kaarthoogte ook bij 0 kaarten (Zero Layout Shift) */
          <div
            data-testid={`handview-vier-rijen-${windrichting.toLowerCase()}`}
            data-kaart-weergave={activeKaartWeergaveModus}
            className="space-y-1 text-sm"
          >
            {KLEUR_VOLGORDE.map((kleur) => {
              const kaarten = kaartenPerKleur[kleur];
              const kleurNaam =
                KLEUR_VERTALINGEN[activeTaal]?.[kleur]?.naam ??
                KLEUR_NAMEN[kleur];
              const isWaaier = kaarten.length > 4;
              const overlapClass = bepaalKleurRijOverlapClass(kaarten.length);
              const kleurRijHoogteClass = isCompact
                ? isOverlappend
                  ? 'h-[58px] sm:h-[68px] lg:h-[58px] 2xl:h-[68px]'
                  : 'h-[46px] sm:h-[52px] lg:h-[58px] 2xl:h-[68px]'
                : isOverlappend
                  ? 'h-[58px] sm:h-[86px] md:h-[102px] lg:h-[68px] 2xl:h-[90px]'
                  : 'h-[52px] sm:h-16 md:h-[68px] 2xl:h-20';
              const buitenRijMinHoogteClass = isCompact
                ? isOverlappend
                  ? 'min-h-[58px] sm:min-h-[70px] lg:min-h-[62px] 2xl:min-h-[72px]'
                  : 'min-h-[46px] sm:min-h-[54px] lg:min-h-[62px] 2xl:min-h-[72px]'
                : isOverlappend
                  ? 'min-h-[62px] sm:min-h-[90px] md:min-h-[106px] lg:min-h-[72px] 2xl:min-h-[96px]'
                  : 'min-h-[56px] sm:min-h-[68px] md:min-h-[72px] 2xl:min-h-[86px]';

              return (
                <div
                  key={kleur}
                  data-suit-group={kleur}
                  title={kleurNaam}
                  aria-label={kleurNaam}
                  className={`flex items-center py-0.5 px-0.5 sm:px-1 ${buitenRijMinHoogteClass} overflow-hidden`}
                >
                  <div
                    data-testid={`kleur-rij-${kleur}`}
                    data-waaier={isWaaier ? 'true' : undefined}
                    className={`flex items-center flex-nowrap ${kleurRijHoogteClass} ${overlapClass}`}
                  >
                    {kaarten.length === 0 ? (
                      <span className="text-slate-400 font-mono text-xs">-</span>
                    ) : (
                      kaarten.map((k, idx) =>
                        renderKaartKnop(
                          k,
                          (isWaaier || isOverlappend) && idx < kaarten.length - 1
                        )
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Evaluatiemetrieken onderaan (alleen buiten rustige Analysetafel-weergave) */}
      {!rustigeWeergave && (
        <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 gap-x-2 gap-y-0.5">
          <span className="whitespace-nowrap">
            {isCompact
              ? beoordeling.evenwichtig
                ? t('handWerkplaats.handView.evenwichtigKort')
                : t('handWerkplaats.handView.onregelmatigKort')
              : beoordeling.evenwichtig
                ? t('handWerkplaats.handView.evenwichtig')
                : t('handWerkplaats.handView.onregelmatig')}
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
            {t(
              isCompact
                ? 'handWerkplaats.handView.lengteZarKort'
                : 'handWerkplaats.handView.lengteZar',
              {
                lengte: beoordeling.lengtepunten,
                zar: beoordeling.zarPunten,
              }
            )}
          </span>
        </div>
      )}
    </div>
  );
}
