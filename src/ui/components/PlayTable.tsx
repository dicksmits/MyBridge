import { useMemo, type ReactElement } from 'react';
import { Kleur, type Card } from '../../types/cards';
import type { Kaart as PlayKaart, Kleur as PlayKleur, Rang as PlayRang } from '../../types/play';
import { magKaartSpelen, determineSlagWinnaar } from '../../engine/play';
import { Card as CardComponent } from '../Card';
import {
  KLEUR_SYMBOLEN,
  KLEUR_NAMEN,
  sorteerKaarten,
  isRodeKleur,
} from '../bridgeConstants';

export interface PlayTableProps {
  huidigeSlag: readonly { speler: string; kaart: Card }[];
  handSpeler: readonly Card[];
  aanDeBeurt: 'Noord' | 'Oost' | 'Zuid' | 'West';
  onSpeelKaart: (kaart: Card) => void;
  troef?: Kleur | null;
  alleHanden?: {
    Noord: readonly Card[];
    Oost: readonly Card[];
    Zuid: readonly Card[];
    West: readonly Card[];
  };
  slagenStand?: {
    nz: number;
    ow: number;
  };
  contract?: string;
  onVolgendeSlag?: () => void;
}

const SPELER_NL_TO_EN: Record<string, 'north' | 'east' | 'south' | 'west'> = {
  Noord: 'north',
  Oost: 'east',
  Zuid: 'south',
  West: 'west',
  north: 'north',
  east: 'east',
  south: 'south',
  west: 'west',
};

const SPELER_EN_TO_NL: Record<'north' | 'east' | 'south' | 'west', 'Noord' | 'Oost' | 'Zuid' | 'West'> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

function naarPlayRang(rang: Card['rang']): PlayRang {
  if (rang === '10') {
    return 'T';
  }
  return rang as PlayRang;
}

export function PlayTable({
  huidigeSlag,
  handSpeler,
  aanDeBeurt,
  onSpeelKaart,
  troef = null,
  alleHanden,
  slagenStand = { nz: 0, ow: 0 },
  contract = 'Geen contract ingesteld',
  onVolgendeSlag,
}: PlayTableProps): ReactElement {
  // Bepaal de voorgespeelde kleur indien de slag reeds geopend is (Law 44A/B)
  const voorgespeeldeKleur = huidigeSlag.length > 0 ? huidigeSlag[0].kaart.kleur : null;

  // Unieke kaarten in de huidige slag (voorkom dubbele weergave)
  const uniekeHuidigeSlag = useMemo(() => {
    const geziene = new Set<string>();
    return huidigeSlag.filter((b) => {
      const key = `${b.kaart.kleur}-${b.kaart.rang}`;
      if (geziene.has(key)) {
        return false;
      }
      geziene.add(key);
      return true;
    });
  }, [huidigeSlag]);

  // Verzamel unieke sleutels van kaarten die in huidigeSlag liggen
  const gespeeldeSlagKeys = useMemo(() => {
    return new Set(uniekeHuidigeSlag.map((b) => `${b.kaart.kleur}-${b.kaart.rang}`));
  }, [uniekeHuidigeSlag]);

  // Filter reeds gespeelde kaarten en duplicaten uit de hand van de actieve speler
  const actieveHandSpeler = useMemo(() => {
    const unieke = new Set<string>();
    const res: Card[] = [];
    for (const k of handSpeler) {
      const key = `${k.kleur}-${k.rang}`;
      if (!gespeeldeSlagKeys.has(key) && !unieke.has(key)) {
        unieke.add(key);
        res.push(k);
      }
    }
    return res;
  }, [handSpeler, gespeeldeSlagKeys]);

  // Converteer gefilterde hand van de actieve speler naar play engine types voor Law 44C/D validatie
  const playHand = useMemo<PlayKaart[]>(() => {
    return actieveHandSpeler.map((k) => ({
      kleur: k.kleur as PlayKleur,
      rang: naarPlayRang(k.rang),
    }));
  }, [actieveHandSpeler]);

  const gesorteerdeHand = useMemo(() => sorteerKaarten(actieveHandSpeler), [actieveHandSpeler]);

  // Bereken gefilterde handen voor Noord, Oost, West (en Zuid)
  // Zodat kaarten in de actieve slag of kaarten in gesorteerdeHand nooit dubbel verschijnen (Uniekheidsinvariante)
  const gefilterdeAlleHanden = useMemo(() => {
    if (!alleHanden) {
      return null;
    }

    const bezetteKaarten = new Set<string>(gespeeldeSlagKeys);
    for (const k of gesorteerdeHand) {
      bezetteKaarten.add(`${k.kleur}-${k.rang}`);
    }

    const filterHand = (hand: readonly Card[] | undefined): Card[] => {
      if (!hand) {
        return [];
      }
      const res: Card[] = [];
      for (const k of hand) {
        const key = `${k.kleur}-${k.rang}`;
        if (!bezetteKaarten.has(key)) {
          bezetteKaarten.add(key);
          res.push(k);
        }
      }
      return res;
    };

    return {
      Noord: sorteerKaarten(filterHand(alleHanden.Noord)),
      Oost: sorteerKaarten(filterHand(alleHanden.Oost)),
      Zuid: sorteerKaarten(filterHand(alleHanden.Zuid)),
      West: sorteerKaarten(filterHand(alleHanden.West)),
    };
  }, [alleHanden, gespeeldeSlagKeys, gesorteerdeHand]);

  // Controleer per kaart of het spelen legaal is via de pure speel-engine
  const isKaartLegaal = (kaart: Card): boolean => {
    if (huidigeSlag.length >= 4) {
      return false; // Slag is al compleet
    }
    if (!voorgespeeldeKleur) {
      // Law 44A: Elke kaart mag worden voorgespeeld bij opening van de slag
      return true;
    }
    const playKaart: PlayKaart = {
      kleur: kaart.kleur as PlayKleur,
      rang: naarPlayRang(kaart.rang),
    };
    return magKaartSpelen(playHand, voorgespeeldeKleur as PlayKleur, playKaart);
  };

  // Slagresultaat berekenen indien alle 4 kaarten zijn gespeeld (Law 44E/F)
  const slagResultaat = useMemo(() => {
    if (huidigeSlag.length !== 4) {
      return null;
    }

    const slagObject: {
      north: PlayKaart | null;
      east: PlayKaart | null;
      south: PlayKaart | null;
      west: PlayKaart | null;
    } = {
      north: null,
      east: null,
      south: null,
      west: null,
    };

    for (const beurt of huidigeSlag) {
      const spelerEn = SPELER_NL_TO_EN[beurt.speler];
      if (spelerEn) {
        slagObject[spelerEn] = {
          kleur: beurt.kaart.kleur as PlayKleur,
          rang: naarPlayRang(beurt.kaart.rang),
        };
      }
    }

    const leadKleur = huidigeSlag[0].kaart.kleur as PlayKleur;
    const troefKleur = troef ? (troef as PlayKleur) : undefined;

    const uitslag = determineSlagWinnaar(slagObject, leadKleur, troefKleur);
    const winnaarNl = SPELER_EN_TO_NL[uitslag.winnaar];

    const toelichting =
      uitslag.reden === 'hoogste_troef'
        ? 'introeven (hoogste troef)'
        : 'hoogste voorgespeelde kleur';

    return {
      winnaar: winnaarNl,
      reden: toelichting,
      winnendeKaart: uitslag.winnendeKaart,
    };
  }, [huidigeSlag, troef]);

  const handleKaartKlik = (kaart: Card) => {
    if (!isKaartLegaal(kaart)) {
      return;
    }
    onSpeelKaart(kaart);
  };

  return (
    <div className="space-y-6">
      {/* HUD & Statusbalk: Contract, Slagenstand & Beurt */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Contract:</span>{' '}
            <span className="font-mono font-bold text-emerald-800">{contract}</span>
          </div>
          {troef && (
            <div className="flex items-center gap-1 text-xs">
              <span className="text-slate-500">Troef:</span>
              <span
                className={`font-bold text-sm ${
                  isRodeKleur(troef) ? 'text-red-600' : 'text-slate-900'
                }`}
                title={KLEUR_NAMEN[troef]}
              >
                {KLEUR_SYMBOLEN[troef]}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
            <span className="font-semibold text-slate-900">Slagenteller:</span>{' '}
            <span className="text-emerald-700 font-bold">NZ: {slagenStand.nz}</span> ·{' '}
            <span className="text-amber-700 font-bold">OW: {slagenStand.ow}</span>
          </div>

          <div className="bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1.5 rounded-lg font-sans font-medium">
            Aan de beurt: <strong>{aanDeBeurt}</strong>
          </div>
        </div>
      </div>

      {/* Groene Speeltafel (Felt table arena) */}
      <div className="relative p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden min-h-[460px]">
        <div className="absolute inset-0 bg-radial from-emerald-950/60 to-slate-950/90 pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto flex flex-col justify-between items-center gap-6">
          {/* Noord Seat */}
          <div className="text-center space-y-1">
            <div
              className={`inline-block px-3 py-0.5 rounded text-xs font-semibold uppercase tracking-wider ${
                aanDeBeurt === 'Noord'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              Noord
            </div>
            {gefilterdeAlleHanden?.Noord && (
              <div className="flex items-center justify-center gap-1 flex-wrap max-w-xs">
                {gefilterdeAlleHanden.Noord.map((k) => (
                  <CardComponent key={`${k.kleur}-${k.rang}`} kaart={k} size="sm" />
                ))}
              </div>
            )}
          </div>

          {/* Midden: West + Centrale Slag + Oost */}
          <div className="w-full grid grid-cols-1 md:grid-cols-3 items-center gap-4">
            {/* West Seat */}
            <div className="text-center md:text-left space-y-1">
              <div
                className={`inline-block px-3 py-0.5 rounded text-xs font-semibold uppercase tracking-wider ${
                  aanDeBeurt === 'West'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                West
              </div>
              {gefilterdeAlleHanden?.West && (
                <div className="flex items-center gap-1 flex-wrap max-w-xs">
                  {gefilterdeAlleHanden.West.map((k) => (
                    <CardComponent key={`${k.kleur}-${k.rang}`} kaart={k} size="sm" />
                  ))}
                </div>
              )}
            </div>

            {/* Centrale Slag (Trick Area) */}
            <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-slate-800/80 border border-slate-700/80 shadow-inner backdrop-blur-xs min-h-[170px]">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-2">
                Actieve Slag ({huidigeSlag.length}/4)
              </div>

              {huidigeSlag.length === 0 ? (
                <div className="text-slate-400 text-xs italic py-6 text-center">
                  Wachten op uitkomst door {aanDeBeurt}...
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 flex-wrap my-1">
                  {uniekeHuidigeSlag.map((beurt, idx) => (
                    <div
                      key={`${beurt.speler}-${idx}`}
                      className="flex flex-col items-center gap-1"
                    >
                      <span className="text-[10px] text-slate-300 font-medium">
                        {beurt.speler}
                      </span>
                      <CardComponent kaart={beurt.kaart} size="md" />
                    </div>
                  ))}
                </div>
              )}

              {/* Slagresultaat / Winnaarsnotificatie */}
              {slagResultaat && (
                <div className="mt-3 pt-2 border-t border-slate-700 w-full text-center space-y-2">
                  <div className="text-xs text-amber-300 font-semibold">
                    {slagResultaat.winnaar} wint de slag ({slagResultaat.reden})
                  </div>
                  {onVolgendeSlag && (
                    <button
                      type="button"
                      onClick={onVolgendeSlag}
                      className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs transition-colors"
                    >
                      Volgende Slag
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Oost Seat */}
            <div className="text-center md:text-right space-y-1">
              <div
                className={`inline-block px-3 py-0.5 rounded text-xs font-semibold uppercase tracking-wider ${
                  aanDeBeurt === 'Oost'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                Oost
              </div>
              {gefilterdeAlleHanden?.Oost && (
                <div className="flex items-center justify-end gap-1 flex-wrap max-w-xs">
                  {gefilterdeAlleHanden.Oost.map((k) => (
                    <CardComponent key={`${k.kleur}-${k.rang}`} kaart={k} size="sm" />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actieve Speler Hand & Zuid Weergave */}
          <div className="text-center space-y-2 w-full">
            <div className="inline-block px-3 py-0.5 rounded text-xs font-semibold uppercase tracking-wider bg-emerald-500 text-slate-950 font-bold">
              {aanDeBeurt} (Aan de beurt)
            </div>

            {gefilterdeAlleHanden?.Zuid && aanDeBeurt !== 'Zuid' && gefilterdeAlleHanden.Zuid.length > 0 && (
              <div className="text-center space-y-1">
                <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                  Zuid
                </span>
                <div className="flex items-center justify-center gap-1 flex-wrap max-w-xs mx-auto">
                  {gefilterdeAlleHanden.Zuid.map((k) => (
                    <CardComponent key={`${k.kleur}-${k.rang}`} kaart={k} size="sm" />
                  ))}
                </div>
              </div>
            )}

            {/* Speelbare hand van de huidige speler */}
            <div className="p-3 rounded-xl bg-slate-800/90 border border-slate-700/80 flex items-center justify-center gap-1.5 flex-wrap max-w-3xl mx-auto">
              {gesorteerdeHand.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-2">
                  Geen kaarten meer in hand
                </div>
              ) : (
                gesorteerdeHand.map((k) => {
                  const legaal = isKaartLegaal(k);
                  return (
                    <CardComponent
                      key={`${k.kleur}-${k.rang}`}
                      kaart={k}
                      size="md"
                      disabled={!legaal}
                      onClick={() => handleKaartKlik(k)}
                    />
                  );
                })
              )}
            </div>

            {voorgespeeldeKleur && (
              <div className="text-[11px] text-slate-400">
                Gevraagde kleur: <strong>{KLEUR_NAMEN[voorgespeeldeKleur]}</strong> (WBF Law 44C:
                kleur bekennen verplicht)
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
