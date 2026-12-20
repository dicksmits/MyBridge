import { useEffect, useState, type ReactElement } from 'react';
import { KLEUR_VERTALINGEN, Rang, type Kaart } from '../types/cards';
import { KLEUR_SYMBOLEN, isRodeKleur } from './bridgeConstants';
import { getStoredPreferences, type KaartSetOptie, type TaalOptie } from '../utils/playerPreferences';
import { getCardAssetPath } from '../utils/cardAssets';
import { useTranslation, type OndersteundeTaal } from '../i18n';
import { formatHonneur } from '../i18n/bridgeFormat';

export interface CardProps {
  kaart: Kaart;
  size?: 'sm' | 'md' | 'lg';
  customDimensions?: { widthPx: number; heightPx: number };
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
  dimmed?: boolean;
  kaartSet?: KaartSetOptie;
  taal?: TaalOptie;
}

function normalizeTaal(optie?: TaalOptie): OndersteundeTaal | undefined {
  if (!optie) return undefined;
  return optie === 'en' || optie === 'fr' || optie === 'nl' ? optie : 'nl';
}

export function Card({
  kaart,
  size = 'md',
  customDimensions,
  onClick,
  selected = false,
  disabled = false,
  dimmed = false,
  kaartSet,
  taal,
}: CardProps): ReactElement {
  const { t, taal: actieveTaal } = useTranslation(normalizeTaal(taal));
  const isRood = isRodeKleur(kaart.kleur);
  const symbool = KLEUR_SYMBOLEN[kaart.kleur] || '♠';
  const rangKey = kaart.rang === ('T' as unknown as Rang) ? Rang.Tien : kaart.rang;

  const prefs = getStoredPreferences();
  const activeSet = kaartSet ?? prefs.kaartSet ?? 'set1-2color';
  const activeLanguage: OndersteundeTaal =
    normalizeTaal(taal) ?? actieveTaal ?? normalizeTaal(prefs.taal) ?? 'nl';
  const assetLanguage: TaalOptie = taal ?? prefs.taal ?? activeLanguage;

  const rangLetter = formatHonneur(rangKey, activeLanguage);
  const kleurNaam =
    KLEUR_VERTALINGEN[activeLanguage]?.[kaart.kleur]?.naam ??
    KLEUR_VERTALINGEN.nl[kaart.kleur].naam;
  const rangNaam = t(`kaartNotatie.rangNamen.${rangKey}`);
  const kaartLabel = t('kaartNotatie.vanVerbinding', {
    rang: rangNaam,
    kleur: kleurNaam,
  });

  const assetPath = getCardAssetPath(kaart, activeSet, assetLanguage);
  const [afbeeldingFout, setAfbeeldingFout] = useState(false);

  useEffect(() => {
    setAfbeeldingFout(false);
  }, [assetPath]);

  const sizeClasses = customDimensions
    ? customDimensions.widthPx >= 62
      ? 'text-base rounded-lg'
      : customDimensions.widthPx >= 48
        ? 'text-sm rounded-lg'
        : 'text-xs rounded-md'
    : {
        sm: 'w-[26px] h-10 text-xs rounded mybridge-card-fluid-sm',
        md: 'w-9 h-14 text-sm rounded-md mybridge-card-fluid-md',
        lg: 'w-[51px] h-20 text-base rounded-lg mybridge-card-fluid-lg',
      }[size];

  const isGroteKaart =
    (customDimensions && customDimensions.widthPx >= 60) || (!customDimensions && size === 'lg');

  const colorClass = isRood ? 'text-[#C81E1E]' : 'text-slate-900';
  const isInteractief = !disabled && Boolean(onClick);
  const randClass = afbeeldingFout
    ? selected
      ? 'bg-white border border-amber-500 ring-2 ring-amber-400 shadow-xs -translate-y-1'
      : isInteractief
        ? 'bg-white border border-slate-300 shadow-xs hover:ring-2 hover:ring-amber-400'
        : 'bg-white border border-slate-300 shadow-xs'
    : selected
      ? 'bg-transparent border-0 p-0 ring-2 ring-amber-400 -translate-y-1'
      : isInteractief
        ? 'bg-transparent border-0 p-0 hover:ring-2 hover:ring-amber-400'
        : 'bg-transparent border-0 p-0';

  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled || !onClick}
      aria-label={kaartLabel}
      style={
        customDimensions
          ? { width: `${customDimensions.widthPx}px`, height: `${customDimensions.heightPx}px` }
          : undefined
      }
      className={`mybridge-touch-card relative inline-flex flex-col items-center justify-between font-bold transition-[transform,opacity,box-shadow,filter] select-none shrink-0 overflow-hidden ${sizeClasses} ${colorClass} ${randClass} opacity-100 ${
        dimmed ? 'brightness-[0.82] saturate-75' : ''
      } ${
        disabled
          ? 'cursor-not-allowed'
          : onClick
          ? 'cursor-pointer hover:-translate-y-0.5'
          : 'cursor-default'
      }`}
    >
      <img
        src={assetPath}
        alt=""
        aria-hidden="true"
        className="w-full h-full object-fill bg-transparent pointer-events-none absolute inset-0 z-10 rounded-[inherit] contrast-[1.06] saturate-[1.12]"
        onError={(e) => {
          // Soft fallback to CSS text layout if SVG image fails
          e.currentTarget.style.display = 'none';
          setAfbeeldingFout(true);
        }}
      />

      {/* CSS Text Fallback (verborgen tot onError zodat geen wit vlak of tekst buiten afgeronde SVG-hoeken zichtbaar is) */}
      <div className={`w-full flex items-center justify-between leading-none p-1 ${afbeeldingFout ? 'opacity-100' : 'opacity-0'}`}>
        <span className={`font-mono font-black tracking-tighter ${isGroteKaart ? 'text-base' : 'text-sm'}`}>{rangLetter}</span>
        <span className={`${isGroteKaart ? 'text-sm' : 'text-xs'} leading-none font-bold`} aria-hidden="true">
          {symbool}
        </span>
      </div>
      <div className={`text-center ${isGroteKaart ? 'text-2xl' : 'text-lg'} leading-none my-auto ${afbeeldingFout ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
        {symbool}
      </div>
      <div className={`w-full flex items-center justify-between leading-none rotate-180 p-1 ${afbeeldingFout ? 'opacity-100' : 'opacity-0'}`}>
        <span className={`font-mono font-black tracking-tighter ${isGroteKaart ? 'text-base' : 'text-sm'}`}>{rangLetter}</span>
        <span className={`${isGroteKaart ? 'text-sm' : 'text-xs'} leading-none font-bold`} aria-hidden="true">
          {symbool}
        </span>
      </div>
    </button>
  );
}
