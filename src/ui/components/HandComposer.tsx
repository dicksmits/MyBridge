import { useState, useMemo, useRef, type ChangeEvent, type ReactElement } from 'react';
import {
  Kleur,
  KLEUR_VERTALINGEN,
  Rang,
  Speler,
  type Deal,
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
import { bepaalGeverEnKwetsbaarheidVoorBord } from '../../engine/dealer';
import { checkBiedLegaliteit, isContractCompleted } from '../../engine/bidding';
import { bepaalBiedContext } from '../../engine/biddingEngine';
import {
  bepaalContractEnLeiderUitWerkplaatsSpel,
  bidNaarPbnToken,
  exporteerWerkplaatsSpellenNaarPbn,
  importeerPbnVoorWerkplaats,
  maakLeegWerkplaatsSpel,
  parsePbnBiedreeksNaarBids,
  pbnRichtingNaarSpeler,
  sorteerWerkplaatsHand,
  valideerWerkplaatsDeal,
  verdeelResterendeKaartenInDeal,
  vindKaartEigenaarInDeal,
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
import { HandView } from '../HandView';
import {
  KLEUR_SYMBOLEN,
  KLEUR_NAMEN,
  RANG_NEDERLANDS,
  isRodeKleur,
} from '../bridgeConstants';
import { useTranslation } from '../../i18n';
import { formatBod, formatHonneur, formatWindrichting } from '../../i18n/bridgeFormat';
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
}

export interface HandComposerProps {
  initialDeal?: Deal;
  initialWerkplaatsSpellen?: WerkplaatsSpel[];
  onStartSessieWithDeal?: (payload: ComposerSessionPayload) => void;
  onSpeelSpelState?: (spelState: SpelState) => void;
  onOpenOpKaartentafel?: (payload: ComposerSessionPayload) => void;
  onSpeelAanTafel?: (payload: ComposerSessionPayload) => void;
  onTestBiedverloopInInspector?: (payload: ComposerSessionPayload) => void;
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
  onStartSessieWithDeal,
  onSpeelSpelState,
  onOpenOpKaartentafel,
  onSpeelAanTafel,
  onTestBiedverloopInInspector,
}: HandComposerProps): ReactElement {
  const { t, taal } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
        err instanceof Error
          ? err.message
          : t('handWerkplaats.status.resterendeFout')
      );
    }
  };

  const handleGenereerSpel = () => {
    setFoutmelding(null);
    try {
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

      const deal = generateDeal(constraints);
      werkActiefSpelBij((s) => ({ ...s, deal }));
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : t('handWerkplaats.status.genereerFout');
      setFoutmelding(message);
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
        err instanceof Error
          ? err.message
          : t('handWerkplaats.status.bestandOnleesbaar')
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
      event: actiefSpel.event ?? 'Handwerkplaats Spel',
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
        link.download = `mybridge-handwerkplaats-${werkplaatsSpellen.length}-spellen.pbn`;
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
      className="space-y-4 max-w-7xl mx-auto p-3 sm:p-4"
    >
      {/* Compacte Header Banner */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-xs uppercase tracking-wider">
            <Sliders className="w-3.5 h-3.5" />
            <span>{t('handWerkplaats.badge')}</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t('handWerkplaats.titel')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
            {t('handWerkplaats.subtitel')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="composer-reset-btn"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>{t('handWerkplaats.resetCriteria')}</span>
          </button>
          <button
            type="button"
            data-testid="composer-generate-btn"
            onClick={handleGenereerSpel}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors shadow-xs cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
            <span>{t('handWerkplaats.genereerSpel')}</span>
          </button>
        </div>
      </div>

      {/* Multi-game PBN Werkplaats Toolbar & Spellenlijst */}
      <div
        data-testid="werkplaats-pbn-toolbar"
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 sm:p-3.5 shadow-xs space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
            <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              {t('handWerkplaats.pbnBeheer', { count: werkplaatsSpellen.length })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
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
            <button
              type="button"
              data-testid="werkplaats-pbn-upload-btn"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('handWerkplaats.laadBestand')}</span>
            </button>

            <div className="inline-flex items-center rounded-lg shadow-xs overflow-hidden border border-amber-300 dark:border-amber-800">
              <button
                type="button"
                data-testid="werkplaats-pbn-voorbeeld-btn"
                onClick={() => {
                  const vb = VOORBEELD_PBN_WERKPLAATS[0];
                  if (vb) handleLaadPbnTekst(vb.pbnRaw, vb.naam);
                }}
                title={t('handWerkplaats.voorbeeldLadenTitle')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>{t('handWerkplaats.voorbeeldLaden')}</span>
              </button>
              <button
                type="button"
                data-testid="werkplaats-pbn-download-voorbeeld-btn"
                onClick={() => {
                  const vb = VOORBEELD_PBN_WERKPLAATS[0];
                  if (vb) downloadVoorbeeldBestand(vb.pbnRaw, vb.bestandsnaam, 'text/plain;charset=utf-8');
                }}
                title={t('handWerkplaats.voorbeeldDownloadTitle')}
                className="px-2 py-1.5 text-xs border-l border-amber-300 dark:border-amber-800 bg-amber-100/70 dark:bg-amber-950/70 hover:bg-amber-200 dark:hover:bg-amber-900 text-amber-900 dark:text-amber-200 transition-colors cursor-pointer flex items-center"
              >
                <Download className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              data-testid="werkplaats-pbn-paste-toggle"
              onClick={() => setIsPbnPasteOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{t('handWerkplaats.plakPbn')}</span>
            </button>

            <button
              type="button"
              data-testid="werkplaats-add-game-btn"
              onClick={handleVoegNieuwSpelToe}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('handWerkplaats.nieuwSpel')}</span>
            </button>

            <button
              type="button"
              data-testid="werkplaats-delete-game-btn"
              onClick={handleVerwijderActiefSpel}
              disabled={werkplaatsSpellen.length <= 1}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-100 dark:hover:bg-red-950/70 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('handWerkplaats.verwijderSpel')}</span>
            </button>

            <button
              type="button"
              data-testid="werkplaats-export-pbn-btn"
              onClick={handleExporteerAlleAlsPbn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('handWerkplaats.exporteerPbn')}</span>
            </button>
          </div>
        </div>

        {/* Spellenlijst */}
        <div
          data-testid="werkplaats-spellen-lijst"
          className="flex flex-wrap items-center gap-1.5 pt-0.5"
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
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  isActief
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span className="font-mono font-bold">
                  {t('handWerkplaats.bordLabel', { nr: spel.boardNumber })}
                </span>
                <span className="opacity-80 text-[11px]">
                  {formatWindrichting(spel.dealer, taal)} ·{' '}
                  {t(`handWerkplaats.kwetsbaarheidOpties.${spel.vulnerable}`)}
                  {spelContract.contract ? ` · ${spelContract.contract}` : ''}
                </span>
              </button>
            );
          })}
        </div>

        {isPbnPasteOpen && (
          <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2">
            <textarea
              data-testid="werkplaats-pbn-paste-input"
              value={pbnPasteText}
              onChange={(e) => setPbnPasteText(e.target.value)}
              rows={4}
              placeholder={t('handWerkplaats.pbnPlakPlaceholder')}
              className="w-full p-2.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPbnPasteOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                {t('handWerkplaats.annuleren')}
              </button>
              <button
                type="button"
                data-testid="werkplaats-pbn-paste-submit"
                onClick={() => handleLaadPbnTekst(pbnPasteText, 'PBN')}
                disabled={!pbnPasteText.trim()}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 rounded-lg cursor-pointer"
              >
                {t('handWerkplaats.importeerSpellen')}
              </button>
            </div>
          </div>
        )}

        {pbnStatusMelding && (
          <div className="text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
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

      {/* Bordnummer, Gever & Kwetsbaarheid instellingen */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 sm:p-3.5 shadow-xs flex flex-wrap items-center gap-3 justify-between">
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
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
              className="w-20 px-2.5 py-1 text-xs font-bold font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <span>{t('handWerkplaats.geverLabel')}</span>
            <select
              data-testid="composer-dealer-select"
              value={dealer}
              onChange={(e) => {
                setAutoBoardSettings(false);
                const nieuweGever = e.target.value as 'N' | 'E' | 'S' | 'W';
                werkActiefSpelBij((s) => ({ ...s, dealer: nieuweGever }));
              }}
              className="px-2.5 py-1 text-xs font-bold border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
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

          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <span>{t('handWerkplaats.kwetsbaarheidLabel')}</span>
            <select
              data-testid="composer-vulnerability-select"
              value={vulnerable}
              onChange={(e) => {
                setAutoBoardSettings(false);
                const nieuweKwetsbaarheid = e.target.value as Vulnerability;
                werkActiefSpelBij((s) => ({ ...s, vulnerable: nieuweKwetsbaarheid }));
              }}
              className="px-2.5 py-1 text-xs font-bold border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="None">{t('handWerkplaats.kwetsbaarheidOpties.None')}</option>
              <option value="NS">{t('handWerkplaats.kwetsbaarheidOpties.NS')}</option>
              <option value="EW">{t('handWerkplaats.kwetsbaarheidOpties.EW')}</option>
              <option value="All">{t('handWerkplaats.kwetsbaarheidOpties.All')}</option>
            </select>
          </label>
        </div>
      </div>

      {/* Foutmelding Banner */}
      {foutmelding && (
        <div
          data-testid="composer-error-banner"
          className="p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 rounded-xl text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5 shadow-xs"
        >
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold">{t('handWerkplaats.meldingLabel')}</span>
            <p className="text-amber-800 dark:text-amber-200">{foutmelding}</p>
          </div>
        </div>
      )}

      {/* Hoofdraster: Links Criteria & 52-kaarten Matrix + Biedverloop, Rechts Vierhanden Preview + Commentaar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Kolom 1: Criteria & Kaartmatrix (5/12) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Speler Selector Tabs + Generator Criteria */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs space-y-3">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block">
              {t('handWerkplaats.stap1Windrichting')}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {spelerRollen.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  data-testid={`speler-tab-${s.key}`}
                  onClick={() => setActieveSpeler(s.key)}
                  className={`px-2 py-1.5 text-xs font-semibold rounded-lg border transition-all text-center cursor-pointer ${
                    actieveSpeler === s.key
                      ? 'bg-slate-900 dark:bg-emerald-700 text-white border-slate-900 dark:border-emerald-700 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {s.label} ({actieveDeal[s.key].length})
                </button>
              ))}
            </div>

            {/* HCP Invoervelden */}
            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {t('handWerkplaats.hcpMarges', {
                    speler:
                      spelerRollen.find((s) => s.key === actieveSpeler)?.label ??
                      '',
                  })}
                </span>
                <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                  {huidigeConstraints?.hcpRange?.min ?? 0} – {huidigeConstraints?.hcpRange?.max ?? 37} HCP
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mb-1">
                    {t('handWerkplaats.minHcp')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={37}
                    data-testid="hcp-min-input"
                    value={huidigeConstraints?.hcpRange?.min ?? ''}
                    onChange={(e) =>
                      handleUpdateHcpMin(e.target.value === '' ? 0 : Number(e.target.value))
                    }
                    className="w-full px-2.5 py-1 text-xs font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mb-1">
                    {t('handWerkplaats.maxHcp')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={37}
                    data-testid="hcp-max-input"
                    value={huidigeConstraints?.hcpRange?.max ?? ''}
                    onChange={(e) =>
                      handleUpdateHcpMax(e.target.value === '' ? 37 : Number(e.target.value))
                    }
                    className="w-full px-2.5 py-1 text-xs font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="37"
                  />
                </div>
              </div>
            </div>

            {/* Kleurlengten Invoervelden */}
            <div data-testid="suit-length-inputs" className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                {t('handWerkplaats.kleurlengtes')}
              </span>
              <div className="space-y-1.5">
                {KLEUREN.map((kleur) => {
                  const isRood = isRodeKleur(kleur);
                  const minVal = huidigeConstraints?.suitLength?.[kleur]?.min;
                  const maxVal = huidigeConstraints?.suitLength?.[kleur]?.max;
                  const kleurNaam =
                    KLEUR_VERTALINGEN[taal]?.[kleur]?.naam ?? KLEUR_NAMEN[kleur];

                  return (
                    <div
                      key={kleur}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50/70 dark:bg-slate-800/70 rounded-lg border border-slate-200/80 dark:border-slate-700 text-xs"
                    >
                      <div className="flex items-center gap-1.5 min-w-[90px]">
                        <span
                          className={`font-bold text-sm ${
                            isRood ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {KLEUR_SYMBOLEN[kleur]}
                        </span>
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {kleurNaam}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400">{t('algemeen.min')}</span>
                          <input
                            type="number"
                            min={0}
                            max={13}
                            value={minVal ?? ''}
                            onChange={(e) =>
                              handleUpdateSuitMin(
                                kleur,
                                e.target.value === '' ? undefined : Number(e.target.value)
                              )
                            }
                            className="w-11 px-1.5 py-0.5 text-xs font-mono border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-center focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                            placeholder="0"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400">{t('algemeen.max')}</span>
                          <input
                            type="number"
                            min={0}
                            max={13}
                            value={maxVal ?? ''}
                            onChange={(e) =>
                              handleUpdateSuitMax(
                                kleur,
                                e.target.value === '' ? undefined : Number(e.target.value)
                              )
                            }
                            className="w-11 px-1.5 py-0.5 text-xs font-mono border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-center focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                            placeholder="13"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 52-Kaarten Matrix (Criteria-fixatie én Directe Handbewerking) */}
          <div
            data-testid="kaartfixatie-matrix"
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                {t('handWerkplaats.stap2Kaartenmatrix')}
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px] font-semibold">
                <button
                  type="button"
                  data-testid="werkplaats-modus-generator-btn"
                  onClick={() => setBewerkModus('generator')}
                  className={`px-2.5 py-1 cursor-pointer transition-colors ${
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
                  className={`px-2.5 py-1 cursor-pointer transition-colors ${
                    bewerkModus === 'direct'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t('handWerkplaats.directModus')}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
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
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  <Eraser className="w-3 h-3" />
                  <span>{t('handWerkplaats.wisHanden')}</span>
                </button>
                <button
                  type="button"
                  data-testid="werkplaats-distribute-btn"
                  onClick={handleVerdeelResterendeKaarten}
                  disabled={dealValidatie.isValid || dealValidatie.duplicates.length > 0}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed rounded cursor-pointer"
                >
                  <Shuffle className="w-3 h-3" />
                  <span>{t('handWerkplaats.verdeelResterende')}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5 overflow-x-auto py-0.5">
              {KLEUREN.map((kleur) => {
                const isRood = isRodeKleur(kleur);
                const kleurNaam =
                  KLEUR_VERTALINGEN[taal]?.[kleur]?.naam ?? KLEUR_NAMEN[kleur];
                return (
                  <div key={kleur} className="flex items-center gap-1.5 min-w-max">
                    <span
                      className={`w-5 text-center font-bold text-sm ${
                        isRood ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {KLEUR_SYMBOLEN[kleur]}
                    </span>
                    <div className="flex items-center gap-1">
                      {ALL_RANKS.map((rang) => {
                        const key = `${kleur}-${rang}`;
                        const toegewezen =
                          bewerkModus === 'direct'
                            ? vindKaartEigenaarInDeal(actieveDeal, { kleur, rang })
                            : fixedCardsMap.get(key) ?? null;
                        const isSelectedForActive = toegewezen === actieveSpeler;
                        const rangTestIdSuffix = RANG_NEDERLANDS[rang].letter;
                        const rangDisplay = formatHonneur(rang, taal);
                        const rangVolledig =
                          taal === 'nl' ? RANG_NEDERLANDS[rang].naam : rangDisplay;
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
                            className={`w-7 h-7 text-[11px] font-mono font-bold rounded flex items-center justify-center transition-all cursor-pointer ${
                              isSelectedForActive
                                ? 'bg-emerald-700 text-white shadow-2xs ring-2 ring-emerald-500'
                                : toegewezen
                                ? 'bg-slate-800 dark:bg-slate-600 text-slate-100'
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

          {/* Interactieve Biedverloop ([Auction]) Editor */}
          <div
            data-testid="werkplaats-auction-editor"
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block">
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
                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  {t('handWerkplaats.laatsteWeg')}
                </button>
                <button
                  type="button"
                  data-testid="werkplaats-clear-bids-btn"
                  onClick={handleWisBiedverloop}
                  disabled={bidsTokens.length === 0}
                  className="px-2.5 py-1 text-[11px] font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 disabled:opacity-40 rounded border border-red-200 dark:border-red-900 cursor-pointer"
                >
                  {t('handWerkplaats.wisVeiling')}
                </button>
              </div>
            </div>

            {/* 4-Koloms Biedtabel (W - N - E - S) */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
              <div className="grid grid-cols-4 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-center py-1.5 border-b border-slate-200 dark:border-slate-700">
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
              <div className="grid grid-cols-4 text-center bg-white dark:bg-slate-900 min-h-[34px]">
                {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
                  <span key={`leeg-${idx}`} className="py-1.5 text-slate-300 dark:text-slate-700 font-mono">
                    —
                  </span>
                ))}
                {bidsTokens.length === 0 ? (
                  <span className="col-span-4 py-2 text-[11px] text-slate-400 dark:text-slate-500 italic">
                    {t('handWerkplaats.geenBiedingen')}
                  </span>
                ) : (
                  bidsTokens.map((tok, idx) => (
                    <span
                      key={`bod-tok-${idx}`}
                      className="py-1.5 font-mono font-bold text-slate-800 dark:text-slate-100 border-t border-slate-100 dark:border-slate-800"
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
                  className="py-1.5 text-xs font-bold rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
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
                  className="py-1.5 text-xs font-bold rounded bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 disabled:opacity-40 cursor-pointer"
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
                  className="py-1.5 text-xs font-bold rounded bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 disabled:opacity-40 cursor-pointer"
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
                          className={`py-1 text-[11px] font-mono font-bold rounded border transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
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
        </div>

        {/* Kolom 2: Vierhanden Preview Layout + Commentaar (7/12) */}
        <div className="lg:col-span-7 space-y-4">
          <div
            data-testid="composer-preview-container"
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 shadow-xs space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                  {t('handWerkplaats.previewTitel', { nr: boardNumber })}
                </span>
                <span
                  data-testid="werkplaats-deal-validatie"
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold rounded-full ${
                    dealValidatie.isValid
                      ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70'
                      : 'text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/70'
                  }`}
                >
                  {dealValidatie.isValid ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{t('handWerkplaats.uniekeKaarten')}</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3 h-3" />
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer shadow-xs rounded-lg"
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
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-indigo-900 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 border border-indigo-200 dark:border-indigo-800 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs rounded-lg"
                >
                  <Search className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" />
                  <span>{t('handWerkplaats.analyseerInspector')}</span>
                  <span className="sr-only">{t('handWerkplaats.analyseerInspectorSr')}</span>
                </button>

                {onOpenOpKaartentafel && (
                  <button
                    type="button"
                    data-testid="composer-analyse-btn"
                    onClick={handleOpenKaartentafel}
                    disabled={!actieveDeal || !dealValidatie.isValid}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs rounded-lg"
                  >
                    <BarChart2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>{t('handWerkplaats.bekijkInAnalyse')}</span>
                  </button>
                )}
              </div>
            </div>

            {!dealValidatie.isValid && (
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                <span>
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

            {/* Rotatie Toolbar */}
            <div
              data-testid="composer-rotation-toolbar"
              className="flex flex-wrap items-center gap-2 p-2 bg-slate-50 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {t('handWerkplaats.handenDraaien')}
              </span>
              <button
                type="button"
                data-testid="composer-rotate-cw-btn"
                onClick={handleRotateCw}
                disabled={!actieveDeal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
              >
                <RotateCw className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{t('handWerkplaats.draai90Rechts')}</span>
              </button>
              <button
                type="button"
                data-testid="composer-rotate-ccw-btn"
                onClick={handleRotateCcw}
                disabled={!actieveDeal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{t('handWerkplaats.draai90Links')}</span>
              </button>
              <button
                type="button"
                data-testid="composer-rotate-180-btn"
                onClick={handleRotate180}
                disabled={!actieveDeal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{t('handWerkplaats.draai180')}</span>
              </button>
            </div>

            {/* Vierhanden Grid Layout (Noord top, West/Oost mid, Zuid bottom) */}
            {actieveDeal ? (
              <div className="space-y-2.5 bg-emerald-900/10 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-900/20 dark:border-emerald-800/40">
                {/* Noord */}
                <div className="max-w-md mx-auto">
                  <HandView hand={actieveDeal.north} windrichting="Noord" />
                </div>

                {/* West & Oost */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <HandView hand={actieveDeal.west} windrichting="West" />
                  <HandView hand={actieveDeal.east} windrichting="Oost" />
                </div>

                {/* Zuid */}
                <div className="max-w-md mx-auto">
                  <HandView hand={actieveDeal.south} windrichting="Zuid" />
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-slate-400 text-xs italic bg-slate-50 dark:bg-slate-800 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                {t('handWerkplaats.geenSpelGegenereerd')}
              </div>
            )}

            {/* Spelcommentaar & Toelichting */}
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
                rows={2}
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
      </div>
    </div>
  );
}
