import type { ActieveTab } from '../ui/Header';
import type { AnalyseSubTab } from '../ui/components/AnalyseAndComposerView';

export type ToernooiSubTab = 'training' | 'clubavond' | 'clubcompetitie' | 'simulator';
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
