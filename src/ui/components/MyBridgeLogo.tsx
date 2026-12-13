import { useId, type ReactElement } from 'react';

export const MYBRIDGE_CLASSIC_LIGHT_PALETTE = {
  green: '#1E5631',
  greenDark: '#163E23',
  gold: '#D4AF37',
  cream: '#F9F7F2',
  borderOuter: '#D8D3C6',
  borderInner: '#E4DFD4',
} as const;

export const MYBRIDGE_SPADE_PATH =
  'M32 6 ' +
  'C28.6 11.4 24.6 16.0 20.1 20.6 ' +
  'C13.9 26.8 8.9 31.4 8.9 37.8 ' +
  'C8.9 44.8 14.2 49.9 20.5 49.9 ' +
  'C25.0 49.9 28.2 47.9 29.9 45.8 ' +
  'C29.6 50.6 27.6 54.8 24.0 58.0 ' +
  'L40.0 58.0 ' +
  'C36.4 54.8 34.4 50.6 34.1 45.8 ' +
  'C35.8 47.9 39.0 49.9 43.5 49.9 ' +
  'C49.8 49.9 55.1 44.8 55.1 37.8 ' +
  'C55.1 31.4 50.1 26.8 43.9 20.6 ' +
  'C39.4 16.0 35.4 11.4 32 6 Z';

export const MYBRIDGE_GOLD_BRIDGE_PATH =
  'M31.15 27.0 L32.85 27.0 ' +
  'C34.2 36.2 39.0 44.5 50.6 48.4 ' +
  'L48.4 50.4 ' +
  'C41.8 47.2 38.4 42.6 35.4 41.2 ' +
  'C33.4 40.3 30.6 40.3 28.6 41.2 ' +
  'C25.6 42.6 22.2 47.2 15.6 50.4 ' +
  'L13.4 48.4 ' +
  'C25.0 44.5 29.8 36.2 31.15 27.0 Z ' +
  'M32.0 31.3 ' +
  'C32.9 34.4 34.0 37.0 35.25 39.0 ' +
  'C33.2 38.35 30.8 38.35 28.75 39.0 ' +
  'C30.0 37.0 31.1 34.4 32.0 31.3 Z';

export interface MyBridgeIconProps {
  size?: number;
  variant?: 'plain' | 'badge' | 'circle';
  className?: string;
  decorative?: boolean;
}

/**
 * Herbruikbaar schaalbaar SVG-merkicoon voor MyBridge Classic Light
 * volgens het definitieve MyBridge Identity Sheet:
 * donkergroene schop (#1E5631) met de gouden hangbrug / gestileerde A (#D4AF37).
 */
export function MyBridgeIcon({
  size = 28,
  variant = 'plain',
  className = '',
  decorative = true,
}: MyBridgeIconProps): ReactElement {
  const clipId = `mybridge-spade-clip-${useId().replace(/:/g, '')}`;
  const groupTransform =
    variant === 'badge' || variant === 'circle'
      ? 'translate(7.04 7.04) scale(0.78)'
      : 'translate(1.92 1.92) scale(0.94)';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      data-testid="mybridge-brand-icon"
      aria-hidden={decorative ? 'true' : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'MyBridge'}
      className={`shrink-0 select-none ${className}`.trim()}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={MYBRIDGE_SPADE_PATH} />
        </clipPath>
      </defs>
      {variant === 'badge' && (
        <>
          <rect
            x="2"
            y="2"
            width="60"
            height="60"
            rx="14"
            fill={MYBRIDGE_CLASSIC_LIGHT_PALETTE.cream}
          />
          <rect
            x="2.25"
            y="2.25"
            width="59.5"
            height="59.5"
            rx="13.75"
            fill="none"
            stroke={MYBRIDGE_CLASSIC_LIGHT_PALETTE.borderOuter}
            strokeWidth="0.6"
          />
          <rect
            x="4.4"
            y="4.4"
            width="55.2"
            height="55.2"
            rx="11.6"
            fill="none"
            stroke={MYBRIDGE_CLASSIC_LIGHT_PALETTE.borderInner}
            strokeWidth="0.45"
          />
        </>
      )}
      {variant === 'circle' && (
        <>
          <circle
            cx="32"
            cy="32"
            r="30.5"
            fill={MYBRIDGE_CLASSIC_LIGHT_PALETTE.cream}
          />
          <circle
            cx="32"
            cy="32"
            r="30.25"
            fill="none"
            stroke={MYBRIDGE_CLASSIC_LIGHT_PALETTE.borderOuter}
            strokeWidth="0.6"
          />
        </>
      )}
      <g transform={groupTransform}>
        <path d={MYBRIDGE_SPADE_PATH} fill={MYBRIDGE_CLASSIC_LIGHT_PALETTE.green} />
        <path
          d={MYBRIDGE_GOLD_BRIDGE_PATH}
          fill={MYBRIDGE_CLASSIC_LIGHT_PALETTE.gold}
          fillRule="evenodd"
          clipPath={`url(#${clipId})`}
        />
      </g>
    </svg>
  );
}

export interface MyBridgeLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showTagline?: boolean;
  className?: string;
}

const LOGO_SIZES = {
  sm: { icon: 24, text: 'text-base', tagline: 'text-[8px]' },
  md: { icon: 28, text: 'text-xl', tagline: 'text-[9px]' },
  lg: { icon: 38, text: 'text-2xl', tagline: 'text-[10px]' },
} as const;

export function MyBridgeLogo({
  size = 'md',
  showWordmark = true,
  showTagline = false,
  className = '',
}: MyBridgeLogoProps): ReactElement {
  const dims = LOGO_SIZES[size];
  return (
    <span
      data-testid="mybridge-brand-logo"
      className={`inline-flex items-center gap-2 shrink-0 select-none ${className}`.trim()}
    >
      <MyBridgeIcon size={dims.icon} variant="plain" />
      {showWordmark && (
        <span className="inline-flex flex-col leading-none">
          <span
            className={`font-display ${dims.text} font-bold tracking-tight text-[#163E23] dark:text-slate-100 whitespace-nowrap leading-none`}
          >
            MyBridge
          </span>
          {showTagline && (
            <span
              className={`${dims.tagline} font-medium tracking-[0.14em] uppercase text-[#163E23]/80 dark:text-slate-400 whitespace-nowrap mt-0.5`}
            >
              BRIDGE PLATFORM
            </span>
          )}
        </span>
      )}
    </span>
  );
}
