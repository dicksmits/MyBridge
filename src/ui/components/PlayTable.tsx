import { useState, useEffect, useMemo, type ReactElement } from 'react';
import { Kleur, KLEUR_VERTALINGEN, type Card, type Deal } from '../../types/cards';
import type { Kaart as PlayKaart, Kleur as PlayKleur, Rang as PlayRang } from '../../types/play';
import { magKaartSpelen, determineSlagWinnaar } from '../../engine/play';
import { berekenDDS } from '../../engine/double-dummy';
import type { DdsResultaat, Denominatie } from '../../types/double-dummy';
import { Card as CardComponent } from '../Card';
import {
  KLEUR_SYMBOLEN,
  sorteerKaarten,
  bepaalDummyKleurVolgorde,
  sorteerDummyKaarten,
  isRodeKleur,
} from '../bridgeConstants';
import { getCardBackPath } from '../../utils/cardAssets';
import { getStoredPreferences, getWeergaveSpelerNaam, type KaartRugOptie } from '../../utils/playerPreferences';

import { Flag, RotateCcw, Search } from 'lucide-react';
import type { Vulnerability } from '../../types/dealer';
import { useTranslation } from '../../i18n';
import { formatWindrichting } from '../../i18n/bridgeFormat';
import { bepaalTafelPosities } from '../../engine/tournament/multiplexClubRotation';
import {
  berekenEnkeleRijKaartWaaier,
  berekenIdealeKaartBreedte,
} from '../responsiveLayout';
import { groepeerKaartenPerKleur } from '../HandView';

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
  toonDds?: boolean;
  dummy?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  leider?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  isDummyOpen?: boolean;
  isMensAanDeBeurt?: boolean;
  legaleKaarten?: readonly Card[];
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  spelerTypes?: Partial<Record<'Noord' | 'Oost' | 'Zuid' | 'West', 'mens' | 'robot'>>;
  trickDelayMs?: number;
  onTrickDelayChange?: (ms: number) => void;
  slagDelayModus?: 'automatisch' | 'handmatig';
  onSlagDelayModusChange?: (modus: 'automatisch' | 'handmatig') => void;
  onClaimClick?: () => void;
  onOpenBiedverloop?: () => void;
  onOpenAfspelInspector?: () => void;
  afspelTraceCount?: number;
  alleHandenOpen?: boolean;
  isLaatsteSlagVoltooid?: boolean;
  onBekijkResultaat?: () => void;
  hintedKaart?: Card | null;
  boardNumber?: number;
  vulnerability?: Vulnerability;
  onResetSpelNummer?: () => void;
  spelerLijnBadge?: string;
  vorigeSlag?: readonly { speler: string; kaart: Card }[];
  isMobielOfTablet?: boolean;
  containerBreedtePx?: number;
  containerHoogtePx?: number;
  initialSelectedKaart?: Card | null;
  kaartSpeelModus?: 'twee-tik' | 'een-tik';
  eindscoreOverlayContent?: ReactElement | null;
  renderedInsideGameTable?: boolean;
  taal?: 'nl' | 'en' | 'fr';
}

const BOT_SYSTEEMKAART_TEKSTEN = {
  nl: {
    knopLabel: 'Bot-systeemkaart: Standaard Hoog',
    knopKort: 'Bot-systeemkaart: Standaard Hoog',
    tooltipSamenvatting:
      'Bot-systeemkaart: Standaard Hoog (NBB) — Uitkomst: 4e van boven (met honneur), 2e van boven (slechte kleur zonder honneur), hoogste van dubbelton/serie, Heer van AH tegen troef (4e tegen SA). Bijspelen: Hoog = aan / laag = af op uitkomst partner; Hoog-laag = even op voorspelen leider. Eerste afgooi: Hoog = aan / laag = af.',
    regels: [
      'Uitkomst (Troef & SA): 4e van boven met honneur (H962 → 2), 2e van boven uit slechte kleur zonder honneur (9742 → 7, 853 → 5), hoogste van dubbelton (84 → 8) en serie (HV9 → H, 1097 → 10).',
      'Uit AHx(x): Heer tegen troef; 4e van boven tegen SA.',
      'Bijspelen: Hoog = aan / laag = af op uitkomst partner; Hoog-laag = even / laag-hoog = oneven op voorspelen leider.',
      'Eerste afgooi: Hoog = aan (aanmoedigend), laag = af.',
    ],
  },
  en: {
    knopLabel: 'Bot System Card: Standard High',
    knopKort: 'Bot System Card: Standard High',
    tooltipSamenvatting:
      'Bot System Card: Standard High — Leads: 4th best (from honor), 2nd best (from bad suit without honor), top of doubleton/sequence, King from AK vs trump (4th vs NT). Signals: High = encourage / low = discourage on partner’s lead; High-low = even count on declarer’s lead. First discard: High = encourage / low = discourage.',
    regels: [
      'Leads (Trump & NT): 4th best with honor (K962 → 2), 2nd best from bad suit without honor (9742 → 7, 853 → 5), top of doubleton (84 → 8) and sequence (KQ9 → K, 1097 → 10).',
      'From AKx(x): King vs trump; 4th best vs NT.',
      'Following suit: High = encourage / low = discourage on partner’s lead; High-low = even / low-high = odd on declarer’s lead.',
      'First discard: High = encourage, low = discourage.',
    ],
  },
  fr: {
    knopLabel: 'Carte de système Bot : Standard Haut',
    knopKort: 'Carte de système Bot : Standard Haut',
    tooltipSamenvatting:
      'Carte de système Bot : Standard Haut — Entames : 4e meilleure (avec honneur), 2e meilleure (mauvaise couleur sans honneur), tête de doubleton/séquence, Roi de AR contre atout (4e contre SA). Signaux : Haut = appel / bas = refus sur entame du partenaire ; Pair-impair (haut-bas = nombre pair) sur jeu du déclarant. Première défausse : Haut = appel / bas = refus.',
    regels: [
      'Entames (Atout & SA) : 4e meilleure avec honneur (R962 → 2), 2e meilleure d’une mauvaise couleur sans honneur (9742 → 7, 853 → 5), tête de doubleton (84 → 8) et de séquence (RD9 → R, 1097 → 10).',
      'De ARx(x) : Roi contre atout ; 4e meilleure contre SA.',
      'Fournir : Haut = appel / bas = refus sur entame du partenaire ; Haut-bas = pair / bas-haut = impair sur jeu du déclarant.',
      'Première défausse : Haut = appel, bas = refus.',
    ],
  },
} as const;

export function SpelKwetsbaarheidBadge({
  boardNumber = 1,
  vulnerability = 'None',
  onResetSpelNummer,
  mensPositie = 'Zuid',
  spelerLijnBadge,
  compact = false,
}: {
  boardNumber?: number;
  vulnerability?: Vulnerability;
  onResetSpelNummer?: () => void;
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  spelerLijnBadge?: string;
  compact?: boolean;
}): ReactElement {
  const { t, taal } = useTranslation();
  const isNsVul = vulnerability === 'NS' || vulnerability === 'All';
  const isEwVul = vulnerability === 'EW' || vulnerability === 'All';

  const kwetsbaarheidTekst =
    vulnerability === 'NS'
      ? t('speeltafel.kwetsbaarheidNS')
      : vulnerability === 'EW'
        ? t('speeltafel.kwetsbaarheidEW')
        : vulnerability === 'All'
          ? t('speeltafel.kwetsbaarheidAll')
          : t('speeltafel.kwetsbaarheidNone');

  const posities = bepaalTafelPosities(mensPositie);
  const labelVoor = (p: 'Noord' | 'Oost' | 'Zuid' | 'West') =>
    formatWindrichting(SPELER_NL_TO_EN[p], taal);
  const isVulVoor = (p: 'Noord' | 'Oost' | 'Zuid' | 'West') =>
    p === 'Noord' || p === 'Zuid' ? isNsVul : isEwVul;

  if (compact) {
    return (
      <div
        data-testid="speeltafel-spel-kwetsbaarheid"
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#143820]/95 border border-[#388e53]/70 shadow-xs text-[11px] text-emerald-50 select-none shrink-0"
      >
        <span className="font-bold text-white whitespace-nowrap">
          #{boardNumber}
        </span>
        <span className="text-emerald-300/60" aria-hidden="true">
          ·
        </span>
        <span
          className={`inline-flex items-center px-1.5 py-0 rounded text-[10px] font-semibold whitespace-nowrap ${
            vulnerability === 'None'
              ? 'bg-emerald-700/90 text-emerald-100'
              : 'bg-red-600 text-white'
          }`}
        >
          {kwetsbaarheidTekst}
        </span>
        {spelerLijnBadge && (
          <span
            data-testid="playtable-speler-lijn-badge"
            className="inline-flex items-center px-1 py-0 rounded bg-amber-400/20 text-amber-200 border border-amber-400/40 text-[10px] font-bold whitespace-nowrap"
          >
            {spelerLijnBadge}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="speeltafel-spel-kwetsbaarheid"
      className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#143820]/95 border border-[#388e53]/70 shadow-md text-xs text-emerald-50 select-none"
    >
      {/* Mini windroos met kleuraccenten per kwetsbaarheid (meegedraaid met spelerpositie) */}
      <div
        className="grid grid-cols-3 grid-rows-3 gap-0.5 w-8 h-8 items-center justify-items-center shrink-0"
        aria-hidden="true"
      >
        <span
          className={`col-start-2 row-start-1 w-2.5 h-2.5 rounded-[2px] text-[7px] font-black leading-none flex items-center justify-center border ${
            isVulVoor(posities.boven)
              ? 'bg-red-600 text-white border-red-400'
              : 'bg-emerald-700/90 text-emerald-100 border-emerald-500/60'
          }`}
        >
          {labelVoor(posities.boven)}
        </span>
        <span
          className={`col-start-1 row-start-2 w-2.5 h-2.5 rounded-[2px] text-[7px] font-black leading-none flex items-center justify-center border ${
            isVulVoor(posities.links)
              ? 'bg-red-600 text-white border-red-400'
              : 'bg-emerald-700/90 text-emerald-100 border-emerald-500/60'
          }`}
        >
          {labelVoor(posities.links)}
        </span>
        <span className="col-start-2 row-start-2 w-1.5 h-1.5 rounded-full bg-emerald-200/70" />
        <span
          className={`col-start-3 row-start-2 w-2.5 h-2.5 rounded-[2px] text-[7px] font-black leading-none flex items-center justify-center border ${
            isVulVoor(posities.rechts)
              ? 'bg-red-600 text-white border-red-400'
              : 'bg-emerald-700/90 text-emerald-100 border-emerald-500/60'
          }`}
        >
          {labelVoor(posities.rechts)}
        </span>
        <span
          className={`col-start-2 row-start-3 w-2.5 h-2.5 rounded-[2px] text-[7px] font-black leading-none flex items-center justify-center border ${
            isVulVoor(posities.onder)
              ? 'bg-red-600 text-white border-red-400'
              : 'bg-emerald-700/90 text-emerald-100 border-emerald-500/60'
          }`}
        >
          {labelVoor(posities.onder)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 leading-tight">
        <span className="font-bold text-white whitespace-nowrap">
          {t('speeltafel.spelNummer', { nummer: boardNumber })}
        </span>
        <span className="text-emerald-300/60" aria-hidden="true">
          ·
        </span>
        <span
          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${
            vulnerability === 'None'
              ? 'bg-emerald-700/90 text-emerald-100'
              : 'bg-red-600 text-white'
          }`}
        >
          {kwetsbaarheidTekst}
        </span>
        {spelerLijnBadge && (
          <span
            data-testid="playtable-speler-lijn-badge"
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/40 text-[11px] font-bold whitespace-nowrap"
          >
            {spelerLijnBadge}
          </span>
        )}
        {boardNumber > 1 && onResetSpelNummer && (
          <button
            type="button"
            data-testid="reset-spelnummer-btn"
            onClick={(e) => {
              e.stopPropagation();
              onResetSpelNummer();
            }}
            title={t('speeltafel.resetSpelNummerTooltip')}
            aria-label={t('speeltafel.resetSpelNummerTooltip')}
            className="ml-0.5 p-1 rounded-md text-emerald-200/75 hover:text-white hover:bg-emerald-700/70 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function OwDummyHand({
  kaarten,
  isMensAanZet,
  isKaartLegaal,
  onKaartKlik,
  speler,
  aanDeBeurt,
  troef = null,
  isCompactMobiel = false,
  isCompactLandscape = false,
}: {
  kaarten: readonly Card[];
  isMensAanZet?: boolean;
  isKaartLegaal?: (k: Card, speler: string) => boolean;
  onKaartKlik?: (k: Card, speler: string) => void;
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  aanDeBeurt?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  troef?: Kleur | null;
  isCompactMobiel?: boolean;
  isCompactLandscape?: boolean;
}): ReactElement {
  // Law 41D (Dummy's Hand)
  const suits = bepaalDummyKleurVolgorde(speler, troef);
  const suitNames: Record<Kleur, string> = {
    [Kleur.Schoppen]: 'Schoppen',
    [Kleur.Harten]: 'Harten',
    [Kleur.Ruiten]: 'Ruiten',
    [Kleur.Klaveren]: 'Klaveren',
  };

  const cardDims = isCompactMobiel
    ? isCompactLandscape
      ? { widthPx: 26, heightPx: 36 }
      : { widthPx: 36, heightPx: 50 }
    : { widthPx: 48, heightPx: 68 };

  return (
    <div
      data-testid="ow-dummy-4-rijen"
      className={
        isCompactMobiel
          ? 'space-y-0.5 w-full p-1'
          : 'space-y-1.5 w-full p-2'
      }
    >
      {suits.map((kleur) => {
        const suitKaarten = kaarten.filter((k) => k.kleur === kleur);
        const heeftOverlap = suitKaarten.length >= 4;
        const overlapMarginPx = heeftOverlap
          ? (isCompactMobiel ? -16 : -14)
          : 0;

        return (
          <div
            key={kleur}
            data-testid={`ow-dummy-rij-${suitNames[kleur]}`}
            style={{
              height: `${cardDims.heightPx}px`,
              minHeight: `${cardDims.heightPx}px`,
            }}
            className="flex items-center gap-1.5"
          >
            <span
              className={`w-4 text-center font-bold text-xs shrink-0 ${
                isRodeKleur(kleur) ? 'text-red-400' : 'text-emerald-200'
              }`}
            >
              {KLEUR_SYMBOLEN[kleur]}
            </span>
            <div className="flex items-center flex-nowrap">
              {suitKaarten.length === 0 ? (
                <span className="text-[11px] text-emerald-300/40 font-mono">-</span>
              ) : (
                suitKaarten.map((k, idx) => {
                  const isActieveHand = speler === aanDeBeurt;
                  const legaal = isMensAanZet && isKaartLegaal?.(k, speler);
                  const isDimmed = isActieveHand && !legaal;
                  return (
                    <div
                      key={`${k.kleur}-${k.rang}`}
                      style={idx > 0 && heeftOverlap ? { marginLeft: `${overlapMarginPx}px` } : idx > 0 ? { marginLeft: '3px' } : undefined}
                    >
                      <CardComponent
                        kaart={k}
                        size="md"
                        customDimensions={cardDims}
                        disabled={!legaal}
                        dimmed={isDimmed}
                        onClick={legaal ? () => onKaartKlik?.(k, speler) : undefined}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CompactOpenZijHand({
  kaarten,
  taal,
}: {
  kaarten: readonly Card[];
  taal: 'nl' | 'en' | 'fr';
}): ReactElement {
  const suits = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren] as const;
  const rangMap = (r: Card['rang']): string => {
    if (r === '10') return '10';
    if (taal === 'nl') {
      if (r === 'K') return 'H';
      if (r === 'Q') return 'V';
      if (r === 'J') return 'B';
    } else if (taal === 'fr') {
      if (r === 'K') return 'R';
      if (r === 'Q') return 'D';
      if (r === 'J') return 'V';
    }
    return r;
  };
  return (
    <div className="w-full text-left font-mono text-[10px] leading-tight space-y-0.5 px-1">
      {suits.map((kleur) => {
        const inKleur = kaarten.filter((k) => k.kleur === kleur);
        return (
          <div key={kleur} className="flex items-center gap-1 truncate">
            <span className={isRodeKleur(kleur) ? 'text-red-400 font-bold' : 'text-emerald-200 font-bold'}>
              {KLEUR_SYMBOLEN[kleur]}
            </span>
            <span className="text-emerald-50 font-semibold truncate">
              {inKleur.length === 0 ? '—' : inKleur.map((k) => rangMap(k.rang)).join('')}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function OwLeiderGeslotenHand({
  aantalKaarten,
  kaartRug,
  gespeeldeKaartenAantal = 0,
}: {
  aantalKaarten: number;
  kaartRug?: KaartRugOptie;
  gespeeldeKaartenAantal?: number;
}): ReactElement {
  const indices = useMemo(() => {
    const list = Array.from({ length: aantalKaarten }, (_, i) => i);
    let seed = (gespeeldeKaartenAantal * 17 + aantalKaarten * 31) % 10007;
    for (let i = list.length - 1; i > 0; i--) {
      seed = (seed * 9301 + 49297) % 233280;
      const j = seed % (i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }, [aantalKaarten, gespeeldeKaartenAantal]);

  const rows: number[][] = [[], [], [], []];
  indices.forEach((idx, i) => {
    rows[i % 4].push(idx);
  });

  return (
    <div data-testid="ow-leider-4-rijen-gesloten" className="space-y-1 w-full p-2">
      {rows.map((rowIndices, rowIdx) => (
        <div key={`ow-leider-row-${rowIdx}`} className="flex items-center justify-center gap-1 h-10 min-h-10">
          {rowIndices.map((kaartIdx) => (
            <DichteKaart key={`ow-leider-dicht-${kaartIdx}`} size="sm" kaartRug={kaartRug} />
          ))}
        </div>
      ))}
    </div>
  );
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

function getSpelerTypeBadge(
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West',
  mensPos: 'Noord' | 'Oost' | 'Zuid' | 'West' = 'Zuid',
  types?: Partial<Record<'Noord' | 'Oost' | 'Zuid' | 'West', 'mens' | 'robot'>>,
  labels?: { mens: string; robot: string }
): ReactElement {
  const isMens = types?.[speler] === 'mens' || (!types?.[speler] && speler === mensPos);
  if (isMens) {
    return (
      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-emerald-700 text-emerald-100 font-medium tracking-wide shadow-xs">
        {labels?.mens ?? 'Speler (Jij)'}
      </span>
    );
  }
  return (
    <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-[#143820] text-emerald-300 font-medium tracking-wide border border-[#2d6a42]/40 shadow-xs">
      {labels?.robot ?? 'Robot'}
    </span>
  );
}

function renderRolBadge(
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West',
  effLeider?: 'Noord' | 'Oost' | 'Zuid' | 'West',
  effDummy?: 'Noord' | 'Oost' | 'Zuid' | 'West',
  isDummyGeopend: boolean = false,
  labels?: { leider: string; dummyOpen: string; dummy: string }
): ReactElement | null {
  if (speler === effLeider) {
    return (
      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-amber-400 text-slate-950 font-bold uppercase tracking-wider shadow-xs">
        {labels?.leider ?? 'Leider'}
      </span>
    );
  }
  if (speler === effDummy) {
    return (
      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-sky-400 text-slate-950 font-bold uppercase tracking-wider shadow-xs">
        {isDummyGeopend ? (labels?.dummyOpen ?? 'Dummy (Open tafel)') : (labels?.dummy ?? 'Dummy')}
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

// WBF Laws of Duplicate Bridge 2017:
// Law 16 (Authorized and Unauthorized Information)
// Law 41D (Dummy's Hand)
// Law 45A (Card to Be Played - Play of Card from Dummy)
// Law 45B (Cards to Be Played from Hand)
// Law 68C (Clarification Required for Claim - hands faced on table)
export function isHandOpenOpTafel({
  speler,
  mensPositie = 'Zuid',
  leider,
  dummy,
  isDummyOpen = false,
  alleHandenOpen = false,
}: {
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  leider?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  dummy?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  isDummyOpen?: boolean;
  alleHandenOpen?: boolean;
}): boolean {
  // Law 68C: Tijdens een actieve claim worden alle kaarten open op tafel gelegd
  if (alleHandenOpen) {
    return true;
  }
  // Als er geen leider en dummy zijn gedefinieerd (bijv. component-test zonder contract), toon handen
  if (!leider && !dummy) {
    return true;
  }
  // 1. Menselijke speler ziet te allen tijde zijn eigen kaarten (Zuid)
  if (speler === mensPositie) {
    return true;
  }
  // 2. Dummy ligt open op tafel zodra de openingsuitkomst is gedaan (Law 41D)
  if (dummy && speler === dummy) {
    return isDummyOpen;
  }
  // 3. Als partner van de mens de leider is (Noord), bedient de mens de leider-hand conform Law 45A
  if (leider && speler === leider && dummy === mensPositie) {
    return true;
  }
  // Alle overige handen zijn gesloten (dichte kaarten conform Law 16 / Law 45B)
  return false;
}

export function DichteKaart({
  size = 'sm',
  customDimensions,
  kaartRug,
}: {
  size?: 'sm' | 'md' | 'lg';
  customDimensions?: { widthPx: number; heightPx: number };
  kaartRug?: KaartRugOptie;
}): ReactElement {
  const { t } = useTranslation();
  const rug = kaartRug ?? getStoredPreferences().kaartRug ?? 'blauw_grijs';
  const sizeClasses = customDimensions
    ? customDimensions.widthPx >= 48
      ? 'rounded-lg'
      : 'rounded-md'
    : {
        sm: 'w-7 h-10 rounded',
        md: 'w-10 h-14 rounded-md',
        lg: 'w-14 h-20 rounded-lg',
      }[size];
  const geslotenLabel = t('speeltafel.geslotenKaart');

  return (
    <div
      data-testid="dichte-kaart"
      aria-label={geslotenLabel}
      style={
        customDimensions
          ? { width: `${customDimensions.widthPx}px`, height: `${customDimensions.heightPx}px` }
          : undefined
      }
      className={`relative inline-flex items-center justify-center bg-transparent border-0 select-none overflow-hidden shrink-0 ${sizeClasses}`}
    >
      <img
        src={getCardBackPath(rug)}
        alt={geslotenLabel}
        className="w-full h-full object-cover rounded"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
    </div>
  );
}

export function PlayTable({
  huidigeSlag,
  handSpeler,
  aanDeBeurt,
  onSpeelKaart,
  troef = null,
  alleHanden,
  slagenStand = { nz: 0, ow: 0 },
  contract,
  onVolgendeSlag,
  deal,
  initialDdsOpen,
  initialDdsResultaat = null,
  toonDds,
  dummy,
  leider,
  isDummyOpen,
  isMensAanDeBeurt,
  legaleKaarten,
  mensPositie = 'Zuid',
  spelerTypes,
  trickDelayMs = 1500,
  onTrickDelayChange,
  slagDelayModus,
  onSlagDelayModusChange,
  onClaimClick,
  onOpenBiedverloop,
  onOpenAfspelInspector,
  afspelTraceCount = 0,
  alleHandenOpen = false,
  isLaatsteSlagVoltooid = false,
  onBekijkResultaat,
  hintedKaart = null,
  boardNumber = 1,
  vulnerability = 'None',
  onResetSpelNummer,
  spelerLijnBadge,
  vorigeSlag,
  isMobielOfTablet = false,
  containerBreedtePx = 390,
  containerHoogtePx = 844,
  initialSelectedKaart = null,
  kaartSpeelModus = 'een-tik',
  eindscoreOverlayContent = null,
  renderedInsideGameTable = false,
  taal: taalProp,
}: PlayTableProps): ReactElement {
  const { t, taal: i18nTaal } = useTranslation();
  const taal = taalProp ?? i18nTaal;
  const displayContract = contract ?? t('speeltafel.geenContractIngesteld');
  const formatSpelerNaam = (speler: 'Noord' | 'Oost' | 'Zuid' | 'West') =>
    formatWindrichting(SPELER_NL_TO_EN[speler], taal, { volledig: true });
  const formatSpelerKort = (speler: 'Noord' | 'Oost' | 'Zuid' | 'West') =>
    formatWindrichting(SPELER_NL_TO_EN[speler], taal);
  const spelerTypeLabels = {
    mens: getWeergaveSpelerNaam(getStoredPreferences(), taal),
    robot: t('speeltafel.robotBadge'),
  };
  const rolLabels = {
    leider: t('speeltafel.leiderBadge'),
    dummyOpen: t('speeltafel.dummyOpenBadge'),
    dummy: t('speeltafel.dummyBadge'),
  };
  const [actueleTrickDelayMs, setActueleTrickDelayMs] = useState<number>(trickDelayMs);
  const [actueleSlagDelayModus, setActueleSlagDelayModus] = useState<'automatisch' | 'handmatig'>(
    slagDelayModus ?? getStoredPreferences().slagDelayModus ?? 'automatisch'
  );
  const [isLaatsteSlagOpen, setIsLaatsteSlagOpen] = useState<boolean>(false);
  const [selectedKaart, setSelectedKaart] = useState<Card | null>(initialSelectedKaart);

  const handleKiesTrickDelay = (ms: number) => {
    setActueleTrickDelayMs(ms);
    onTrickDelayChange?.(ms);
  };

  const handleKiesSlagDelayModus = (modus: 'automatisch' | 'handmatig') => {
    setActueleSlagDelayModus(modus);
    onSlagDelayModusChange?.(modus);
  };

  useEffect(() => {
    setActueleTrickDelayMs(trickDelayMs);
  }, [trickDelayMs]);

  useEffect(() => {
    if (slagDelayModus) {
      setActueleSlagDelayModus(slagDelayModus);
    }
  }, [slagDelayModus]);

  const isLaatsteSlag = Boolean(
    isLaatsteSlagVoltooid || (slagenStand.nz + slagenStand.ow >= 13 && huidigeSlag.length === 4)
  );

  // WBF Law 65 (Arrangement of Completed Tricks): Configureerbare slag-pauze na 4e kaart
  useEffect(() => {
    if (huidigeSlag.length === 4 && onVolgendeSlag && !isLaatsteSlag) {
      if (actueleSlagDelayModus === 'handmatig') {
        return; // Handmatige modus: wacht tot gebruiker op "Volgende slag" klikt
      }
      if (actueleTrickDelayMs > 0) {
        const timer = setTimeout(() => {
          onVolgendeSlag();
        }, actueleTrickDelayMs);
        return () => clearTimeout(timer);
      }
    }
  }, [huidigeSlag.length, onVolgendeSlag, actueleTrickDelayMs, actueleSlagDelayModus, isLaatsteSlag]);

  // Bepaal of het ruwe DDS-paneel getoond mag worden (standaard ingeschakeld tenzij expliciet uitgeschakeld zoals op de Speeltafel)
  const magDdsTonen = toonDds !== false;
  const [isBezigMetBerekenen, setIsBezigMetBerekenen] = useState<boolean>(false);
  const [ddsResultaat, setDdsResultaat] = useState<DdsResultaat | null>(initialDdsResultaat);
  const [isDdsOpen, setIsDdsOpen] = useState<boolean>(initialDdsOpen ?? true);

  // Synchroniseer met effectieve deal en voer asynchrone berekening uit via pure engine wrapper
  useEffect(() => {
    if (!magDdsTonen) {
      return;
    }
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

  // Deduceer leider en dummy als ze niet expliciet zijn meegegeven
  const gedetecteerdeLeider = useMemo(() => {
    if (leider) return leider;
    const match = displayContract.match(/(?:door|by|par)\s+(Noord|Oost|Zuid|West|North|East|South|West|Nord|Est|Sud|Ouest)/i);
    if (match) {
      const raw = match[1].toLowerCase();
      if (raw === 'noord' || raw === 'north' || raw === 'nord') return 'Noord';
      if (raw === 'oost' || raw === 'east' || raw === 'est') return 'Oost';
      if (raw === 'zuid' || raw === 'south' || raw === 'sud') return 'Zuid';
      if (raw === 'west' || raw === 'ouest') return 'West';
    }
    return undefined;
  }, [leider, displayContract]);

  const effectieveLeider = gedetecteerdeLeider;
  const effectieveDummy = dummy ?? (gedetecteerdeLeider ? PARTNER_NL_MAP[gedetecteerdeLeider] : undefined);
  const effectieveMensPositie = mensPositie;
  const { onder, links, boven, rechts } = bepaalTafelPosities(effectieveMensPositie);
  const mensPartner = PARTNER_NL_MAP[effectieveMensPositie];
  const isMensPartnerLeider = effectieveLeider === mensPartner;
  const isMensZelfLeider = effectieveLeider === effectieveMensPositie;
  const mensBestuurtPartnerHand = isMensPartnerLeider || isMensZelfLeider;
  const isBovenOnderContract = effectieveLeider === boven || effectieveLeider === onder;
  const isSideOpponentsContract = effectieveLeider === links || effectieveLeider === rechts;
  const dummyIsGeopend =
    isDummyOpen !== undefined
      ? isDummyOpen
      : (huidigeSlag.length > 0 || (slagenStand.nz + slagenStand.ow > 0));

  // Bereken gefilterde handen voor Noord, Oost, West en Zuid (exclusief kaarten die in de huidige slag liggen)
  const gefilterdeAlleHanden = useMemo(() => {
    if (!alleHanden) {
      return null;
    }

    const filterHand = (hand: readonly Card[] | undefined): Card[] => {
      if (!hand) {
        return [];
      }
      const unieke = new Set<string>();
      const res: Card[] = [];
      for (const k of hand) {
        const key = `${k.kleur}-${k.rang}`;
        if (!gespeeldeSlagKeys.has(key) && !unieke.has(key)) {
          unieke.add(key);
          res.push(k);
        }
      }
      return res;
    };

    return {
      Noord:
        effectieveDummy === 'Noord' && dummyIsGeopend
          ? sorteerDummyKaarten(filterHand(alleHanden.Noord), 'Noord', troef)
          : sorteerKaarten(filterHand(alleHanden.Noord)),
      Oost:
        effectieveDummy === 'Oost' && dummyIsGeopend
          ? sorteerDummyKaarten(filterHand(alleHanden.Oost), 'Oost', troef)
          : sorteerKaarten(filterHand(alleHanden.Oost)),
      Zuid:
        effectieveDummy === 'Zuid' && dummyIsGeopend
          ? sorteerDummyKaarten(filterHand(alleHanden.Zuid), 'Zuid', troef)
          : sorteerKaarten(filterHand(alleHanden.Zuid)),
      West:
        effectieveDummy === 'West' && dummyIsGeopend
          ? sorteerDummyKaarten(filterHand(alleHanden.West), 'West', troef)
          : sorteerKaarten(filterHand(alleHanden.West)),
    };
  }, [alleHanden, gespeeldeSlagKeys, effectieveDummy, dummyIsGeopend, troef]);

  // Bepaal of de menselijke speler nu een beurt moet uitvoeren (voor speler of partner conform WBF Law 45A)
  const isMensNuAanZet = useMemo(() => {
    if (isMensAanDeBeurt !== undefined) {
      return isMensAanDeBeurt;
    }
    if (!alleHanden) {
      return true; // In component-test zonder alleHanden is de aangeboden handspeler direct actief
    }
    if (mensBestuurtPartnerHand) {
      return aanDeBeurt === effectieveMensPositie || aanDeBeurt === mensPartner;
    }
    return aanDeBeurt === effectieveMensPositie;
  }, [isMensAanDeBeurt, alleHanden, effectieveMensPositie, mensPartner, mensBestuurtPartnerHand, aanDeBeurt]);

  const isMensAanZetVoorBoven =
    isMensNuAanZet && aanDeBeurt === boven && mensBestuurtPartnerHand;
  const isMensAanZetVoorOnder =
    isMensNuAanZet && (aanDeBeurt === onder || !alleHanden);

  // De menselijke hand blijft onderaan het scherm (Zuid bij NZ, West bij OW)
  const onderHand = useMemo(() => {
    if (gefilterdeAlleHanden?.[onder]) {
      return gefilterdeAlleHanden[onder];
    }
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
  }, [gefilterdeAlleHanden, onder, handSpeler, gespeeldeSlagKeys]);

  const gesorteerdeOnderHand = useMemo(
    () =>
      effectieveDummy === onder && dummyIsGeopend
        ? sorteerDummyKaarten(onderHand, onder, troef)
        : sorteerKaarten(onderHand),
    [onderHand, effectieveDummy, onder, dummyIsGeopend, troef]
  );

  // Controleer per kaart of het spelen legaal is via de pure speel-engine (Law 44C: Requirement to follow suit)
  const isKaartLegaalVoorSpeler = (kaart: Card, speler: string): boolean => {
    if (alleHanden && aanDeBeurt !== speler) {
      return false;
    }
    if (!isMensNuAanZet) {
      return false; // Wachten op robot of andere speler
    }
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
    const bron = (gefilterdeAlleHanden && speler in gefilterdeAlleHanden)
      ? gefilterdeAlleHanden[speler as keyof typeof gefilterdeAlleHanden]
      : handSpeler;
    const pHand: PlayKaart[] = bron.map((k) => ({
      kleur: k.kleur as PlayKleur,
      rang: naarPlayRang(k.rang),
    }));
    const playKaart: PlayKaart = {
      kleur: kaart.kleur as PlayKleur,
      rang: naarPlayRang(kaart.rang),
    };
    return magKaartSpelen(pHand, voorgespeeldeKleur as PlayKleur, playKaart);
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
        ? t('speeltafel.redenTroef')
        : t('speeltafel.redenHoogsteKleur');

    return {
      winnaar: winnaarNl,
      winnaarLabel: formatWindrichting(uitslag.winnaar, taal, { volledig: true }),
      reden: toelichting,
      winnendeKaart: uitslag.winnendeKaart,
    };
  }, [huidigeSlag, troef, t, taal]);

  const handleKaartKlik = (kaart: Card, speler?: 'Noord' | 'Oost' | 'Zuid' | 'West' | string) => {
    const targetSpeler = speler ?? (aanDeBeurt === boven ? boven : onder);
    if (!isKaartLegaalVoorSpeler(kaart, targetSpeler)) {
      return;
    }
    if (isMobielOfTablet && kaartSpeelModus === 'twee-tik') {
      if (
        selectedKaart &&
        selectedKaart.kleur === kaart.kleur &&
        selectedKaart.rang === kaart.rang
      ) {
        setSelectedKaart(null);
        onSpeelKaart(kaart);
      } else {
        setSelectedKaart(kaart);
      }
      return;
    }
    setSelectedKaart(null);
    onSpeelKaart(kaart);
  };

  const isMensNz = effectieveMensPositie === 'Noord' || effectieveMensPositie === 'Zuid';
  const wijSlagen = isMensNz ? slagenStand.nz : slagenStand.ow;
  const zijSlagen = isMensNz ? slagenStand.ow : slagenStand.nz;
  const slagentellerWijZijTekst = t('speeltafel.slagentellerWijZij', {
    wij: wijSlagen,
    zij: zijSlagen,
  });

  const heeftOnafgemaakteSlag = huidigeSlag.length > 0 && huidigeSlag.length < 4;
  const isCompactLandscapeMode =
    isMobielOfTablet && containerHoogtePx <= 540 && containerBreedtePx > containerHoogtePx;
  const isZeerSmalScherm = isMobielOfTablet && containerBreedtePx < 400;
  const idealeKaartBreedte = useMemo(
    () =>
      isMobielOfTablet
        ? berekenIdealeKaartBreedte(containerBreedtePx, isCompactLandscapeMode, containerHoogtePx)
        : 48,
    [isMobielOfTablet, containerBreedtePx, isCompactLandscapeMode, containerHoogtePx]
  );
  const bovenKaarten = gefilterdeAlleHanden?.[boven] ?? [];
  const bovenWaaier = useMemo(
    () =>
      berekenEnkeleRijKaartWaaier(
        Math.max(240, containerBreedtePx - 42),
        Math.max(1, bovenKaarten.length),
        idealeKaartBreedte
      ),
    [containerBreedtePx, bovenKaarten.length, idealeKaartBreedte]
  );
  const onderWaaier = useMemo(
    () =>
      berekenEnkeleRijKaartWaaier(
        Math.max(240, containerBreedtePx - 42),
        Math.max(1, gesorteerdeOnderHand.length),
        idealeKaartBreedte
      ),
    [containerBreedtePx, gesorteerdeOnderHand.length, idealeKaartBreedte]
  );
  const bovenKaartDims = isMobielOfTablet
    ? { widthPx: bovenWaaier.cardWidthPx, heightPx: bovenWaaier.cardHeightPx }
    : { widthPx: 64, heightPx: 92 };
  const onderKaartDims = isMobielOfTablet
    ? { widthPx: onderWaaier.cardWidthPx, heightPx: onderWaaier.cardHeightPx }
    : { widthPx: 64, heightPx: 92 };
  const slagKaartDims = isCompactLandscapeMode
    ? { widthPx: 34, heightPx: 48 }
    : isMobielOfTablet
      ? { widthPx: 44, heightPx: 62 }
      : { widthPx: 54, heightPx: 76 };
  const zijdeKaartDims = isMobielOfTablet ? undefined : { widthPx: 38, heightPx: 54 };
  const desktopDichteBovenDims = { widthPx: 38, heightPx: 54 };

  const slagentellerDesktopTekst = `${t('speeltafel.paarNZ')}: ${slagenStand.nz} | ${t('speeltafel.paarOW')}: ${slagenStand.ow}`;

  return (
    <div className={isMobielOfTablet ? 'h-full min-h-0 flex flex-col' : 'space-y-3'}>
      {/* HUD & Statusbalk: uitsluitend bij standalone PlayTable (buiten GameTable) op Desktop */}
      {!isMobielOfTablet && !renderedInsideGameTable && (
      <div className="flex flex-wrap items-center justify-between gap-4 p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs text-slate-700">
            <span className="font-semibold text-slate-900">{t('speeltafel.contractLabel')}</span>{' '}
            <span className="font-mono font-bold text-emerald-800">{displayContract}</span>
          </div>
          {troef && (
            <div className="flex items-center gap-1 text-xs">
              <span className="text-slate-500">{t('speeltafel.troefLabel')}</span>
              <span
                className={`font-bold text-sm ${
                  isRodeKleur(troef) ? 'text-red-600' : 'text-slate-900'
                }`}
                title={KLEUR_VERTALINGEN[taal]?.[troef]?.naam ?? troef}
              >
                {KLEUR_SYMBOLEN[troef]}
              </span>
            </div>
          )}
          {effectieveLeider && (
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-300">|</span>
              <span className="text-amber-700 font-semibold">
                {t('speeltafel.leiderLabel', { speler: formatSpelerNaam(effectieveLeider) })}
              </span>
              {effectieveDummy && (
                <span className="text-sky-700 font-semibold">
                  · {t('speeltafel.dummyLabel', { speler: formatSpelerNaam(effectieveDummy) })}
                  {dummyIsGeopend ? ` ${t('speeltafel.dummyOpenTafel')}` : ''}
                </span>
              )}
            </div>
          )}
          {onOpenBiedverloop && (
            <button
              type="button"
              data-testid="open-biedverloop-hud-btn"
              onClick={onOpenBiedverloop}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer shadow-2xs ml-auto sm:ml-2 whitespace-nowrap shrink-0"
              title={t('speeltafel.biedverloopEnTracesTooltip')}
            >
              <Search className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t('speeltafel.biedverloopEnTraces')}</span>
            </button>
          )}
          {onOpenAfspelInspector && (
            <button
              type="button"
              data-testid="open-afspel-inspector-hud-btn"
              onClick={onOpenAfspelInspector}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors cursor-pointer shadow-2xs whitespace-nowrap shrink-0"
              title={t('speeltafel.afspelInspectorTooltip')}
            >
              <Search className="w-3.5 h-3.5 text-sky-600" />
              <span>{t('speeltafel.afspelInspector')}{afspelTraceCount > 0 ? ` (${afspelTraceCount})` : ''}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          {/* Configureerbare Slag-pauze Besturingselement */}
          <div
            data-testid="slag-pauze-control"
            className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200"
          >
            <span className="font-semibold text-slate-700 font-sans">{t('speeltafel.slagPauzeLabel')}</span>
            <div className="inline-flex rounded bg-slate-200/80 p-0.5">
              <button
                type="button"
                data-testid="toggle-slagdelay-automatisch"
                onClick={() => handleKiesSlagDelayModus('automatisch')}
                className={`px-1.5 py-0.5 text-[10px] rounded font-sans cursor-pointer transition-colors ${
                  actueleSlagDelayModus === 'automatisch'
                    ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('speeltafel.slagPauzeAuto')}
              </button>
              <button
                type="button"
                data-testid="toggle-slagdelay-handmatig"
                onClick={() => handleKiesSlagDelayModus('handmatig')}
                className={`px-1.5 py-0.5 text-[10px] rounded font-sans cursor-pointer transition-colors ${
                  actueleSlagDelayModus === 'handmatig'
                    ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('speeltafel.slagPauzeHandmatig')}
              </button>
            </div>

            {actueleSlagDelayModus === 'automatisch' && (
              <div className="inline-flex rounded bg-slate-200/80 p-0.5 ml-1">
                {[
                  { label: '0s', value: 0 },
                  { label: '1s', value: 1000 },
                  { label: '1.5s', value: 1500 },
                  { label: '2s', value: 2000 },
                  { label: '3s', value: 3000 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleKiesTrickDelay(opt.value)}
                    className={`px-1.5 py-0.5 text-[10px] rounded font-sans cursor-pointer transition-colors ${
                      actueleTrickDelayMs === opt.value
                        ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {vorigeSlag && vorigeSlag.length > 0 && (
            <div className="relative">
              <button
                type="button"
                data-testid="toggle-laatste-slag-btn"
                aria-expanded={isLaatsteSlagOpen}
                onClick={() => setIsLaatsteSlagOpen((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors border ${
                  isLaatsteSlagOpen
                    ? 'bg-emerald-700 text-white border-emerald-800'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
                title={t('speeltafel.laatsteSlagTooltip')}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('speeltafel.laatsteSlagKnop')}</span>
              </button>
              {isLaatsteSlagOpen && (
                <div
                  data-testid="laatste-slag-popover"
                  onClick={() => setIsLaatsteSlagOpen(false)}
                  className="absolute right-0 top-full mt-1.5 z-40 p-3 rounded-xl bg-[#143820] border border-[#388e53] shadow-xl text-emerald-50 min-w-[200px] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-3 mb-2 text-[11px] font-bold text-emerald-200">
                    <span>{t('speeltafel.laatsteSlagKnop')}</span>
                    <span className="text-[10px] font-normal text-emerald-300/80">
                      ✕ {t('speeltafel.sluit')}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    {vorigeSlag.map((item, idx) => (
                      <div key={`prev-trick-${idx}`} className="flex flex-col items-center gap-0.5">
                        <span className="text-[10px] font-bold text-emerald-200">
                          {formatSpelerKort(item.speler as 'Noord' | 'Oost' | 'Zuid' | 'West')}
                        </span>
                        <CardComponent kaart={item.kaart} size="sm" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* // Law 68: Claim or Concession of Tricks */}
          {onClaimClick && slagenStand.nz + slagenStand.ow < 13 && (() => {
            const isMensContract = effectieveLeider
              ? (isMensZelfLeider || isMensPartnerLeider)
              : true;
            const isMensOfDummyAanBeurt =
              isMensContract &&
              (!heeftOnafgemaakteSlag ||
                aanDeBeurt === effectieveMensPositie ||
                aanDeBeurt === mensPartner);
            const isClaimKnopActief = isMensOfDummyAanBeurt && slagenStand.nz + slagenStand.ow < 13;

            return (
              <button
                type="button"
                data-testid="claim-btn"
                disabled={!isClaimKnopActief}
                onClick={() => {
                  if (isClaimKnopActief) {
                    onClaimClick();
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0 ${
                  !isClaimKnopActief
                    ? 'bg-amber-600/45 text-amber-100/75 cursor-not-allowed opacity-65'
                    : 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                }`}
                title={
                  !isClaimKnopActief
                    ? (heeftOnafgemaakteSlag ? t('speeltafel.claimVerbodenHalveSlagTooltip') : t('speeltafel.claimNietAanDeBeurtTooltip'))
                    : t('speeltafel.claimTooltip')
                }
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{t('speeltafel.claimKnop')}</span>
              </button>
            );
          })()}

          <div className="bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1.5 rounded-lg font-sans font-medium min-w-[176px] text-center tabular-nums">
            {t('speeltafel.aanDeBeurtBadge')} <strong>{formatSpelerNaam(aanDeBeurt)}</strong>
          </div>
        </div>
      </div>
      )}

      {/* Double Dummy Solver (DDS) Analyse Paneel (uitsluitend indien expliciet ingeschakeld) */}
      {magDdsTonen && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden transition-all">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 border-b border-slate-200/80">
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <span className="text-emerald-700 font-serif">♦</span> {t('ddsAnalyse.titel')}
              </span>
              {isBezigMetBerekenen && (
                <span
                  data-testid="dds-loading"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 animate-pulse"
                >
                  {t('ddsAnalyse.analyseren')}
                </span>
              )}
              {!isBezigMetBerekenen && ddsResultaat && (
                <span className="text-[11px] text-slate-500 font-mono hidden sm:inline">
                  ({t('ddsAnalyse.nzMax')} <strong className="text-emerald-700">{ddsResultaat.maxSlagenPartij.ns}</strong> · {t('ddsAnalyse.owMax')} <strong className="text-amber-700">{ddsResultaat.maxSlagenPartij.ew}</strong>)
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsDdsOpen((prev) => !prev)}
              className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer shadow-2xs transition-colors"
              aria-expanded={isDdsOpen}
            >
              {isDdsOpen ? t('ddsAnalyse.inklappen') : t('ddsAnalyse.uitklappen')}
            </button>
          </div>

          {isDdsOpen && (
            <div data-testid="dds-panel" className="p-3.5 space-y-3 text-xs">
              {isBezigMetBerekenen && !ddsResultaat && (
                <div className="text-center py-3 text-slate-500 italic">
                  {t('ddsAnalyse.analyserenUitgebreid')}
                </div>
              )}

              {ddsResultaat && (
                <div className="space-y-3">
                  {/* Samenvatting actieve troef */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="text-slate-700">
                      <span className="text-slate-500">{t('ddsAnalyse.troefanalyse')}</span>{' '}
                      <strong className="text-slate-900">
                        {ddsResultaat.troef === 'sans_atout'
                          ? t('ddsAnalyse.sansAtoutVolledig')
                          : `${KLEUR_SYMBOLEN[ddsResultaat.troef as Kleur]} ${KLEUR_VERTALINGEN[taal]?.[ddsResultaat.troef as Kleur]?.naam ?? ddsResultaat.troef}`}
                      </strong>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded">
                        {t('ddsAnalyse.nzMax')} <strong>{ddsResultaat.maxSlagenPartij.ns}</strong> {t('ddsAnalyse.slagenEenheid')}
                      </span>
                      <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded">
                        {t('ddsAnalyse.owMax')} <strong>{ddsResultaat.maxSlagenPartij.ew}</strong> {t('ddsAnalyse.slagenEenheid')}
                      </span>
                    </div>
                  </div>

                  {/* DDS Matrix tabel over alle 5 denominaties en alle 4 spelers */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-center border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-600 text-[11px]">
                          <th className="py-1 px-2 text-left font-semibold">{t('ddsAnalyse.kolomSpeler')}</th>
                          <th className="py-1 px-2 font-bold text-slate-900" title={KLEUR_VERTALINGEN[taal]?.[Kleur.Schoppen]?.naam ?? 'Schoppen'}>♠</th>
                          <th className="py-1 px-2 font-bold text-red-600" title={KLEUR_VERTALINGEN[taal]?.[Kleur.Harten]?.naam ?? 'Harten'}>♥</th>
                          <th className="py-1 px-2 font-bold text-red-600" title={KLEUR_VERTALINGEN[taal]?.[Kleur.Ruiten]?.naam ?? 'Ruiten'}>♦</th>
                          <th className="py-1 px-2 font-bold text-slate-900" title={KLEUR_VERTALINGEN[taal]?.[Kleur.Klaveren]?.naam ?? 'Klaveren'}>♣</th>
                          <th className="py-1 px-2 font-bold text-slate-700" title={t('ddsAnalyse.sansAtoutNaam')}>{t('ddsAnalyse.sansAtoutKort')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono text-xs">
                        {(['north', 'south', 'east', 'west'] as const).map((sp) => {
                          const spelerNl = SPELER_EN_TO_NL[sp];
                          const spelerLabel = formatWindrichting(sp, taal, { volledig: true });
                          const matrix = ddsResultaat.volledigeMatrix.slagen[sp];
                          const isActief = spelerNl === aanDeBeurt;
                          return (
                            <tr
                              key={sp}
                              className={isActief ? 'bg-emerald-50/70 font-bold text-emerald-950' : 'hover:bg-slate-50'}
                            >
                              <td className="py-1 px-2 text-left font-sans text-slate-700">
                                {spelerLabel} {isActief && <span className="text-[10px] text-emerald-600 font-semibold">{t('ddsAnalyse.beurtTag')}</span>}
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
                  {t('ddsAnalyse.nietBeschikbaar')}
                </div>
              )}
            </div>
          )}
        </div>
      )}


      {/* Groene Speeltafel (Felt table arena) */}
      <div
        data-testid="speeltafel-laken"
        data-eindscore-open-handen={eindscoreOverlayContent ? 'true' : undefined}
        onClick={isLaatsteSlag && onBekijkResultaat ? onBekijkResultaat : undefined}
        title={isLaatsteSlag && onBekijkResultaat ? t('speeltafel.klikLakenOfKnopResultaat') : undefined}
        className={`mybridge-laken-fluid relative ${
          isMobielOfTablet
            ? 'p-2 sm:p-2.5 flex-1 min-h-0 h-full flex flex-col'
            : 'p-4 sm:p-5 min-h-[540px]'
        } rounded-2xl bg-[#246637] border-4 border-[#184524] shadow-2xl overflow-hidden ${
          isLaatsteSlag && onBekijkResultaat ? 'cursor-pointer ring-2 ring-amber-400/70' : ''
        }`}
      >
        <div className="absolute inset-0 bg-radial from-[#318549]/70 via-[#246637]/80 to-[#184524]/90 pointer-events-none" />

        {/* Bovenste HUD-strook in normale flow: Spelbadge + Geïntegreerde Hoek-Slagentelling */}
        <div
          className={`relative z-20 flex items-center justify-between gap-2 w-full shrink-0 ${
            isMobielOfTablet ? 'mb-1' : 'mb-2'
          }`}
        >
          <SpelKwetsbaarheidBadge
            boardNumber={boardNumber}
            vulnerability={vulnerability}
            onResetSpelNummer={onResetSpelNummer}
            mensPositie={effectieveMensPositie}
            spelerLijnBadge={spelerLijnBadge}
            compact={isCompactLandscapeMode}
          />
          <div className="inline-flex items-center gap-1.5 shrink-0">
            <div className="relative group">
              <button
                type="button"
                data-testid="bot-systeemkaart-standaard-hoog-btn"
                title={
                  (BOT_SYSTEEMKAART_TEKSTEN[taal] ?? BOT_SYSTEEMKAART_TEKSTEN.nl)
                    .tooltipSamenvatting
                }
                aria-label={
                  (BOT_SYSTEEMKAART_TEKSTEN[taal] ?? BOT_SYSTEEMKAART_TEKSTEN.nl)
                    .knopLabel
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xl bg-[#102b18]/90 hover:bg-[#143820] border border-[#388e53]/80 shadow-md text-[10px] sm:text-[11px] font-semibold text-emerald-100 backdrop-blur-xs cursor-help transition-colors"
              >
                <span aria-hidden="true">🛡️</span>
                <span>
                  {
                    (BOT_SYSTEEMKAART_TEKSTEN[taal] ?? BOT_SYSTEEMKAART_TEKSTEN.nl)
                      .knopLabel
                  }
                </span>
              </button>
              <div
                data-testid="bot-systeemkaart-standaard-hoog-tooltip"
                className="hidden group-hover:block group-focus-within:block absolute right-0 top-full mt-1.5 z-50 w-72 sm:w-80 p-2.5 rounded-xl bg-slate-950/95 border border-emerald-500/40 shadow-xl text-[11px] text-emerald-50 space-y-1.5 pointer-events-none"
              >
                <div className="font-bold text-emerald-300 border-b border-emerald-800/60 pb-1">
                  {
                    (BOT_SYSTEEMKAART_TEKSTEN[taal] ?? BOT_SYSTEEMKAART_TEKSTEN.nl)
                      .knopLabel
                  }
                </div>
                <ul className="list-disc pl-3.5 space-y-1 text-slate-200 leading-snug">
                  {(
                    BOT_SYSTEEMKAART_TEKSTEN[taal] ?? BOT_SYSTEEMKAART_TEKSTEN.nl
                  ).regels.map((regel, idx) => (
                    <li key={idx}>{regel}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div
              data-testid="laken-hoek-slagen-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-xl bg-[#102b18]/90 border border-[#388e53]/80 shadow-md text-[11px] sm:text-xs font-mono font-bold tabular-nums text-emerald-100 backdrop-blur-xs shrink-0"
            >
              <span>{isMobielOfTablet ? slagentellerWijZijTekst : slagentellerDesktopTekst}</span>
            </div>
          </div>
        </div>

        <div
          data-testid={eindscoreOverlayContent ? 'eindscore-laken-open-handen' : undefined}
          className={
            isMobielOfTablet
              ? `relative z-10 w-full flex-1 min-h-0 mx-auto flex flex-col justify-between items-center ${isCompactLandscapeMode ? 'gap-0.5' : 'gap-1'}`
              : 'relative z-10 max-w-5xl mx-auto flex flex-col justify-between items-center gap-4'
          }
        >
          {/* Bovenste Seat (Partner van de menselijke speler) */}
          <div
            data-seat-positie="boven"
            data-windrichting={boven}
            data-winnaar-seat={slagResultaat?.winnaar === boven ? 'true' : undefined}
            data-fixed-seat-row={isMobielOfTablet ? 'true' : undefined}
            className={`text-center w-full shrink-0 ${
              isCompactLandscapeMode ? 'space-y-0.5' : isMobielOfTablet ? 'space-y-1' : 'space-y-1.5'
            }`}
          >
            <div className="flex items-center justify-center gap-1 flex-nowrap h-6 min-h-6 max-h-6 overflow-hidden">
              <div
                className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                  !isMobielOfTablet ? 'min-w-[148px] text-center' : ''
                } ${
                  slagResultaat?.winnaar === boven
                    ? 'bg-amber-400 text-slate-950 font-bold ring-2 ring-amber-200 shadow-md'
                    : aanDeBeurt === boven
                      ? 'bg-emerald-500 text-slate-950 font-bold ring-2 ring-emerald-300 shadow-md'
                      : 'bg-[#143820] text-emerald-200 border border-[#2d6a42]/50'
                }`}
              >
                {formatSpelerNaam(boven)}{aanDeBeurt === boven && !slagResultaat ? t('speeltafel.spelerAanDeBeurtSuffix') : ''}
              </div>
              {slagResultaat?.winnaar === boven && (
                <span
                  data-testid="seat-winnaar-badge"
                  title={t('speeltafel.wintDeSlag', {
                    winnaar: slagResultaat.winnaarLabel,
                    reden: slagResultaat.reden,
                  })}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/95 text-slate-950 text-[10px] font-bold whitespace-nowrap shadow-xs"
                >
                  🏆 {t('speeltafel.slagGewonnenBadge')}
                </span>
              )}
              {getSpelerTypeBadge(boven, effectieveMensPositie, spelerTypes, spelerTypeLabels)}
              {renderRolBadge(boven, effectieveLeider, effectieveDummy, dummyIsGeopend, rolLabels)}
              {isMensPartnerLeider && !isMobielOfTablet && (
                <span className="inline-block px-2 py-0.5 rounded text-[11px] bg-amber-400 text-slate-950 font-bold shadow-xs">
                  {t('speeltafel.handVanBedieningJij', { speler: formatSpelerNaam(boven) })}
                </span>
              )}
            </div>
            {gefilterdeAlleHanden?.[boven] && (
              <div
                data-testid={`${boven.toLowerCase()}-seat-hand`}
                className={
                  isMobielOfTablet
                    ? 'w-full mx-auto'
                    : isBovenOnderContract
                      ? 'space-y-1.5 max-w-4xl mx-auto w-full'
                      : 'max-w-2xl mx-auto'
                }
              >
                {isHandOpenOpTafel({
                  speler: boven,
                  mensPositie: effectieveMensPositie,
                  leider: effectieveLeider,
                  dummy: effectieveDummy,
                  isDummyOpen: dummyIsGeopend,
                  alleHandenOpen,
                }) ? (
                  <div
                    data-single-row-fan={isMobielOfTablet ? 'true' : undefined}
                    style={{
                      height: `${bovenKaartDims.heightPx + (isCompactLandscapeMode ? 6 : 12)}px`,
                    }}
                    className={`flex items-center justify-center gap-1.5 sm:gap-2.5 lg:gap-3 px-1.5 ${
                      isCompactLandscapeMode ? 'py-0.5' : 'py-1'
                    } flex-nowrap overflow-x-visible`}
                  >
                    {gefilterdeAlleHanden[boven].length === 0 ? (
                      <div className="text-xs text-emerald-300/60 italic py-2">
                        {t('speeltafel.geenKaartenMeer')}
                      </div>
                    ) : (
                      groepeerKaartenPerKleur(gefilterdeAlleHanden[boven]).map((groep) => (
                        <div
                          key={`boven-groep-${groep.kleur}`}
                          data-suit-group={groep.kleur}
                          className="inline-flex items-center flex-nowrap"
                        >
                          {groep.kaarten.map((k, idx) => {
                            const isActieveHand = aanDeBeurt === boven;
                            const legaal = isMensAanZetVoorBoven && isKaartLegaalVoorSpeler(k, boven);
                            const isDimmed = isActieveHand && !legaal;
                            const isHinted =
                              isActieveHand &&
                              hintedKaart !== null &&
                              hintedKaart.kleur === k.kleur &&
                              hintedKaart.rang === k.rang;
                            const isGeselecteerd =
                              selectedKaart !== null &&
                              selectedKaart.kleur === k.kleur &&
                              selectedKaart.rang === k.rang;
                            const intraSuitMarginPx = isMobielOfTablet
                              ? Math.min(-6, bovenWaaier.overlapMarginLeftPx)
                              : -14;
                            return (
                              <div
                                key={`${k.kleur}-${k.rang}`}
                                data-testid={isHinted ? 'learning-hinted-card' : undefined}
                                data-selected-lift={isGeselecteerd ? 'true' : undefined}
                                style={{
                                  ...(idx > 0 ? { marginLeft: `${intraSuitMarginPx}px` } : {}),
                                  ...(isGeselecteerd ? { transform: 'translateY(-14px)' } : {}),
                                }}
                                className={`relative inline-flex flex-col items-center transition-transform ${
                                  isHinted ? 'ring-2 ring-indigo-400 rounded-md -translate-y-1.5' : ''
                                }`}
                              >
                                {isHinted && (
                                  <span className="absolute -top-4 z-20 px-1.5 py-0.5 rounded bg-indigo-500 text-white text-[9px] font-bold uppercase tracking-wider shadow-sm">
                                    {t('speeltafel.hintLabel')}
                                  </span>
                                )}
                                <CardComponent
                                  kaart={k}
                                  size="md"
                                  customDimensions={bovenKaartDims}
                                  selected={isHinted || isGeselecteerd}
                                  disabled={!legaal}
                                  dimmed={isDimmed}
                                  onClick={isMensAanZetVoorBoven && legaal ? () => handleKaartKlik(k, boven) : undefined}
                                />
                              </div>
                            );
                          })}
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <div
                    data-single-row-fan={isMobielOfTablet ? 'true' : undefined}
                    style={{
                      height: `${
                        (isMobielOfTablet ? Math.max(40, bovenWaaier.cardHeightPx) : desktopDichteBovenDims.heightPx) +
                        (isCompactLandscapeMode ? 6 : 12)
                      }px`,
                    }}
                    className={`flex items-center justify-center px-1.5 ${
                      isCompactLandscapeMode ? 'py-0.5' : 'py-1'
                    } flex-nowrap overflow-x-visible`}
                  >
                    {gefilterdeAlleHanden[boven].map((_, idx) => (
                      <div
                        key={`dicht-${boven}-${idx}`}
                        style={
                          idx > 0 && bovenWaaier.overlapMarginLeftPx < 0
                            ? { marginLeft: `${bovenWaaier.overlapMarginLeftPx}px` }
                            : idx > 0
                            ? { marginLeft: `${Math.min(4, Math.max(0, bovenWaaier.overlapMarginLeftPx))}px` }
                            : undefined
                        }
                      >
                        <DichteKaart
                          size="sm"
                          customDimensions={isMobielOfTablet ? undefined : desktopDichteBovenDims}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Midden: Links Seat + Centrale Slag (of Eindscore-overlay) + Rechts Seat */}
          <div
            className={
              isMobielOfTablet
                ? 'w-full flex-1 min-h-0 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 sm:gap-2'
                : 'w-full grid grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_auto_minmax(0,1.2fr)] items-center gap-2 lg:gap-3'
            }
          >
            {/* Linker Seat */}
            <div
              data-seat-positie="links"
              data-windrichting={links}
              data-winnaar-seat={slagResultaat?.winnaar === links ? 'true' : undefined}
              data-compact-side-seat={isMobielOfTablet ? 'links' : undefined}
              className={
                isMobielOfTablet
                  ? `flex flex-col items-center justify-center px-1.5 py-1 rounded-xl bg-[#143820]/90 border text-center space-y-1 transition-colors ${
                      slagResultaat?.winnaar === links
                        ? 'border-amber-400 ring-2 ring-amber-400/80'
                        : 'border-[#2d6a42]/60'
                    } ${
                      isZeerSmalScherm
                        ? (isSideOpponentsContract && effectieveDummy === links && dummyIsGeopend ? 'max-w-[82px]' : 'max-w-[68px]')
                        : 'max-w-[92px]'
                    }`
                  : 'text-center md:text-left space-y-1'
              }
            >
              <div className="flex items-center md:justify-start justify-center gap-1 flex-nowrap h-6 min-h-6 max-h-6 overflow-hidden">
                <div
                  className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                    slagResultaat?.winnaar === links
                      ? 'bg-amber-400 text-slate-950 font-bold ring-2 ring-amber-200 shadow-md'
                      : aanDeBeurt === links
                        ? 'bg-emerald-500 text-slate-950 font-bold ring-2 ring-emerald-300 shadow-md'
                        : 'bg-[#143820] text-emerald-200 border border-[#2d6a42]/50'
                  }`}
                >
                  {isMobielOfTablet ? formatSpelerKort(links) : formatSpelerNaam(links)}
                  {!isMobielOfTablet && aanDeBeurt === links && !slagResultaat ? t('speeltafel.spelerAanDeBeurtSuffix') : ''}
                </div>
                {slagResultaat?.winnaar === links && (
                  <span
                    data-testid="seat-winnaar-badge"
                    title={t('speeltafel.wintDeSlag', {
                      winnaar: slagResultaat.winnaarLabel,
                      reden: slagResultaat.reden,
                    })}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/95 text-slate-950 text-[10px] font-bold whitespace-nowrap shadow-xs"
                  >
                    🏆 {!isMobielOfTablet && t('speeltafel.slagGewonnenBadge')}
                    {isMobielOfTablet && <span className="sr-only">{t('speeltafel.slagGewonnenBadge')}</span>}
                  </span>
                )}
                {!isMobielOfTablet && getSpelerTypeBadge(links, effectieveMensPositie, spelerTypes, spelerTypeLabels)}
                {renderRolBadge(links, effectieveLeider, effectieveDummy, dummyIsGeopend, rolLabels)}
              </div>
              {gefilterdeAlleHanden?.[links] && (
                isMobielOfTablet ? (
                  isSideOpponentsContract && effectieveDummy === links && dummyIsGeopend ? (
                    <OwDummyHand
                      kaarten={gefilterdeAlleHanden[links]}
                      isMensAanZet={isMensAanDeBeurt}
                      isKaartLegaal={(k) => isKaartLegaalVoorSpeler(k, links)}
                      onKaartKlik={(k) => handleKaartKlik(k, links)}
                      speler={links}
                      aanDeBeurt={aanDeBeurt}
                      troef={troef}
                      isCompactMobiel={true}
                      isCompactLandscape={isCompactLandscapeMode}
                    />
                  ) : isHandOpenOpTafel({
                    speler: links,
                    mensPositie: effectieveMensPositie,
                    leider: effectieveLeider,
                    dummy: effectieveDummy,
                    isDummyOpen: dummyIsGeopend,
                    alleHandenOpen,
                  }) ? (
                    <div className="min-h-[60px] flex items-center w-full">
                      <CompactOpenZijHand kaarten={gefilterdeAlleHanden[links]} taal={taal} />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center pt-1 min-h-[116px]">
                      {gefilterdeAlleHanden[links].map((_, idx) => (
                        <div
                          key={`dicht-${links}-${idx}`}
                          style={idx > 0 ? { marginTop: '-34px' } : undefined}
                        >
                          <DichteKaart size="sm" />
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <div className="flex items-start content-start gap-1 flex-wrap max-w-sm w-full min-h-[116px]">
                    {isSideOpponentsContract && effectieveDummy === links && dummyIsGeopend ? (
                      <OwDummyHand
                        kaarten={gefilterdeAlleHanden[links]}
                        isMensAanZet={isMensAanDeBeurt}
                        isKaartLegaal={(k) => isKaartLegaalVoorSpeler(k, links)}
                        onKaartKlik={(k) => handleKaartKlik(k, links)}
                        speler={links}
                        aanDeBeurt={aanDeBeurt}
                        troef={troef}
                      />
                    ) : isSideOpponentsContract && effectieveLeider === links && !isHandOpenOpTafel({ speler: links, mensPositie: effectieveMensPositie, leider: effectieveLeider, dummy: effectieveDummy, isDummyOpen: dummyIsGeopend, alleHandenOpen }) ? (
                      <OwLeiderGeslotenHand
                        aantalKaarten={gefilterdeAlleHanden[links].length}
                        gespeeldeKaartenAantal={slagenStand.nz + slagenStand.ow + huidigeSlag.length}
                      />
                    ) : isHandOpenOpTafel({
                      speler: links,
                      mensPositie: effectieveMensPositie,
                      leider: effectieveLeider,
                      dummy: effectieveDummy,
                      isDummyOpen: dummyIsGeopend,
                      alleHandenOpen,
                    }) ? (
                      gefilterdeAlleHanden[links].map((k) => {
                        const isActieveHand = aanDeBeurt === links;
                        const legaal = isKaartLegaalVoorSpeler(k, links);
                        const isDimmed = isActieveHand && !legaal;
                        return (
                          <CardComponent
                            key={`${k.kleur}-${k.rang}`}
                            kaart={k}
                            size="md"
                            customDimensions={zijdeKaartDims}
                            disabled={!legaal}
                            dimmed={isDimmed}
                          />
                        );
                      })
                    ) : (
                      gefilterdeAlleHanden[links].map((_, idx) => (
                        <DichteKaart
                          key={`dicht-${links}-${idx}`}
                          size="sm"
                          customDimensions={zijdeKaartDims}
                        />
                      ))
                    )}
                  </div>
                )
              )}
            </div>

            {/* Centrale Slag (Trick Area) of Eindscore-overlay midden op het laken */}
            {eindscoreOverlayContent ? (
              <div
                data-testid="laken-eindscore-overlay"
                className="flex flex-col items-center justify-center p-2.5 sm:p-3 rounded-2xl bg-slate-900/95 border-2 border-amber-400/70 shadow-2xl text-slate-100 w-full max-w-sm mx-auto max-h-[340px] overflow-y-auto"
              >
                {eindscoreOverlayContent}
              </div>
            ) : (
              <div
                data-testid="centrale-slag-box"
                className={`mybridge-slag-box-fluid relative flex flex-col items-center justify-center p-1 bg-transparent border-0 shadow-none shrink-0 ${
                  isCompactLandscapeMode
                    ? 'w-32'
                    : isMobielOfTablet
                      ? 'w-44'
                      : 'w-60'
                }`}
              >
                {/* Compact, transparant slag-kruis in het midden (zonder box, 0/4-cirkel of dubbele windrichtinglabels) */}
                <div
                  data-testid="windroos-slag"
                  className={`mybridge-windroos-fluid relative grid grid-cols-3 grid-rows-3 gap-1 items-center justify-items-center bg-transparent border-0 shadow-none shrink-0 ${
                    isCompactLandscapeMode
                      ? 'w-32 h-[110px]'
                      : isMobielOfTablet
                        ? 'w-44 h-[156px]'
                        : 'w-60 h-[216px]'
                  }`}
                >
                  {/* Boven (row 1, col 2) */}
                  <div
                    data-windrichting={boven}
                    data-slag-winnaar={slagResultaat?.winnaar === boven ? 'true' : undefined}
                    style={{
                      width: `${slagKaartDims.widthPx}px`,
                      height: `${slagKaartDims.heightPx}px`,
                    }}
                    className={`col-start-2 row-start-1 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
                      slagResultaat?.winnaar === boven ? 'bg-amber-400/20 ring-2 ring-amber-400/80' : ''
                    }`}
                  >
                    {uniekeHuidigeSlag.find((s) => s.speler === boven) ? (
                      <CardComponent
                        kaart={uniekeHuidigeSlag.find((s) => s.speler === boven)!.kaart}
                        size="md"
                        customDimensions={slagKaartDims}
                        selected={slagResultaat?.winnaar === boven}
                      />
                    ) : (
                      <div className="w-full h-full border border-dashed border-emerald-200/20 rounded-md bg-transparent" />
                    )}
                  </div>

                  {/* Links (row 2, col 1) */}
                  <div
                    data-windrichting={links}
                    data-slag-winnaar={slagResultaat?.winnaar === links ? 'true' : undefined}
                    style={{
                      width: `${slagKaartDims.widthPx}px`,
                      height: `${slagKaartDims.heightPx}px`,
                    }}
                    className={`col-start-1 row-start-2 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
                      slagResultaat?.winnaar === links ? 'bg-amber-400/20 ring-2 ring-amber-400/80' : ''
                    }`}
                  >
                    {uniekeHuidigeSlag.find((s) => s.speler === links) ? (
                      <CardComponent
                        kaart={uniekeHuidigeSlag.find((s) => s.speler === links)!.kaart}
                        size="md"
                        customDimensions={slagKaartDims}
                        selected={slagResultaat?.winnaar === links}
                      />
                    ) : (
                      <div className="w-full h-full border border-dashed border-emerald-200/20 rounded-md bg-transparent" />
                    )}
                  </div>

                  {/* Rechts (row 2, col 3) */}
                  <div
                    data-windrichting={rechts}
                    data-slag-winnaar={slagResultaat?.winnaar === rechts ? 'true' : undefined}
                    style={{
                      width: `${slagKaartDims.widthPx}px`,
                      height: `${slagKaartDims.heightPx}px`,
                    }}
                    className={`col-start-3 row-start-2 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
                      slagResultaat?.winnaar === rechts ? 'bg-amber-400/20 ring-2 ring-amber-400/80' : ''
                    }`}
                  >
                    {uniekeHuidigeSlag.find((s) => s.speler === rechts) ? (
                      <CardComponent
                        kaart={uniekeHuidigeSlag.find((s) => s.speler === rechts)!.kaart}
                        size="md"
                        customDimensions={slagKaartDims}
                        selected={slagResultaat?.winnaar === rechts}
                      />
                    ) : (
                      <div className="w-full h-full border border-dashed border-emerald-200/20 rounded-md bg-transparent" />
                    )}
                  </div>

                  {/* Onder (row 3, col 2) */}
                  <div
                    data-windrichting={onder}
                    data-slag-winnaar={slagResultaat?.winnaar === onder ? 'true' : undefined}
                    style={{
                      width: `${slagKaartDims.widthPx}px`,
                      height: `${slagKaartDims.heightPx}px`,
                    }}
                    className={`col-start-2 row-start-3 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
                      slagResultaat?.winnaar === onder ? 'bg-amber-400/20 ring-2 ring-amber-400/80' : ''
                    }`}
                  >
                    {uniekeHuidigeSlag.find((s) => s.speler === onder) ? (
                      <CardComponent
                        kaart={uniekeHuidigeSlag.find((s) => s.speler === onder)!.kaart}
                        size="md"
                        customDimensions={slagKaartDims}
                        selected={slagResultaat?.winnaar === onder}
                      />
                    ) : (
                      <div className="w-full h-full border border-dashed border-emerald-200/20 rounded-md bg-transparent" />
                    )}
                  </div>
                </div>

                {/* Vaste niet-verspringende ruimte (h-7) en zwevende actieknop zodat de tafel nooit verspringt */}
                <div className="relative h-7 min-h-7 max-h-7 flex items-center justify-center w-full shrink-0 overflow-visible">
                  {slagResultaat && ((isLaatsteSlag && onBekijkResultaat) || onVolgendeSlag) && (
                    <div
                      data-testid="centrale-slag-melding"
                      className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-center z-20 pointer-events-auto"
                    >
                      {isLaatsteSlag && onBekijkResultaat ? (
                        <button
                          type="button"
                          data-testid="centrale-bekijk-resultaat-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onBekijkResultaat();
                          }}
                          className="px-3 py-0.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-full text-[11px] font-bold cursor-pointer shadow-md transition-colors shrink-0 whitespace-nowrap"
                        >
                          {t('speeltafel.bekijkResultaat')}
                        </button>
                      ) : (
                        onVolgendeSlag && (
                          <button
                            type="button"
                            data-testid="volgende-slag-btn"
                            onClick={onVolgendeSlag}
                            className="px-3 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full text-[11px] font-semibold cursor-pointer shadow-md transition-colors shrink-0 whitespace-nowrap"
                          >
                            {t('speeltafel.volgendeSlag')}
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Rechter Seat */}
            <div
              data-seat-positie="rechts"
              data-windrichting={rechts}
              data-winnaar-seat={slagResultaat?.winnaar === rechts ? 'true' : undefined}
              data-compact-side-seat={isMobielOfTablet ? 'rechts' : undefined}
              className={
                isMobielOfTablet
                  ? `flex flex-col items-center justify-center px-1.5 py-1 rounded-xl bg-[#143820]/90 border text-center space-y-1 transition-colors ${
                      slagResultaat?.winnaar === rechts
                        ? 'border-amber-400 ring-2 ring-amber-400/80'
                        : 'border-[#2d6a42]/60'
                    } ${
                      isZeerSmalScherm
                        ? (isSideOpponentsContract && effectieveDummy === rechts && dummyIsGeopend ? 'max-w-[82px]' : 'max-w-[68px]')
                        : 'max-w-[92px]'
                    }`
                  : 'text-center md:text-right space-y-1'
              }
            >
              <div className="flex items-center md:justify-end justify-center gap-1 flex-nowrap h-6 min-h-6 max-h-6 overflow-hidden">
                {renderRolBadge(rechts, effectieveLeider, effectieveDummy, dummyIsGeopend, rolLabels)}
                {!isMobielOfTablet && getSpelerTypeBadge(rechts, effectieveMensPositie, spelerTypes, spelerTypeLabels)}
                {slagResultaat?.winnaar === rechts && (
                  <span
                    data-testid="seat-winnaar-badge"
                    title={t('speeltafel.wintDeSlag', {
                      winnaar: slagResultaat.winnaarLabel,
                      reden: slagResultaat.reden,
                    })}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/95 text-slate-950 text-[10px] font-bold whitespace-nowrap shadow-xs"
                  >
                    🏆 {!isMobielOfTablet && t('speeltafel.slagGewonnenBadge')}
                    {isMobielOfTablet && <span className="sr-only">{t('speeltafel.slagGewonnenBadge')}</span>}
                  </span>
                )}
                <div
                  className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                    slagResultaat?.winnaar === rechts
                      ? 'bg-amber-400 text-slate-950 font-bold ring-2 ring-amber-200 shadow-md'
                      : aanDeBeurt === rechts
                        ? 'bg-emerald-500 text-slate-950 font-bold ring-2 ring-emerald-300 shadow-md'
                        : 'bg-[#143820] text-emerald-200 border border-[#2d6a42]/50'
                  }`}
                >
                  {isMobielOfTablet ? formatSpelerKort(rechts) : formatSpelerNaam(rechts)}
                  {!isMobielOfTablet && aanDeBeurt === rechts && !slagResultaat ? t('speeltafel.spelerAanDeBeurtSuffix') : ''}
                </div>
              </div>
              {gefilterdeAlleHanden?.[rechts] && (
                isMobielOfTablet ? (
                  isSideOpponentsContract && effectieveDummy === rechts && dummyIsGeopend ? (
                    <OwDummyHand
                      kaarten={gefilterdeAlleHanden[rechts]}
                      isMensAanZet={isMensAanDeBeurt}
                      isKaartLegaal={(k) => isKaartLegaalVoorSpeler(k, rechts)}
                      onKaartKlik={(k) => handleKaartKlik(k, rechts)}
                      speler={rechts}
                      aanDeBeurt={aanDeBeurt}
                      troef={troef}
                      isCompactMobiel={true}
                      isCompactLandscape={isCompactLandscapeMode}
                    />
                  ) : isHandOpenOpTafel({
                    speler: rechts,
                    mensPositie: effectieveMensPositie,
                    leider: effectieveLeider,
                    dummy: effectieveDummy,
                    isDummyOpen: dummyIsGeopend,
                    alleHandenOpen,
                  }) ? (
                    <div className="min-h-[60px] flex items-center w-full">
                      <CompactOpenZijHand kaarten={gefilterdeAlleHanden[rechts]} taal={taal} />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center pt-1 min-h-[116px]">
                      {gefilterdeAlleHanden[rechts].map((_, idx) => (
                        <div
                          key={`dicht-${rechts}-${idx}`}
                          style={idx > 0 ? { marginTop: '-34px' } : undefined}
                        >
                          <DichteKaart size="sm" />
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <div className="flex items-start justify-end content-start gap-1 flex-wrap max-w-sm w-full min-h-[116px]">
                    {isSideOpponentsContract && effectieveDummy === rechts && dummyIsGeopend ? (
                      <OwDummyHand
                        kaarten={gefilterdeAlleHanden[rechts]}
                        isMensAanZet={isMensAanDeBeurt}
                        isKaartLegaal={(k) => isKaartLegaalVoorSpeler(k, rechts)}
                        onKaartKlik={(k) => handleKaartKlik(k, rechts)}
                        speler={rechts}
                        aanDeBeurt={aanDeBeurt}
                        troef={troef}
                      />
                    ) : isSideOpponentsContract && effectieveLeider === rechts && !isHandOpenOpTafel({ speler: rechts, mensPositie: effectieveMensPositie, leider: effectieveLeider, dummy: effectieveDummy, isDummyOpen: dummyIsGeopend, alleHandenOpen }) ? (
                      <OwLeiderGeslotenHand
                        aantalKaarten={gefilterdeAlleHanden[rechts].length}
                        gespeeldeKaartenAantal={slagenStand.nz + slagenStand.ow + huidigeSlag.length}
                      />
                    ) : isHandOpenOpTafel({
                      speler: rechts,
                      mensPositie: effectieveMensPositie,
                      leider: effectieveLeider,
                      dummy: effectieveDummy,
                      isDummyOpen: dummyIsGeopend,
                      alleHandenOpen,
                    }) ? (
                      gefilterdeAlleHanden[rechts].map((k) => {
                        const isActieveHand = aanDeBeurt === rechts;
                        const legaal = isKaartLegaalVoorSpeler(k, rechts);
                        const isDimmed = isActieveHand && !legaal;
                        return (
                          <CardComponent
                            key={`${k.kleur}-${k.rang}`}
                            kaart={k}
                            size="md"
                            customDimensions={zijdeKaartDims}
                            disabled={!legaal}
                            dimmed={isDimmed}
                          />
                        );
                      })
                    ) : (
                      gefilterdeAlleHanden[rechts].map((_, idx) => (
                        <DichteKaart
                          key={`dicht-${rechts}-${idx}`}
                          size="sm"
                          customDimensions={zijdeKaartDims}
                        />
                      ))
                    )}
                  </div>
                )
              )}
            </div>
          </div>

          {/* Vaste Hand van menselijke speler onderaan het speelvilt */}
          <div
            data-seat-positie="onder"
            data-windrichting={onder}
            data-winnaar-seat={slagResultaat?.winnaar === onder ? 'true' : undefined}
            data-fixed-seat-row={isMobielOfTablet ? 'true' : undefined}
            className={`text-center w-full shrink-0 ${
              isCompactLandscapeMode ? 'space-y-0.5' : isMobielOfTablet ? 'space-y-1' : 'space-y-1.5'
            }`}
          >
            <div className="flex items-center justify-center gap-1 flex-nowrap h-6 min-h-6 max-h-6 overflow-hidden">
              <div
                className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                  !isMobielOfTablet ? 'min-w-[148px] text-center' : ''
                } ${
                  slagResultaat?.winnaar === onder
                    ? 'bg-amber-400 text-slate-950 font-bold ring-2 ring-amber-200 shadow-md'
                    : aanDeBeurt === onder
                      ? 'bg-emerald-500 text-slate-950 font-bold ring-2 ring-emerald-300 shadow-md'
                      : 'bg-[#143820] text-emerald-200 border border-[#2d6a42]/50'
                }`}
              >
                {formatSpelerNaam(onder)}{aanDeBeurt === onder && !slagResultaat ? t('speeltafel.spelerAanDeBeurtSuffix') : ''}
              </div>
              {slagResultaat?.winnaar === onder && (
                <span
                  data-testid="seat-winnaar-badge"
                  title={t('speeltafel.wintDeSlag', {
                    winnaar: slagResultaat.winnaarLabel,
                    reden: slagResultaat.reden,
                  })}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/95 text-slate-950 text-[10px] font-bold whitespace-nowrap shadow-xs"
                >
                  🏆 {t('speeltafel.slagGewonnenBadge')}
                </span>
              )}
              {getSpelerTypeBadge(onder, effectieveMensPositie, spelerTypes, spelerTypeLabels)}
              {renderRolBadge(onder, effectieveLeider, effectieveDummy, dummyIsGeopend, rolLabels)}
            </div>

            {/* Speelbare hand van onderste speler (Zuid of West) — direct op het groene laken zonder omkaderd binnenvak */}
            <div
              className={isMobielOfTablet ? 'w-full mx-auto' : 'max-w-4xl mx-auto'}
              data-testid={`${onder.toLowerCase()}-seat-hand`}
            >
              <div
                data-single-row-fan={isMobielOfTablet ? 'true' : undefined}
                style={{
                  height: `${onderKaartDims.heightPx + (isCompactLandscapeMode ? 8 : 14)}px`,
                }}
                className={`mybridge-hand-fan flex items-center justify-center gap-1.5 sm:gap-2.5 lg:gap-3 px-1.5 ${
                  isCompactLandscapeMode ? 'py-0.5' : 'py-1'
                } flex-nowrap overflow-x-visible`}
              >
                {gesorteerdeOnderHand.length === 0 ? (
                  <div className="text-xs text-emerald-300/60 italic py-2">
                    {t('speeltafel.geenKaartenMeer')}
                  </div>
                ) : (
                  groepeerKaartenPerKleur(gesorteerdeOnderHand).map((groep) => (
                    <div
                      key={`onder-groep-${groep.kleur}`}
                      data-suit-group={groep.kleur}
                      className="inline-flex items-center flex-nowrap"
                    >
                      {groep.kaarten.map((k, idx) => {
                        const isActieveHand = aanDeBeurt === onder;
                        const legaal = isMensAanZetVoorOnder && isKaartLegaalVoorSpeler(k, onder);
                        const isDimmed = isActieveHand && !legaal;
                        const isHinted =
                          isActieveHand &&
                          hintedKaart !== null &&
                          hintedKaart.kleur === k.kleur &&
                          hintedKaart.rang === k.rang;
                        const isGeselecteerd =
                          selectedKaart !== null &&
                          selectedKaart.kleur === k.kleur &&
                          selectedKaart.rang === k.rang;
                        const intraSuitMarginPx = isMobielOfTablet
                          ? Math.min(-6, onderWaaier.overlapMarginLeftPx)
                          : -14;
                        return (
                          <div
                            key={`${k.kleur}-${k.rang}`}
                            data-testid={isHinted ? 'learning-hinted-card' : undefined}
                            data-selected-lift={isGeselecteerd ? 'true' : undefined}
                            style={{
                              ...(idx > 0 ? { marginLeft: `${intraSuitMarginPx}px` } : {}),
                              ...(isGeselecteerd ? { transform: 'translateY(-14px)' } : {}),
                            }}
                            className={`relative inline-flex flex-col items-center transition-transform ${
                              isHinted ? 'ring-2 ring-indigo-400 rounded-md -translate-y-1.5' : ''
                            }`}
                          >
                            {isHinted && (
                              <span className="absolute -top-4 z-20 px-1.5 py-0.5 rounded bg-indigo-500 text-white text-[9px] font-bold uppercase tracking-wider shadow-sm">
                                {t('speeltafel.hintLabel')}
                              </span>
                            )}
                            <CardComponent
                              kaart={k}
                              size="md"
                              customDimensions={onderKaartDims}
                              selected={isHinted || isGeselecteerd}
                              disabled={!legaal}
                              dimmed={isDimmed}
                              onClick={isMensAanZetVoorOnder && legaal ? () => handleKaartKlik(k, onder) : undefined}
                            />
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
