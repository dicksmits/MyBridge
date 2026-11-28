import { useEffect, useState, type ReactElement } from 'react';
import { Kleur, KLEUR_VERTALINGEN, Rang, type Hand, type Kaart } from '../types/cards';
import { evaluerenHand } from '../engine/evaluator';
import type { DdsKaartEvaluatie } from '../engine/ddsCardEvaluation';
import {
  KLEUR_SYMBOLEN,
  KLEUR_NAMEN,
  KLEUR_VOLGORDE,
  RANG_NEDERLANDS,
  RANG_VOLGORDE,
} from './bridgeConstants';
import {
  type KaartSetOptie,
  getWeergaveSpelerNaam,
} from '../utils/playerPreferences';
import { userPreferencesStore } from '../stores/userPreferencesStore';
import { useTranslation } from '../i18n';
import { formatHonneur, formatWindrichting } from '../i18n/bridgeFormat';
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
  onKaartHover?: (kaart: Kaart | null) => void;
  hoveredKaart?: Kaart | null;
  kaartSet?: KaartSetOptie;
  rolLabel?: 'Leider' | 'Dummy' | null;
  opEenRij?: boolean;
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
  onKaartHover,
  hoveredKaart = null,
  kaartSet,
  rolLabel = null,
  opEenRij = false,
}: HandViewProps): ReactElement {
  const { t, taal } = useTranslation();
  const [storedPrefs, setStoredPrefs] = useState(() =>
    userPreferencesStore.haalVoorkeurenOp()
  );

  useEffect(() => {
    setStoredPrefs(userPreferencesStore.haalVoorkeurenOp());
    return userPreferencesStore.abonneer(() => {
      setStoredPrefs(userPreferencesStore.haalVoorkeurenOp());
    });
  }, []);

  const activeKaartSet: KaartSetOptie =
    kaartSet ?? storedPrefs.kaartSet ?? 'set1-2color';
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

  const renderKaartKnop = (k: Kaart, isOverlappedRight = false) => {
    const normRang = normalizeRang(k.rang);
    const rangInfo = RANG_NEDERLANDS[normRang];
    const gelokaliseerdeRangLetter = formatHonneur(normRang, activeTaal);
    const kleurNaam =
      KLEUR_VERTALINGEN[activeTaal]?.[k.kleur]?.naam ?? KLEUR_NAMEN[k.kleur];
    const rangNaam =
      activeTaal === 'nl' ? rangInfo.naam : gelokaliseerdeRangLetter;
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

    const knopTitel = ddsEval ? `${kaartNaam} — ${ddsEval.tooltip}` : kaartNaam;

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

    return (
      <button
        key={`${k.kleur}-${k.rang}`}
        type="button"
        onClick={() => onKaartKlik?.(k)}
        onMouseEnter={() => onKaartHover?.(k)}
        onMouseLeave={() => onKaartHover?.(null)}
        disabled={!onKaartKlik && !onKaartHover}
        data-testid={`kaart-knop-${k.kleur}-${k.rang}`}
        className={`relative w-9 h-[52px] sm:w-11 sm:h-16 md:w-12 md:h-[68px] shrink-0 rounded-md border bg-white overflow-hidden select-none transition-transform hover:z-30 ${
          isSelected
            ? 'border-amber-500 ring-2 ring-amber-400 -translate-y-0.5 shadow-md z-20'
            : isHovered
              ? 'border-emerald-500 ring-2 ring-emerald-400 -translate-y-0.5 shadow-sm z-20'
              : 'border-slate-300 shadow-2xs'
        } ${isNietLegaal ? 'opacity-45' : ''} ${
          onKaartKlik || onKaartHover
            ? 'cursor-pointer hover:-translate-y-0.5 hover:border-emerald-500'
            : 'cursor-default'
        }`}
        title={knopTitel}
      >
        {/* Fallback-tekst achter de SVG */}
        <span
          className={`absolute top-0.5 left-1 z-0 flex flex-col items-center leading-none font-bold text-[10px] ${suitColorClass}`}
        >
          <span>{gelokaliseerdeRangLetter}</span>
          <span>{symbool}</span>
        </span>

        <img
          src={assetPath}
          alt={kaartNaam}
          className="w-full h-full object-cover pointer-events-none block relative z-10"
        />

        {toonDdsMarkering && ddsEval && ddsEval.isLegaal && (
          <span
            data-testid="dds-kaart-badge"
            className={`absolute ${
              isOverlappedRight ? 'bottom-0.5 left-0.5' : 'top-0.5 right-0.5'
            } z-20 px-1 py-[1px] rounded text-[9px] font-mono font-extrabold leading-none shadow-sm border border-white/80 pointer-events-none tabular-nums ${badgeColorClass}`}
            title={ddsEval.tooltip}
          >
            {ddsEval.badgeTekst}
          </span>
        )}
      </button>
    );
  };

  const bepaalKleurRijOverlapClass = (aantal: number): string => {
    if (aantal <= 3) return 'gap-0.5 sm:gap-1';
    if (aantal === 4) return '-space-x-2.5 sm:space-x-0 sm:gap-1';
    if (aantal === 5) return '-space-x-4 sm:-space-x-3.5 md:-space-x-3';
    if (aantal === 6) return '-space-x-5 sm:-space-x-4.5 md:-space-x-4';
    if (aantal === 7) return '-space-x-5.5 sm:-space-x-5 md:-space-x-4.5';
    return '-space-x-6.5 sm:-space-x-6 md:-space-x-5';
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
      className={`rounded-xl border p-2 sm:p-3.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs transition-colors min-w-0 ${
        opEenRij ? '' : 'min-h-[220px] sm:min-h-[296px]'
      } flex flex-col justify-between ${
        actief
          ? 'border-emerald-600 dark:border-emerald-500 shadow-md ring-1 ring-emerald-500/20'
          : 'border-slate-200 dark:border-slate-700 shadow-xs'
      }`}
    >
      <div>
        {/* Compacte header met windrichting, rol en HCP */}
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs sm:text-sm tracking-tight">
              {windrichting === 'Zuid'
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
            <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {t('handWerkplaats.handView.kaartenCount', { count: hand.length })}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
            <span>
              <strong className="text-slate-900 dark:text-slate-100">{beoordeling.hcp}</strong> HCP
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span>{beoordeling.vorm}</span>
          </div>
        </div>

        {opEenRij ? (
          /* Kaarten op 1 rij naast elkaar (op smartphone compact gewaaierd, vanaf sm ruim naast elkaar) */
          <div
            data-testid={`handview-een-rij-${windrichting.toLowerCase()}`}
            className="flex items-center justify-center flex-nowrap -space-x-3.5 sm:space-x-0 sm:gap-1 md:gap-1.5 sm:flex-wrap py-0.5 min-h-[54px] sm:min-h-[68px] overflow-hidden"
          >
            {alleKaartenGesorteerd.length === 0 ? (
              <span className="text-slate-400 font-mono text-xs">-</span>
            ) : (
              alleKaartenGesorteerd.map((k, idx) =>
                renderKaartKnop(k, idx < alleKaartenGesorteerd.length - 1)
              )
            )}
          </div>
        ) : (
          /* Kaartenweergave in 4 rijen met vaste rijhoogte en waaier-overlap bij >4 kaarten zodat een kleur nooit naar een 2e regel omslaat */
          <div
            data-testid={`handview-vier-rijen-${windrichting.toLowerCase()}`}
            className="space-y-1.5 text-sm"
          >
            {KLEUR_VOLGORDE.map((kleur) => {
              const kaarten = kaartenPerKleur[kleur];
              const suitColorClass = getSuitColorClass(kleur, activeKaartSet);
              const symbool = KLEUR_SYMBOLEN[kleur];
              const kleurNaam =
                KLEUR_VERTALINGEN[activeTaal]?.[kleur]?.naam ??
                KLEUR_NAMEN[kleur];
              const isWaaier = kaarten.length > 4;
              const overlapClass = bepaalKleurRijOverlapClass(kaarten.length);

              return (
                <div
                  key={kleur}
                  className="flex items-center gap-1 sm:gap-1.5 py-0.5 px-0.5 sm:px-1 rounded min-h-[52px] sm:min-h-[64px] overflow-hidden"
                >
                  <span
                    className={`w-4 shrink-0 text-center font-bold text-sm leading-none select-none ${suitColorClass}`}
                    title={kleurNaam}
                    aria-label={kleurNaam}
                  >
                    {symbool}
                  </span>
                  <div
                    data-testid={`kleur-rij-${kleur}`}
                    data-waaier={isWaaier ? 'true' : undefined}
                    className={`flex items-center flex-nowrap ${overlapClass}`}
                  >
                    {kaarten.length === 0 ? (
                      <span className="text-slate-400 font-mono text-xs">-</span>
                    ) : (
                      kaarten.map((k, idx) =>
                        renderKaartKnop(k, isWaaier && idx < kaarten.length - 1)
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Evaluatiemetrieken onderaan */}
      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 gap-2">
        <span className="truncate">
          {beoordeling.evenwichtig
            ? t('handWerkplaats.handView.evenwichtig')
            : t('handWerkplaats.handView.onregelmatig')}
        </span>
        <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
          {t('handWerkplaats.handView.lengteZar', {
            lengte: beoordeling.lengtepunten,
            zar: beoordeling.zarPunten,
          })}
        </span>
      </div>
    </div>
  );
}
