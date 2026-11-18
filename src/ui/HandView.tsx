import type { ReactElement } from 'react';
import { Kleur, Rang, type Hand, type Kaart } from '../types/cards';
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
  getStoredPreferences,
  type KaartSetOptie,
  type TaalOptie,
} from '../utils/playerPreferences';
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
}: HandViewProps): ReactElement {
  const storedPrefs = getStoredPreferences();
  const activeKaartSet: KaartSetOptie =
    kaartSet ?? storedPrefs.kaartSet ?? 'set1-2color';
  const activeTaal: TaalOptie = storedPrefs.taal ?? 'nl';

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

  return (
    <div
      className={`rounded-xl border p-3.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs transition-colors min-h-[296px] flex flex-col justify-between ${
        actief
          ? 'border-emerald-600 dark:border-emerald-500 shadow-md ring-1 ring-emerald-500/20'
          : 'border-slate-200 dark:border-slate-700 shadow-xs'
      }`}
    >
      <div>
        {/* Header met windrichting, rol en HCP */}
        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm tracking-tight">
              {windrichting}
            </span>
            {rolLabel && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${
                  rolLabel === 'Leider'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-sky-100 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800'
                }`}
              >
                {rolLabel}
              </span>
            )}
            <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
              ({hand.length} kaarten)
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
            <span>
              <strong className="text-slate-900 dark:text-slate-100">{beoordeling.hcp}</strong> HCP
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span>{beoordeling.vorm}</span>
          </div>
        </div>

        {/* Kaartenweergave in 4 regels met echte SVG kaartafbeeldingen */}
        <div className="space-y-1.5 text-sm">
          {KLEUR_VOLGORDE.map((kleur) => {
            const kaarten = kaartenPerKleur[kleur];
            const suitColorClass = getSuitColorClass(kleur, activeKaartSet);
            const symbool = KLEUR_SYMBOLEN[kleur];

            return (
              <div
                key={kleur}
                className="flex items-center gap-2 py-0.5 px-1 rounded min-h-[54px]"
              >
                <span
                  className={`w-4 shrink-0 text-center font-bold text-base leading-none select-none ${suitColorClass}`}
                  title={KLEUR_NAMEN[kleur]}
                  aria-label={KLEUR_NAMEN[kleur]}
                >
                  {symbool}
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {kaarten.length === 0 ? (
                    <span className="text-slate-400 font-mono text-xs">-</span>
                  ) : (
                    kaarten.map((k) => {
                      const normRang = normalizeRang(k.rang);
                      const rangInfo = RANG_NEDERLANDS[normRang];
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

                      const isNietLegaal = Boolean(
                        actief && ddsEval && !ddsEval.isLegaal
                      );

                      const knopTitel = ddsEval
                        ? `${rangInfo.naam} van ${KLEUR_NAMEN[k.kleur]} — ${ddsEval.tooltip}`
                        : `${rangInfo.naam} van ${KLEUR_NAMEN[k.kleur]}`;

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
                          className={`relative w-8 h-12 shrink-0 rounded-md border bg-white overflow-hidden select-none transition-transform ${
                            isSelected
                              ? 'border-amber-500 ring-2 ring-amber-400 -translate-y-0.5 shadow-md z-10'
                              : isHovered
                                ? 'border-emerald-500 ring-2 ring-emerald-400 -translate-y-0.5 shadow-sm z-10'
                                : 'border-slate-300 shadow-2xs'
                          } ${
                            isNietLegaal ? 'opacity-45' : ''
                          } ${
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
                            <span>{rangInfo.letter}</span>
                            <span>{symbool}</span>
                          </span>

                          <img
                            src={assetPath}
                            alt={`${rangInfo.naam} van ${KLEUR_NAMEN[k.kleur]}`}
                            className="w-full h-full object-cover pointer-events-none block relative z-10"
                          />

                          {toonDdsMarkering && ddsEval && ddsEval.isLegaal && (
                            <span
                              data-testid="dds-kaart-badge"
                              className={`absolute top-0.5 right-0.5 z-20 px-1 py-[1px] rounded text-[9px] font-mono font-extrabold leading-none shadow-sm border border-white/80 pointer-events-none tabular-nums ${badgeColorClass}`}
                              title={ddsEval.tooltip}
                            >
                              {ddsEval.badgeTekst}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Evaluatiemetrieken onderaan */}
      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 gap-2">
        <span className="truncate">
          {beoordeling.evenwichtig
            ? 'Evenwichtige verdeling'
            : 'Onregelmatige verdeling'}
        </span>
        <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
          Lengte: +{beoordeling.lengtepunten} · ZAR: {beoordeling.zarPunten}
        </span>
      </div>
    </div>
  );
}
