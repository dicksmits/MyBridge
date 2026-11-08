import type { ReactElement } from 'react';
import { Kleur, type Hand, type Kaart } from '../types/cards';
import { evaluerenHand } from '../engine/evaluator';
import type { DdsKaartEvaluatie } from '../engine/ddsCardEvaluation';
import {
  KLEUR_SYMBOLEN,
  KLEUR_NAMEN,
  KLEUR_VOLGORDE,
  RANG_NEDERLANDS,
  RANG_VOLGORDE,
  isRodeKleur,
} from './bridgeConstants';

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
}: HandViewProps): ReactElement {
  // Pure engine evaluatie aanroepen
  const beoordeling = evaluerenHand(hand);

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
      (a, b) => RANG_VOLGORDE[b.rang] - RANG_VOLGORDE[a.rang]
    );
  }

  return (
    <div
      className={`rounded-xl border p-4 bg-white/95 backdrop-blur-xs transition-all ${
        actief
          ? 'border-emerald-600 shadow-md ring-1 ring-emerald-500/20'
          : 'border-slate-200 shadow-xs'
      }`}
    >
      {/* Header met windrichting en HCP */}
      <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900 text-sm tracking-tight">
            {windrichting}
          </span>
          <span className="text-xs text-slate-400">({hand.length} kaarten)</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600 font-mono">
          <span>
            <strong className="text-slate-900">{beoordeling.hcp}</strong> HCP
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>{beoordeling.vorm}</span>
        </div>
      </div>

      {/* Kaartenweergave in 4 regels conform klassieke bridge-layout */}
      <div className="space-y-1.5 font-mono text-sm">
        {KLEUR_VOLGORDE.map((kleur) => {
          const kaarten = kaartenPerKleur[kleur];
          const isRood = isRodeKleur(kleur);
          const symbool = KLEUR_SYMBOLEN[kleur];

          return (
            <div
              key={kleur}
              className="flex items-center gap-2 py-0.5 px-1.5 rounded hover:bg-slate-50 transition-colors"
            >
              <span
                className={`w-4 text-center font-bold text-base leading-none select-none ${
                  isRood ? 'text-red-600' : 'text-slate-900'
                }`}
                title={KLEUR_NAMEN[kleur]}
                aria-label={KLEUR_NAMEN[kleur]}
              >
                {symbool}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {kaarten.length === 0 ? (
                  <span className="text-slate-400 italic text-xs">— (renonce)</span>
                ) : (
                  kaarten.map((k) => {
                    const rangInfo = RANG_NEDERLANDS[k.rang];
                    const isSelected =
                      geselecteerdeKaart?.kleur === k.kleur &&
                      geselecteerdeKaart?.rang === k.rang;
                    const isHovered =
                      hoveredKaart?.kleur === k.kleur &&
                      hoveredKaart?.rang === k.rang;

                    const evalSleutel = `${k.kleur}-${k.rang}`;
                    const ddsEval = kaartEvaluaties?.[evalSleutel];

                    const knopTitel = ddsEval
                      ? `${rangInfo.naam} van ${KLEUR_NAMEN[k.kleur]} — ${ddsEval.tooltip}`
                      : `${rangInfo.naam} van ${KLEUR_NAMEN[k.kleur]}`;

                    return (
                      <button
                        key={`${k.kleur}-${k.rang}`}
                        type="button"
                        onClick={() => onKaartKlik?.(k)}
                        onMouseEnter={() => onKaartHover?.(k)}
                        onMouseLeave={() => onKaartHover?.(null)}
                        disabled={!onKaartKlik && !onKaartHover}
                        data-testid={`kaart-knop-${k.kleur}-${k.rang}`}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold tracking-tight transition-all ${
                          isRood ? 'text-red-700 bg-red-50/60' : 'text-slate-800 bg-slate-100'
                        } ${
                          isSelected
                            ? 'ring-2 ring-amber-500 bg-amber-100 -translate-y-0.5'
                            : isHovered
                            ? 'ring-1 ring-emerald-500 bg-emerald-50 -translate-y-0.5 shadow-2xs'
                            : ''
                        } ${
                          onKaartKlik || onKaartHover
                            ? 'cursor-pointer hover:bg-amber-50'
                            : 'cursor-default'
                        }`}
                        title={knopTitel}
                      >
                        <span>{rangInfo.letter}</span>
                        {toonDdsMarkering && ddsEval && ddsEval.isLegaal && (
                          <span
                            data-testid="dds-kaart-badge"
                            className={`text-[9px] font-mono font-bold leading-none px-1 py-0.5 rounded transition-all ${
                              ddsEval.isOptimaal
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : ddsEval.isUitschot
                                ? 'bg-amber-600 text-white'
                                : 'bg-slate-300 text-slate-700'
                            }`}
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

      {/* Evaluatiemetrieken onderaan */}
      <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
        <span>
          {beoordeling.evenwichtig ? 'Evenwichtige verdeling' : 'Onregelmatige verdeling'}
        </span>
        <span className="font-mono">
          Lengte: +{beoordeling.lengtepunten} · ZAR: {beoordeling.zarPunten}
        </span>
      </div>
    </div>
  );
}
