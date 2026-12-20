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
import {
  getStoredPreferences,
  type KaartRugOptie,
  type KaartWeergaveModus,
} from '../../utils/playerPreferences';
import { userPreferencesStore } from '../../stores/userPreferencesStore';

import {
  ChevronsLeftRight,
  ChevronsRightLeft,
  Eye,
  Flag,
  RotateCcw,
  Search,
  Shield,
  X,
} from 'lucide-react';
import type { Vulnerability } from '../../types/dealer';
import { useTranslation } from '../../i18n';
import { formatWindrichting } from '../../i18n/bridgeFormat';
import { bepaalTafelPosities } from '../../engine/tournament/multiplexClubRotation';
import {
  berekenDesktopSpeeltafelMaten,
  berekenGegroepeerdeHandWaaier,
  berekenDummyRijOverlap,
  berekenIntraSuitKaartOverlapPx,
  berekenSmartphoneSpeeltafelMaten,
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
  contractKort?: string;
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
  extraOnderRuimtePx?: number;
  taal?: 'nl' | 'en' | 'fr';
  kaartWeergaveModus?: KaartWeergaveModus;
  onToggleKaartWeergaveModus?: () => void;
}

export const BOT_SYSTEEMKAART_TEKSTEN = {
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
  contractKort,
  onResetSpelNummer,
  spelerLijnBadge,
  compact = false,
}: {
  boardNumber?: number;
  vulnerability?: Vulnerability;
  contractKort?: string;
  onResetSpelNummer?: () => void;
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  spelerLijnBadge?: string;
  compact?: boolean;
}): ReactElement {
  const { t } = useTranslation();

  const kwetsbaarheidTekst =
    vulnerability === 'NS'
      ? t('speeltafel.kwetsbaarheidNS')
      : vulnerability === 'EW'
        ? t('speeltafel.kwetsbaarheidEW')
        : vulnerability === 'All'
          ? t('speeltafel.kwetsbaarheidAll')
          : t('speeltafel.kwetsbaarheidNone');

  return (
    <div
      data-testid="speeltafel-spel-kwetsbaarheid"
      className={`inline-flex items-center gap-1.5 rounded-lg bg-[#0f2917]/95 border border-emerald-400/45 shadow-md text-emerald-50 select-none min-w-0 max-w-full shrink overflow-hidden tabular-nums ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <span className="font-bold text-white whitespace-nowrap tabular-nums">
        #{boardNumber}
      </span>
      <span className="text-emerald-300/60" aria-hidden="true">
        ·
      </span>
      <span
        className={`inline-flex items-center px-1.5 py-0 rounded font-semibold whitespace-nowrap ${
          compact ? 'text-[10px]' : 'text-[11px]'
        } ${
          vulnerability === 'None'
            ? 'bg-emerald-700/90 text-emerald-100'
            : 'bg-[#C81E1E] text-white'
        }`}
      >
        {kwetsbaarheidTekst}
      </span>
      {contractKort && (
        <>
          <span className="text-emerald-300/60" aria-hidden="true">
            ·
          </span>
          <span
            data-testid="speeltafel-contract-kort"
            className="font-mono font-bold text-amber-300 whitespace-nowrap tabular-nums"
          >
            {contractKort}
          </span>
        </>
      )}
      {spelerLijnBadge && (
        <span
          data-testid="playtable-speler-lijn-badge"
          className={`inline-flex items-center px-1.5 py-0 rounded bg-amber-400/20 text-amber-200 border border-amber-400/40 font-bold whitespace-nowrap ${
            compact ? 'text-[10px]' : 'text-[11px]'
          }`}
        >
          {spelerLijnBadge}
        </span>
      )}
      {!compact && boardNumber > 1 && onResetSpelNummer && (
        <button
          type="button"
          data-testid="reset-spelnummer-btn"
          onClick={(e) => {
            e.stopPropagation();
            onResetSpelNummer();
          }}
          title={t('speeltafel.resetSpelNummerTooltip')}
          aria-label={t('speeltafel.resetSpelNummerTooltip')}
          className="ml-0.5 p-0.5 rounded-md text-emerald-200/75 hover:text-white hover:bg-emerald-700/70 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function haalInitieleDealHand(
  deal: Deal | undefined,
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West'
): readonly Card[] | undefined {
  if (!deal) return undefined;
  switch (speler) {
    case 'Noord':
      return deal.north;
    case 'Oost':
      return deal.east;
    case 'Zuid':
      return deal.south;
    case 'West':
      return deal.west;
  }
}

function kaartSleutel(k: Card): string {
  return `${k.kleur}-${k.rang}`;
}

function pastInInitieleHand(
  actief: readonly Card[],
  initieel: readonly Card[] | undefined
): initieel is readonly Card[] {
  if (!initieel || initieel.length === 0 || actief.length === 0) {
    return false;
  }
  const bronSet = new Set(initieel.map(kaartSleutel));
  return actief.every((k) => bronSet.has(kaartSleutel(k)));
}

function OwDummyHand({
  kaarten,
  initieleKaarten,
  isMensAanZet,
  isKaartLegaal,
  onKaartKlik,
  speler,
  aanDeBeurt,
  troef = null,
  isCompactMobiel = false,
  isCompactLandscape = false,
  maxRijBreedtePx,
  kaartDimsOverride,
  testId,
  rijTestIdPrefix,
}: {
  kaarten: readonly Card[];
  initieleKaarten?: readonly Card[];
  isMensAanZet?: boolean;
  isKaartLegaal?: (k: Card, speler: string) => boolean;
  onKaartKlik?: (k: Card, speler: string) => void;
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  aanDeBeurt?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  troef?: Kleur | null;
  isCompactMobiel?: boolean;
  isCompactLandscape?: boolean;
  maxRijBreedtePx?: number;
  kaartDimsOverride?: { widthPx: number; heightPx: number };
  testId?: string;
  rijTestIdPrefix?: string;
}): ReactElement {
  // Law 41D (Dummy's Hand)
  const suits = bepaalDummyKleurVolgorde(speler, troef);
  const suitNames: Record<Kleur, string> = {
    [Kleur.Schoppen]: 'Schoppen',
    [Kleur.Harten]: 'Harten',
    [Kleur.Ruiten]: 'Ruiten',
    [Kleur.Klaveren]: 'Klaveren',
  };

  const cardDims =
    kaartDimsOverride ??
    (isCompactMobiel
      ? isCompactLandscape
        ? { widthPx: 31, heightPx: 48 }
        : { widthPx: 55, heightPx: 85 }
      : { widthPx: 82, heightPx: 128 });

  const effectieveMaxRijBreedte =
    maxRijBreedtePx ?? (isCompactMobiel ? (isCompactLandscape ? 200 : 136) : 340);

  const gebruikVasteSlots = pastInInitieleHand(kaarten, initieleKaarten);
  const actieveKeys = useMemo(() => new Set(kaarten.map(kaartSleutel)), [kaarten]);
  const slotBronKaarten = useMemo(
    () => (gebruikVasteSlots ? sorteerDummyKaarten([...initieleKaarten], speler, troef) : kaarten),
    [gebruikVasteSlots, initieleKaarten, kaarten, speler, troef]
  );

  return (
    <div
      data-testid={testId ?? 'ow-dummy-4-rijen'}
      className={
        isCompactMobiel
          ? 'space-y-0.5 w-fit max-w-full min-w-0 overflow-hidden px-0.5 py-0.5'
          : 'space-y-0.5 w-fit max-w-full min-w-0 overflow-hidden px-1 py-0.5'
      }
    >
      {suits.map((kleur) => {
        const suitSlotKaarten = slotBronKaarten.filter((k) => k.kleur === kleur);
        const basisOverlapPx = berekenDummyRijOverlap(
          effectieveMaxRijBreedte,
          suitSlotKaarten.length,
          cardDims.widthPx
        );
        const overlapMarginPx =
          suitSlotKaarten.length >= 4 ? Math.min(-14, basisOverlapPx) : basisOverlapPx;
        const berekendeRijBreedtePx =
          suitSlotKaarten.length <= 1
            ? cardDims.widthPx
            : Math.min(
                effectieveMaxRijBreedte,
                cardDims.widthPx +
                  (suitSlotKaarten.length - 1) * (cardDims.widthPx + overlapMarginPx)
              );

        return (
          <div
            key={kleur}
            data-testid={`${rijTestIdPrefix ?? 'ow-dummy-rij'}-${suitNames[kleur]}`}
            style={{
              height: `${cardDims.heightPx}px`,
              minHeight: `${cardDims.heightPx}px`,
              width: `${berekendeRijBreedtePx}px`,
              maxWidth: `${effectieveMaxRijBreedte}px`,
              minWidth: `${cardDims.widthPx}px`,
            }}
            className="flex items-center min-w-0"
          >
            <div className="flex items-center flex-nowrap min-w-0">
              {suitSlotKaarten.length === 0
                ? null
                : suitSlotKaarten.map((k, idx) => {
                    const isAanwezig = !gebruikVasteSlots || actieveKeys.has(kaartSleutel(k));
                    if (!isAanwezig) {
                      return (
                        <div
                          key={`${k.kleur}-${k.rang}`}
                          aria-hidden="true"
                          data-kaart-slot-leeg="true"
                          style={{
                            width: `${cardDims.widthPx}px`,
                            height: `${cardDims.heightPx}px`,
                            ...(idx > 0 ? { marginLeft: `${overlapMarginPx}px` } : {}),
                          }}
                          className="invisible pointer-events-none shrink-0"
                        />
                      );
                    }
                    const isActieveHand = speler === aanDeBeurt;
                    const legaal = isMensAanZet && isKaartLegaal?.(k, speler);
                    const isDimmed = isActieveHand && !legaal;
                    return (
                      <div
                        key={`${k.kleur}-${k.rang}`}
                        style={idx > 0 ? { marginLeft: `${overlapMarginPx}px` } : undefined}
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
                  })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CompacteGeslotenHand({
  speler,
  aantalKaarten,
  kaartRug,
  compact = false,
  compactLandscape = false,
  desktopRuim = false,
  customDimensions,
  ariaAantalTekst,
}: {
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  aantalKaarten: number;
  kaartRug?: KaartRugOptie;
  compact?: boolean;
  compactLandscape?: boolean;
  desktopRuim?: boolean;
  customDimensions?: { widthPx: number; heightPx: number };
  ariaAantalTekst: string;
}): ReactElement {
  const kaartDims = customDimensions
    ? customDimensions
    : compactLandscape
      ? { widthPx: 23, heightPx: 36 }
      : compact
        ? { widthPx: 30, heightPx: 46 }
        : desktopRuim
          ? { widthPx: 50, heightPx: 77 }
          : { widthPx: 39, heightPx: 60 };
  const zichtbareLagen = Math.min(3, Math.max(0, aantalKaarten));
  const stapelBreedte = kaartDims.widthPx + 14;
  const stapelHoogte = kaartDims.heightPx + 4;

  return (
    <div
      data-testid={`gesloten-hand-stapel-${speler.toLowerCase()}`}
      aria-label={ariaAantalTekst}
      className="inline-flex flex-col items-center justify-center gap-1 select-none shrink-0"
    >
      <div
        style={{ width: `${stapelBreedte}px`, height: `${stapelHoogte}px` }}
        className="relative flex items-center justify-center"
      >
        {aantalKaarten === 0 ? null : (
          <>
            {Array.from({ length: zichtbareLagen }).map((_, idx) => {
              const offset = idx - (zichtbareLagen - 1) / 2;
              const translateX = Math.round(offset * 5);
              const rotateDeg = Math.round(offset * 6);
              return (
                <div
                  key={`stapel-${speler}-${idx}`}
                  style={{
                    transform: `translateX(${translateX}px) rotate(${rotateDeg}deg)`,
                    zIndex: idx + 1,
                  }}
                  className="absolute shadow-md rounded-md"
                >
                  <DichteKaart size="sm" customDimensions={kaartDims} kaartRug={kaartRug} />
                </div>
              );
            })}
            <span
              data-testid={`gesloten-hand-teller-${speler.toLowerCase()}`}
              className="absolute -bottom-1 -right-1 z-20 inline-flex items-center justify-center min-w-[22px] h-[18px] px-1 rounded-full bg-[#102b18]/95 border border-emerald-400/50 text-[10px] font-mono font-bold tabular-nums text-emerald-50 shadow-sm"
            >
              {aantalKaarten}
            </span>
          </>
        )}
      </div>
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

function SeatLabel({
  speler,
  displayTekst,
  isAanDeBeurt,
  compactLandscape = false,
}: {
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  displayTekst: string;
  isAanDeBeurt: boolean;
  compactLandscape?: boolean;
}): ReactElement {
  return (
    <div
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 rounded-full bg-[#143820]/85 border border-transparent ring-1 transition-colors shrink-0 ${
        compactLandscape ? 'h-5 min-h-5 max-h-5' : 'h-6 min-h-6 max-h-6'
      } ${isAanDeBeurt ? 'ring-amber-400/50' : 'ring-transparent'}`}
    >
      <span
        data-testid={`seat-beurt-indicator-${speler.toLowerCase()}`}
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 transition-opacity ${
          isAanDeBeurt ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <span
        className={`${
          compactLandscape ? 'text-[10px]' : 'text-[11px]'
        } uppercase tracking-wider whitespace-nowrap transition-colors ${
          isAanDeBeurt
            ? 'text-amber-300 font-bold'
            : 'text-emerald-200/75 font-semibold'
        }`}
      >
        {displayTekst}
      </span>
    </div>
  );
}

function TegenstanderSysteemkaartPopover({
  speler,
  zijde,
  taal,
  kortLabel,
  sluitLabel,
  isOpen,
  onOpen,
  onSluit,
  isMobielOfTablet = false,
}: {
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  zijde: 'links' | 'rechts';
  taal: 'nl' | 'en' | 'fr';
  kortLabel: string;
  sluitLabel: string;
  isOpen: boolean;
  onOpen: () => void;
  onSluit: () => void;
  isMobielOfTablet?: boolean;
}): ReactElement {
  const tekst = BOT_SYSTEEMKAART_TEKSTEN[taal] ?? BOT_SYSTEEMKAART_TEKSTEN.nl;
  const posClass = isMobielOfTablet
    ? zijde === 'links'
      ? 'left-0'
      : 'right-0'
    : zijde === 'links'
      ? 'left-0 md:left-auto md:right-0'
      : 'right-0 md:right-auto md:left-0';
  return (
    <div
      data-testid={`bot-systeemkaart-popover-${speler.toLowerCase()}`}
      className={`absolute top-full mt-1.5 z-40 ${posClass}`}
    >
      <button
        type="button"
        data-testid={`bot-systeemkaart-short-btn-${speler.toLowerCase()}`}
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/95 dark:bg-slate-950/95 hover:bg-emerald-50 dark:hover:bg-slate-900 border border-emerald-600/40 dark:border-emerald-500/50 shadow-lg text-[11px] font-semibold text-[#163E23] dark:text-emerald-200 whitespace-nowrap cursor-pointer transition-opacity duration-150 ${
          isOpen
            ? 'invisible opacity-0 pointer-events-none'
            : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto'
        }`}
      >
        <Shield className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" />
        <span>{kortLabel}</span>
      </button>

      <div
        role="tooltip"
        data-testid={`bot-systeemkaart-detail-${speler.toLowerCase()}`}
        onClick={(e) => e.stopPropagation()}
        className={`absolute top-0 ${
          zijde === 'links' ? 'left-0 md:left-auto md:right-0' : 'right-0 md:right-auto md:left-0'
        } w-64 sm:w-72 p-3 rounded-xl bg-white/95 dark:bg-slate-950/95 border border-emerald-600/35 dark:border-emerald-500/40 shadow-2xl text-left text-[11px] text-slate-800 dark:text-emerald-50 space-y-1.5 transition-opacity duration-150 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'invisible opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5 font-bold text-[#163E23] dark:text-emerald-300 border-b border-slate-200 dark:border-emerald-800/60 pb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <Shield className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" />
            <span className="truncate">{tekst.knopLabel}</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSluit();
            }}
            aria-label={sluitLabel}
            title={sluitLabel}
            className="p-0.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-200 leading-snug">
          {tekst.regels.map((regel, idx) => (
            <li key={idx}>{regel}</li>
          ))}
        </ul>
      </div>
    </div>
  );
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
        sm: 'w-[26px] h-10 rounded',
        md: 'w-9 h-14 rounded-md',
        lg: 'w-[51px] h-20 rounded-lg',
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
      className={`relative inline-flex items-center justify-center bg-white/90 border-0 ring-1 ring-slate-200/75 shadow-sm select-none overflow-hidden shrink-0 ${sizeClasses}`}
    >
      <img
        src={getCardBackPath(rug)}
        alt={geslotenLabel}
        className="w-full h-full object-cover rounded-[inherit] brightness-[0.94] contrast-[1.04] saturate-[0.82]"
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
  contractKort,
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
  containerBreedtePx,
  containerHoogtePx,
  initialSelectedKaart = null,
  kaartSpeelModus = 'een-tik',
  eindscoreOverlayContent = null,
  renderedInsideGameTable = false,
  extraOnderRuimtePx = 0,
  taal: taalProp,
  kaartWeergaveModus: kaartWeergaveModusProp,
  onToggleKaartWeergaveModus,
}: PlayTableProps): ReactElement {
  const effectieveContainerBreedtePx =
    containerBreedtePx ?? (isMobielOfTablet ? 390 : 1440);
  const effectieveContainerHoogtePx =
    containerHoogtePx ?? (isMobielOfTablet ? 844 : 1200);
  const { t, taal: i18nTaal } = useTranslation();
  const taal = taalProp ?? i18nTaal;
  const displayContract = contract ?? t('speeltafel.geenContractIngesteld');
  const formatSpelerNaam = (speler: 'Noord' | 'Oost' | 'Zuid' | 'West') =>
    formatWindrichting(SPELER_NL_TO_EN[speler], taal, { volledig: true });
  const formatSpelerKort = (speler: 'Noord' | 'Oost' | 'Zuid' | 'West') =>
    formatWindrichting(SPELER_NL_TO_EN[speler], taal);
  const customSpelerNaam = (getStoredPreferences().playerName ?? '').trim();
  const [storeKaartWeergaveModus, setStoreKaartWeergaveModus] = useState<KaartWeergaveModus>(
    () =>
      userPreferencesStore.haalVoorkeurenOp().kaartWeergaveModus ??
      getStoredPreferences().kaartWeergaveModus ??
      'overlappend'
  );
  useEffect(() => {
    return userPreferencesStore.abonneer(() => {
      setStoreKaartWeergaveModus(
        userPreferencesStore.haalVoorkeurenOp().kaartWeergaveModus ?? 'overlappend'
      );
    });
  }, []);
  const effectieveKaartWeergave: KaartWeergaveModus =
    kaartWeergaveModusProp ?? storeKaartWeergaveModus;
  const isKaartWeergaveOverlappend = effectieveKaartWeergave === 'overlappend';
  const handleToggleKaartWeergave = () => {
    if (onToggleKaartWeergaveModus) {
      onToggleKaartWeergaveModus();
      return;
    }
    const volgende: KaartWeergaveModus = isKaartWeergaveOverlappend
      ? 'gespreid'
      : 'overlappend';
    setStoreKaartWeergaveModus(volgende);
    userPreferencesStore.werkVoorkeurenBij({ kaartWeergaveModus: volgende });
  };
  const kaartWeergaveToggleLabel = isKaartWeergaveOverlappend
    ? t('speeltafel.kaartWeergaveToggleNaarGespreid')
    : t('speeltafel.kaartWeergaveToggleNaarOverlappend');
  const [actueleTrickDelayMs, setActueleTrickDelayMs] = useState<number>(trickDelayMs);
  const [actueleSlagDelayModus, setActueleSlagDelayModus] = useState<'automatisch' | 'handmatig'>(
    slagDelayModus ?? getStoredPreferences().slagDelayModus ?? 'automatisch'
  );
  const [isLaatsteSlagOpen, setIsLaatsteSlagOpen] = useState<boolean>(false);
  const [isEindscoreOverlayMinimized, setIsEindscoreOverlayMinimized] = useState<boolean>(false);
  const [openSysteemkaartSpeler, setOpenSysteemkaartSpeler] = useState<
    'Noord' | 'Oost' | 'Zuid' | 'West' | null
  >(null);
  const [selectedKaart, setSelectedKaart] = useState<Card | null>(initialSelectedKaart);
  const heeftEindscoreOverlay = Boolean(eindscoreOverlayContent);
  useEffect(() => {
    setIsEindscoreOverlayMinimized(false);
  }, [heeftEindscoreOverlay, boardNumber, contract]);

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

  // Verzamel unieke sleutels van kaarten die in huidigeSlag liggen (op eindresultaat met open handen alle 13 kaarten tonen)
  const gespeeldeSlagKeys = useMemo(() => {
    if (eindscoreOverlayContent) {
      return new Set<string>();
    }
    return new Set(uniekeHuidigeSlag.map((b) => `${b.kaart.kleur}-${b.kaart.rang}`));
  }, [eindscoreOverlayContent, uniekeHuidigeSlag]);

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

  // Sneltoets Enter/Spatie om direct naar de volgende slag of einduitslag te gaan
  useEffect(() => {
    if (!slagResultaat || eindscoreOverlayContent) {
      return;
    }
    const actie =
      isLaatsteSlag && onBekijkResultaat
        ? onBekijkResultaat
        : onVolgendeSlag;
    if (!actie) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ' && event.code !== 'Space') {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) {
        return;
      }
      event.preventDefault();
      actie();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [slagResultaat, isLaatsteSlag, onBekijkResultaat, onVolgendeSlag, eindscoreOverlayContent]);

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

  const heeftOnafgemaakteSlag = huidigeSlag.length > 0 && huidigeSlag.length < 4;
  const isCompactLandscapeMode =
    isMobielOfTablet &&
    effectieveContainerHoogtePx <= 540 &&
    effectieveContainerBreedtePx > effectieveContainerHoogtePx;

  const heeftOpenZijHand = isSideOpponentsContract || alleHandenOpen;

  const desktopMaten = useMemo(
    () =>
      berekenDesktopSpeeltafelMaten(
        effectieveContainerBreedtePx,
        effectieveContainerHoogtePx,
        {
          hasOpenOwDummy: heeftOpenZijHand,
          renderedInsideGameTable,
          extraOnderRuimtePx,
        }
      ),
    [
      effectieveContainerBreedtePx,
      effectieveContainerHoogtePx,
      heeftOpenZijHand,
      renderedInsideGameTable,
      extraOnderRuimtePx,
    ]
  );

  const suitGapPx = !isMobielOfTablet
    ? desktopMaten.suitGapPx
    : isCompactLandscapeMode
      ? 8
      : effectieveContainerBreedtePx < 640
        ? 4
        : 10;
  const suitGapClass =
    suitGapPx === 4
      ? 'gap-1'
      : suitGapPx === 8
        ? 'gap-2'
        : suitGapPx === 10
          ? 'gap-2.5'
          : suitGapPx === 14
            ? 'gap-3.5'
            : suitGapPx >= 16
              ? 'gap-4'
              : 'gap-3';

  const beschikbareHandBreedtePx = !isMobielOfTablet
    ? desktopMaten.beschikbareHandBreedtePx
    : Math.max(
        220,
        effectieveContainerBreedtePx - (effectieveContainerBreedtePx < 640 ? 18 : 48)
      );

  const smartphoneMaten = useMemo(
    () =>
      berekenSmartphoneSpeeltafelMaten({
        width: effectieveContainerBreedtePx,
        height: effectieveContainerHoogtePx,
        heeftOpenZijHand,
        beideZijHandenOpen: alleHandenOpen,
        zonderWindroosMidden: Boolean(eindscoreOverlayContent),
        extraOnderRuimtePx,
        suitGapPx,
      }),
    [
      effectieveContainerBreedtePx,
      effectieveContainerHoogtePx,
      heeftOpenZijHand,
      alleHandenOpen,
      eindscoreOverlayContent,
      extraOnderRuimtePx,
      suitGapPx,
    ]
  );

  // Gelijke, vaste kaartmaat voor zowel Zuid, Dummy én het middenvierkant (nooit verspringend van 13 -> 0 kaarten)
  const speelKaartDims = useMemo(() => {
    if (!isMobielOfTablet) {
      return {
        widthPx: desktopMaten.cardWidthPx,
        heightPx: desktopMaten.cardHeightPx,
      };
    }
    return {
      widthPx: smartphoneMaten.cardWidthPx,
      heightPx: smartphoneMaten.cardHeightPx,
    };
  }, [
    isMobielOfTablet,
    desktopMaten.cardWidthPx,
    desktopMaten.cardHeightPx,
    smartphoneMaten.cardWidthPx,
    smartphoneMaten.cardHeightPx,
  ]);

  const bovenKaarten = gefilterdeAlleHanden?.[boven] ?? [];
  const initieleBovenHand = haalInitieleDealHand(deal, boven);
  const initieleOnderHand = haalInitieleDealHand(deal, onder);
  const gebruikVasteBovenSlots = pastInInitieleHand(bovenKaarten, initieleBovenHand);
  const gebruikVasteOnderSlots = pastInInitieleHand(gesorteerdeOnderHand, initieleOnderHand);
  const bovenActieveKeys = useMemo(() => new Set(bovenKaarten.map(kaartSleutel)), [bovenKaarten]);
  const onderActieveKeys = useMemo(
    () => new Set(gesorteerdeOnderHand.map(kaartSleutel)),
    [gesorteerdeOnderHand]
  );

  const bovenSlotBron = useMemo(() => {
    if (!gebruikVasteBovenSlots) {
      return bovenKaarten;
    }
    return effectieveDummy === boven && dummyIsGeopend
      ? sorteerDummyKaarten([...initieleBovenHand], boven, troef)
      : sorteerKaarten([...initieleBovenHand]);
  }, [gebruikVasteBovenSlots, bovenKaarten, initieleBovenHand, effectieveDummy, boven, dummyIsGeopend, troef]);

  const onderSlotBron = useMemo(() => {
    if (!gebruikVasteOnderSlots) {
      return gesorteerdeOnderHand;
    }
    return effectieveDummy === onder && dummyIsGeopend
      ? sorteerDummyKaarten([...initieleOnderHand], onder, troef)
      : sorteerKaarten([...initieleOnderHand]);
  }, [gebruikVasteOnderSlots, gesorteerdeOnderHand, initieleOnderHand, effectieveDummy, onder, dummyIsGeopend, troef]);

  const bovenGroepen = useMemo(() => groepeerKaartenPerKleur(bovenSlotBron), [bovenSlotBron]);
  const onderGroepen = useMemo(() => groepeerKaartenPerKleur(onderSlotBron), [onderSlotBron]);

  // Vaste intra-suit overlap berekend op 13 kaarten / 4 kleuren zodat overige kaarten nooit verschuiven tijdens het spelen
  const stabieleIntraSuitOverlapPx = useMemo(() => {
    const waaier = berekenGegroepeerdeHandWaaier(
      beschikbareHandBreedtePx,
      13,
      4,
      speelKaartDims.widthPx,
      suitGapPx
    );
    return berekenIntraSuitKaartOverlapPx({
      kaartWeergaveModus: effectieveKaartWeergave,
      cardWidthPx: speelKaartDims.widthPx,
      waaierOverlapPx: waaier.overlapMarginLeftPx,
      standaardDesktopOverlapPx: desktopMaten.intraSuitOverlapPx,
      isMobielOfTablet,
    });
  }, [
    beschikbareHandBreedtePx,
    speelKaartDims.widthPx,
    suitGapPx,
    effectieveKaartWeergave,
    desktopMaten.intraSuitOverlapPx,
    isMobielOfTablet,
  ]);

  const bovenIntraSuitOverlapPx = stabieleIntraSuitOverlapPx;
  const onderIntraSuitOverlapPx = stabieleIntraSuitOverlapPx;

  const bovenKaartDims = speelKaartDims;
  const onderKaartDims = speelKaartDims;
  const slagKaartDims = speelKaartDims;
  const windroosGapX = !isMobielOfTablet
    ? desktopMaten.windroosGapX
    : smartphoneMaten.windroosGapX;
  const windroosGapY = !isMobielOfTablet
    ? desktopMaten.windroosGapY
    : smartphoneMaten.windroosGapY;
  const windroosBreedtePx = slagKaartDims.widthPx * 3 + windroosGapX;
  const windroosHoogtePx = slagKaartDims.heightPx * 2 + windroosGapY;
  const handContainerExtraHoogtePx = isCompactLandscapeMode
    ? 4
    : isMobielOfTablet
      ? 12
      : desktopMaten.handContainerExtraHoogtePx;

  const owDummyMaxRijBreedtePx = !isMobielOfTablet
    ? desktopMaten.owDummyMaxRijBreedtePx
    : smartphoneMaten.owDummyMaxRijBreedtePx;

  const owDummyKaartDims = isCompactLandscapeMode
    ? {
        widthPx: smartphoneMaten.owDummyCardWidthPx,
        heightPx: smartphoneMaten.owDummyCardHeightPx,
      }
    : speelKaartDims;
  // Gereserveerde hoogte voor 4-rijen OW-dummy (SeatLabel ~24px + space-y-1 4px + 4 kaarten + 3x2px gap + 4px pad)
  const owDummyReservedHoogtePx = owDummyKaartDims.heightPx * 4 + 38;

  const isLinksOpenOwDummy =
    isSideOpponentsContract && effectieveDummy === links && dummyIsGeopend;
  const isRechtsOpenOwDummy =
    isSideOpponentsContract && effectieveDummy === rechts && dummyIsGeopend;
  const gebruikSymmetrischMiddenGrid =
    !isMobielOfTablet || isCompactLandscapeMode || effectieveContainerBreedtePx >= 640;
  const sideSeatBottomPadClass =
    !eindscoreOverlayContent && !isCompactLandscapeMode && !heeftOpenZijHand ? 'pb-8' : '';

  const getSeatDisplayLabel = (speler: 'Noord' | 'Oost' | 'Zuid' | 'West'): string => {
    const basisNaam = formatSpelerNaam(speler);
    if (speler === effectieveDummy && dummyIsGeopend) {
      return `${basisNaam} (${t('speeltafel.dummyBadge')})`;
    }
    if (speler === effectieveMensPositie && customSpelerNaam.length > 0) {
      return `${basisNaam} · ${customSpelerNaam}`;
    }
    return basisNaam;
  };

  const slagentellerTekst = `${t('speeltafel.paarNZ')}: ${slagenStand.nz} | ${t('speeltafel.paarOW')}: ${slagenStand.ow}`;

  const effectiefContractKort = useMemo(() => {
    if (contractKort) return contractKort;
    if (!contract) return undefined;
    const match = contract
      .trim()
      .match(/^([1-7]\s*(?:♠|♥|♦|♣|SA|NT)(?:\s*(?:XX|X))?)/i);
    if (!match) return undefined;
    const basis = match[1]
      .replace(/\s+/g, '')
      .replace(/NT|SA/i, taal === 'en' ? 'NT' : 'SA');
    const leiderKort = effectieveLeider ? formatSpelerKort(effectieveLeider) : '';
    return leiderKort ? `${basis} ${leiderKort}` : basis;
  }, [contractKort, contract, effectieveLeider, taal]);

  return (
    <div className={isMobielOfTablet ? 'h-full min-h-0 w-full min-w-0 flex flex-col' : 'space-y-3 w-full min-w-0'}>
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
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0 ${
                  !isClaimKnopActief
                    ? 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800/50 dark:text-slate-500 dark:border-slate-800 cursor-not-allowed'
                    : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 dark:border-slate-700 cursor-pointer'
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
        data-kaart-weergave={effectieveKaartWeergave}
        data-eindscore-open-handen={eindscoreOverlayContent ? 'true' : undefined}
        data-robot-claim-actief={extraOnderRuimtePx > 0 ? 'true' : undefined}
        onClick={() => {
          if (openSysteemkaartSpeler !== null) {
            setOpenSysteemkaartSpeler(null);
          }
          if (isLaatsteSlag && onBekijkResultaat) {
            onBekijkResultaat();
          }
        }}
        title={isLaatsteSlag && onBekijkResultaat ? t('speeltafel.klikLakenOfKnopResultaat') : undefined}
        className={`mybridge-laken-fluid relative w-full min-w-0 ${
          isMobielOfTablet
            ? 'p-1.5 sm:p-2.5 flex-1 min-h-0 h-full flex flex-col border-2 sm:border-4'
            : desktopMaten.isCompactDesktop && extraOnderRuimtePx > 0
              ? 'p-2.5 flex flex-col justify-between border-4'
              : `p-2.5 ${desktopMaten.isCompactDesktop ? '' : '2xl:p-3 '}min-h-[clamp(540px,calc(100dvh-104px),960px)] flex flex-col justify-between border-4`
        } rounded-2xl bg-[#246637] border-[#184524] shadow-2xl overflow-hidden ${
          isLaatsteSlag && onBekijkResultaat ? 'cursor-pointer ring-2 ring-amber-400/70' : ''
        }`}
      >
        <div className="absolute inset-0 bg-radial from-[#318549]/70 via-[#246637]/80 to-[#184524]/90 pointer-events-none" />

        {/* Bovenste HUD-strook in normale flow: Gecombineerde Spel-/Contractbadge + Uniforme Slagentelling + subtiele kaartweergave-switch (alle 5 viewports) */}
        <div
          className={`relative z-20 flex items-center justify-between gap-2 w-full min-w-0 shrink-0 ${
            isCompactLandscapeMode
              ? 'mb-0.5'
              : isMobielOfTablet || desktopMaten.isCompactDesktop
                ? 'mb-1'
                : 'mb-2'
          }`}
        >
          <SpelKwetsbaarheidBadge
            boardNumber={boardNumber}
            vulnerability={vulnerability}
            contractKort={effectiefContractKort}
            onResetSpelNummer={onResetSpelNummer}
            mensPositie={effectieveMensPositie}
            spelerLijnBadge={spelerLijnBadge}
            compact={isMobielOfTablet}
          />
          <div className="inline-flex items-center gap-1.5 shrink-0">
            <div
              data-testid="laken-hoek-slagen-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-xl bg-[#0f2917]/95 border border-emerald-400/45 shadow-md text-[11px] sm:text-xs font-mono font-bold tabular-nums text-emerald-50 backdrop-blur-xs shrink-0 whitespace-nowrap"
            >
              <span>{slagentellerTekst}</span>
            </div>
            <button
              type="button"
              data-testid="speeltafel-kaartweergave-toggle"
              aria-pressed={isKaartWeergaveOverlappend}
              aria-label={kaartWeergaveToggleLabel}
              title={kaartWeergaveToggleLabel}
              onClick={(e) => {
                e.stopPropagation();
                handleToggleKaartWeergave();
              }}
              className={`inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isCompactLandscapeMode ? 'w-6 h-6' : 'w-7 h-7'
              } ${
                isKaartWeergaveOverlappend
                  ? 'bg-emerald-900/90 border-amber-400/60 text-amber-200 hover:bg-emerald-800'
                  : 'bg-[#102b18]/80 border-[#388e53]/65 text-emerald-200/80 hover:text-white hover:bg-[#184524]'
              }`}
            >
              {isKaartWeergaveOverlappend ? (
                <ChevronsLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronsRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div
          data-testid={eindscoreOverlayContent ? 'eindscore-laken-open-handen' : undefined}
          className={
            isMobielOfTablet
              ? `relative z-10 w-full min-w-0 flex-1 min-h-0 mx-auto flex flex-col justify-between items-center ${isCompactLandscapeMode ? 'gap-0.5' : 'gap-1'}`
              : `relative z-10 max-w-5xl xl:max-w-[1420px] 2xl:max-w-[1700px] min-[2100px]:max-w-[1880px] w-full min-w-0 flex-1 min-h-0 mx-auto flex flex-col justify-between items-center ${desktopMaten.isCompactDesktop ? 'gap-1.5' : 'gap-2 min-[1800px]:gap-3'}`
          }
        >
          {/* Bovenste Seat (Partner van de menselijke speler / Dummy) */}
          <div
            data-seat-positie="boven"
            data-windrichting={boven}
            data-winnaar-seat={slagResultaat?.winnaar === boven ? 'true' : undefined}
            data-fixed-seat-row={isMobielOfTablet ? 'true' : undefined}
            className={`text-center w-full min-w-0 shrink-0 ${
              isCompactLandscapeMode
                ? 'space-y-0.5'
                : isMobielOfTablet || desktopMaten.isCompactDesktop
                  ? 'space-y-1'
                  : 'space-y-1.5'
            }`}
          >
            <div className="flex items-center justify-center">
              <SeatLabel
                speler={boven}
                displayTekst={getSeatDisplayLabel(boven)}
                isAanDeBeurt={aanDeBeurt === boven && !slagResultaat && !isLaatsteSlag && !alleHandenOpen}
                compactLandscape={isCompactLandscapeMode}
              />
            </div>
            {gefilterdeAlleHanden?.[boven] && (
              <div
                data-testid={`${boven.toLowerCase()}-seat-hand`}
                className={isMobielOfTablet ? 'w-full min-w-0 mx-auto' : 'max-w-5xl xl:max-w-[1420px] 2xl:max-w-[1700px] min-[2100px]:max-w-[1880px] mx-auto w-full min-w-0'}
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
                      height: `${bovenKaartDims.heightPx + handContainerExtraHoogtePx}px`,
                    }}
                    className={`mybridge-hand-fan w-full min-w-0 flex items-center justify-center ${suitGapClass} px-1 ${
                      isCompactLandscapeMode ? 'py-0.5' : 'py-1'
                    } flex-nowrap overflow-x-visible`}
                  >
                    {bovenKaarten.length === 0
                      ? null
                      : bovenGroepen.map((groep) => (
                        <div
                          key={`boven-groep-${groep.kleur}`}
                          data-suit-group={groep.kleur}
                          className="inline-flex items-center flex-nowrap"
                        >
                          {groep.kaarten.map((k, idx) => {
                            const isAanwezig =
                              !gebruikVasteBovenSlots || bovenActieveKeys.has(kaartSleutel(k));
                            if (!isAanwezig) {
                              return (
                                <div
                                  key={`${k.kleur}-${k.rang}`}
                                  aria-hidden="true"
                                  data-kaart-slot-leeg="true"
                                  style={{
                                    width: `${bovenKaartDims.widthPx}px`,
                                    height: `${bovenKaartDims.heightPx}px`,
                                    ...(idx > 0 ? { marginLeft: `${bovenIntraSuitOverlapPx}px` } : {}),
                                  }}
                                  className="invisible pointer-events-none shrink-0"
                                />
                              );
                            }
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
                            return (
                              <div
                                key={`${k.kleur}-${k.rang}`}
                                data-testid={isHinted ? 'learning-hinted-card' : undefined}
                                data-selected-lift={isGeselecteerd ? 'true' : undefined}
                                style={{
                                  ...(idx > 0 ? { marginLeft: `${bovenIntraSuitOverlapPx}px` } : {}),
                                  ...(isGeselecteerd ? { transform: 'translateY(-14px)' } : {}),
                                }}
                                className={`relative inline-flex flex-col items-center transition-transform hover:z-10 ${
                                  isGeselecteerd ? 'z-20' : ''
                                } ${
                                  isHinted ? 'ring-2 ring-indigo-400 rounded-md -translate-y-1.5 z-10' : ''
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
                      ))}
                  </div>
                ) : (
                  <div
                    data-single-row-fan={isMobielOfTablet ? 'true' : undefined}
                    style={{
                      height: `${bovenKaartDims.heightPx + handContainerExtraHoogtePx}px`,
                    }}
                    className="flex items-center justify-center flex-nowrap px-1"
                  >
                    <CompacteGeslotenHand
                      speler={boven}
                      aantalKaarten={bovenKaarten.length}
                      compact={isMobielOfTablet}
                      compactLandscape={isCompactLandscapeMode}
                      desktopRuim={!isMobielOfTablet && desktopMaten.cardHeightPx >= 134}
                      customDimensions={!isMobielOfTablet ? desktopMaten.geslotenKaartDims : undefined}
                      ariaAantalTekst={t('speeltafel.aantalKaarten', { aantal: bovenKaarten.length })}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Midden: Links Seat + Centrale Slag + Rechts Seat (of 2 gebalanceerde kolommen bij Eindscore-overlay) */}
          <div
            data-testid="midden-symmetrie-grid"
            style={
              !isMobielOfTablet && !eindscoreOverlayContent && heeftOpenZijHand
                ? { minHeight: `${Math.max(windroosHoogtePx, owDummyReservedHoogtePx)}px` }
                : undefined
            }
            className={
              isMobielOfTablet
                ? `w-full min-w-0 flex-1 min-h-0 overflow-hidden grid items-center ${
                    eindscoreOverlayContent
                      ? 'grid-cols-2 gap-2 sm:gap-6'
                      : `${isCompactLandscapeMode ? 'gap-1' : 'gap-1.5 sm:gap-2'} ${
                          gebruikSymmetrischMiddenGrid
                            ? 'grid-cols-[minmax(60px,1fr)_auto_minmax(60px,1fr)]'
                            : alleHandenOpen
                              ? 'grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]'
                              : isLinksOpenOwDummy
                                ? 'grid-cols-[minmax(0,1fr)_auto_auto] sm:grid-cols-[minmax(60px,1fr)_auto_minmax(60px,1fr)]'
                                : isRechtsOpenOwDummy
                                  ? 'grid-cols-[auto_auto_minmax(0,1fr)] sm:grid-cols-[minmax(60px,1fr)_auto_minmax(60px,1fr)]'
                                  : 'grid-cols-[minmax(60px,1fr)_auto_minmax(60px,1fr)]'
                        }`
                  }`
                : eindscoreOverlayContent
                  ? 'w-full min-w-0 grid grid-cols-2 items-center gap-4 lg:gap-8'
                  : 'w-full min-w-0 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 lg:gap-3'
            }
          >
            {/* Linker Seat (tegenstander: interactieve systeemkaart-tooltip/popover op hover & tap) */}
            <div
              data-seat-positie="links"
              data-windrichting={links}
              data-winnaar-seat={slagResultaat?.winnaar === links ? 'true' : undefined}
              data-compact-side-seat={isMobielOfTablet ? 'links' : undefined}
              className={`flex flex-col justify-center ${
                isMobielOfTablet
                  ? 'items-center'
                  : 'items-center md:items-end md:pr-4 lg:pr-6 xl:pr-8 2xl:pr-10'
              } min-w-0 w-full space-y-1 ${sideSeatBottomPadClass}`}
            >
              {(() => {
                const linksKaarten = gefilterdeAlleHanden?.[links];
                const isLinksOpenHand =
                  Boolean(linksKaarten) &&
                  (isLinksOpenOwDummy ||
                    isHandOpenOpTafel({
                      speler: links,
                      mensPositie: effectieveMensPositie,
                      leider: effectieveLeider,
                      dummy: effectieveDummy,
                      isDummyOpen: dummyIsGeopend,
                      alleHandenOpen,
                    }));
                const isLinksSysteemkaartOpen = openSysteemkaartSpeler === links;
                const toggleLinksSysteemkaart = () =>
                  setOpenSysteemkaartSpeler((prev) => (prev === links ? null : links));

                if (!isLinksOpenHand && linksKaarten) {
                  return (
                    <div className="relative group inline-flex flex-col items-center">
                      <button
                        type="button"
                        data-testid={`tegenstander-systeemkaart-trigger-${links.toLowerCase()}`}
                        aria-expanded={isLinksSysteemkaartOpen}
                        aria-label={`${getSeatDisplayLabel(links)} — ${t('speeltafel.systeemkaartKnop')} (${t('speeltafel.uitkomenEnSignaleren')})`}
                        title={t('speeltafel.uitkomenEnSignaleren')}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLinksSysteemkaart();
                        }}
                        className="inline-flex flex-col items-center justify-center space-y-1 bg-transparent border-0 p-0 cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <SeatLabel
                          speler={links}
                          displayTekst={getSeatDisplayLabel(links)}
                          isAanDeBeurt={
                            aanDeBeurt === links && !slagResultaat && !isLaatsteSlag && !alleHandenOpen
                          }
                          compactLandscape={isCompactLandscapeMode}
                        />
                        <CompacteGeslotenHand
                          speler={links}
                          aantalKaarten={linksKaarten.length}
                          compact={isMobielOfTablet}
                          compactLandscape={isCompactLandscapeMode}
                          desktopRuim={!isMobielOfTablet && desktopMaten.cardHeightPx >= 134}
                          customDimensions={!isMobielOfTablet ? desktopMaten.geslotenKaartDims : undefined}
                          ariaAantalTekst={t('speeltafel.aantalKaarten', {
                            aantal: linksKaarten.length,
                          })}
                        />
                      </button>
                      <TegenstanderSysteemkaartPopover
                        speler={links}
                        zijde="links"
                        taal={taal}
                        kortLabel={t('speeltafel.uitkomenEnSignaleren')}
                        sluitLabel={t('speeltafel.sluit')}
                        isOpen={isLinksSysteemkaartOpen}
                        onOpen={() => setOpenSysteemkaartSpeler(links)}
                        onSluit={() => setOpenSysteemkaartSpeler(null)}
                        isMobielOfTablet={isMobielOfTablet}
                      />
                    </div>
                  );
                }

                return (
                  <div
                    data-testid={
                      isLinksOpenOwDummy ? 'ow-dummy-aligned-block' : 'ow-open-hand-aligned-block'
                    }
                    data-dummy-aligned={isLinksOpenOwDummy ? 'true' : undefined}
                    className="inline-flex flex-col items-start w-fit max-w-full min-w-0 space-y-1"
                  >
                    <div
                      className={`relative group inline-flex flex-col items-start ${
                        isMobielOfTablet ? 'px-0.5' : 'px-1'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`tegenstander-systeemkaart-trigger-${links.toLowerCase()}`}
                        aria-expanded={isLinksSysteemkaartOpen}
                        aria-label={`${getSeatDisplayLabel(links)} — ${t('speeltafel.systeemkaartKnop')} (${t('speeltafel.uitkomenEnSignaleren')})`}
                        title={t('speeltafel.uitkomenEnSignaleren')}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLinksSysteemkaart();
                        }}
                        className="inline-flex items-center justify-start bg-transparent border-0 p-0 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <SeatLabel
                          speler={links}
                          displayTekst={getSeatDisplayLabel(links)}
                          isAanDeBeurt={
                            aanDeBeurt === links && !slagResultaat && !isLaatsteSlag && !alleHandenOpen
                          }
                          compactLandscape={isCompactLandscapeMode}
                        />
                      </button>
                      <TegenstanderSysteemkaartPopover
                        speler={links}
                        zijde="links"
                        taal={taal}
                        kortLabel={t('speeltafel.uitkomenEnSignaleren')}
                        sluitLabel={t('speeltafel.sluit')}
                        isOpen={isLinksSysteemkaartOpen}
                        onOpen={() => setOpenSysteemkaartSpeler(links)}
                        onSluit={() => setOpenSysteemkaartSpeler(null)}
                        isMobielOfTablet={isMobielOfTablet}
                      />
                    </div>
                    {linksKaarten && (
                      <OwDummyHand
                        kaarten={linksKaarten}
                        initieleKaarten={haalInitieleDealHand(deal, links)}
                        isMensAanZet={isLinksOpenOwDummy ? isMensAanDeBeurt : false}
                        isKaartLegaal={(k) => isKaartLegaalVoorSpeler(k, links)}
                        onKaartKlik={(k) => handleKaartKlik(k, links)}
                        speler={links}
                        aanDeBeurt={aanDeBeurt}
                        troef={troef}
                        isCompactMobiel={isMobielOfTablet}
                        isCompactLandscape={isCompactLandscapeMode}
                        maxRijBreedtePx={owDummyMaxRijBreedtePx}
                        kaartDimsOverride={owDummyKaartDims}
                        testId={isLinksOpenOwDummy ? 'ow-dummy-4-rijen' : 'ow-open-hand-4-rijen'}
                        rijTestIdPrefix={isLinksOpenOwDummy ? 'ow-dummy-rij' : 'ow-open-hand-rij'}
                      />
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Centrale Slag (Trick Area) — verborgen wanneer zwevende eindscore-overlay actief is */}
            {!eindscoreOverlayContent && (
              <div
                data-testid="centrale-slag-box"
                style={{ width: `${windroosBreedtePx}px` }}
                className="mybridge-slag-box-fluid relative mx-auto justify-self-center flex flex-col items-center justify-center bg-transparent border-0 shadow-none shrink-0"
              >
                {/* Compact, niet-overlappend slag-kruis met exact dezelfde kaartmaat als Noord/Zuid (Zero Layout Shift) */}
                <div
                  data-testid="windroos-slag"
                  style={{
                    width: `${windroosBreedtePx}px`,
                    height: `${windroosHoogtePx}px`,
                  }}
                  className="mybridge-windroos-fluid relative mx-auto rounded-2xl bg-black/[0.08] ring-1 ring-white/15 shrink-0"
                >
                  {/* Boven */}
                  <div
                    data-windrichting={boven}
                    data-slag-winnaar={slagResultaat?.winnaar === boven ? 'true' : undefined}
                    title={
                      slagResultaat?.winnaar === boven
                        ? t('speeltafel.wintDeSlag', {
                            winnaar: slagResultaat.winnaarLabel,
                            reden: slagResultaat.reden,
                          })
                        : undefined
                    }
                    style={{
                      width: `${slagKaartDims.widthPx}px`,
                      height: `${slagKaartDims.heightPx}px`,
                    }}
                    className={`absolute top-0 left-1/2 -translate-x-1/2 flex items-center justify-center rounded-lg ring-2 transition-colors shrink-0 ${
                      slagResultaat?.winnaar === boven ? 'ring-amber-400/75' : 'ring-transparent'
                    }`}
                  >
                    {uniekeHuidigeSlag.find((s) => s.speler === boven) ? (
                      <CardComponent
                        kaart={uniekeHuidigeSlag.find((s) => s.speler === boven)!.kaart}
                        size="md"
                        customDimensions={slagKaartDims}
                      />
                    ) : (
                      <div className="w-full h-full border border-emerald-200/18 bg-[#12381e]/35 rounded-md" />
                    )}
                  </div>

                  {/* Links */}
                  <div
                    data-windrichting={links}
                    data-slag-winnaar={slagResultaat?.winnaar === links ? 'true' : undefined}
                    title={
                      slagResultaat?.winnaar === links
                        ? t('speeltafel.wintDeSlag', {
                            winnaar: slagResultaat.winnaarLabel,
                            reden: slagResultaat.reden,
                          })
                        : undefined
                    }
                    style={{
                      width: `${slagKaartDims.widthPx}px`,
                      height: `${slagKaartDims.heightPx}px`,
                    }}
                    className={`absolute left-0 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg ring-2 transition-colors shrink-0 ${
                      slagResultaat?.winnaar === links ? 'ring-amber-400/75' : 'ring-transparent'
                    }`}
                  >
                    {uniekeHuidigeSlag.find((s) => s.speler === links) ? (
                      <CardComponent
                        kaart={uniekeHuidigeSlag.find((s) => s.speler === links)!.kaart}
                        size="md"
                        customDimensions={slagKaartDims}
                      />
                    ) : (
                      <div className="w-full h-full border border-emerald-200/18 bg-[#12381e]/35 rounded-md" />
                    )}
                  </div>

                  {/* Rechts */}
                  <div
                    data-windrichting={rechts}
                    data-slag-winnaar={slagResultaat?.winnaar === rechts ? 'true' : undefined}
                    title={
                      slagResultaat?.winnaar === rechts
                        ? t('speeltafel.wintDeSlag', {
                            winnaar: slagResultaat.winnaarLabel,
                            reden: slagResultaat.reden,
                          })
                        : undefined
                    }
                    style={{
                      width: `${slagKaartDims.widthPx}px`,
                      height: `${slagKaartDims.heightPx}px`,
                    }}
                    className={`absolute right-0 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg ring-2 transition-colors shrink-0 ${
                      slagResultaat?.winnaar === rechts ? 'ring-amber-400/75' : 'ring-transparent'
                    }`}
                  >
                    {uniekeHuidigeSlag.find((s) => s.speler === rechts) ? (
                      <CardComponent
                        kaart={uniekeHuidigeSlag.find((s) => s.speler === rechts)!.kaart}
                        size="md"
                        customDimensions={slagKaartDims}
                      />
                    ) : (
                      <div className="w-full h-full border border-emerald-200/18 bg-[#12381e]/35 rounded-md" />
                    )}
                  </div>

                  {/* Onder */}
                  <div
                    data-windrichting={onder}
                    data-slag-winnaar={slagResultaat?.winnaar === onder ? 'true' : undefined}
                    title={
                      slagResultaat?.winnaar === onder
                        ? t('speeltafel.wintDeSlag', {
                            winnaar: slagResultaat.winnaarLabel,
                            reden: slagResultaat.reden,
                          })
                        : undefined
                    }
                    style={{
                      width: `${slagKaartDims.widthPx}px`,
                      height: `${slagKaartDims.heightPx}px`,
                    }}
                    className={`absolute bottom-0 left-1/2 -translate-x-1/2 flex items-center justify-center rounded-lg ring-2 transition-colors shrink-0 ${
                      slagResultaat?.winnaar === onder ? 'ring-amber-400/75' : 'ring-transparent'
                    }`}
                  >
                    {uniekeHuidigeSlag.find((s) => s.speler === onder) ? (
                      <CardComponent
                        kaart={uniekeHuidigeSlag.find((s) => s.speler === onder)!.kaart}
                        size="md"
                        customDimensions={slagKaartDims}
                      />
                    ) : (
                      <div className="w-full h-full border border-emerald-200/18 bg-[#12381e]/35 rounded-md" />
                    )}
                  </div>
                </div>

                {/* Vaste niet-verspringende ruimte onder windroos-slag voor actieknop (nooit over slagkaarten) */}
                <div
                  data-testid="centrale-slag-actiestrook"
                  className={`relative flex items-center justify-center w-full shrink-0 overflow-visible ${
                    isCompactLandscapeMode ? 'mt-0.5 h-5 min-h-5 max-h-5' : 'mt-1 h-7 min-h-7 max-h-7'
                  }`}
                >
                  {slagResultaat && ((isLaatsteSlag && onBekijkResultaat) || onVolgendeSlag) && (
                    <div
                      data-testid="centrale-slag-melding"
                      className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-center z-20 pointer-events-auto"
                    >
                      {isLaatsteSlag && onBekijkResultaat ? (
                        <button
                          type="button"
                          data-testid="centrale-bekijk-resultaat-btn"
                          aria-keyshortcuts="Enter Space"
                          onClick={(e) => {
                            e.stopPropagation();
                            onBekijkResultaat();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-0.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-full text-[11px] font-bold cursor-pointer shadow-md transition-colors shrink-0 whitespace-nowrap"
                        >
                          <span>{t('speeltafel.bekijkResultaat')}</span>
                          <span aria-hidden="true" className="text-[10px] opacity-75 font-mono">↵</span>
                        </button>
                      ) : (
                        onVolgendeSlag && (
                          <button
                            type="button"
                            data-testid="volgende-slag-btn"
                            aria-keyshortcuts="Enter Space"
                            onClick={onVolgendeSlag}
                            className="inline-flex items-center gap-1.5 px-3 py-0.5 bg-[#0f2917]/95 hover:bg-emerald-800 border border-emerald-400/55 text-emerald-50 rounded-full text-[11px] font-semibold cursor-pointer shadow-md transition-colors shrink-0 whitespace-nowrap"
                          >
                            <span>{t('speeltafel.volgendeSlag')}</span>
                            <span aria-hidden="true" className="text-[10px] text-emerald-300/80 font-mono">↵</span>
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Rechter Seat (tegenstander: interactieve systeemkaart-tooltip/popover op hover & tap) */}
            <div
              data-seat-positie="rechts"
              data-windrichting={rechts}
              data-winnaar-seat={slagResultaat?.winnaar === rechts ? 'true' : undefined}
              data-compact-side-seat={isMobielOfTablet ? 'rechts' : undefined}
              className={`flex flex-col justify-center ${
                isMobielOfTablet
                  ? 'items-center'
                  : 'items-center md:items-start md:pl-4 lg:pl-6 xl:pl-8 2xl:pl-10'
              } min-w-0 w-full space-y-1 ${sideSeatBottomPadClass}`}
            >
              {(() => {
                const rechtsKaarten = gefilterdeAlleHanden?.[rechts];
                const isRechtsOpenHand =
                  Boolean(rechtsKaarten) &&
                  (isRechtsOpenOwDummy ||
                    isHandOpenOpTafel({
                      speler: rechts,
                      mensPositie: effectieveMensPositie,
                      leider: effectieveLeider,
                      dummy: effectieveDummy,
                      isDummyOpen: dummyIsGeopend,
                      alleHandenOpen,
                    }));
                const isRechtsSysteemkaartOpen = openSysteemkaartSpeler === rechts;
                const toggleRechtsSysteemkaart = () =>
                  setOpenSysteemkaartSpeler((prev) => (prev === rechts ? null : rechts));

                if (!isRechtsOpenHand && rechtsKaarten) {
                  return (
                    <div className="relative group inline-flex flex-col items-center">
                      <button
                        type="button"
                        data-testid={`tegenstander-systeemkaart-trigger-${rechts.toLowerCase()}`}
                        aria-expanded={isRechtsSysteemkaartOpen}
                        aria-label={`${getSeatDisplayLabel(rechts)} — ${t('speeltafel.systeemkaartKnop')} (${t('speeltafel.uitkomenEnSignaleren')})`}
                        title={t('speeltafel.uitkomenEnSignaleren')}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRechtsSysteemkaart();
                        }}
                        className="inline-flex flex-col items-center justify-center space-y-1 bg-transparent border-0 p-0 cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <SeatLabel
                          speler={rechts}
                          displayTekst={getSeatDisplayLabel(rechts)}
                          isAanDeBeurt={
                            aanDeBeurt === rechts && !slagResultaat && !isLaatsteSlag && !alleHandenOpen
                          }
                          compactLandscape={isCompactLandscapeMode}
                        />
                        <CompacteGeslotenHand
                          speler={rechts}
                          aantalKaarten={rechtsKaarten.length}
                          compact={isMobielOfTablet}
                          compactLandscape={isCompactLandscapeMode}
                          desktopRuim={!isMobielOfTablet && desktopMaten.cardHeightPx >= 134}
                          customDimensions={!isMobielOfTablet ? desktopMaten.geslotenKaartDims : undefined}
                          ariaAantalTekst={t('speeltafel.aantalKaarten', {
                            aantal: rechtsKaarten.length,
                          })}
                        />
                      </button>
                      <TegenstanderSysteemkaartPopover
                        speler={rechts}
                        zijde="rechts"
                        taal={taal}
                        kortLabel={t('speeltafel.uitkomenEnSignaleren')}
                        sluitLabel={t('speeltafel.sluit')}
                        isOpen={isRechtsSysteemkaartOpen}
                        onOpen={() => setOpenSysteemkaartSpeler(rechts)}
                        onSluit={() => setOpenSysteemkaartSpeler(null)}
                        isMobielOfTablet={isMobielOfTablet}
                      />
                    </div>
                  );
                }

                return (
                  <div
                    data-testid={
                      isRechtsOpenOwDummy ? 'ow-dummy-aligned-block' : 'ow-open-hand-aligned-block'
                    }
                    data-dummy-aligned={isRechtsOpenOwDummy ? 'true' : undefined}
                    className="inline-flex flex-col items-start w-fit max-w-full min-w-0 space-y-1"
                  >
                    <div
                      className={`relative group inline-flex flex-col items-start ${
                        isMobielOfTablet ? 'px-0.5' : 'px-1'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`tegenstander-systeemkaart-trigger-${rechts.toLowerCase()}`}
                        aria-expanded={isRechtsSysteemkaartOpen}
                        aria-label={`${getSeatDisplayLabel(rechts)} — ${t('speeltafel.systeemkaartKnop')} (${t('speeltafel.uitkomenEnSignaleren')})`}
                        title={t('speeltafel.uitkomenEnSignaleren')}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRechtsSysteemkaart();
                        }}
                        className="inline-flex items-center justify-start bg-transparent border-0 p-0 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <SeatLabel
                          speler={rechts}
                          displayTekst={getSeatDisplayLabel(rechts)}
                          isAanDeBeurt={
                            aanDeBeurt === rechts && !slagResultaat && !isLaatsteSlag && !alleHandenOpen
                          }
                          compactLandscape={isCompactLandscapeMode}
                        />
                      </button>
                      <TegenstanderSysteemkaartPopover
                        speler={rechts}
                        zijde="rechts"
                        taal={taal}
                        kortLabel={t('speeltafel.uitkomenEnSignaleren')}
                        sluitLabel={t('speeltafel.sluit')}
                        isOpen={isRechtsSysteemkaartOpen}
                        onOpen={() => setOpenSysteemkaartSpeler(rechts)}
                        onSluit={() => setOpenSysteemkaartSpeler(null)}
                        isMobielOfTablet={isMobielOfTablet}
                      />
                    </div>
                    {rechtsKaarten && (
                      <OwDummyHand
                        kaarten={rechtsKaarten}
                        initieleKaarten={haalInitieleDealHand(deal, rechts)}
                        isMensAanZet={isRechtsOpenOwDummy ? isMensAanDeBeurt : false}
                        isKaartLegaal={(k) => isKaartLegaalVoorSpeler(k, rechts)}
                        onKaartKlik={(k) => handleKaartKlik(k, rechts)}
                        speler={rechts}
                        aanDeBeurt={aanDeBeurt}
                        troef={troef}
                        isCompactMobiel={isMobielOfTablet}
                        isCompactLandscape={isCompactLandscapeMode}
                        maxRijBreedtePx={owDummyMaxRijBreedtePx}
                        kaartDimsOverride={owDummyKaartDims}
                        testId={isRechtsOpenOwDummy ? 'ow-dummy-4-rijen' : 'ow-open-hand-4-rijen'}
                        rijTestIdPrefix={isRechtsOpenOwDummy ? 'ow-dummy-rij' : 'ow-open-hand-rij'}
                      />
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Vaste Hand van menselijke speler onderaan het speelvilt */}
          <div
            data-seat-positie="onder"
            data-windrichting={onder}
            data-winnaar-seat={slagResultaat?.winnaar === onder ? 'true' : undefined}
            data-fixed-seat-row={isMobielOfTablet ? 'true' : undefined}
            className={`text-center w-full min-w-0 shrink-0 ${
              isCompactLandscapeMode
                ? 'space-y-0.5'
                : isMobielOfTablet || desktopMaten.isCompactDesktop
                  ? 'space-y-1'
                  : 'space-y-1.5'
            }`}
          >
            <div className="flex items-center justify-center">
              <SeatLabel
                speler={onder}
                displayTekst={getSeatDisplayLabel(onder)}
                isAanDeBeurt={aanDeBeurt === onder && !slagResultaat && !isLaatsteSlag && !alleHandenOpen}
                compactLandscape={isCompactLandscapeMode}
              />
            </div>

            {/* Speelbare hand van onderste speler (Zuid of West) — direct op het groene laken zonder omkaderd binnenvak */}
            <div
              className={isMobielOfTablet ? 'w-full min-w-0 mx-auto' : 'max-w-5xl xl:max-w-[1420px] 2xl:max-w-[1700px] min-[2100px]:max-w-[1880px] mx-auto w-full min-w-0'}
              data-testid={`${onder.toLowerCase()}-seat-hand`}
            >
              <div
                data-single-row-fan={isMobielOfTablet ? 'true' : undefined}
                style={{
                  height: `${onderKaartDims.heightPx + handContainerExtraHoogtePx}px`,
                }}
                className={`mybridge-hand-fan w-full min-w-0 flex items-center justify-center ${suitGapClass} px-1 ${
                  isCompactLandscapeMode ? 'py-0.5' : 'py-1'
                } flex-nowrap overflow-x-visible`}
              >
                {gesorteerdeOnderHand.length === 0
                  ? null
                  : onderGroepen.map((groep) => (
                    <div
                      key={`onder-groep-${groep.kleur}`}
                      data-suit-group={groep.kleur}
                      className="inline-flex items-center flex-nowrap"
                    >
                      {groep.kaarten.map((k, idx) => {
                        const isAanwezig =
                          !gebruikVasteOnderSlots || onderActieveKeys.has(kaartSleutel(k));
                        if (!isAanwezig) {
                          return (
                            <div
                              key={`${k.kleur}-${k.rang}`}
                              aria-hidden="true"
                              data-kaart-slot-leeg="true"
                              style={{
                                width: `${onderKaartDims.widthPx}px`,
                                height: `${onderKaartDims.heightPx}px`,
                                ...(idx > 0 ? { marginLeft: `${onderIntraSuitOverlapPx}px` } : {}),
                              }}
                              className="invisible pointer-events-none shrink-0"
                            />
                          );
                        }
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
                        return (
                          <div
                            key={`${k.kleur}-${k.rang}`}
                            data-testid={isHinted ? 'learning-hinted-card' : undefined}
                            data-selected-lift={isGeselecteerd ? 'true' : undefined}
                            style={{
                              ...(idx > 0 ? { marginLeft: `${onderIntraSuitOverlapPx}px` } : {}),
                              ...(isGeselecteerd ? { transform: 'translateY(-14px)' } : {}),
                            }}
                            className={`relative inline-flex flex-col items-center transition-transform hover:z-10 ${
                              isGeselecteerd ? 'z-20' : ''
                            } ${
                              isHinted ? 'ring-2 ring-indigo-400 rounded-md -translate-y-1.5 z-10' : ''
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
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Zwevende Eindscore-overlay boven het groene laken op mobiel/tablet (perst nooit West/Oost/Noord/Zuid langs randen) */}
        {eindscoreOverlayContent && (
          <div
            data-testid="laken-eindscore-overlay-backdrop"
            onClick={(e) => e.stopPropagation()}
            className={`absolute inset-0 z-30 flex items-center justify-center p-2.5 sm:p-5 ${
              isEindscoreOverlayMinimized
                ? 'pointer-events-none'
                : 'bg-black/35 backdrop-blur-[1px] pointer-events-auto'
            }`}
          >
            {isEindscoreOverlayMinimized ? (
              <button
                type="button"
                data-testid="laken-eindscore-overlay"
                onClick={() => setIsEindscoreOverlayMinimized(false)}
                className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-xl text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Eye className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{t('scoreScreen.toonUitslagKnop')}</span>
              </button>
            ) : (
              <div
                data-testid="laken-eindscore-overlay"
                className="relative flex flex-col items-center justify-center p-3.5 sm:p-5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-2xl text-slate-900 dark:text-slate-100 w-full max-w-sm sm:max-w-md max-h-[calc(100%-8px)] overflow-y-auto space-y-2"
              >
                {eindscoreOverlayContent}
                <button
                  type="button"
                  data-testid="toggle-eindscore-overlay-btn"
                  onClick={() => setIsEindscoreOverlayMinimized(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>{t('scoreScreen.bekijkHandenKnop')}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
