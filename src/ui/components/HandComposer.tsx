import { useState, useMemo, useRef, useEffect, type ChangeEvent, type ReactElement } from 'react';
import {
  Kleur,
  KLEUR_VERTALINGEN,
  Rang,
  Speler,
  type Deal,
  type Hand,
  type Kaart,
} from '../../types/cards';
import {
  BodType,
  Kleur as BiedKleur,
  type Bid,
} from '../../types/bidding';
import type { SpelState } from '../../types/pbn';
import type { Vulnerability } from '../../types/dealer';
import type { DoubleDummyResultaat, ParScoreResultaat } from '../../types/double-dummy';
import {
  berekenDoubleDummySlagen,
  berekenParScore,
} from '../../engine/double-dummy';
import {
  bepaalOptimaalContract,
  type DealOptimaalResultaat,
} from '../../engine/ddsOptimalContract';
import {
  generateDeal,
  type ComposerConstraints,
  type PlayerConstraints,
} from '../../engine/composer/handComposerEngine';
import { evaluerenHand } from '../../engine/evaluator';
import { bepaalGeverEnKwetsbaarheidVoorBord } from '../../engine/dealer';
import { checkBiedLegaliteit, isContractCompleted } from '../../engine/bidding';
import { bepaalBiedContext } from '../../engine/biddingEngine';
import {
  MAX_BATCH_AANTAL,
  MIN_BATCH_AANTAL,
  begrensBatchAantal,
  bepaalContractEnLeiderUitWerkplaatsSpel,
  bidNaarPbnToken,
  bouwCriteriaOmschrijvingMetSymbolen,
  exporteerWerkplaatsSpellenNaarPbn,
  genereerWerkplaatsBatchAsync,
  importeerPbnVoorWerkplaats,
  maakLeegWerkplaatsSpel,
  maakWerkplaatsPbnBestandsnaam,
  parsePbnBiedreeksNaarBids,
  pbnRichtingNaarSpeler,
  sorteerWerkplaatsHand,
  valideerWerkplaatsDeal,
  verdeelResterendeKaartenInDeal,
  vindKaartEigenaarInDeal,
  werkplaatsSpelNaarSpelState,
  wijsKaartToeInDeal,
  type WerkplaatsSpel,
} from '../../engine/composer/pbnWorkshop';
import { decodeDlmBytes } from '../../engine/dlm';
import { analyseerEnParseImportBestand } from '../../engine/tournament/historicalTournament';
import { detecteerBestandsFormaat } from '../../utils/importers/detectImporter';
import {
  VOORBEELD_PBN_WERKPLAATS,
  downloadVoorbeeldBestand,
} from '../../data/examplesRegistry';
import {
  KLEUR_SYMBOLEN,
  KLEUR_NAMEN,
  KLEUR_VOLGORDE,
  RANG_NEDERLANDS,
  RANG_VOLGORDE,
  isRodeKleur,
} from '../bridgeConstants';
import { useTranslation, type OndersteundeTaal } from '../../i18n';
import { formatBod, formatHonneur, formatRangVolledig, formatWindrichting } from '../../i18n/bridgeFormat';
import { formatEngineFoutVoorTaal } from '../../i18n/errorFormatter';
import { getSuitColorClass } from '../../utils/suitColors';
import type { KaartSetOptie } from '../../utils/playerPreferences';
import { userPreferencesStore } from '../../stores/userPreferencesStore';
import {
  Sliders,
  Sparkles,
  RotateCcw,
  RotateCw,
  ArrowUpDown,
  BarChart2,
  ShieldAlert,
  Zap,
  Search,
  Upload,
  Download,
  Plus,
  Trash2,
  FileText,
  Shuffle,
  CheckCircle2,
  AlertTriangle,
  Eraser,
  MessageSquare,
  ChevronDown,
} from 'lucide-react';
import {
  roteerHandenKlokgewijs,
  roteerHandenTegenKlok,
  draaiHanden180,
  roteerFixedCardsMapKlokgewijs,
  roteerFixedCardsMapTegenKlok,
  draaiFixedCardsMap180,
} from '../../engine/rotation';

export interface ComposerSessionPayload {
  deal: Deal;
  boardNumber?: number;
  dealer?: 'N' | 'E' | 'S' | 'W';
  vulnerable?: Vulnerability;
  bids?: Bid[];
  pbnBids?: string[];
  comment?: string;
  contract?: string;
  declarer?: 'N' | 'E' | 'S' | 'W';
  ddsMatrix?: DoubleDummyResultaat;
  parResultaat?: ParScoreResultaat;
  optimaalContract?: DealOptimaalResultaat;
  queueStates?: SpelState[];
  queueIndex?: number;
}

export interface HandComposerProps {
  initialDeal?: Deal;
  initialWerkplaatsSpellen?: WerkplaatsSpel[];
  initieleWerkTab?: 'handen' | 'bieden';
  onStartSessieWithDeal?: (payload: ComposerSessionPayload) => void;
  onSpeelSpelState?: (spelState: SpelState) => void;
  onOpenOpKaartentafel?: (payload: ComposerSessionPayload) => void;
  onSpeelAanTafel?: (payload: ComposerSessionPayload) => void;
  onTestBiedverloopInInspector?: (payload: ComposerSessionPayload) => void;
}

export interface CompactHandKleurRij {
  kleur: Kleur;
  symbool: string;
  rangenTekst: string;
  aantal: number;
}

function normalizeHandRang(rang: Rang | string): Rang {
  return rang === 'T' ? Rang.Tien : (rang as Rang);
}

/**
 * Pure helper voor de compacte bridge-diagramweergave per hand:
 * groepeert kaarten per kleur (♠, ♥, ♦, ♣), sorteert hoog-naar-laag,
 * normaliseert PBN 'T' naar '10', lokaliseert rangletters (NL/EN/FR)
 * en toont '-' bij renonce.
 */
export function formatHandKleurRijen(
  hand: readonly Kaart[],
  taal: OndersteundeTaal
): CompactHandKleurRij[] {
  const perKleur: Record<Kleur, Rang[]> = {
    [Kleur.Schoppen]: [],
    [Kleur.Harten]: [],
    [Kleur.Ruiten]: [],
    [Kleur.Klaveren]: [],
  };

  for (const kaart of hand) {
    perKleur[kaart.kleur].push(normalizeHandRang(kaart.rang));
  }

  return KLEUR_VOLGORDE.map((kleur) => {
    const gesorteerd = [...perKleur[kleur]].sort(
      (a, b) => RANG_VOLGORDE[b] - RANG_VOLGORDE[a]
    );
    return {
      kleur,
      symbool: KLEUR_SYMBOLEN[kleur],
      rangenTekst:
        gesorteerd.length > 0
          ? gesorteerd.map((r) => formatHonneur(r, taal)).join(' ')
          : '-',
      aantal: gesorteerd.length,
    };
  });
}

interface CompactDiagramHandProps {
  speler: Speler;
  hand: Hand;
  isGever: boolean;
  isActiefGeselecteerd: boolean;
  onSelectSpeler: () => void;
  taal: OndersteundeTaal;
  kaartSet: KaartSetOptie;
  evenwichtigLabel: string;
  onregelmatigLabel: string;
  geverLabel: string;
}

function CompactDiagramHand({
  speler,
  hand,
  isGever,
  isActiefGeselecteerd,
  onSelectSpeler,
  taal,
  kaartSet,
  evenwichtigLabel,
  onregelmatigLabel,
  geverLabel,
}: CompactDiagramHandProps): ReactElement {
  const genormaliseerd = useMemo(
    () =>
      hand.map((k) => ({
        kleur: k.kleur,
        rang: normalizeHandRang(k.rang),
      })),
    [hand]
  );
  const beoordeling = useMemo(() => evaluerenHand(genormaliseerd), [genormaliseerd]);
  const rijen = useMemo(() => formatHandKleurRijen(hand, taal), [hand, taal]);
  const windNaam = formatWindrichting(speler, taal, { volledig: true });
  const vormTekst = rijen.map((r) => r.aantal).join('-');

  return (
    <div
      data-testid={`diagram-hand-${speler}`}
      onClick={onSelectSpeler}
      className={`rounded-lg bg-white dark:bg-slate-900 border transition-colors min-h-[120px] flex flex-col justify-between cursor-pointer ${
        isActiefGeselecteerd
          ? 'border-emerald-600/80 dark:border-emerald-500/80 ring-1 ring-emerald-500/40'
          : 'border-slate-200 dark:border-slate-700/90 hover:border-slate-300 dark:hover:border-slate-600'
      }`}
    >
      <div className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            {windNaam}
          </span>
          {isGever && (
            <span
              className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap"
              title={geverLabel}
            >
              · {geverLabel}
            </span>
          )}
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
          <strong className="text-emerald-700 dark:text-emerald-400">
            {beoordeling.hcp}
          </strong>{' '}
          HCP · {vormTekst}
        </span>
      </div>

      <div className="px-2.5 py-1.5 space-y-0.5 flex-1">
        {rijen.map((rij) => {
          const kleurClass = getSuitColorClass(rij.kleur, kaartSet);
          return (
            <div
              key={rij.kleur}
              data-diagram-suit={rij.kleur}
              className="flex items-baseline gap-1.5 leading-snug"
            >
              <span
                className={`w-3.5 shrink-0 text-center text-sm font-bold leading-none select-none ${kleurClass}`}
                aria-hidden="true"
              >
                {rij.symbool}
              </span>
              <span
                className={`font-mono text-xs tabular-nums tracking-tight break-words ${
                  rij.aantal > 0
                    ? 'font-semibold text-slate-900 dark:text-slate-100'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {rij.rangenTekst}
              </span>
            </div>
          );
        })}
      </div>

      <div className="px-2.5 py-1 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
        <span className="truncate">
          {beoordeling.evenwichtig ? evenwichtigLabel : onregelmatigLabel}
        </span>
        <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
          {hand.length}/13
        </span>
      </div>
    </div>
  );
}

const SPELER_SLEUTELS: readonly Speler[] = ['south', 'north', 'east', 'west'];

const KLEUREN: Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const ALL_RANKS: Rang[] = [
  Rang.Aas,
  Rang.Heer,
  Rang.Vrouw,
  Rang.Boer,
  Rang.Tien,
  Rang.Negen,
  Rang.Acht,
  Rang.Zeven,
  Rang.Zes,
  Rang.Vijf,
  Rang.Vier,
  Rang.Drie,
  Rang.Twee,
];

const BIED_NIVEAUS = [1, 2, 3, 4, 5, 6, 7] as const;

const TAFEL_VOLGORDE_PBN: readonly ('W' | 'N' | 'E' | 'S')[] = ['W', 'N', 'E', 'S'];
const TAFEL_VOLGORDE_SPELER: readonly Speler[] = ['west', 'north', 'east', 'south'];

function maakStandaardConstraints(): Record<Speler, PlayerConstraints> {
  return {
    south: { hcpRange: { min: 12, max: 14 }, suitLength: {} },
    north: { hcpRange: { min: 6, max: 10 }, suitLength: {} },
    east: { hcpRange: {}, suitLength: {} },
    west: { hcpRange: {}, suitLength: {} },
  };
}

function maakInitieleDeal(initialDeal?: Deal): Deal {
  if (initialDeal) {
    return {
      north: sorteerWerkplaatsHand(initialDeal.north),
      east: sorteerWerkplaatsHand(initialDeal.east),
      south: sorteerWerkplaatsHand(initialDeal.south),
      west: sorteerWerkplaatsHand(initialDeal.west),
    };
  }
  try {
    return generateDeal({ players: maakStandaardConstraints() });
  } catch {
    return maakLeegWerkplaatsSpel('fallback-1', 1).deal;
  }
}

export function HandComposer({
  initialDeal,
  initialWerkplaatsSpellen,
  initieleWerkTab = 'handen',
  onStartSessieWithDeal,
  onSpeelSpelState,
  onOpenOpKaartentafel,
  onSpeelAanTafel,
  onTestBiedverloopInInspector,
}: HandComposerProps): ReactElement {
  const { t, taal } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pbnMenuRef = useRef<HTMLDetailsElement | null>(null);
  const [storedPrefs, setStoredPrefs] = useState(() =>
    userPreferencesStore.haalVoorkeurenOp()
  );

  useEffect(() => {
    setStoredPrefs(userPreferencesStore.haalVoorkeurenOp());
    return userPreferencesStore.abonneer(() => {
      setStoredPrefs(userPreferencesStore.haalVoorkeurenOp());
    });
  }, []);

  const activeKaartSet: KaartSetOptie = storedPrefs.kaartSet ?? 'set1-2color';

  const sluitPbnMenu = () => {
    if (pbnMenuRef.current) {
      pbnMenuRef.current.open = false;
    }
  };

  const spelerRollen = useMemo(
    () =>
      SPELER_SLEUTELS.map((key) => ({
        key,
        label: t(`handWerkplaats.spelerRollen.${key}`),
      })),
    [t]
  );

  const biedDenominaties = useMemo(
    () => [
      { kleur: BiedKleur.Klaveren, symbool: '♣', isRood: false },
      { kleur: BiedKleur.Ruiten, symbool: '♦', isRood: true },
      { kleur: BiedKleur.Harten, symbool: '♥', isRood: true },
      { kleur: BiedKleur.Schoppen, symbool: '♠', isRood: false },
      {
        kleur: BiedKleur.SansAtout,
        symbool: taal === 'en' ? 'NT' : 'SA',
        isRood: false,
      },
    ],
    [taal]
  );

  const [werkplaatsSpellen, setWerkplaatsSpellen] = useState<WerkplaatsSpel[]>(() => {
    if (initialWerkplaatsSpellen && initialWerkplaatsSpellen.length > 0) {
      return initialWerkplaatsSpellen;
    }
    const startDeal = maakInitieleDeal(initialDeal);
    const info = bepaalGeverEnKwetsbaarheidVoorBord(1);
    return [
      {
        id: 'werkplaats-spel-1',
        boardNumber: 1,
        event: 'Handwerkplaats Spel',
        site: 'MyBridge App',
        dealer: info.dealer,
        vulnerable: info.vulnerability,
        deal: startDeal,
        bids: [],
        comment: '',
      },
    ];
  });
  const [actiefSpelIndex, setActiefSpelIndex] = useState<number>(0);

  const veiligSpelIndex = Math.min(actiefSpelIndex, Math.max(0, werkplaatsSpellen.length - 1));
  const actiefSpel = werkplaatsSpellen[veiligSpelIndex];

  const [actieveWerkTab, setActieveWerkTab] = useState<'handen' | 'bieden'>(
    initieleWerkTab
  );
  const [actieveSpeler, setActieveSpeler] = useState<Speler>('south');
  const [bewerkModus, setBewerkModus] = useState<'generator' | 'direct'>('generator');
  const [playerConstraints, setPlayerConstraints] = useState<Record<Speler, PlayerConstraints>>(
    () => maakStandaardConstraints()
  );
  const [fixedCardsMap, setFixedCardsMap] = useState<Map<string, Speler>>(new Map());
  const [foutmelding, setFoutmelding] = useState<string | null>(null);
  const [pbnStatusMelding, setPbnStatusMelding] = useState<string | null>(null);
  const [isPbnPasteOpen, setIsPbnPasteOpen] = useState<boolean>(false);
  const [pbnPasteText, setPbnPasteText] = useState<string>('');
  const [autoBoardSettings, setAutoBoardSettings] = useState<boolean>(false);
  const [batchAantal, setBatchAantal] = useState<number>(MIN_BATCH_AANTAL);
  const [isBatchBezig, setIsBatchBezig] = useState<boolean>(false);
  const [batchVoortgang, setBatchVoortgang] = useState<{
    gereed: number;
    totaal: number;
  } | null>(null);

  const boardNumber = actiefSpel.boardNumber;
  const dealer = actiefSpel.dealer;
  const vulnerable = actiefSpel.vulnerable;
  const actieveDeal = actiefSpel.deal;
  const bidsTokens = actiefSpel.bids;
  const comment = actiefSpel.comment;

  const werkActiefSpelBij = (updater: (spel: WerkplaatsSpel) => WerkplaatsSpel) => {
    setWerkplaatsSpellen((prev) =>
      prev.map((spel, idx) => (idx === veiligSpelIndex ? updater(spel) : spel))
    );
  };

  const dealValidatie = useMemo(() => valideerWerkplaatsDeal(actieveDeal), [actieveDeal]);

  const parsedBids: Bid[] = useMemo(
    () => parsePbnBiedreeksNaarBids(bidsTokens, dealer),
    [bidsTokens, dealer]
  );

  const afgeleidContract = useMemo(
    () => bepaalContractEnLeiderUitWerkplaatsSpel(actiefSpel),
    [actiefSpel]
  );

  const veilingVoltooid = useMemo(() => {
    if (parsedBids.length === 0) return false;
    const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
    const dealerSpeler = pbnRichtingNaarSpeler(dealer);
    const startIdx = volgorde.indexOf(dealerSpeler);
    const calls = parsedBids.map((b, idx) => {
      const bieder = volgorde[(startIdx + idx) % 4];
      if (b.type === BodType.Pas) return { callType: 'pass' as const, bieder };
      if (b.type === BodType.Double) return { callType: 'double' as const, bieder };
      if (b.type === BodType.Redouble) return { callType: 'redouble' as const, bieder };
      const kMap: Record<BiedKleur, 'clubs' | 'diamonds' | 'hearts' | 'spades' | 'notrump'> = {
        [BiedKleur.Klaveren]: 'clubs',
        [BiedKleur.Ruiten]: 'diamonds',
        [BiedKleur.Harten]: 'hearts',
        [BiedKleur.Schoppen]: 'spades',
        [BiedKleur.SansAtout]: 'notrump',
      };
      return {
        callType: 'bid' as const,
        bieder,
        bod: {
          bieder,
          niveau: (b.niveau ?? 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7,
          kleur: b.kleur ? kMap[b.kleur] : 'notrump',
        },
      };
    });
    const vierPas = calls.length === 4 && calls.every((c) => c.callType === 'pass');
    return vierPas || isContractCompleted(calls);
  }, [parsedBids, dealer]);

  const huidigeBiederContext = useMemo(() => {
    const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
    const dealerSpeler = pbnRichtingNaarSpeler(dealer);
    const dealerIdx = volgorde.indexOf(dealerSpeler);
    const volgendeBieder = volgorde[(dealerIdx + parsedBids.length) % 4];
    return bepaalBiedContext(parsedBids, {
      speler: volgendeBieder,
      dealer: dealerSpeler,
      kwetsbaarheid: {
        wij: vulnerable === 'NS' || vulnerable === 'All',
        zij: vulnerable === 'EW' || vulnerable === 'All',
      },
    });
  }, [parsedBids, dealer, vulnerable]);

  const handleRotateCw = () => {
    if (!actieveDeal) return;
    werkActiefSpelBij((s) => ({ ...s, deal: roteerHandenKlokgewijs(s.deal) }));
    setFixedCardsMap((prev) => roteerFixedCardsMapKlokgewijs(prev));
  };

  const handleRotateCcw = () => {
    if (!actieveDeal) return;
    werkActiefSpelBij((s) => ({ ...s, deal: roteerHandenTegenKlok(s.deal) }));
    setFixedCardsMap((prev) => roteerFixedCardsMapTegenKlok(prev));
  };

  const handleRotate180 = () => {
    if (!actieveDeal) return;
    werkActiefSpelBij((s) => ({ ...s, deal: draaiHanden180(s.deal) }));
    setFixedCardsMap((prev) => draaiFixedCardsMap180(prev));
  };

  const handleUpdateHcpMin = (val: number) => {
    setPlayerConstraints((prev) => ({
      ...prev,
      [actieveSpeler]: {
        ...prev[actieveSpeler],
        hcpRange: {
          ...prev[actieveSpeler]?.hcpRange,
          min: val,
        },
      },
    }));
  };

  const handleUpdateHcpMax = (val: number) => {
    setPlayerConstraints((prev) => ({
      ...prev,
      [actieveSpeler]: {
        ...prev[actieveSpeler],
        hcpRange: {
          ...prev[actieveSpeler]?.hcpRange,
          max: val,
        },
      },
    }));
  };

  const handleUpdateSuitMin = (kleur: Kleur, val: number | undefined) => {
    setPlayerConstraints((prev) => ({
      ...prev,
      [actieveSpeler]: {
        ...prev[actieveSpeler],
        suitLength: {
          ...prev[actieveSpeler]?.suitLength,
          [kleur]: {
            ...prev[actieveSpeler]?.suitLength?.[kleur],
            min: val,
          },
        },
      },
    }));
  };

  const handleUpdateSuitMax = (kleur: Kleur, val: number | undefined) => {
    setPlayerConstraints((prev) => ({
      ...prev,
      [actieveSpeler]: {
        ...prev[actieveSpeler],
        suitLength: {
          ...prev[actieveSpeler]?.suitLength,
          [kleur]: {
            ...prev[actieveSpeler]?.suitLength?.[kleur],
            max: val,
          },
        },
      },
    }));
  };

  const handleToggleCard = (kleur: Kleur, rang: Rang) => {
    if (bewerkModus === 'direct') {
      setFoutmelding(null);
      const kaart = { kleur, rang };
      const huidigEigenaar = vindKaartEigenaarInDeal(actieveDeal, kaart);
      const volgendeEigenaar: Speler | null =
        huidigEigenaar === actieveSpeler ? null : actieveSpeler;

      if (volgendeEigenaar !== null && actieveDeal[volgendeEigenaar].length >= 13) {
        setFoutmelding(
          t('handWerkplaats.status.handVol', {
            speler:
              spelerRollen.find((s) => s.key === volgendeEigenaar)?.label ??
              volgendeEigenaar,
          })
        );
        return;
      }

      const nieuweDeal = wijsKaartToeInDeal(actieveDeal, kaart, volgendeEigenaar);
      werkActiefSpelBij((s) => ({ ...s, deal: nieuweDeal }));
      return;
    }

    const key = `${kleur}-${rang}`;
    setFixedCardsMap((prev) => {
      const next = new Map(prev);
      const huidig = next.get(key);
      if (huidig === actieveSpeler) {
        next.delete(key);
      } else {
        next.set(key, actieveSpeler);
      }
      return next;
    });
  };

  const handleWisAlleHanden = () => {
    setFoutmelding(null);
    setBewerkModus('direct');
    werkActiefSpelBij((s) => ({
      ...s,
      deal: { north: [], east: [], south: [], west: [] },
    }));
  };

  const handleVerdeelResterendeKaarten = () => {
    setFoutmelding(null);
    try {
      const voltooideDeal = verdeelResterendeKaartenInDeal(actieveDeal);
      werkActiefSpelBij((s) => ({ ...s, deal: voltooideDeal }));
      setPbnStatusMelding(t('handWerkplaats.status.resterendeAangevuld'));
    } catch (err) {
      setFoutmelding(
        formatEngineFoutVoorTaal(err, taal, t('handWerkplaats.status.resterendeFout'))
      );
    }
  };

  const handleGenereerSpel = async () => {
    if (isBatchBezig) return;
    setFoutmelding(null);
    setPbnStatusMelding(null);
    const fixedCardsList = Array.from(fixedCardsMap.entries()).map(([key, speler]) => {
      const [kleurStr, rangStr] = key.split('-');
      return {
        player: speler,
        card: { kleur: kleurStr as Kleur, rang: rangStr as Rang },
      };
    });

    const constraints: ComposerConstraints = {
      players: playerConstraints,
      fixedCards: fixedCardsList,
      maxAttempts: 5000,
    };

    const aantal = begrensBatchAantal(batchAantal);
    if (aantal === 1) {
      try {
        const deal = generateDeal(constraints);
        werkActiefSpelBij((s) => ({ ...s, deal }));
      } catch (err) {
        setFoutmelding(
          formatEngineFoutVoorTaal(err, taal, t('handWerkplaats.status.genereerFout'))
        );
      }
      return;
    }

    setIsBatchBezig(true);
    setBatchVoortgang({ gereed: 0, totaal: aantal });
    try {
      const criteriaComment = bouwCriteriaOmschrijvingMetSymbolen(constraints, taal);
      const res = await genereerWerkplaatsBatchAsync({
        aantalSpellen: aantal,
        startBordNummer: boardNumber,
        constraints,
        event: actiefSpel.event ?? t('toernooiUiExtra.handwerkplaatsSpelTitel'),
        site: actiefSpel.site ?? 'MyBridge App',
        comment: criteriaComment,
        onVoortgang: (gereed, totaal) => {
          setBatchVoortgang({ gereed, totaal });
        },
      });

      if (res.spellen.length > 0) {
        setWerkplaatsSpellen(res.spellen);
        setActiefSpelIndex(0);
      }

      if (res.gestoptDoorLimiet) {
        const sleutel =
          res.reden === 'timeout'
            ? 'handWerkplaats.status.batchGedeeltelijkTimeout'
            : 'handWerkplaats.status.batchGedeeltelijkCriteria';
        setFoutmelding(
          t(sleutel, {
            count: res.gegenereerd,
            aangevraagd: res.aangevraagd,
          })
        );
      } else if (res.spellen.length > 0) {
        const startNr = res.spellen[0].boardNumber;
        const eindNr = res.spellen[res.spellen.length - 1].boardNumber;
        setPbnStatusMelding(
          t('handWerkplaats.status.batchGereed', {
            count: res.gegenereerd,
            start: startNr,
            end: eindNr,
          })
        );
      }
    } catch (err) {
      setFoutmelding(
        formatEngineFoutVoorTaal(err, taal, t('handWerkplaats.status.genereerFout'))
      );
    } finally {
      setIsBatchBezig(false);
      setBatchVoortgang(null);
    }
  };

  const handleReset = () => {
    setPlayerConstraints(maakStandaardConstraints());
    setFixedCardsMap(new Map());
    setFoutmelding(null);
    try {
      const deal = generateDeal({ players: maakStandaardConstraints() });
      werkActiefSpelBij((s) => ({ ...s, deal }));
    } catch {
      // Behoud huidige deal bij fout
    }
  };

  const handleLaadPbnTekst = (pbnTekst: string, bronLabel: string) => {
    setFoutmelding(null);
    setPbnStatusMelding(null);
    try {
      const formaat = detecteerBestandsFormaat(pbnTekst);
      let geimporteerd: WerkplaatsSpel[];
      if (formaat === 'pbn') {
        geimporteerd = importeerPbnVoorWerkplaats(pbnTekst);
      } else {
        const res = analyseerEnParseImportBestand(pbnTekst, {
          formaat,
          bestandsnaam: bronLabel,
        });
        geimporteerd = res.alleSpelStates.map((st, idx) => ({
          id: `werkplaats-${formaat}-${Date.now()}-${idx + 1}`,
          boardNumber: st.board ?? idx + 1,
          event: st.event ?? res.tournament.title,
          site: st.site ?? 'MyBridge App',
          dealer: st.dealer ?? 'N',
          vulnerable: st.vulnerable ?? 'None',
          deal: {
            north: sorteerWerkplaatsHand(st.deal.north),
            east: sorteerWerkplaatsHand(st.deal.east),
            south: sorteerWerkplaatsHand(st.deal.south),
            west: sorteerWerkplaatsHand(st.deal.west),
          },
          bids: st.bids ?? [],
          comment: st.comment ?? '',
        }));
      }
      if (geimporteerd.length === 0) {
        setFoutmelding(t('handWerkplaats.status.geenSpellenInBestand'));
        return;
      }
      setWerkplaatsSpellen(geimporteerd);
      setActiefSpelIndex(0);
      setFixedCardsMap(new Map());
      setIsPbnPasteOpen(false);
      setPbnPasteText('');
      setPbnStatusMelding(
        t('handWerkplaats.status.spellenGeladen', {
          count: geimporteerd.length,
          bron: bronLabel,
        })
      );
    } catch (err) {
      setFoutmelding(
        formatEngineFoutVoorTaal(err, taal, t('handWerkplaats.status.bestandOnleesbaar'))
      );
    }
  };

  const handlePbnFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content =
        typeof file.arrayBuffer === 'function'
          ? decodeDlmBytes(await file.arrayBuffer())
          : await file.text();
      handleLaadPbnTekst(content, file.name);
    } catch {
      setFoutmelding(t('handWerkplaats.status.bestandOnleesbaar'));
    }
    e.target.value = '';
  };

  const handleVoegNieuwSpelToe = () => {
    const nieuwNummer =
      werkplaatsSpellen.reduce((max, s) => Math.max(max, s.boardNumber), 0) + 1;
    const info = bepaalGeverEnKwetsbaarheidVoorBord(nieuwNummer);
    const nieuwDeal = maakInitieleDeal();
    const nieuwSpel: WerkplaatsSpel = {
      id: `werkplaats-spel-${Date.now()}-${nieuwNummer}`,
      boardNumber: nieuwNummer,
      event: actiefSpel.event ?? t('toernooiUiExtra.handwerkplaatsSpelTitel'),
      site: actiefSpel.site ?? 'MyBridge App',
      dealer: info.dealer,
      vulnerable: info.vulnerability,
      deal: nieuwDeal,
      bids: [],
      comment: '',
    };
    setWerkplaatsSpellen((prev) => [...prev, nieuwSpel]);
    setActiefSpelIndex(werkplaatsSpellen.length);
    setPbnStatusMelding(
      t('handWerkplaats.status.nieuwBordToegevoegd', { nr: nieuwNummer })
    );
  };

  const handleVerwijderActiefSpel = () => {
    if (werkplaatsSpellen.length <= 1) return;
    const verwijderdBord = actiefSpel.boardNumber;
    const volgendeLijst = werkplaatsSpellen.filter((_, idx) => idx !== veiligSpelIndex);
    setWerkplaatsSpellen(volgendeLijst);
    setActiefSpelIndex(Math.max(0, veiligSpelIndex - 1));
    setPbnStatusMelding(
      t('handWerkplaats.status.bordVerwijderd', { nr: verwijderdBord })
    );
  };

  const handleExporteerAlleAlsPbn = () => {
    const pbnUit = exporteerWerkplaatsSpellenNaarPbn(werkplaatsSpellen);
    if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
      try {
        const blob = new Blob([pbnUit], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = maakWerkplaatsPbnBestandsnaam(werkplaatsSpellen);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch {
        // Fallback onder headless/SSR
      }
    }
    setPbnStatusMelding(
      t('handWerkplaats.status.pbnExportGereed', {
        count: werkplaatsSpellen.length,
        label:
          werkplaatsSpellen.length === 1
            ? t('handWerkplaats.status.spelEnkel')
            : t('handWerkplaats.status.spellenMeervoud'),
      })
    );
  };

  const handleVoegBodToe = (bod: Bid) => {
    if (veilingVoltooid) return;
    const legaliteit = checkBiedLegaliteit(bod, huidigeBiederContext);
    if (legaliteit !== 'legaal') return;
    const token = bidNaarPbnToken(bod);
    werkActiefSpelBij((s) => ({ ...s, bids: [...s.bids, token] }));
  };

  const handleVerwijderLaatsteBod = () => {
    werkActiefSpelBij((s) => ({
      ...s,
      bids: s.bids.slice(0, Math.max(0, s.bids.length - 1)),
    }));
  };

  const handleWisBiedverloop = () => {
    werkActiefSpelBij((s) => ({ ...s, bids: [] }));
  };

  const maakPayload = (): ComposerSessionPayload | null => {
    if (!actieveDeal) return null;

    let ddsMatrix: DoubleDummyResultaat | undefined;
    let parResultaat: ParScoreResultaat | undefined;
    let optimaalContract: DealOptimaalResultaat | undefined;

    if (dealValidatie.isValid) {
      try {
        ddsMatrix = berekenDoubleDummySlagen(actieveDeal);
        parResultaat = berekenParScore(actieveDeal, vulnerable);
        optimaalContract = bepaalOptimaalContract(ddsMatrix, vulnerable);
      } catch {
        // Achtergrond DDS opvang
      }
    }

    return {
      deal: actieveDeal,
      boardNumber,
      dealer,
      vulnerable,
      bids: parsedBids.length > 0 ? parsedBids : undefined,
      pbnBids: bidsTokens.length > 0 ? [...bidsTokens] : undefined,
      comment: comment.trim() ? comment.trim() : undefined,
      contract: afgeleidContract.contract,
      declarer: afgeleidContract.declarer,
      ddsMatrix,
      parResultaat,
      optimaalContract,
      queueStates:
        werkplaatsSpellen.length > 1
          ? werkplaatsSpellen.map(werkplaatsSpelNaarSpelState)
          : undefined,
      queueIndex: werkplaatsSpellen.length > 1 ? veiligSpelIndex : undefined,
    };
  };

  const handleStartSessie = () => {
    const payload = maakPayload();
    if (!payload || !actieveDeal) return;

    if (onSpeelAanTafel) {
      onSpeelAanTafel(payload);
    } else if (onStartSessieWithDeal) {
      onStartSessieWithDeal(payload);
    } else if (onSpeelSpelState) {
      const spelState: SpelState = {
        event: actiefSpel.event ?? 'Handwerkplaats Spel',
        site: actiefSpel.site ?? 'MyBridge App',
        board: boardNumber,
        dealer,
        vulnerable,
        deal: actieveDeal,
        bids: payload.pbnBids,
        contract: payload.contract,
        declarer: payload.declarer,
        comment: payload.comment,
      };
      onSpeelSpelState(spelState);
    }
  };

  const handleTestInspector = () => {
    const payload = maakPayload();
    if (!payload) return;
    onTestBiedverloopInInspector?.(payload);
  };

  const handleOpenKaartentafel = () => {
    if (!actieveDeal) return;
    const payload: ComposerSessionPayload = {
      deal: actieveDeal,
      boardNumber,
      dealer,
      vulnerable,
      bids: parsedBids.length > 0 ? parsedBids : undefined,
      pbnBids: bidsTokens.length > 0 ? [...bidsTokens] : undefined,
      comment: comment.trim() ? comment.trim() : undefined,
    };
    onOpenOpKaartentafel?.(payload);
  };

  const huidigeConstraints = playerConstraints[actieveSpeler];
  const leadingEmptyCells = TAFEL_VOLGORDE_PBN.indexOf(dealer);

  return (
    <div
      data-testid="composer-container"
      className="space-y-3 max-w-7xl mx-auto px-3 py-2.5 sm:px-4 sm:py-3"
    >
      {/* Compacte uniforme kop: titel, bordinstellingen, PBN-bestandsmenu, hoofdacties & spellenbalk */}
      <div
        data-testid="werkplaats-compacte-kop"
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 shadow-xs space-y-2"
      >
        <div
          data-testid="werkplaats-pbn-toolbar"
          className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2"
        >
          {/* Links: compacte titel + inline bordinstellingen */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
            <h1 className="inline-flex items-center gap-1.5 text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              <Sliders className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>{t('handWerkplaats.badge')}</span>
            </h1>

            <span
              className="hidden sm:inline-block h-4 w-px bg-slate-200 dark:bg-slate-700"
              aria-hidden="true"
            />

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5 whitespace-nowrap">
                <span>{t('handWerkplaats.bordnummerLabel')}</span>
                <input
                  type="number"
                  min={1}
                  data-testid="composer-board-input"
                  value={boardNumber}
                  onChange={(e) => {
                    const bNum = Math.max(1, parseInt(e.target.value, 10) || 1);
                    const info = bepaalGeverEnKwetsbaarheidVoorBord(bNum);
                    werkActiefSpelBij((s) => ({
                      ...s,
                      boardNumber: bNum,
                      dealer: autoBoardSettings ? info.dealer : s.dealer,
                      vulnerable: autoBoardSettings ? info.vulnerability : s.vulnerable,
                    }));
                  }}
                  className="w-16 px-2 py-1 text-xs font-bold font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </label>

              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5 whitespace-nowrap">
                <span>{t('handWerkplaats.geverLabel')}</span>
                <select
                  data-testid="composer-dealer-select"
                  value={dealer}
                  onChange={(e) => {
                    setAutoBoardSettings(false);
                    const nieuweGever = e.target.value as 'N' | 'E' | 'S' | 'W';
                    werkActiefSpelBij((s) => ({ ...s, dealer: nieuweGever }));
                  }}
                  className="px-2 py-1 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="N">
                    {formatWindrichting('north', taal, { volledig: true })} (
                    {formatWindrichting('north', taal)})
                  </option>
                  <option value="E">
                    {formatWindrichting('east', taal, { volledig: true })} (
                    {formatWindrichting('east', taal)})
                  </option>
                  <option value="S">
                    {formatWindrichting('south', taal, { volledig: true })} (
                    {formatWindrichting('south', taal)})
                  </option>
                  <option value="W">
                    {formatWindrichting('west', taal, { volledig: true })} (
                    {formatWindrichting('west', taal)})
                  </option>
                </select>
              </label>

              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5 whitespace-nowrap">
                <span>{t('handWerkplaats.kwetsbaarheidLabel')}</span>
                <select
                  data-testid="composer-vulnerability-select"
                  value={vulnerable}
                  onChange={(e) => {
                    setAutoBoardSettings(false);
                    const nieuweKwetsbaarheid = e.target.value as Vulnerability;
                    werkActiefSpelBij((s) => ({ ...s, vulnerable: nieuweKwetsbaarheid }));
                  }}
                  className="px-2 py-1 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="None">{t('handWerkplaats.kwetsbaarheidOpties.None')}</option>
                  <option value="NS">{t('handWerkplaats.kwetsbaarheidOpties.NS')}</option>
                  <option value="EW">{t('handWerkplaats.kwetsbaarheidOpties.EW')}</option>
                  <option value="All">{t('handWerkplaats.kwetsbaarheidOpties.All')}</option>
                </select>
              </label>

              <label
                className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5 whitespace-nowrap"
                title={t('handWerkplaats.aantalSpellenTooltip')}
              >
                <span>{t('handWerkplaats.aantalSpellenLabel')}</span>
                <input
                  type="number"
                  min={MIN_BATCH_AANTAL}
                  max={MAX_BATCH_AANTAL}
                  data-testid="composer-batch-count-input"
                  value={batchAantal}
                  disabled={isBatchBezig}
                  onChange={(e) => {
                    const ruw = parseInt(e.target.value, 10);
                    if (Number.isNaN(ruw)) {
                      setBatchAantal(MIN_BATCH_AANTAL);
                      return;
                    }
                    if (ruw < MIN_BATCH_AANTAL || ruw > MAX_BATCH_AANTAL) {
                      setFoutmelding(t('handWerkplaats.status.batchAantalFout'));
                    } else {
                      setFoutmelding(null);
                    }
                    setBatchAantal(begrensBatchAantal(ruw));
                  }}
                  className="w-16 px-2 py-1 text-xs font-bold font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
                />
              </label>
            </div>
          </div>

          {/* Rechts: compact PBN-bestandsmenu + Reset + Genereer */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pbn,.lin,.rrs,.dlm,.txt"
              data-testid="werkplaats-pbn-file-input"
              onChange={(e) => {
                void handlePbnFileChange(e);
              }}
              className="hidden"
            />

            <details
              ref={pbnMenuRef}
              data-testid="werkplaats-pbn-menu"
              className="relative"
            >
              <summary
                data-testid="werkplaats-pbn-menu-btn"
                className="list-none inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap select-none"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>{t('handWerkplaats.pbnBestandenKnop')}</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                  ({werkplaatsSpellen.length})
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </summary>

              <div
                data-testid="werkplaats-pbn-menu-paneel"
                className="absolute right-0 mt-1.5 w-60 z-30 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg p-1.5 space-y-0.5"
              >
                <button
                  type="button"
                  data-testid="werkplaats-pbn-upload-btn"
                  onClick={() => {
                    sluitPbnMenu();
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer text-left"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{t('handWerkplaats.laadBestand')}</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid="werkplaats-pbn-voorbeeld-btn"
                    onClick={() => {
                      sluitPbnMenu();
                      const vb = VOORBEELD_PBN_WERKPLAATS[0];
                      if (vb) handleLaadPbnTekst(vb.pbnRaw, vb.naam);
                    }}
                    title={t('handWerkplaats.voorbeeldLadenTitle')}
                    className="flex-1 flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer text-left"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="truncate">{t('handWerkplaats.voorbeeldLaden')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="werkplaats-pbn-download-voorbeeld-btn"
                    onClick={() => {
                      sluitPbnMenu();
                      const vb = VOORBEELD_PBN_WERKPLAATS[0];
                      if (vb) {
                        downloadVoorbeeldBestand(
                          vb.pbnRaw,
                          vb.bestandsnaam,
                          'text/plain;charset=utf-8'
                        );
                      }
                    }}
                    title={t('handWerkplaats.voorbeeldDownloadTitle')}
                    className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="werkplaats-pbn-paste-toggle"
                  onClick={() => {
                    sluitPbnMenu();
                    setIsPbnPasteOpen((prev) => !prev);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer text-left"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>{t('handWerkplaats.plakPbn')}</span>
                </button>

                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                <button
                  type="button"
                  data-testid="werkplaats-add-game-btn"
                  onClick={() => {
                    sluitPbnMenu();
                    handleVoegNieuwSpelToe();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg transition-colors cursor-pointer text-left"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('handWerkplaats.nieuwSpel')}</span>
                </button>

                <button
                  type="button"
                  data-testid="werkplaats-delete-game-btn"
                  onClick={() => {
                    sluitPbnMenu();
                    handleVerwijderActiefSpel();
                  }}
                  disabled={werkplaatsSpellen.length <= 1}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer text-left"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('handWerkplaats.verwijderSpel')}</span>
                </button>

                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                <button
                  type="button"
                  data-testid="werkplaats-export-pbn-btn"
                  onClick={() => {
                    sluitPbnMenu();
                    handleExporteerAlleAlsPbn();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer text-left"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>{t('handWerkplaats.exporteerPbn')}</span>
                </button>
              </div>
            </details>

            <button
              type="button"
              data-testid="composer-save-pbn-btn"
              onClick={handleExporteerAlleAlsPbn}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{t('handWerkplaats.opslaanAlsPbn')}</span>
            </button>

            <button
              type="button"
              data-testid="composer-reset-btn"
              onClick={handleReset}
              disabled={isBatchBezig}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>{t('handWerkplaats.resetCriteria')}</span>
            </button>

            <button
              type="button"
              data-testid="composer-generate-btn"
              disabled={isBatchBezig}
              onClick={() => {
                void handleGenereerSpel();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
              <span>{t('handWerkplaats.genereerSpel')}</span>
            </button>
          </div>
        </div>

        {batchVoortgang && (
          <div
            data-testid="composer-batch-progress"
            className="flex items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800"
          >
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
              {t('handWerkplaats.batchVoortgang', {
                gereed: batchVoortgang.gereed,
                totaal: batchVoortgang.totaal,
              })}
            </span>
            <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-150"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((batchVoortgang.gereed / Math.max(1, batchVoortgang.totaal)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Slanke geïntegreerde bordenstrip */}
        <div
          data-testid="werkplaats-spellen-lijst"
          className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 max-h-24 overflow-y-auto"
        >
          {werkplaatsSpellen.map((spel, idx) => {
            const isActief = idx === veiligSpelIndex;
            const spelContract = bepaalContractEnLeiderUitWerkplaatsSpel(spel);
            return (
              <button
                key={spel.id}
                type="button"
                data-testid={`werkplaats-spel-tab-${idx}`}
                onClick={() => {
                  setActiefSpelIndex(idx);
                  setFoutmelding(null);
                }}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  isActief
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span className="font-mono tabular-nums font-bold">
                  {t('handWerkplaats.bordLabel', { nr: spel.boardNumber })}
                </span>
                <span className="opacity-80 text-[11px] tabular-nums">
                  {formatWindrichting(spel.dealer, taal)} ·{' '}
                  {t(`handWerkplaats.kwetsbaarheidOpties.${spel.vulnerable}`)}
                  {spelContract.contract ? ` · ${spelContract.contract}` : ''}
                </span>
              </button>
            );
          })}
        </div>

        {isPbnPasteOpen && (
          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2">
            <textarea
              data-testid="werkplaats-pbn-paste-input"
              value={pbnPasteText}
              onChange={(e) => setPbnPasteText(e.target.value)}
              rows={3}
              placeholder={t('handWerkplaats.pbnPlakPlaceholder')}
              className="w-full p-2 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPbnPasteOpen(false)}
                className="px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                {t('handWerkplaats.annuleren')}
              </button>
              <button
                type="button"
                data-testid="werkplaats-pbn-paste-submit"
                onClick={() => handleLaadPbnTekst(pbnPasteText, 'PBN')}
                disabled={!pbnPasteText.trim()}
                className="px-3 py-1 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 rounded-lg cursor-pointer"
              >
                {t('handWerkplaats.importeerSpellen')}
              </button>
            </div>
          </div>
        )}

        {pbnStatusMelding && (
          <div className="text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
            <span>{pbnStatusMelding}</span>
            <button
              type="button"
              onClick={() => setPbnStatusMelding(null)}
              className="text-[11px] font-semibold underline cursor-pointer"
            >
              {t('handWerkplaats.sluit')}
            </button>
          </div>
        )}
      </div>

      {/* Foutmelding Banner */}
      {foutmelding && (
        <div
          data-testid="composer-error-banner"
          className="px-3 py-2 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 rounded-xl text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2 shadow-xs"
        >
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="font-bold">{t('handWerkplaats.meldingLabel')}</span>
            <span className="text-amber-800 dark:text-amber-200">{foutmelding}</span>
          </div>
        </div>
      )}

      {/* Hoofdraster: Links 2 overzichtelijke bewerktabs (5/12), Rechts 4-handen diagram + biedoverzicht + acties (7/12) */}
      <div
        data-testid="werkplaats-hoofdraster"
        className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start"
      >
        {/* Kolom 1: Bewerkingspaneel met 2 logische tabs (5/12) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 shadow-xs space-y-3">
          {/* Gesegmenteerde tabbalk */}
          <div
            role="tablist"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              data-testid="werkplaats-tab-handen"
              aria-selected={actieveWerkTab === 'handen'}
              onClick={() => setActieveWerkTab('handen')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap truncate ${
                actieveWerkTab === 'handen'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t('handWerkplaats.tabHandenCriteria')}
            </button>
            <button
              type="button"
              role="tab"
              data-testid="werkplaats-tab-bieden"
              aria-selected={actieveWerkTab === 'bieden'}
              onClick={() => setActieveWerkTab('bieden')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap truncate ${
                actieveWerkTab === 'bieden'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t('handWerkplaats.tabBiedverloopCommentaar')}
              {bidsTokens.length > 0 && (
                <span className="ml-1 font-mono tabular-nums text-[11px] opacity-75">
                  ({bidsTokens.length})
                </span>
              )}
            </button>
          </div>

          {/* Tab 1: Handen, Criteria & 52-Kaartenmatrix */}
          <div
            data-testid="werkplaats-paneel-handen"
            aria-hidden={actieveWerkTab !== 'handen'}
            className={actieveWerkTab === 'handen' ? 'space-y-3' : 'hidden'}
          >
            {/* Windrichting Selector */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
                {t('handWerkplaats.stap1Windrichting')}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {spelerRollen.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    data-testid={`speler-tab-${s.key}`}
                    onClick={() => setActieveSpeler(s.key)}
                    className={`px-2 py-1 text-xs font-semibold rounded-lg border transition-colors text-center cursor-pointer tabular-nums ${
                      actieveSpeler === s.key
                        ? 'bg-[#1E5631] dark:bg-emerald-700 text-white border-[#1E5631] dark:border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {s.label} ({actieveDeal[s.key].length})
                  </button>
                ))}
              </div>
            </div>

            {/* Compacte HCP Marges */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  {t('handWerkplaats.hcpMarges', {
                    speler:
                      spelerRollen.find((s) => s.key === actieveSpeler)?.label ??
                      '',
                  })}
                </span>
                <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold shrink-0">
                  {huidigeConstraints?.hcpRange?.min ?? 0} –{' '}
                  {huidigeConstraints?.hcpRange?.max ?? 37} HCP
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60">
                  <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                    {t('handWerkplaats.minHcp')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={37}
                    data-testid="hcp-min-input"
                    value={huidigeConstraints?.hcpRange?.min ?? ''}
                    onChange={(e) =>
                      handleUpdateHcpMin(e.target.value === '' ? 0 : Number(e.target.value))
                    }
                    className="w-14 px-1.5 py-0.5 text-xs font-mono tabular-nums text-center bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                    placeholder="0"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60">
                  <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                    {t('handWerkplaats.maxHcp')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={37}
                    data-testid="hcp-max-input"
                    value={huidigeConstraints?.hcpRange?.max ?? ''}
                    onChange={(e) =>
                      handleUpdateHcpMax(e.target.value === '' ? 37 : Number(e.target.value))
                    }
                    className="w-14 px-1.5 py-0.5 text-xs font-mono tabular-nums text-center bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                    placeholder="37"
                  />
                </label>
              </div>
            </div>

            {/* Compacte Kleurlengten in 2x2 grid */}
            <div
              data-testid="suit-length-inputs"
              className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5"
            >
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                {t('handWerkplaats.kleurlengtes')}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {KLEUREN.map((kleur) => {
                  const suitColorClass = getSuitColorClass(kleur, activeKaartSet);
                  const minVal = huidigeConstraints?.suitLength?.[kleur]?.min;
                  const maxVal = huidigeConstraints?.suitLength?.[kleur]?.max;
                  const kleurNaam =
                    KLEUR_VERTALINGEN[taal]?.[kleur]?.naam ?? KLEUR_NAMEN[kleur];

                  return (
                    <div
                      key={kleur}
                      className="flex items-center justify-between gap-1.5 px-2 py-1 bg-slate-50/70 dark:bg-slate-800/70 rounded-lg border border-slate-200/80 dark:border-slate-700 text-xs"
                    >
                      <div
                        className="flex items-center gap-1 min-w-0"
                        title={kleurNaam}
                      >
                        <span className={`font-bold text-sm leading-none ${suitColorClass}`}>
                          {KLEUR_SYMBOLEN[kleur]}
                        </span>
                        <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate">
                          {kleurNaam}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={13}
                          aria-label={`${kleurNaam} ${t('algemeen.min')}`}
                          value={minVal ?? ''}
                          onChange={(e) =>
                            handleUpdateSuitMin(
                              kleur,
                              e.target.value === '' ? undefined : Number(e.target.value)
                            )
                          }
                          className="w-10 px-1 py-0.5 text-xs font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-center focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                          placeholder="0"
                        />
                        <span className="text-[10px] text-slate-400">–</span>
                        <input
                          type="number"
                          min={0}
                          max={13}
                          aria-label={`${kleurNaam} ${t('algemeen.max')}`}
                          value={maxVal ?? ''}
                          onChange={(e) =>
                            handleUpdateSuitMax(
                              kleur,
                              e.target.value === '' ? undefined : Number(e.target.value)
                            )
                          }
                          className="w-10 px-1 py-0.5 text-xs font-mono tabular-nums border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-center focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                          placeholder="13"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 52-Kaarten Matrix (Criteria-fixatie én Directe Handbewerking) */}
            <div
              data-testid="kaartfixatie-matrix"
              className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  {t('handWerkplaats.stap2Kaartenmatrix')}
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px] font-semibold">
                  <button
                    type="button"
                    data-testid="werkplaats-modus-generator-btn"
                    onClick={() => setBewerkModus('generator')}
                    className={`px-2 py-0.5 cursor-pointer transition-colors ${
                      bewerkModus === 'generator'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t('handWerkplaats.fixerenModus')}
                  </button>
                  <button
                    type="button"
                    data-testid="werkplaats-modus-direct-btn"
                    onClick={() => setBewerkModus('direct')}
                    className={`px-2 py-0.5 cursor-pointer transition-colors ${
                      bewerkModus === 'direct'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t('handWerkplaats.directModus')}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {t('handWerkplaats.klikKaartVoor')}{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {spelerRollen.find((s) => s.key === actieveSpeler)?.label}
                  </strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="werkplaats-clear-hands-btn"
                    onClick={handleWisAlleHanden}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    <Eraser className="w-3 h-3" />
                    <span>{t('handWerkplaats.wisHanden')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="werkplaats-distribute-btn"
                    onClick={handleVerdeelResterendeKaarten}
                    disabled={dealValidatie.isValid || dealValidatie.duplicates.length > 0}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed rounded cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>{t('handWerkplaats.verdeelResterende')}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1 overflow-x-auto py-0.5">
                {KLEUREN.map((kleur) => {
                  const isRood = isRodeKleur(kleur);
                  const suitColorClass = getSuitColorClass(kleur, activeKaartSet);
                  const kleurNaam =
                    KLEUR_VERTALINGEN[taal]?.[kleur]?.naam ?? KLEUR_NAMEN[kleur];
                  return (
                    <div key={kleur} className="flex items-center gap-1 min-w-max">
                      <span
                        className={`w-4 text-center font-bold text-sm ${suitColorClass}`}
                      >
                        {KLEUR_SYMBOLEN[kleur]}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {ALL_RANKS.map((rang) => {
                          const key = `${kleur}-${rang}`;
                          const toegewezen =
                            bewerkModus === 'direct'
                              ? vindKaartEigenaarInDeal(actieveDeal, { kleur, rang })
                              : fixedCardsMap.get(key) ?? null;
                          const isSelectedForActive = toegewezen === actieveSpeler;
                          const rangTestIdSuffix = RANG_NEDERLANDS[rang].letter;
                          const rangDisplay = formatHonneur(rang, taal);
                          const rangVolledig = formatRangVolledig(rang, taal);
                          const spelerShort = toegewezen
                            ? formatWindrichting(toegewezen, taal)
                            : '';

                          return (
                            <button
                              key={rang}
                              type="button"
                              data-testid={`fix-kaart-${
                                kleur === Kleur.Schoppen
                                  ? 'schoppen'
                                  : kleur === Kleur.Harten
                                  ? 'harten'
                                  : kleur === Kleur.Ruiten
                                  ? 'ruiten'
                                  : 'klaveren'
                              }-${rangTestIdSuffix}`}
                              onClick={() => handleToggleCard(kleur, rang)}
                              className={`w-7 h-7 text-[11px] font-mono tabular-nums font-bold rounded flex items-center justify-center transition-colors cursor-pointer ${
                                isSelectedForActive
                                  ? 'bg-emerald-700 text-white ring-1 ring-emerald-500'
                                  : toegewezen
                                  ? 'bg-[#1E5631]/15 text-[#163E23] border border-[#1E5631]/40 dark:bg-slate-600 dark:text-slate-100 dark:border-transparent'
                                  : isRood
                                  ? 'bg-red-50/80 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                              title={`${t('handWerkplaats.handView.rangVanKleur', {
                                rang: rangVolledig,
                                kleur: kleurNaam,
                              })}${spelerShort ? ` (${spelerShort})` : ''}`}
                            >
                              <span>{rangDisplay}</span>
                              {spelerShort && (
                                <span className="text-[8px] font-mono leading-none ml-0.5 opacity-85">
                                  {spelerShort}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Tab 2: Interactieve Biedverloop ([Auction]) Editor + Spelcommentaar */}
          <div
            data-testid="werkplaats-paneel-bieden"
            aria-hidden={actieveWerkTab !== 'bieden'}
            className={actieveWerkTab === 'bieden' ? 'space-y-3' : 'hidden'}
          >
            <div data-testid="werkplaats-auction-editor" className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider block">
                    {t('handWerkplaats.stap3Biedverloop')}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {afgeleidContract.contract
                      ? `${t('handWerkplaats.eindcontractLabel', {
                          contract: afgeleidContract.contract,
                        })}${
                          afgeleidContract.declarer
                            ? ` ${t('handWerkplaats.doorSpeler', {
                                speler: formatWindrichting(
                                  afgeleidContract.declarer,
                                  taal,
                                  { volledig: true }
                                ),
                              })}`
                            : ''
                        }`
                      : t('handWerkplaats.veilingOptioneelTip')}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="werkplaats-undo-bid-btn"
                    onClick={handleVerwijderLaatsteBod}
                    disabled={bidsTokens.length === 0}
                    className="px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    {t('handWerkplaats.laatsteWeg')}
                  </button>
                  <button
                    type="button"
                    data-testid="werkplaats-clear-bids-btn"
                    onClick={handleWisBiedverloop}
                    disabled={bidsTokens.length === 0}
                    className="px-2 py-1 text-[11px] font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 disabled:opacity-40 rounded border border-red-200 dark:border-red-900 cursor-pointer"
                  >
                    {t('handWerkplaats.wisVeiling')}
                  </button>
                </div>
              </div>

              {/* 4-Koloms Biedtabel (W - N - E - S) */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
                <div className="grid grid-cols-4 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-center py-1 border-b border-slate-200 dark:border-slate-700">
                  {TAFEL_VOLGORDE_SPELER.map((spelerKey, i) => (
                    <span
                      key={spelerKey}
                      className={
                        TAFEL_VOLGORDE_PBN[i] === dealer
                          ? 'text-emerald-700 dark:text-emerald-400 underline'
                          : ''
                      }
                    >
                      {formatWindrichting(spelerKey, taal, { volledig: true })}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-4 text-center bg-white dark:bg-slate-900 min-h-[32px]">
                  {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
                    <span
                      key={`leeg-${idx}`}
                      className="py-1 text-slate-300 dark:text-slate-700 font-mono"
                    >
                      —
                    </span>
                  ))}
                  {bidsTokens.length === 0 ? (
                    <span className="col-span-4 py-1.5 text-[11px] text-slate-400 dark:text-slate-500 italic">
                      {t('handWerkplaats.geenBiedingen')}
                    </span>
                  ) : (
                    bidsTokens.map((tok, idx) => (
                      <span
                        key={`bod-tok-${idx}`}
                        className="py-1 font-mono tabular-nums font-bold text-slate-800 dark:text-slate-100 border-t border-slate-100 dark:border-slate-800"
                      >
                        {formatBod(tok, taal)}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Biedknoppen */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    data-testid="werkplaats-bid-pass"
                    onClick={() => handleVoegBodToe({ type: BodType.Pas })}
                    disabled={veilingVoltooid}
                    className="py-1 text-xs font-bold rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
                  >
                    {t('biddingBox.pas')}
                  </button>
                  <button
                    type="button"
                    data-testid="werkplaats-bid-double"
                    onClick={() => handleVoegBodToe({ type: BodType.Double })}
                    disabled={
                      veilingVoltooid ||
                      checkBiedLegaliteit({ type: BodType.Double }, huidigeBiederContext) !== 'legaal'
                    }
                    className="py-1 text-xs font-bold rounded bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 disabled:opacity-40 cursor-pointer"
                  >
                    {t('handWerkplaats.doubletKnop')}
                  </button>
                  <button
                    type="button"
                    data-testid="werkplaats-bid-redouble"
                    onClick={() => handleVoegBodToe({ type: BodType.Redouble })}
                    disabled={
                      veilingVoltooid ||
                      checkBiedLegaliteit({ type: BodType.Redouble }, huidigeBiederContext) !== 'legaal'
                    }
                    className="py-1 text-xs font-bold rounded bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 disabled:opacity-40 cursor-pointer"
                  >
                    {t('handWerkplaats.redoubletKnop')}
                  </button>
                </div>

                <div className="space-y-1">
                  {BIED_NIVEAUS.map((niveau) => (
                    <div key={niveau} className="grid grid-cols-5 gap-1">
                      {biedDenominaties.map((denom) => {
                        const bod: Bid = {
                          type: BodType.Bod,
                          niveau,
                          kleur: denom.kleur,
                          isSansAtout: denom.kleur === BiedKleur.SansAtout,
                        };
                        const mag =
                          !veilingVoltooid &&
                          checkBiedLegaliteit(bod, huidigeBiederContext) === 'legaal';
                        return (
                          <button
                            key={`${niveau}-${denom.kleur}`}
                            type="button"
                            onClick={() => handleVoegBodToe(bod)}
                            disabled={!mag}
                            className={`py-1 text-[11px] font-mono tabular-nums font-bold rounded border transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                              denom.isRood
                                ? 'bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40'
                                : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {niveau}
                            {denom.symbool}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Spelcommentaar & Toelichting (gebundeld met Biedverloop) */}
            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <label
                htmlFor="werkplaats-comment-input"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{t('handWerkplaats.commentaarLabel')}</span>
              </label>
              <textarea
                id="werkplaats-comment-input"
                data-testid="werkplaats-comment-input"
                rows={3}
                value={comment}
                onChange={(e) => {
                  const nieuweTekst = e.target.value;
                  werkActiefSpelBij((s) => ({ ...s, comment: nieuweTekst }));
                }}
                placeholder={t('handWerkplaats.commentaarPlaceholder')}
                className="w-full p-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Kolom 2: Compact Vierhanden Symbooldiagram + Live Biedoverzicht + Speel-/Analyse-acties (7/12) */}
        <div className="lg:col-span-7">
          <div
            data-testid="composer-preview-container"
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 sm:p-3.5 shadow-xs space-y-3"
          >
            {/* Preview-kop: titel + inline validatie + primaire tafel-/analyseknoppen */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                  {t('handWerkplaats.previewTitel', { nr: boardNumber })}
                </span>
                <span
                  data-testid="werkplaats-deal-validatie"
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums ${
                    dealValidatie.isValid
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {dealValidatie.isValid ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t('handWerkplaats.uniekeKaarten')}</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>
                        {t('handWerkplaats.verdeeldStatus', {
                          count: dealValidatie.totalAssigned,
                          missing: dealValidatie.missingCount,
                        })}
                      </span>
                    </>
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="composer-speel-aan-tafel-btn"
                  onClick={handleStartSessie}
                  disabled={!actieveDeal || !dealValidatie.isValid}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer shadow-xs rounded-lg whitespace-nowrap"
                >
                  <Zap className="w-3.5 h-3.5 text-emerald-200 fill-emerald-200" />
                  <span>{t('handWerkplaats.speelAanTafel')}</span>
                  <span className="sr-only">{t('handWerkplaats.speelAanTafelSr')}</span>
                  <span data-testid="composer-start-session-btn" className="sr-only">
                    {t('handWerkplaats.startSessieSr')}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="composer-test-inspector-btn"
                  onClick={handleTestInspector}
                  disabled={!actieveDeal}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 disabled:opacity-50 transition-colors cursor-pointer rounded-lg whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>{t('handWerkplaats.analyseerInspector')}</span>
                  <span className="sr-only">{t('handWerkplaats.analyseerInspectorSr')}</span>
                </button>

                {onOpenOpKaartentafel && (
                  <button
                    type="button"
                    data-testid="composer-analyse-btn"
                    onClick={handleOpenKaartentafel}
                    disabled={!actieveDeal || !dealValidatie.isValid}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer rounded-lg whitespace-nowrap"
                  >
                    <BarChart2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>{t('handWerkplaats.bekijkInAnalyse')}</span>
                  </button>
                )}
              </div>
            </div>

            {!dealValidatie.isValid && (
              <div className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                <span className="tabular-nums">
                  {t('handWerkplaats.verdelingIncompleet', {
                    counts: `${formatWindrichting('north', taal)}:${dealValidatie.handCounts.north}, ${formatWindrichting('east', taal)}:${dealValidatie.handCounts.east}, ${formatWindrichting('south', taal)}:${dealValidatie.handCounts.south}, ${formatWindrichting('west', taal)}:${dealValidatie.handCounts.west}`,
                  })}
                </span>
                <button
                  type="button"
                  onClick={handleVerdeelResterendeKaarten}
                  disabled={dealValidatie.duplicates.length > 0}
                  className="px-2.5 py-1 text-[11px] font-bold text-white bg-amber-700 hover:bg-amber-800 rounded cursor-pointer"
                >
                  {t('handWerkplaats.vulAutomatischAan')}
                </button>
              </div>
            )}

            {/* Compact 4-Handen Bridge-Symbooldiagram (Noord top, West / Kompas / Oost midden, Zuid onder) */}
            {actieveDeal ? (
              <div
                data-testid="werkplaats-vierhanden-diagram"
                className="bg-emerald-950/[0.03] dark:bg-emerald-950/25 p-2.5 sm:p-3 rounded-xl border border-emerald-900/15 dark:border-emerald-800/40"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  {/* Noord (midden boven) */}
                  <div className="sm:col-start-2">
                    <CompactDiagramHand
                      speler="north"
                      hand={actieveDeal.north}
                      isGever={dealer === 'N'}
                      isActiefGeselecteerd={actieveSpeler === 'north'}
                      onSelectSpeler={() => setActieveSpeler('north')}
                      taal={taal}
                      kaartSet={activeKaartSet}
                      evenwichtigLabel={t('handWerkplaats.handView.evenwichtigKort')}
                      onregelmatigLabel={t('handWerkplaats.handView.onregelmatigKort')}
                      geverLabel={t('handWerkplaats.geverKort')}
                    />
                  </div>

                  {/* West (links midden) */}
                  <div className="sm:col-start-1 sm:row-start-2">
                    <CompactDiagramHand
                      speler="west"
                      hand={actieveDeal.west}
                      isGever={dealer === 'W'}
                      isActiefGeselecteerd={actieveSpeler === 'west'}
                      onSelectSpeler={() => setActieveSpeler('west')}
                      taal={taal}
                      kaartSet={activeKaartSet}
                      evenwichtigLabel={t('handWerkplaats.handView.evenwichtigKort')}
                      onregelmatigLabel={t('handWerkplaats.handView.onregelmatigKort')}
                      geverLabel={t('handWerkplaats.geverKort')}
                    />
                  </div>

                  {/* Midden-kompas met bordinfo */}
                  <div className="sm:col-start-2 sm:row-start-2 flex items-center justify-center">
                    <div className="w-full max-w-[176px] rounded-lg bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700/80 px-2.5 py-2 text-center space-y-1 shadow-2xs">
                      <div className="text-[10px] font-bold tracking-widest text-[#1E5631] dark:text-emerald-400">
                        {formatWindrichting('north', taal)}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-xs">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          {formatWindrichting('west', taal)}
                        </span>
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-mono tabular-nums font-bold text-sm text-slate-900 dark:text-white leading-tight">
                            {t('handWerkplaats.bordLabel', { nr: boardNumber })}
                          </div>
                          <div className="text-[10px] text-slate-600 dark:text-slate-300 truncate">
                            {t('handWerkplaats.geverKort')}:{' '}
                            <span className="font-bold text-amber-700 dark:text-amber-300">
                              {formatWindrichting(dealer, taal)}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {t(`handWerkplaats.kwetsbaarheidOpties.${vulnerable}`)}
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          {formatWindrichting('east', taal)}
                        </span>
                      </div>
                      <div className="text-[10px] font-bold tracking-widest text-[#1E5631] dark:text-emerald-400">
                        {formatWindrichting('south', taal)}
                      </div>
                    </div>
                  </div>

                  {/* Oost (rechts midden) */}
                  <div className="sm:col-start-3 sm:row-start-2">
                    <CompactDiagramHand
                      speler="east"
                      hand={actieveDeal.east}
                      isGever={dealer === 'E'}
                      isActiefGeselecteerd={actieveSpeler === 'east'}
                      onSelectSpeler={() => setActieveSpeler('east')}
                      taal={taal}
                      kaartSet={activeKaartSet}
                      evenwichtigLabel={t('handWerkplaats.handView.evenwichtigKort')}
                      onregelmatigLabel={t('handWerkplaats.handView.onregelmatigKort')}
                      geverLabel={t('handWerkplaats.geverKort')}
                    />
                  </div>

                  {/* Zuid (midden onder) */}
                  <div className="sm:col-start-2 sm:row-start-3">
                    <CompactDiagramHand
                      speler="south"
                      hand={actieveDeal.south}
                      isGever={dealer === 'S'}
                      isActiefGeselecteerd={actieveSpeler === 'south'}
                      onSelectSpeler={() => setActieveSpeler('south')}
                      taal={taal}
                      kaartSet={activeKaartSet}
                      evenwichtigLabel={t('handWerkplaats.handView.evenwichtigKort')}
                      onregelmatigLabel={t('handWerkplaats.handView.onregelmatigKort')}
                      geverLabel={t('handWerkplaats.geverKort')}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 text-center text-slate-400 text-xs italic bg-slate-50 dark:bg-slate-800 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                {t('handWerkplaats.geenSpelGegenereerd')}
              </div>
            )}

            {/* Compacte Rotatiebalk direct onder het diagram */}
            <div
              data-testid="composer-rotation-toolbar"
              className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200/80 dark:border-slate-700"
            >
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {t('handWerkplaats.handenDraaien')}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="composer-rotate-cw-btn"
                  onClick={handleRotateCw}
                  disabled={!actieveDeal}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                  <span>{t('handWerkplaats.draai90Rechts')}</span>
                </button>
                <button
                  type="button"
                  data-testid="composer-rotate-ccw-btn"
                  onClick={handleRotateCcw}
                  disabled={!actieveDeal}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                  <span>{t('handWerkplaats.draai90Links')}</span>
                </button>
                <button
                  type="button"
                  data-testid="composer-rotate-180-btn"
                  onClick={handleRotate180}
                  disabled={!actieveDeal}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <ArrowUpDown className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                  <span>{t('handWerkplaats.draai180')}</span>
                </button>
              </div>
            </div>

            {/* Live Biedverloop-overzicht & Commentaar-voorvertoning rechts onder het diagram */}
            <div
              data-testid="werkplaats-rechts-biedoverzicht"
              className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                    {t('handWerkplaats.biedoverzichtTitel')}
                  </span>
                  {afgeleidContract.contract && (
                    <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                      {formatBod(afgeleidContract.contract, taal)}
                      {afgeleidContract.declarer
                        ? ` ${t('handWerkplaats.doorSpeler', {
                            speler: formatWindrichting(
                              afgeleidContract.declarer,
                              taal,
                              { volledig: true }
                            ),
                          })}`
                        : ''}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setActieveWerkTab('bieden')}
                  className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {t('handWerkplaats.bewerkBiedverloop')}
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
                <div className="grid grid-cols-4 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-semibold text-center py-1 border-b border-slate-200 dark:border-slate-700">
                  {TAFEL_VOLGORDE_SPELER.map((spelerKey, i) => (
                    <span
                      key={`overzicht-${spelerKey}`}
                      className={
                        TAFEL_VOLGORDE_PBN[i] === dealer
                          ? 'text-emerald-700 dark:text-emerald-400 underline'
                          : ''
                      }
                    >
                      {formatWindrichting(spelerKey, taal, { volledig: true })}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-4 text-center bg-white dark:bg-slate-900 min-h-[28px]">
                  {bidsTokens.length === 0 ? (
                    <span className="col-span-4 py-1.5 text-[11px] text-slate-400 dark:text-slate-500 italic">
                      {t('handWerkplaats.geenBiedingen')}
                    </span>
                  ) : (
                    <>
                      {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
                        <span
                          key={`ov-leeg-${idx}`}
                          className="py-1 text-slate-300 dark:text-slate-700 font-mono"
                        >
                          —
                        </span>
                      ))}
                      {bidsTokens.map((tok, idx) => (
                        <span
                          key={`ov-tok-${idx}`}
                          className="py-1 font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100 border-t border-slate-100 dark:border-slate-800"
                        >
                          {formatBod(tok, taal)}
                        </span>
                      ))}
                    </>
                  )}
                </div>
              </div>

              {comment.trim().length > 0 && (
                <div className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 rounded-lg px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-700/70">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <p className="line-clamp-2">{comment.trim()}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
