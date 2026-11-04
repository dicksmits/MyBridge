import { useState, useEffect, useMemo, type ReactElement } from 'react';
import { Kleur, type Card, type Deal } from '../../types/cards';
import type { Kaart as PlayKaart, Kleur as PlayKleur, Rang as PlayRang } from '../../types/play';
import { magKaartSpelen, determineSlagWinnaar } from '../../engine/play';
import { berekenDDS } from '../../engine/double-dummy';
import type { DdsResultaat, Denominatie } from '../../types/double-dummy';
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
  deal?: Deal;
  initialDdsOpen?: boolean;
  initialDdsResultaat?: DdsResultaat | null;
  dummy?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  leider?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  isDummyOpen?: boolean;
  isMensAanDeBeurt?: boolean;
  legaleKaarten?: readonly Card[];
}

const PARTNER_NL_MAP: Record<
  'Noord' | 'Oost' | 'Zuid' | 'West',
  'Noord' | 'Oost' | 'Zuid' | 'West'
> = {
  Noord: 'Zuid',
  Zuid: 'Noord',
  Oost: 'West',
  West: 'Oost',
};

function renderRolBadge(
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West',
  effLeider?: 'Noord' | 'Oost' | 'Zuid' | 'West',
  effDummy?: 'Noord' | 'Oost' | 'Zuid' | 'West',
  isDummyGeopend: boolean = false
): ReactElement | null {
  if (speler === effLeider) {
    return (
      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-amber-400 text-slate-950 font-bold uppercase tracking-wider shadow-xs">
        Leider
      </span>
    );
  }
  if (speler === effDummy) {
    return (
      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-sky-400 text-slate-950 font-bold uppercase tracking-wider shadow-xs">
        {isDummyGeopend ? 'Dummy (Open tafel)' : 'Dummy'}
      </span>
    );
  }
  return null;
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
  deal,
  initialDdsOpen = true,
  initialDdsResultaat = null,
  dummy,
  leider,
  isDummyOpen,
  isMensAanDeBeurt,
  legaleKaarten,
}: PlayTableProps): ReactElement {
  // Asynchrone DDS state (Fase 3 & 4)
  const [isBezigMetBerekenen, setIsBezigMetBerekenen] = useState<boolean>(false);
  const [ddsResultaat, setDdsResultaat] = useState<DdsResultaat | null>(initialDdsResultaat);
  const [isDdsOpen, setIsDdsOpen] = useState<boolean>(initialDdsOpen);

  // Synchroniseer met effectieve deal en voer asynchrone berekening uit via pure engine wrapper
  useEffect(() => {
    let targetDeal: Deal | null = deal ?? null;
    if (!targetDeal && alleHanden) {
      if (
        alleHanden.Noord?.length === 13 &&
        alleHanden.Oost?.length === 13 &&
        alleHanden.Zuid?.length === 13 &&
        alleHanden.West?.length === 13
      ) {
        targetDeal = {
          north: [...alleHanden.Noord],
          east: [...alleHanden.Oost],
          south: [...alleHanden.Zuid],
          west: [...alleHanden.West],
        };
      }
    }

    if (!targetDeal) {
      return;
    }

    let isActief = true;
    setIsBezigMetBerekenen(true);

    const troefDenominatie: Denominatie = troef ?? 'sans_atout';

    berekenDDS(targetDeal, troefDenominatie)
      .then((res) => {
        if (isActief) {
          setDdsResultaat(res);
          setIsBezigMetBerekenen(false);
        }
      })
      .catch((err) => {
        if (isActief) {
          console.warn('Double Dummy Solver analyse mislukt:', err);
          setIsBezigMetBerekenen(false);
        }
      });

    return () => {
      isActief = false;
    };
  }, [deal, alleHanden, troef, huidigeSlag.length]);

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

  // Deduceer leider en dummy als ze niet expliciet zijn meegegeven
  const gedetecteerdeLeider = useMemo(() => {
    if (leider) return leider;
    const match = contract.match(/door\s+(Noord|Oost|Zuid|West)/i);
    if (match) {
      return match[1] as 'Noord' | 'Oost' | 'Zuid' | 'West';
    }
    return undefined;
  }, [leider, contract]);

  const effectieveLeider = gedetecteerdeLeider;
  const effectieveDummy = dummy ?? (gedetecteerdeLeider ? PARTNER_NL_MAP[gedetecteerdeLeider] : undefined);
  const dummyIsGeopend =
    isDummyOpen !== undefined
      ? isDummyOpen
      : (huidigeSlag.length > 0 || (slagenStand.nz + slagenStand.ow > 0));

  // Controleer per kaart of het spelen legaal is via de pure speel-engine
  const isKaartLegaal = (kaart: Card): boolean => {
    if (huidigeSlag.length >= 4) {
      return false; // Slag is al compleet
    }
    if (legaleKaarten && Array.isArray(legaleKaarten)) {
      return legaleKaarten.some(
        (lk) => lk.kleur === kaart.kleur && lk.rang === kaart.rang
      );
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
        <div className="flex flex-wrap items-center gap-3">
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
          {effectieveLeider && (
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-300">|</span>
              <span className="text-amber-700 font-semibold">Leider: {effectieveLeider}</span>
              {effectieveDummy && (
                <span className="text-sky-700 font-semibold">
                  · Dummy: {effectieveDummy} {dummyIsGeopend ? '(Open tafel)' : ''}
                </span>
              )}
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

      {/* Double Dummy Solver (DDS) Analyse Paneel (Fase 3 & 4) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden transition-all">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 border-b border-slate-200/80">
          <div className="flex items-center gap-2">
            <span className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <span className="text-emerald-700 font-serif">♦</span> Double Dummy Analyse (DDS)
            </span>
            {isBezigMetBerekenen && (
              <span
                data-testid="dds-loading"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 animate-pulse"
              >
                Analyseren...
              </span>
            )}
            {!isBezigMetBerekenen && ddsResultaat && (
              <span className="text-[11px] text-slate-500 font-mono hidden sm:inline">
                (NZ max: <strong className="text-emerald-700">{ddsResultaat.maxSlagenPartij.ns}</strong> · OW max: <strong className="text-amber-700">{ddsResultaat.maxSlagenPartij.ew}</strong>)
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsDdsOpen((prev) => !prev)}
            className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer shadow-2xs transition-colors"
            aria-expanded={isDdsOpen}
          >
            {isDdsOpen ? 'Inklappen' : 'Uitklappen'}
          </button>
        </div>

        {isDdsOpen && (
          <div data-testid="dds-panel" className="p-3.5 space-y-3 text-xs">
            {isBezigMetBerekenen && !ddsResultaat && (
              <div className="text-center py-3 text-slate-500 italic">
                Analyseren van de kaartverdelingen en speelopties...
              </div>
            )}

            {ddsResultaat && (
              <div className="space-y-3">
                {/* Samenvatting actieve troef */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="text-slate-700">
                    <span className="text-slate-500">Troefanalyse:</span>{' '}
                    <strong className="text-slate-900">
                      {ddsResultaat.troef === 'sans_atout'
                        ? 'Sans Atout (SA)'
                        : `${KLEUR_SYMBOLEN[ddsResultaat.troef as Kleur]} ${KLEUR_NAMEN[ddsResultaat.troef as Kleur]}`}
                    </strong>
                  </div>
                  <div className="flex items-center gap-3 font-mono">
                    <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded">
                      NZ max: <strong>{ddsResultaat.maxSlagenPartij.ns}</strong> slagen
                    </span>
                    <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded">
                      OW max: <strong>{ddsResultaat.maxSlagenPartij.ew}</strong> slagen
                    </span>
                  </div>
                </div>

                {/* DDS Matrix tabel over alle 5 denominaties en alle 4 spelers */}
                <div className="overflow-x-auto">
                  <table className="w-full text-center border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600 text-[11px]">
                        <th className="py-1 px-2 text-left font-semibold">Speler</th>
                        <th className="py-1 px-2 font-bold text-slate-900" title="Schoppen">♠</th>
                        <th className="py-1 px-2 font-bold text-red-600" title="Harten">♥</th>
                        <th className="py-1 px-2 font-bold text-red-600" title="Ruiten">♦</th>
                        <th className="py-1 px-2 font-bold text-slate-900" title="Klaveren">♣</th>
                        <th className="py-1 px-2 font-bold text-slate-700" title="Sans Atout">SA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono text-xs">
                      {(['north', 'south', 'east', 'west'] as const).map((sp) => {
                        const spelerNl = SPELER_EN_TO_NL[sp];
                        const matrix = ddsResultaat.volledigeMatrix.slagen[sp];
                        const isActief = spelerNl === aanDeBeurt;
                        return (
                          <tr
                            key={sp}
                            className={isActief ? 'bg-emerald-50/70 font-bold text-emerald-950' : 'hover:bg-slate-50'}
                          >
                            <td className="py-1 px-2 text-left font-sans text-slate-700">
                              {spelerNl} {isActief && <span className="text-[10px] text-emerald-600 font-semibold">(beurt)</span>}
                            </td>
                            <td className="py-1 px-2">{matrix[Kleur.Schoppen]}</td>
                            <td className="py-1 px-2">{matrix[Kleur.Harten]}</td>
                            <td className="py-1 px-2">{matrix[Kleur.Ruiten]}</td>
                            <td className="py-1 px-2">{matrix[Kleur.Klaveren]}</td>
                            <td className="py-1 px-2 font-semibold">{matrix['sans_atout']}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {!isBezigMetBerekenen && !ddsResultaat && (
              <div className="text-slate-400 italic py-2 text-center">
                Geen DDS analyse beschikbaar (dealgegevens nog niet geladen).
              </div>
            )}
          </div>
        )}
      </div>

      {/* Groene Speeltafel (Felt table arena) */}

      <div className="relative p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden min-h-[460px]">
        <div className="absolute inset-0 bg-radial from-emerald-950/60 to-slate-950/90 pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto flex flex-col justify-between items-center gap-6">
          {/* Noord Seat */}
          <div className="text-center space-y-1">
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              <div
                className={`inline-block px-3 py-0.5 rounded text-xs font-semibold uppercase tracking-wider ${
                  aanDeBeurt === 'Noord'
                    ? 'bg-emerald-500 text-slate-950 font-bold ring-2 ring-emerald-300 shadow-md'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                Noord
              </div>
              {renderRolBadge('Noord', effectieveLeider, effectieveDummy, dummyIsGeopend)}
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
              <div className="flex items-center md:justify-start justify-center gap-1.5 flex-wrap">
                <div
                  className={`inline-block px-3 py-0.5 rounded text-xs font-semibold uppercase tracking-wider ${
                    aanDeBeurt === 'West'
                      ? 'bg-emerald-500 text-slate-950 font-bold ring-2 ring-emerald-300 shadow-md'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  West
                </div>
                {renderRolBadge('West', effectieveLeider, effectieveDummy, dummyIsGeopend)}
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
              <div className="flex items-center md:justify-end justify-center gap-1.5 flex-wrap">
                {renderRolBadge('Oost', effectieveLeider, effectieveDummy, dummyIsGeopend)}
                <div
                  className={`inline-block px-3 py-0.5 rounded text-xs font-semibold uppercase tracking-wider ${
                    aanDeBeurt === 'Oost'
                      ? 'bg-emerald-500 text-slate-950 font-bold ring-2 ring-emerald-300 shadow-md'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Oost
                </div>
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
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              <div className="inline-block px-3 py-0.5 rounded text-xs font-semibold uppercase tracking-wider bg-emerald-500 text-slate-950 font-bold ring-2 ring-emerald-300 shadow-md">
                {aanDeBeurt} (Aan de beurt)
              </div>
              {renderRolBadge(aanDeBeurt, effectieveLeider, effectieveDummy, dummyIsGeopend)}
              {isMensAanDeBeurt !== undefined && (
                <span className="text-[11px] font-semibold text-emerald-300">
                  {isMensAanDeBeurt ? '— Jouw beurt' : '— Robot beurt'}
                </span>
              )}
            </div>

            {gefilterdeAlleHanden?.Zuid && aanDeBeurt !== 'Zuid' && gefilterdeAlleHanden.Zuid.length > 0 && (
              <div className="text-center space-y-1">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                    Zuid
                  </span>
                  {renderRolBadge('Zuid', effectieveLeider, effectieveDummy, dummyIsGeopend)}
                </div>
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
