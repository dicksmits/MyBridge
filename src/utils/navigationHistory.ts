import type { ActieveTab } from '../ui/Header';
import type { AnalyseSubTab } from '../ui/components/AnalyseAndComposerView';

export type ToernooiSubTab = 'training' | 'clubavond' | 'clubcompetitie' | 'online' | 'simulator';
export type SpeelModus = 'hub' | 'tafel' | 'toernooi';
export type ActiefBordContextType = 'vrij' | 'toernooi' | 'club' | null;

export interface NavigatieSnapshot {
  mybridgeNav: true;
  actieveTab: ActieveTab;
  speelModus: SpeelModus;
  analyseSubTab: AnalyseSubTab;
  toernooiSubTab: ToernooiSubTab;
  bordActief: ActiefBordContextType;
}

export interface BrowserHistoryLike {
  state?: unknown;
  pushState: (data: NavigatieSnapshot, unused: string, url?: string | URL | null) => void;
  replaceState: (data: NavigatieSnapshot, unused: string, url?: string | URL | null) => void;
}

export interface BrowserLocationLike {
  protocol?: string;
  hash?: string;
}

const GELDIGE_TABS: readonly ActieveTab[] = [
  'spelen',
  'analyse',
  'biedsystemen',
  'voorkeuren',
  'over',
  'kaartentafel',
  'speeltafel',
  'toernooien',
  'composer',
];

const GELDIGE_SPEELMODI: readonly SpeelModus[] = ['hub', 'tafel', 'toernooi'];
const GELDIGE_ANALYSE_TABS: readonly AnalyseSubTab[] = [
  'inspector',
  'composer',
  'kaartentafel',
  'geschiedenis',
];
const GELDIGE_TOERNOOI_TABS: readonly ToernooiSubTab[] = [
  'training',
  'clubavond',
  'clubcompetitie',
  'online',
  'simulator',
];

function normaliseerActieveTab(tab: ActieveTab): ActieveTab {
  if (tab === 'speeltafel' || tab === 'toernooien') return 'spelen';
  if (tab === 'kaartentafel' || tab === 'composer') return 'analyse';
  return tab;
}

export function maakNavigatieSnapshot(input: {
  actieveTab: ActieveTab;
  speelModus: SpeelModus;
  analyseSubTab: AnalyseSubTab;
  toernooiSubTab: ToernooiSubTab;
  bordActief?: ActiefBordContextType;
}): NavigatieSnapshot {
  const actieveTab = normaliseerActieveTab(input.actieveTab);
  const speelModus: SpeelModus =
    input.actieveTab === 'speeltafel'
      ? 'tafel'
      : input.actieveTab === 'toernooien'
        ? 'toernooi'
        : input.speelModus;
  const analyseSubTab: AnalyseSubTab =
    input.actieveTab === 'composer'
      ? 'composer'
      : input.actieveTab === 'kaartentafel'
        ? 'kaartentafel'
        : input.analyseSubTab;

  return {
    mybridgeNav: true,
    actieveTab,
    speelModus,
    analyseSubTab,
    toernooiSubTab: input.toernooiSubTab,
    bordActief: input.bordActief ?? null,
  };
}

export function isGeldigeNavigatieSnapshot(raw: unknown): raw is NavigatieSnapshot {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (obj.mybridgeNav !== true) return false;
  if (typeof obj.actieveTab !== 'string' || !GELDIGE_TABS.includes(obj.actieveTab as ActieveTab)) {
    return false;
  }
  if (typeof obj.speelModus !== 'string' || !GELDIGE_SPEELMODI.includes(obj.speelModus as SpeelModus)) {
    return false;
  }
  if (
    typeof obj.analyseSubTab !== 'string' ||
    !GELDIGE_ANALYSE_TABS.includes(obj.analyseSubTab as AnalyseSubTab)
  ) {
    return false;
  }
  if (
    typeof obj.toernooiSubTab !== 'string' ||
    !GELDIGE_TOERNOOI_TABS.includes(obj.toernooiSubTab as ToernooiSubTab)
  ) {
    return false;
  }
  return true;
}

export function zijnNavigatieSnapshotsGelijk(
  a: NavigatieSnapshot | null | undefined,
  b: NavigatieSnapshot | null | undefined
): boolean {
  if (!a || !b) return false;
  return (
    a.actieveTab === b.actieveTab &&
    a.speelModus === b.speelModus &&
    a.analyseSubTab === b.analyseSubTab &&
    a.toernooiSubTab === b.toernooiSubTab &&
    a.bordActief === b.bordActief
  );
}

export function bouwtHashVoorSnapshot(snapshot: NavigatieSnapshot): string {
  switch (snapshot.actieveTab) {
    case 'spelen':
      if (snapshot.speelModus === 'tafel') return '#spelen/tafel';
      if (snapshot.speelModus === 'toernooi') {
        return `#spelen/toernooi/${snapshot.toernooiSubTab}`;
      }
      return '#spelen';
    case 'analyse':
      return `#analyse/${snapshot.analyseSubTab}`;
    case 'biedsystemen':
      return '#biedsystemen';
    case 'voorkeuren':
      return '#voorkeuren';
    case 'over':
      return '#over';
    default:
      return '#spelen';
  }
}

export function parseSnapshotUitHash(
  hash: string | undefined | null
): Partial<NavigatieSnapshot> | null {
  if (!hash || typeof hash !== 'string') return null;
  const schoon = hash.replace(/^#/, '').trim();
  if (!schoon) return null;

  const [hoofd, sub, detail] = schoon.split('/');
  if (hoofd === 'spelen') {
    if (sub === 'tafel') {
      return { actieveTab: 'spelen', speelModus: 'tafel' };
    }
    if (sub === 'toernooi') {
      const toernooiSubTab: ToernooiSubTab = GELDIGE_TOERNOOI_TABS.includes(
        detail as ToernooiSubTab
      )
        ? (detail as ToernooiSubTab)
        : 'training';
      return {
        actieveTab: 'spelen',
        speelModus: 'toernooi',
        toernooiSubTab,
      };
    }
    return { actieveTab: 'spelen', speelModus: 'hub' };
  }

  if (hoofd === 'toernooi') {
    const toernooiSubTab: ToernooiSubTab = GELDIGE_TOERNOOI_TABS.includes(
      sub as ToernooiSubTab
    )
      ? (sub as ToernooiSubTab)
      : 'training';
    return {
      actieveTab: 'spelen',
      speelModus: 'toernooi',
      toernooiSubTab,
      bordActief: null,
    };
  }

  if (hoofd === 'analyse') {
    const analyseSubTab: AnalyseSubTab = GELDIGE_ANALYSE_TABS.includes(sub as AnalyseSubTab)
      ? (sub as AnalyseSubTab)
      : 'kaartentafel';
    return {
      actieveTab: 'analyse',
      analyseSubTab,
    };
  }

  if (hoofd === 'biedsystemen' || hoofd === 'voorkeuren' || hoofd === 'over') {
    return { actieveTab: hoofd };
  }

  return null;
}

function bepaalVeiligeUrlVoorHistory(
  snapshot: NavigatieSnapshot,
  locationObj?: BrowserLocationLike | null
): string | undefined {
  const protocol = locationObj?.protocol;
  // Onder file:// (Electron/Tauri offline bundel) of onbekende omgevingsprotocollen:
  // geef geen URL mee zodat pushState/replaceState nooit een SecurityError veroorzaakt.
  if (protocol === 'file:' || protocol === 'about:') {
    return undefined;
  }
  return bouwtHashVoorSnapshot(snapshot);
}

export function vervangBrowserHistorie(
  snapshot: NavigatieSnapshot,
  historyObj?: BrowserHistoryLike | null,
  locationObj?: BrowserLocationLike | null
): void {
  const targetHistory =
    historyObj ?? (typeof window !== 'undefined' ? window.history : undefined);
  const targetLocation =
    locationObj ?? (typeof window !== 'undefined' ? window.location : undefined);
  if (!targetHistory || typeof targetHistory.replaceState !== 'function') return;

  try {
    const url = bepaalVeiligeUrlVoorHistory(snapshot, targetLocation);
    targetHistory.replaceState(snapshot, '', url);
  } catch {
    // Sommige sandboxed webviews staan geen history state-mutaties toe; stil negeren.
  }
}

export function duwBrowserHistorie(
  snapshot: NavigatieSnapshot,
  historyObj?: BrowserHistoryLike | null,
  locationObj?: BrowserLocationLike | null
): void {
  const targetHistory =
    historyObj ?? (typeof window !== 'undefined' ? window.history : undefined);
  const targetLocation =
    locationObj ?? (typeof window !== 'undefined' ? window.location : undefined);
  if (!targetHistory || typeof targetHistory.pushState !== 'function') return;

  try {
    if (
      isGeldigeNavigatieSnapshot(targetHistory.state) &&
      zijnNavigatieSnapshotsGelijk(targetHistory.state, snapshot)
    ) {
      return;
    }
    const url = bepaalVeiligeUrlVoorHistory(snapshot, targetLocation);
    targetHistory.pushState(snapshot, '', url);
  } catch {
    // Sommige sandboxed webviews / file-omgevingen weigeren history-mutaties; val terug zonder crash.
  }
}

export type NavigatieTaal = 'nl' | 'en' | 'fr';

const FALLBACK_STARTSCHERM_SNAPSHOT: NavigatieSnapshot = maakNavigatieSnapshot({
  actieveTab: 'spelen',
  speelModus: 'hub',
  analyseSubTab: 'kaartentafel',
  toernooiSubTab: 'training',
  bordActief: null,
});

function bepaalSchermSleutel(snapshot: NavigatieSnapshot): string {
  if (snapshot.actieveTab === 'spelen') {
    return `spelen:${snapshot.speelModus}`;
  }
  return snapshot.actieveTab;
}

/**
 * Voegt een nieuw scherm toe aan de in-app navigatiestapel.
 * Zijwaartse subtab-wissels binnen hetzelfde hoofdscherm (bijv. Historisch -> Clubcompetitie
 * of Analysetafel -> Spelgeschiedenis) updaten de bovenste stap in plaats van een teruglus te maken.
 */
export function duwOpNavigatieStapel(
  stapel: readonly NavigatieSnapshot[],
  volgend: NavigatieSnapshot,
  maxLengte = 30
): NavigatieSnapshot[] {
  if (stapel.length === 0) {
    return [volgend];
  }
  const top = stapel[stapel.length - 1];
  if (zijnNavigatieSnapshotsGelijk(top, volgend)) {
    return [...stapel];
  }
  if (bepaalSchermSleutel(top) === bepaalSchermSleutel(volgend)) {
    return [...stapel.slice(0, -1), volgend];
  }
  const uitgebreid = [...stapel, volgend];
  return uitgebreid.length > maxLengte
    ? uitgebreid.slice(uitgebreid.length - maxLengte)
    : uitgebreid;
}

/**
 * Haalt het vorige scherm uit de in-app navigatiestapel op (of null wanneer alleen het huidige scherm aanwezig is).
 */
export function haalVorigeNavigatieSnapshotOp(
  stapel: readonly NavigatieSnapshot[]
): NavigatieSnapshot | null {
  return stapel.length >= 2 ? stapel[stapel.length - 2] : null;
}

/**
 * Stapt één scherm terug in de in-app navigatiestapel met veilige fallback naar het Startscherm.
 */
export function popVanNavigatieStapel(stapel: readonly NavigatieSnapshot[]): {
  doel: NavigatieSnapshot;
  volgendeStapel: NavigatieSnapshot[];
  wasFallback: boolean;
} {
  if (stapel.length >= 2) {
    const volgendeStapel = stapel.slice(0, -1);
    return {
      doel: volgendeStapel[volgendeStapel.length - 1],
      volgendeStapel,
      wasFallback: false,
    };
  }
  return {
    doel: FALLBACK_STARTSCHERM_SNAPSHOT,
    volgendeStapel: [FALLBACK_STARTSCHERM_SNAPSHOT],
    wasFallback: true,
  };
}

/**
 * Synchroniseert de in-app navigatiestapel na een externe navigatie (`popstate` / `hashchange`).
 * Als het doelscherm al eerder op de stapel stond, wordt de stapel netjes teruggesneden
 * zodat er geen A -> B -> A teruglussen ontstaan.
 */
export function synchroniseerNavigatieStapelNaExterneNavigatie(
  stapel: readonly NavigatieSnapshot[],
  doel: NavigatieSnapshot,
  maxLengte = 30
): NavigatieSnapshot[] {
  if (stapel.length === 0) {
    return [doel];
  }
  for (let i = stapel.length - 1; i >= 0; i -= 1) {
    if (zijnNavigatieSnapshotsGelijk(stapel[i], doel)) {
      return stapel.slice(0, i + 1);
    }
  }
  const doelSleutel = bepaalSchermSleutel(doel);
  for (let i = stapel.length - 1; i >= 0; i -= 1) {
    if (bepaalSchermSleutel(stapel[i]) === doelSleutel) {
      return [...stapel.slice(0, i), doel];
    }
  }
  return duwOpNavigatieStapel(stapel, doel, maxLengte);
}

export interface TabWisselDoel {
  actieveTab: ActieveTab;
  speelModus?: SpeelModus;
  analyseSubTab?: AnalyseSubTab;
  wisActieveBordContext: boolean;
}

/**
 * Bepaalt de consistente schermtransitie voor klikken in de hoofdnavigatie (Header / AppShell).
 * - `spelen` (incl. MyBridge-logo) keert altijd schoon terug naar het Startscherm (`hub`) en wist actieve bordcontext.
 * - `toernooien` opent het Toernooi-/Competitieoverzicht en wist actieve bordcontext.
 * - Overige pijlers (`analyse`, `biedsystemen`, `voorkeuren`, `over`) behouden een lopende tafel zodat Terug naadloos werkt.
 */
export function bepaalTabWisselDoel(tab: ActieveTab): TabWisselDoel {
  if (tab === 'spelen') {
    return {
      actieveTab: 'spelen',
      speelModus: 'hub',
      wisActieveBordContext: true,
    };
  }
  if (tab === 'speeltafel') {
    return {
      actieveTab: 'spelen',
      speelModus: 'tafel',
      wisActieveBordContext: false,
    };
  }
  if (tab === 'toernooien') {
    return {
      actieveTab: 'spelen',
      speelModus: 'toernooi',
      wisActieveBordContext: true,
    };
  }
  if (tab === 'composer') {
    return {
      actieveTab: 'analyse',
      analyseSubTab: 'composer',
      wisActieveBordContext: false,
    };
  }
  if (tab === 'kaartentafel') {
    return {
      actieveTab: 'analyse',
      analyseSubTab: 'kaartentafel',
      wisActieveBordContext: false,
    };
  }
  return {
    actieveTab: tab,
    wisActieveBordContext: false,
  };
}

export type NavigatieSneltoetsActie = 'terug' | 'sluit-overlay' | 'geen';

export interface NavigatieSneltoetsInput {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  isInFormulierVeld: boolean;
  heeftOpenOverlay: boolean;
  opStartschermZonderGeschiedenis: boolean;
}

/**
 * Pure beslisser voor veilige desktop-/browser-navigatiesneltoetsen zonder conflict met modals of invoervelden:
 * - `Escape`: sluit alleen een open overlay/paneel.
 * - `Alt+ArrowLeft` of `Meta+[` (macOS): navigeert terug, maar nooit wanneer een modal open is,
 *   de cursor in een invoerveld staat of de gebruiker al op het Startscherm zonder geschiedenis is.
 */
export function bepaalNavigatieSneltoetsActie(
  input: NavigatieSneltoetsInput
): NavigatieSneltoetsActie {
  if (
    input.key === 'Escape' &&
    !input.altKey &&
    !input.ctrlKey &&
    !input.metaKey &&
    !input.shiftKey
  ) {
    return input.heeftOpenOverlay ? 'sluit-overlay' : 'geen';
  }

  const isAltTerug =
    input.altKey && !input.ctrlKey && !input.metaKey && !input.shiftKey && input.key === 'ArrowLeft';
  const isMacCmdTerug =
    input.metaKey && !input.ctrlKey && !input.altKey && !input.shiftKey && input.key === '[';

  if (!isAltTerug && !isMacCmdTerug) {
    return 'geen';
  }

  if (
    input.isInFormulierVeld ||
    input.heeftOpenOverlay ||
    input.opStartschermZonderGeschiedenis
  ) {
    return 'geen';
  }

  return 'terug';
}

export function isFormulierInvoerElement(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

export function heeftOpenModalDialogInDom(doc?: Document | null): boolean {
  const doelDoc = doc ?? (typeof document !== 'undefined' ? document : null);
  if (!doelDoc || typeof doelDoc.querySelector !== 'function') return false;
  return Boolean(doelDoc.querySelector('[role="dialog"][aria-modal="true"]'));
}

const TERUG_LABELS: Record<
  NavigatieTaal,
  {
    startscherm: string;
    speeltafel: string;
    clubcompetitie: string;
    clubzitting: string;
    simulator: string;
    toernooi: string;
    analyse: string;
    geschiedenis: string;
    composer: string;
    biedsystemen: string;
    voorkeuren: string;
    over: string;
    algemeen: string;
  }
> = {
  nl: {
    startscherm: 'Terug naar Startscherm',
    speeltafel: 'Terug naar Speeltafel',
    clubcompetitie: 'Terug naar Clubcompetitie',
    clubzitting: 'Terug naar Clubzitting',
    simulator: 'Terug naar Competitie Simulator',
    toernooi: 'Terug naar Toernooi',
    analyse: 'Terug naar Analyse',
    geschiedenis: 'Terug naar Spelgeschiedenis',
    composer: 'Terug naar Handwerkplaats',
    biedsystemen: 'Terug naar Biedsysteem',
    voorkeuren: 'Terug naar Voorkeuren',
    over: 'Terug naar Over MyBridge',
    algemeen: 'Terug',
  },
  en: {
    startscherm: 'Back to Home',
    speeltafel: 'Back to Play Table',
    clubcompetitie: 'Back to Club Championship',
    clubzitting: 'Back to Club Session',
    simulator: 'Back to Competition Simulator',
    toernooi: 'Back to Tournament',
    analyse: 'Back to Analysis',
    geschiedenis: 'Back to Game History',
    composer: 'Back to Hand Workshop',
    biedsystemen: 'Back to Bidding System',
    voorkeuren: 'Back to Preferences',
    over: 'Back to About MyBridge',
    algemeen: 'Back',
  },
  fr: {
    startscherm: "Retour à l'accueil",
    speeltafel: 'Retour à la table de jeu',
    clubcompetitie: 'Retour au Championnat de Club',
    clubzitting: 'Retour à la séance club',
    simulator: 'Retour au simulateur de compétition',
    toernooi: 'Retour au tournoi',
    analyse: 'Retour à l’analyse',
    geschiedenis: 'Retour à l’historique',
    composer: 'Retour à l’atelier',
    biedsystemen: 'Retour au système',
    voorkeuren: 'Retour aux préférences',
    over: 'Retour à À propos de MyBridge',
    algemeen: 'Retour',
  },
};

export function formatTerugLabelVoorSnapshot(
  snapshot: NavigatieSnapshot | null | undefined,
  taal: NavigatieTaal = 'nl'
): string {
  const txt = TERUG_LABELS[taal] ?? TERUG_LABELS.nl;
  if (!snapshot) return txt.startscherm;

  if (snapshot.actieveTab === 'spelen') {
    if (snapshot.speelModus === 'tafel') return txt.speeltafel;
    if (snapshot.speelModus === 'toernooi') {
      if (snapshot.toernooiSubTab === 'clubcompetitie') return txt.clubcompetitie;
      if (snapshot.toernooiSubTab === 'clubavond') return txt.clubzitting;
      if (snapshot.toernooiSubTab === 'simulator') return txt.simulator;
      return txt.toernooi;
    }
    return txt.startscherm;
  }

  if (snapshot.actieveTab === 'analyse') {
    if (snapshot.analyseSubTab === 'geschiedenis') return txt.geschiedenis;
    if (snapshot.analyseSubTab === 'composer') return txt.composer;
    return txt.analyse;
  }

  if (snapshot.actieveTab === 'biedsystemen') return txt.biedsystemen;
  if (snapshot.actieveTab === 'voorkeuren') return txt.voorkeuren;
  if (snapshot.actieveTab === 'over') return txt.over;

  return txt.startscherm;
}

export type SpeeltafelTerugDoel = 'overzicht' | 'competitie' | 'clubzitting' | 'toernooi';

export interface ActieveToernooiTerugBestemming {
  terugDoel: SpeeltafelTerugDoel;
  toernooiSubTab: ToernooiSubTab | null;
}

/**
 * Bepaalt voor de speeltafel en het gedeelde resultaatscherm exact het juiste overzicht
 * (Clubcompetitie, Clubzitting of Historisch Toernooi) voor zowel de terugknop linksboven
 * als de gele knop "Overzicht".
 */
export function bepaalActieveToernooiTerugBestemming(context: {
  heeftClubCompetitieBord: boolean;
  heeftClubzittingContext: boolean;
  heeftHistorischToernooiBord: boolean;
}): ActieveToernooiTerugBestemming {
  if (context.heeftClubCompetitieBord) {
    return { terugDoel: 'competitie', toernooiSubTab: 'clubcompetitie' };
  }
  if (context.heeftClubzittingContext) {
    return { terugDoel: 'clubzitting', toernooiSubTab: 'clubavond' };
  }
  if (context.heeftHistorischToernooiBord) {
    return { terugDoel: 'toernooi', toernooiSubTab: 'training' };
  }
  return { terugDoel: 'overzicht', toernooiSubTab: null };
}

export type AnalyseToernooiBronModus = 'training' | 'clubavond' | 'clubcompetitie';

export interface AnalyseToernooiBronContext {
  modus: AnalyseToernooiBronModus;
  bordNummer?: number;
  boardIndex?: number;
  toernooiTitel?: string;
}

export type AnalyseToernooiTerugDoel = 'competitie' | 'clubzitting' | 'historischToernooi';

export function bepaalAnalyseToernooiTerugBestemming(
  bron: AnalyseToernooiBronContext | null | undefined
): {
  terugDoel: AnalyseToernooiTerugDoel | null;
  toernooiSubTab: ToernooiSubTab | null;
} {
  if (!bron) {
    return { terugDoel: null, toernooiSubTab: null };
  }
  if (bron.modus === 'clubcompetitie') {
    return { terugDoel: 'competitie', toernooiSubTab: 'clubcompetitie' };
  }
  if (bron.modus === 'clubavond') {
    return { terugDoel: 'clubzitting', toernooiSubTab: 'clubavond' };
  }
  return { terugDoel: 'historischToernooi', toernooiSubTab: 'training' };
}

export function formatAnalyseToernooiTerugLabel(
  bron: AnalyseToernooiBronContext | null | undefined,
  taal: NavigatieTaal = 'nl'
): string | undefined {
  if (!bron) return undefined;
  if (bron.modus === 'clubcompetitie') {
    return taal === 'en'
      ? 'Back to Competition'
      : taal === 'fr'
        ? 'Retour à la compétition'
        : 'Terug naar Competitie';
  }
  if (bron.modus === 'clubavond') {
    return taal === 'en'
      ? 'Back to Club Session'
      : taal === 'fr'
        ? 'Retour à la séance de club'
        : 'Terug naar Clubzitting';
  }
  return taal === 'en'
    ? 'Back to Historical Tournament'
    : taal === 'fr'
      ? 'Retour au tournoi historique'
      : 'Terug naar Historisch Toernooi';
}
