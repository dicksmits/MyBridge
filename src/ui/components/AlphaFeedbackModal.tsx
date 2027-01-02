import { useState, useEffect, useMemo, type ReactElement } from 'react';
import { MessageSquare, Mail, Copy, Check, ShieldCheck, X } from 'lucide-react';
import { t as vertaal, useTranslation, type OndersteundeTaal } from '../../i18n';
import { saniteerTokenUitHash } from '../../network/liveTableState';
import { APP_VERSION } from '../../config/version';
import { getActiefSysteemIdNZ } from '../../engine/biddingEngine';
import { resolveSysteemVoorInspector } from '../../engine/bridge/biddingRuleCatalog';
import { userPreferencesStore } from '../../stores/userPreferencesStore';

export const ALPHA_FEEDBACK_EMAIL = 'mybridge@toughnet.net';

export type AlphaFeedbackCategorie = 'bug' | 'ui' | 'bidding_play' | 'suggestion';

export interface AlphaFeedbackContext {
  route: string;
  viewport: string;
  systeemNaam: string;
  profiel: string;
  versie: string;
  taal: OndersteundeTaal;
}

export interface AlphaFeedbackBerichtParams {
  categorieLabel: string;
  omschrijving: string;
  afzender?: string;
  context: AlphaFeedbackContext;
  taal?: OndersteundeTaal;
}

const PROFIEL_LABELS: Record<OndersteundeTaal, Record<'off' | 'trainer' | 'developer', string>> = {
  nl: { off: 'Speler', trainer: 'Trainer', developer: 'Developer' },
  en: { off: 'Player', trainer: 'Trainer', developer: 'Developer' },
  fr: { off: 'Joueur', trainer: 'Entraîneur', developer: 'Développeur' },
};

const BERICHT_LABELS: Record<
  OndersteundeTaal,
  {
    categorie: string;
    omschrijving: string;
    afzender: string;
    contextKop: string;
    versie: string;
    route: string;
    viewport: string;
    systeem: string;
    profiel: string;
    taal: string;
    geenOmschrijving: string;
  }
> = {
  nl: {
    categorie: 'Categorie',
    omschrijving: 'Omschrijving',
    afzender: 'Naam / E-mail',
    contextKop: '--- Technische context ---',
    versie: 'Versie',
    route: 'Route',
    viewport: 'Scherm / Viewport',
    systeem: 'Actief biedsysteem',
    profiel: 'Profiel',
    taal: 'Taal',
    geenOmschrijving: '(Nog geen omschrijving ingevuld)',
  },
  en: {
    categorie: 'Category',
    omschrijving: 'Description',
    afzender: 'Name / E-mail',
    contextKop: '--- Technical context ---',
    versie: 'Version',
    route: 'Route',
    viewport: 'Screen / Viewport',
    systeem: 'Active bidding system',
    profiel: 'Profile',
    taal: 'Language',
    geenOmschrijving: '(No description entered yet)',
  },
  fr: {
    categorie: 'Catégorie',
    omschrijving: 'Description',
    afzender: 'Nom / E-mail',
    contextKop: '--- Contexte technique ---',
    versie: 'Version',
    route: 'Route',
    viewport: 'Écran / Viewport',
    systeem: "Système d'enchères actif",
    profiel: 'Profil',
    taal: 'Langue',
    geenOmschrijving: '(Aucune description saisie)',
  },
};

/**
 * Verzamelt automatisch nuttige technische context voor alphatester-feedback.
 * Puur testbaar dankzij optionele overrides en veilige SSR-fallbacks.
 */
export function verzamelAlphaFeedbackContext(
  overrides?: Partial<AlphaFeedbackContext>
): AlphaFeedbackContext {
  const prefs = userPreferencesStore.haalVoorkeurenOp();
  const taal: OndersteundeTaal =
    overrides?.taal ??
    (prefs.taal === 'en' || prefs.taal === 'fr' ? prefs.taal : 'nl');

  const rawRoute =
    overrides?.route ??
    (typeof window !== 'undefined'
      ? window.location.hash || window.location.pathname || '#spelen'
      : '#spelen');
  const route = saniteerTokenUitHash(rawRoute);

  const viewport =
    overrides?.viewport ??
    (typeof window !== 'undefined'
      ? `${window.innerWidth}×${window.innerHeight}`
      : 'onbekend');

  const systeemNaam =
    overrides?.systeemNaam ??
    resolveSysteemVoorInspector(getActiefSysteemIdNZ()).naam;

  const profielKey: 'off' | 'trainer' | 'developer' =
    prefs.inspectieModus === 'developer' || prefs.analyseModus === 'developer'
      ? 'developer'
      : prefs.inspectieModus === 'trainer'
        ? 'trainer'
        : 'off';

  const profiel = overrides?.profiel ?? PROFIEL_LABELS[taal][profielKey];
  const versie = overrides?.versie ?? APP_VERSION;

  return {
    route,
    viewport,
    systeemNaam,
    profiel,
    versie,
    taal,
  };
}

export function bouwAlphaFeedbackOnderwerp(categorieLabel: string): string {
  return `[MyBridge Alpha] ${categorieLabel}`;
}

export function buildAlphaFeedbackClipboardText(
  taal: OndersteundeTaal,
  body: string,
  onderwerp?: string
): string {
  const aanLabel = vertaal('feedbackKlembord.aanLabel', undefined, taal);
  const onderwerpLabel = vertaal('feedbackKlembord.onderwerpLabel', undefined, taal);
  const effectiefOnderwerp =
    onderwerp?.trim() || vertaal('feedbackKlembord.onderwerpWaarde', undefined, taal);
  return `${aanLabel} ${ALPHA_FEEDBACK_EMAIL}\n${onderwerpLabel} ${effectiefOnderwerp}\n\n${body}`;
}

export function bouwAlphaFeedbackBericht(params: AlphaFeedbackBerichtParams): string {
  const taal: OndersteundeTaal = params.taal ?? params.context.taal ?? 'nl';
  const lbl = BERICHT_LABELS[taal] ?? BERICHT_LABELS.nl;
  const schoneOmschrijving = params.omschrijving.trim() || lbl.geenOmschrijving;
  const schoneAfzender = params.afzender?.trim();

  const regels: string[] = [
    `${lbl.categorie}: ${params.categorieLabel}`,
    '',
    `${lbl.omschrijving}:`,
    schoneOmschrijving,
  ];

  if (schoneAfzender) {
    regels.push('', `${lbl.afzender}: ${schoneAfzender}`);
  }

  regels.push(
    '',
    lbl.contextKop,
    `${lbl.versie}: ${params.context.versie}`,
    `${lbl.route}: ${params.context.route}`,
    `${lbl.viewport}: ${params.context.viewport}`,
    `${lbl.systeem}: ${params.context.systeemNaam}`,
    `${lbl.profiel}: ${params.context.profiel}`,
    `${lbl.taal}: ${params.context.taal.toUpperCase()}`
  );

  return regels.join('\n');
}

export function bouwAlphaFeedbackMailtoUrl(params: AlphaFeedbackBerichtParams): string {
  const subject = bouwAlphaFeedbackOnderwerp(params.categorieLabel);
  const body = bouwAlphaFeedbackBericht(params);
  return `mailto:${ALPHA_FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export interface AlphaFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  contextOverride?: Partial<AlphaFeedbackContext>;
  initieleCategorie?: AlphaFeedbackCategorie;
  initieleOmschrijving?: string;
  onVerstuurd?: () => void;
}

export function AlphaFeedbackModal({
  isOpen,
  onClose,
  contextOverride,
  initieleCategorie,
  initieleOmschrijving,
  onVerstuurd,
}: AlphaFeedbackModalProps): ReactElement | null {
  const { t, taal } = useTranslation();
  const [categorie, setCategorie] = useState<AlphaFeedbackCategorie>(
    initieleCategorie ?? 'bug'
  );
  const [omschrijving, setOmschrijving] = useState<string>(initieleOmschrijving ?? '');
  const [afzender, setAfzender] = useState<string>('');
  const [kopieerStatus, setKopieerStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    if (!isOpen) return;
    setKopieerStatus('idle');
    if (initieleCategorie !== undefined) {
      setCategorie(initieleCategorie);
    }
    if (initieleOmschrijving !== undefined) {
      setOmschrijving(initieleOmschrijving);
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, initieleCategorie, initieleOmschrijving]);

  const categorieOpties: readonly { id: AlphaFeedbackCategorie; label: string }[] = useMemo(
    () => [
      { id: 'bug', label: t('alphaFeedback.categorieBug') },
      { id: 'ui', label: t('alphaFeedback.categorieUi') },
      { id: 'bidding_play', label: t('alphaFeedback.categorieBiedmotor') },
      { id: 'suggestion', label: t('alphaFeedback.categorieSuggestie') },
    ],
    [t]
  );

  const actieveCategorieLabel =
    categorieOpties.find((opt) => opt.id === categorie)?.label ??
    t('alphaFeedback.categorieBug');

  const context = useMemo(
    () => verzamelAlphaFeedbackContext({ ...contextOverride, taal }),
    [contextOverride, taal, isOpen]
  );

  const mailtoUrl = useMemo(
    () =>
      bouwAlphaFeedbackMailtoUrl({
        categorieLabel: actieveCategorieLabel,
        omschrijving,
        afzender,
        context,
        taal,
      }),
    [actieveCategorieLabel, omschrijving, afzender, context, taal]
  );

  const volledigKlembordBericht = useMemo(() => {
    const onderwerp = bouwAlphaFeedbackOnderwerp(actieveCategorieLabel);
    const body = bouwAlphaFeedbackBericht({
      categorieLabel: actieveCategorieLabel,
      omschrijving,
      afzender,
      context,
      taal,
    });
    return buildAlphaFeedbackClipboardText(taal, body, onderwerp);
  }, [actieveCategorieLabel, omschrijving, afzender, context, taal]);

  if (!isOpen) return null;

  const handleKopieer = async (): Promise<void> => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(volledigKlembordBericht);
        setKopieerStatus('copied');
        return;
      }
      if (typeof document !== 'undefined') {
        const textarea = document.createElement('textarea');
        textarea.value = volledigKlembordBericht;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        setKopieerStatus(ok ? 'copied' : 'error');
        return;
      }
      setKopieerStatus('error');
    } catch {
      setKopieerStatus('error');
    }
  };

  return (
    <div
      data-testid="alpha-feedback-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alpha-feedback-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Kop */}
        <div className="flex items-start justify-between gap-3 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="alpha-feedback-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight"
              >
                {t('alphaFeedback.modalTitel')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t('alphaFeedback.modalSubtitel')}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="alpha-feedback-close-btn"
            onClick={onClose}
            aria-label={t('alphaFeedback.sluiten')}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Formulierinhoud */}
        <div className="p-5 space-y-3.5 overflow-y-auto">
          {/* Categorie */}
          <div className="space-y-1">
            <label
              htmlFor="alpha-feedback-category-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {t('alphaFeedback.categorieLabel')}
            </label>
            <select
              id="alpha-feedback-category-select"
              data-testid="alpha-feedback-category"
              value={categorie}
              onChange={(e) => setCategorie(e.target.value as AlphaFeedbackCategorie)}
              className="w-full h-9 px-3 rounded-xl text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
            >
              {categorieOpties.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Korte omschrijving */}
          <div className="space-y-1">
            <label
              htmlFor="alpha-feedback-description-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {t('alphaFeedback.omschrijvingLabel')}
            </label>
            <textarea
              id="alpha-feedback-description-input"
              data-testid="alpha-feedback-description"
              rows={4}
              value={omschrijving}
              onChange={(e) => setOmschrijving(e.target.value)}
              placeholder={t('alphaFeedback.omschrijvingPlaceholder')}
              className="w-full p-3 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/40 resize-none"
            />
          </div>

          {/* Naam / E-mail (optioneel) */}
          <div className="space-y-1">
            <label
              htmlFor="alpha-feedback-sender-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {t('alphaFeedback.afzenderLabel')}
            </label>
            <input
              id="alpha-feedback-sender-input"
              data-testid="alpha-feedback-sender"
              type="text"
              value={afzender}
              onChange={(e) => setAfzender(e.target.value)}
              placeholder={t('alphaFeedback.afzenderPlaceholder')}
              className="w-full h-9 px-3 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
            />
          </div>

          {/* Automatisch meegestuurde technische context */}
          <div
            data-testid="alpha-feedback-context"
            className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300"
          >
            <div className="flex items-center justify-between gap-2 font-semibold text-slate-700 dark:text-slate-200">
              <span>{t('alphaFeedback.contextTitel')}</span>
              <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                {ALPHA_FEEDBACK_EMAIL}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
              <div className="truncate">
                <span className="text-slate-400 dark:text-slate-500">
                  {t('alphaFeedback.contextRoute')}:{' '}
                </span>
                <span className="font-mono">{context.route}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-400 dark:text-slate-500">
                  {t('alphaFeedback.contextViewport')}:{' '}
                </span>
                <span className="font-mono">{context.viewport}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-400 dark:text-slate-500">
                  {t('alphaFeedback.contextSysteem')}:{' '}
                </span>
                <span>{context.systeemNaam}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-400 dark:text-slate-500">
                  {t('alphaFeedback.contextProfiel')}:{' '}
                </span>
                <span>
                  {context.profiel} · {context.versie}
                </span>
              </div>
            </div>
          </div>

          {/* Beknopte Alpha & Privacy-toelichting */}
          <div
            data-testid="alpha-feedback-privacy-notice"
            className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-2 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {t('alphaFeedback.privacyTitel')}:{' '}
              </span>
              <span>{t('alphaFeedback.privacyToelichting')}</span>
            </div>
          </div>

          {/* Vaste-hoogte kopieerbevestiging (Zero Layout Shift) */}
          <div
            aria-live="polite"
            className={`min-h-[20px] text-[11px] font-medium transition-opacity ${
              kopieerStatus === 'idle'
                ? 'opacity-0 pointer-events-none'
                : kopieerStatus === 'copied'
                  ? 'opacity-100 text-emerald-700 dark:text-emerald-400'
                  : 'opacity-100 text-amber-700 dark:text-amber-400'
            }`}
          >
            {kopieerStatus === 'error'
              ? t('alphaFeedback.kopieerMislukt', { email: ALPHA_FEEDBACK_EMAIL })
              : t('alphaFeedback.gekopieerdBevestiging', { email: ALPHA_FEEDBACK_EMAIL })}
          </div>
        </div>

        {/* Actiebalk */}
        <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-900/90 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('alphaFeedback.ontvangerHint', { email: ALPHA_FEEDBACK_EMAIL })}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="alpha-feedback-copy-btn"
              onClick={handleKopieer}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              {kopieerStatus === 'copied' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{t('alphaFeedback.kopieerKnop')}</span>
            </button>

            <a
              data-testid="alpha-feedback-send-btn"
              href={mailtoUrl}
              onClick={() => {
                onVerstuurd?.();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{t('alphaFeedback.verstuurKnop')}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
