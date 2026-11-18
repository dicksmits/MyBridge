import type { ThemeOptie } from './playerPreferences';

export type EffectiefThema = 'light' | 'dark';

export interface ThemeRootElementLike {
  classList: {
    add: (...tokens: string[]) => void;
    remove: (...tokens: string[]) => void;
    toggle: (token: string, force?: boolean) => boolean;
    contains?: (token: string) => boolean;
  };
  style: {
    setProperty: (property: string, value: string) => void;
    colorScheme?: string;
  };
  setAttribute?: (qualifiedName: string, value: string) => void;
}

export interface MediaQueryListLike {
  matches: boolean;
  addEventListener?: (
    type: 'change',
    listener: (event: { matches: boolean }) => void
  ) => void;
  removeEventListener?: (
    type: 'change',
    listener: (event: { matches: boolean }) => void
  ) => void;
  addListener?: (listener: (event: { matches: boolean }) => void) => void;
  removeListener?: (listener: (event: { matches: boolean }) => void) => void;
}

export interface ThemeWindowLike {
  matchMedia?: (query: string) => MediaQueryListLike;
}

export function bepaalEffectiefThema(
  theme: ThemeOptie | undefined,
  prefersDark: boolean
): EffectiefThema {
  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  return prefersDark ? 'dark' : 'light';
}

export function leesSysteemPrefersDark(
  win: ThemeWindowLike | undefined = typeof window !== 'undefined' ? window : undefined
): boolean {
  try {
    if (!win || typeof win.matchMedia !== 'function') {
      return false;
    }
    return Boolean(win.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch {
    return false;
  }
}

export function pasThemaToeOpRoot(
  theme: ThemeOptie | undefined,
  opties?: {
    rootElement?: ThemeRootElementLike | null;
    prefersDark?: boolean;
    win?: ThemeWindowLike;
  }
): EffectiefThema {
  const prefersDark =
    opties?.prefersDark !== undefined
      ? opties.prefersDark
      : leesSysteemPrefersDark(opties?.win);
  const effectief = bepaalEffectiefThema(theme, prefersDark);

  const root =
    opties?.rootElement !== undefined
      ? opties.rootElement
      : typeof document !== 'undefined'
        ? (document.documentElement as unknown as ThemeRootElementLike)
        : null;

  if (root) {
    root.classList.toggle('dark', effectief === 'dark');
    root.classList.toggle('light', effectief === 'light');
    root.setAttribute?.('data-theme', effectief);
    root.style.colorScheme = effectief;
    root.style.setProperty('--mybridge-theme', effectief);
    if (effectief === 'dark') {
      root.style.setProperty('--mybridge-bg', '#0f172a');
      root.style.setProperty('--mybridge-surface', '#1e293b');
      root.style.setProperty('--mybridge-surface-muted', '#0b1220');
      root.style.setProperty('--mybridge-border', '#334155');
      root.style.setProperty('--mybridge-text', '#f1f5f9');
      root.style.setProperty('--mybridge-text-muted', '#94a3b8');
    } else {
      root.style.setProperty('--mybridge-bg', '#f8fafc');
      root.style.setProperty('--mybridge-surface', '#ffffff');
      root.style.setProperty('--mybridge-surface-muted', '#f1f5f9');
      root.style.setProperty('--mybridge-border', '#e2e8f0');
      root.style.setProperty('--mybridge-text', '#0f172a');
      root.style.setProperty('--mybridge-text-muted', '#64748b');
    }
  }

  return effectief;
}

export function abonneerOpSysteemThema(
  onChange: (prefersDark: boolean) => void,
  win: ThemeWindowLike | undefined = typeof window !== 'undefined' ? window : undefined
): () => void {
  if (!win || typeof win.matchMedia !== 'function') {
    return () => {};
  }

  let mql: MediaQueryListLike;
  try {
    mql = win.matchMedia('(prefers-color-scheme: dark)');
  } catch {
    return () => {};
  }

  const handler = (event: { matches: boolean }) => {
    onChange(Boolean(event.matches));
  };

  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', handler);
    return () => {
      mql.removeEventListener?.('change', handler);
    };
  }

  if (typeof mql.addListener === 'function') {
    mql.addListener(handler);
    return () => {
      mql.removeListener?.(handler);
    };
  }

  return () => {};
}
