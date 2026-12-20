import { useState, useEffect } from 'react';
import type { KaartWeergaveModus } from '../utils/playerPreferences';

export interface ViewportDimensions {
  width: number;
  height: number;
}

export interface VerplichteTestViewport extends ViewportDimensions {
  naam: string;
}

export const VERPLICHTE_TEST_VIEWPORTS: readonly VerplichteTestViewport[] = [
  { naam: 'Smartphone Landscape (iPhone 14)', width: 844, height: 390 },
  { naam: 'Smartphone Landscape (Pixel 7)', width: 915, height: 412 },
  { naam: 'Tablet Landscape (iPad 1024×768)', width: 1024, height: 768 },
  { naam: 'Tablet Landscape (iPad Air 1180×820)', width: 1180, height: 820 },
  { naam: 'Tablet Portrait (iPad 768×1024)', width: 768, height: 1024 },
] as const;

export const SESSIE_227_MOBIELE_VIEWPORTS: readonly VerplichteTestViewport[] = [
  { naam: 'Smartphone Portrait (390×844)', width: 390, height: 844 },
  { naam: 'Smartphone Portrait (412×915)', width: 412, height: 915 },
  { naam: 'Smartphone Landscape (844×390)', width: 844, height: 390 },
  { naam: 'Smartphone Landscape (915×412)', width: 915, height: 412 },
  { naam: 'Tablet Landscape (1024×768)', width: 1024, height: 768 },
] as const;

export type ViewportProfiel =
  | 'smartphone-landscape'
  | 'smartphone-portrait'
  | 'tablet-landscape'
  | 'tablet-portrait'
  | 'desktop';

export type SpeeltafelLayoutFase = 'bidding' | 'playing' | 'scored';

export interface LayoutBoundingBox {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface EnkeleRijKaartWaaierGeometrie {
  cardWidthPx: number;
  cardHeightPx: number;
  overlapMarginLeftPx: number;
  zichtbareHoekBreedtePx: number;
  totaleRijBreedtePx: number;
}

export interface ResponsiveSpeeltafelLayout {
  width: number;
  height: number;
  clientHeight: number;
  scrollHeight: number;
  profiel: ViewportProfiel;
  isCompactLandscape: boolean;
  isMobielOfTablet: boolean;
  singleRowCardFan: boolean;
  uiScale: number;
  biddingLayout: 'side-by-side' | 'stacked';
  autoCompactBiddingBox: boolean;
  headerHeightPx: number;
  cardDimensions: {
    widthPx: number;
    heightPx: number;
    overlapPx: number;
  };
  trickBoxSizePx: number;
  boxes: {
    header: LayoutBoundingBox;
    noordHand: LayoutBoundingBox;
    zuidHand: LayoutBoundingBox;
    centraleSlag: LayoutBoundingBox;
    biddingBox?: LayoutBoundingBox;
    eindscoreOverlay?: LayoutBoundingBox;
  };
}

export interface DesktopSpeeltafelOpties {
  hasOpenOwDummy?: boolean;
  renderedInsideGameTable?: boolean;
  extraOnderRuimtePx?: number;
}

export interface DesktopSpeeltafelMaten {
  isCompactDesktop: boolean;
  cardWidthPx: number;
  cardHeightPx: number;
  biddingCardWidthPx: number;
  biddingCardHeightPx: number;
  biddingCompactCardWidthPx: number;
  biddingCompactCardHeightPx: number;
  suitGapPx: number;
  intraSuitOverlapPx: number;
  windroosGapX: number;
  windroosGapY: number;
  windroosBreedtePx: number;
  windroosHoogtePx: number;
  handContainerExtraHoogtePx: number;
  beschikbareHandBreedtePx: number;
  owDummyMaxRijBreedtePx: number;
  zijdeKaartDims: { widthPx: number; heightPx: number };
  geslotenKaartDims: { widthPx: number; heightPx: number };
  lakenMinHoogtePx: number;
  geschatteTotaleHoogtePx: number;
}

export interface ViewportGeometrieValidatie {
  geenVerticaleScroll: boolean;
  binnenViewport: boolean;
  geenOverlap: boolean;
  fouten: string[];
}

/**
 * Natuurlijke hoogte/breedte-verhouding van de MyBridge SVG-kaartsets:
 * set1/set2: 224×348 (1.5536); set3/set4: 212×329 / 2.25in×3.5in (1.5519–1.5556).
 */
export const BRIDGE_KAART_HOOGTE_BREEDTE_RATIO = 348 / 224;

function clampGetal(waarde: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, waarde));
}

function maakBox(left: number, top: number, width: number, height: number): LayoutBoundingBox {
  const w = Math.max(0, Math.round(width));
  const h = Math.max(0, Math.round(height));
  const l = Math.round(left);
  const t = Math.round(top);
  return {
    top: t,
    left: l,
    right: l + w,
    bottom: t + h,
    width: w,
    height: h,
  };
}

export function bepaalViewportProfiel(width: number, height: number): ViewportProfiel {
  const isLandscape = width >= height;
  if (isLandscape && height <= 540) {
    return 'smartphone-landscape';
  }
  if (!isLandscape && width < 640) {
    return 'smartphone-portrait';
  }
  if (!isLandscape && width < 1280) {
    return 'tablet-portrait';
  }
  if (isLandscape && width < 1280) {
    return 'tablet-landscape';
  }
  return 'desktop';
}

/**
 * Berekent de ideale kaartbreedte (in px) voor de enkele horizontale kaartwaaier
 * op tablet (< 1280px) en smartphone, zodat kaarten op iPad en moderne telefoons
 * aanzienlijk groter zijn terwijl ze in 100dvh passen.
 */
export function berekenIdealeKaartBreedte(
  containerBreedtePx: number,
  isCompactLandscape = false,
  viewportHoogtePx?: number
): number {
  const breedte = Math.max(320, Math.round(containerBreedtePx));
  const hoogte = Math.max(320, Math.round(viewportHoogtePx ?? (isCompactLandscape ? 412 : 900)));

  if (isCompactLandscape || hoogte <= 540) {
    return clampGetal(Math.round(hoogte * 0.105), 38, 46);
  }
  if (breedte >= 950) {
    return clampGetal(Math.round(Math.min(breedte * 0.072, hoogte * 0.095)), 64, 80);
  }
  if (breedte >= 640) {
    return clampGetal(Math.round(Math.min(breedte * 0.095, hoogte * 0.092)), 48, 78);
  }
  return clampGetal(Math.round(breedte * 0.155), 56, 66);
}

/**
 * Berekent de ideale kaartbreedte voor de enkele handrij tijdens het bieden op tablet en smartphone.
 * Omdat tijdens de veiling uitsluitend Zuid zichtbaar is (geen Noord-hand en geen slagkruis),
 * krijgen tablet portrait en landscape ruimere, beter leesbare kaarten terwijl smartphone-landscape
 * veilig compact blijft binnen 100dvh.
 */
export function berekenMobielTabletBiedKaartBreedte(
  containerBreedtePx: number,
  viewportHoogtePx: number,
  isCompactLandscape = false
): number {
  const breedte = Math.max(320, Math.round(containerBreedtePx));
  const hoogte = Math.max(320, Math.round(viewportHoogtePx));

  if (isCompactLandscape || hoogte <= 540) {
    return clampGetal(Math.round(hoogte * 0.095), 34, 42);
  }
  if (breedte >= 950) {
    return clampGetal(Math.round(Math.min(breedte * 0.076, hoogte * 0.105)), 74, 86);
  }
  if (breedte >= 640) {
    return clampGetal(Math.round(Math.min(breedte * 0.1, hoogte * 0.09)), 74, 82);
  }
  return clampGetal(Math.round(breedte * 0.16), 56, 66);
}

/**
 * Berekent dynamisch de horizontale kaart-overlap voor één enkele rij (1..13 kaarten)
 * zodat alle kaarten zonder wrappen in de container passen en de linkerbovenhoek
 * (rang + kleursymbool) altijd minimaal >= 18px zichtbaar en aantikbaar blijft.
 */
export function berekenEnkeleRijKaartWaaier(
  containerBreedtePx: number,
  aantalKaarten: number,
  basisKaartBreedtePx = 48
): EnkeleRijKaartWaaierGeometrie {
  const aantal = clampGetal(Math.round(aantalKaarten), 1, 13);
  const veiligeContainer = Math.max(240, Math.floor(containerBreedtePx));
  const maxKaartBreedte = Math.max(32, Math.min(basisKaartBreedtePx, veiligeContainer));

  if (aantal === 1) {
    const cardHeightPx = Math.round(maxKaartBreedte * BRIDGE_KAART_HOOGTE_BREEDTE_RATIO);
    return {
      cardWidthPx: maxKaartBreedte,
      cardHeightPx,
      overlapMarginLeftPx: 0,
      zichtbareHoekBreedtePx: maxKaartBreedte,
      totaleRijBreedtePx: maxKaartBreedte,
    };
  }

  const minZichtbareHoek = 18;
  // Zorg dat cardWidthPx + (aantal - 1) * minZichtbareHoek <= veiligeContainer
  const maxToegestaneKaartBreedte = Math.max(
    minZichtbareHoek,
    veiligeContainer - (aantal - 1) * minZichtbareHoek
  );
  const cardWidthPx = Math.min(maxKaartBreedte, maxToegestaneKaartBreedte);
  const cardHeightPx = Math.round(cardWidthPx * BRIDGE_KAART_HOOGTE_BREEDTE_RATIO);

  const ruweStap = Math.floor((veiligeContainer - cardWidthPx) / (aantal - 1));
  const stapBreedte = clampGetal(ruweStap, minZichtbareHoek, cardWidthPx + 4);
  const overlapMarginLeftPx = stapBreedte - cardWidthPx;
  const zichtbareHoekBreedtePx = Math.min(cardWidthPx, stapBreedte);
  const totaleRijBreedtePx = cardWidthPx + (aantal - 1) * stapBreedte;

  return {
    cardWidthPx,
    cardHeightPx,
    overlapMarginLeftPx,
    zichtbareHoekBreedtePx,
    totaleRijBreedtePx,
  };
}

/**
 * Berekent dynamisch de kaartbreedte en horizontale overlap binnen kleurgroepen
 * voor een per kleur (♠, ♥, ♦, ♣) gegroepeerde hand op 1 rij (bijv. Zuid op Tablet/Mobiel),
 * zodat alle 13 kaarten inclusief de (G - 1) tussenruimtes tussen verschillende kleuren
 * gegarandeerd 100% binnen containerBreedtePx passen zonder dat de eerste of laatste kaart buiten beeld valt.
 */
export function berekenGegroepeerdeHandWaaier(
  containerBreedtePx: number,
  aantalKaarten: number,
  aantalKleurGroepen = 4,
  basisKaartBreedtePx = 48,
  interSuitGapPx = 6
): EnkeleRijKaartWaaierGeometrie {
  const aantal = clampGetal(Math.round(aantalKaarten), 1, 13);
  const groepen = clampGetal(
    Math.round(aantalKleurGroepen),
    1,
    Math.min(4, aantal)
  );
  const gapTotaal = (groepen - 1) * Math.max(0, interSuitGapPx);
  const veiligeContainer = Math.max(200, Math.floor(containerBreedtePx));
  const nettoBreedte = Math.max(160, veiligeContainer - gapTotaal);

  const aantalOverlappend = aantal - groepen;
  if (aantalOverlappend <= 0) {
    const cardWidthPx = Math.max(
      32,
      Math.min(basisKaartBreedtePx, Math.floor(nettoBreedte / groepen))
    );
    const cardHeightPx = Math.round(cardWidthPx * BRIDGE_KAART_HOOGTE_BREEDTE_RATIO);
    return {
      cardWidthPx,
      cardHeightPx,
      overlapMarginLeftPx: 0,
      zichtbareHoekBreedtePx: cardWidthPx,
      totaleRijBreedtePx: groepen * cardWidthPx + gapTotaal,
    };
  }

  const minZichtbareHoek = veiligeContainer < 430 ? 13 : 16;
  // Zorg dat groepen * cardWidthPx + aantalOverlappend * minZichtbareHoek <= nettoBreedte
  const maxKaartVoorContainer = Math.floor(
    (nettoBreedte - aantalOverlappend * minZichtbareHoek) / groepen
  );
  const cardWidthPx = clampGetal(
    Math.min(basisKaartBreedtePx, maxKaartVoorContainer),
    32,
    basisKaartBreedtePx
  );
  const cardHeightPx = Math.round(cardWidthPx * BRIDGE_KAART_HOOGTE_BREEDTE_RATIO);

  const resterendVoorOverlap = Math.max(
    aantalOverlappend * 10,
    nettoBreedte - groepen * cardWidthPx
  );
  const ruweStap = Math.floor(resterendVoorOverlap / aantalOverlappend);
  const stapBreedte = clampGetal(ruweStap, 10, cardWidthPx);
  const overlapMarginLeftPx = stapBreedte - cardWidthPx;
  const zichtbareHoekBreedtePx = stapBreedte;
  const totaleRijBreedtePx =
    groepen * cardWidthPx + aantalOverlappend * stapBreedte + gapTotaal;

  return {
    cardWidthPx,
    cardHeightPx,
    overlapMarginLeftPx,
    zichtbareHoekBreedtePx,
    totaleRijBreedtePx,
  };
}

/**
 * Berekent dynamisch de horizontale marginLeft (overlap in px) voor één kleurrij in Dummy
 * zodat alle kaarten in die kleur (ook bij lange 6–8 kaarts kleuren) gegarandeerd 100% binnen
 * maxRijBreedtePx passen zonder rechts te worden afgesneden.
 */
export function berekenDummyRijOverlap(
  maxRijBreedtePx: number,
  aantalKaartenInKleur: number,
  kaartBreedtePx: number
): number {
  const aantal = Math.max(0, Math.round(aantalKaartenInKleur));
  if (aantal <= 1) {
    return 0;
  }
  const veiligeMaxBreedte = Math.max(kaartBreedtePx, Math.floor(maxRijBreedtePx));
  const beschikbareStapRuimte = veiligeMaxBreedte - kaartBreedtePx;
  const maxStapBreedte = Math.floor(beschikbareStapRuimte / (aantal - 1));
  const minLeesbareStap = Math.min(
    maxStapBreedte,
    Math.max(18, Math.round(kaartBreedtePx * 0.36))
  );
  const voorkeursStap = Math.min(kaartBreedtePx + 3, maxStapBreedte);
  const stapBreedte = clampGetal(voorkeursStap, minLeesbareStap, kaartBreedtePx + 3);
  return stapBreedte - kaartBreedtePx;
}

export interface IntraSuitKaartOverlapOpties {
  kaartWeergaveModus: KaartWeergaveModus;
  cardWidthPx: number;
  waaierOverlapPx: number;
  standaardDesktopOverlapPx: number;
  isMobielOfTablet: boolean;
}

/**
 * Berekent de horizontale intra-suit overlap (in px) voor gespreide of overlappende kaartweergave.
 * In gespreide modus blijft de vertrouwde speeltafel-overlap exact behouden.
 * In overlappende modus schuiven kaarten binnen dezelfde kleur compacter over elkaar heen,
 * terwijl de linkerrand (rang + kleursymbool) gegarandeerd ruim zichtbaar en selecteerbaar blijft.
 */
export function berekenIntraSuitKaartOverlapPx({
  kaartWeergaveModus,
  cardWidthPx,
  waaierOverlapPx,
  standaardDesktopOverlapPx,
  isMobielOfTablet,
}: IntraSuitKaartOverlapOpties): number {
  const veiligeKaartBreedte = Math.max(32, Math.round(cardWidthPx));
  const gespreideOverlap = !isMobielOfTablet
    ? Math.min(standaardDesktopOverlapPx, waaierOverlapPx)
    : Math.min(-6, waaierOverlapPx);

  if (kaartWeergaveModus !== 'overlappend') {
    return gespreideOverlap;
  }

  // Behoud een ruime, onafgebroken linker indexstrook (rang + kleursymbool, SVG x=16..60 = ~27% van kaartbreedte).
  const zichtbareStrookPx = !isMobielOfTablet
    ? Math.max(32, Math.round(veiligeKaartBreedte * 0.38))
    : Math.max(22, Math.round(veiligeKaartBreedte * 0.42));
  const doelOverlap = -(veiligeKaartBreedte - Math.min(veiligeKaartBreedte - 8, zichtbareStrookPx));
  return Math.min(doelOverlap, gespreideOverlap);
}

/**
 * Berekent schaalbare, proportionele desktop-afmetingen voor de Speeltafel zonder transform:scale()-clipping.
 * Op ruime desktop-viewports (bijv. 1440x900 of 1920x1040 zonder OW-dummy) blijven de kaarten
 * op het vertrouwde ruime formaat (90x128px spelen, 80x114px bieden). Bij lagere werkhoogte
 * (bijv. 1920x1080 bij 125%/150% schaling, geresized venster of OW-dummy met 4 gestapelde kleurrijen)
 * schalen kaarten, windroos, paddings en overlaps deterministisch mee zodat de volledige tafel
 * binnen de viewport en het groene laken blijft (Zero Layout Shift).
 */
export function berekenDesktopSpeeltafelMaten(
  viewportBreedtePx: number,
  viewportHoogtePx: number,
  options?: DesktopSpeeltafelOpties
): DesktopSpeeltafelMaten {
  const breedte = Math.max(640, Math.round(viewportBreedtePx));
  const hoogte = Math.max(480, Math.round(viewportHoogtePx));
  const hasOpenOwDummy = Boolean(options?.hasOpenOwDummy);
  const renderedInsideGameTable = options?.renderedInsideGameTable ?? true;
  const extraOnderRuimtePx = Math.max(0, Math.round(options?.extraOnderRuimtePx ?? 0));

  // Binnen <main xl:max-w-[1500px] 2xl:max-w-[1780px] min-[2100px]:max-w-[1960px]>, laken padding/border, binnen-container (begrensd op ultrawide)
  const maxMainBreedtePx =
    breedte >= 2100 ? 1960 : breedte >= 1536 ? 1780 : 1500;
  const maxInnerBreedtePx =
    breedte >= 2100 ? 1880 : breedte >= 1536 ? 1700 : 1400;
  const lakenBinnenBreedtePx = Math.max(
    320,
    Math.min(maxInnerBreedtePx, Math.min(maxMainBreedtePx, breedte) - 96)
  );
  const beschikbareHandBreedtePx = Math.max(300, lakenBinnenBreedtePx - 16);

  // Vaste chrome boven/onder het laken (footer verborgen op #spelen/tafel, topbar xl:h-8 = 32px)
  const normaalBuitenLakenPx = renderedInsideGameTable ? 80 : 52;
  const normaalLakenVastPx = hasOpenOwDummy ? 276 : 220;
  const aantalKaartRijen = hasOpenOwDummy ? 6 : 4;
  const ruimeTotaleHoogteMetVolleKaarten =
    normaalBuitenLakenPx + normaalLakenVastPx + extraOnderRuimtePx + aantalKaartRijen * 128;

  const isCompactDesktop =
    hoogte < ruimeTotaleHoogteMetVolleKaarten || breedte < 1280;

  const buitenLakenHoogtePx = renderedInsideGameTable ? 80 : isCompactDesktop ? 48 : 52;
  const lakenVastHoogtePx = isCompactDesktop
    ? hasOpenOwDummy
      ? 228
      : 210
    : normaalLakenVastPx;

  // Op ruime Full-HD (1920x1080) en WQHD/2K (2560x1440) desktops schaalt de kaartmaat royaal mee
  const isRuimeHighResDesktop =
    breedte >= 1600 && hoogte > 910 && extraOnderRuimtePx === 0;
  const maxKaartHoogteCeiling = isRuimeHighResDesktop
    ? clampGetal(Math.round(142 + ((hoogte - 910) / 260) * 62), 142, 212)
    : 128;
  const maxKaartBreedteCeiling =
    maxKaartHoogteCeiling <= 128
      ? Math.round(128 / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO)
      : clampGetal(
          Math.round(maxKaartHoogteCeiling / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO),
          Math.round(128 / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO),
          138
        );

  const minKaartHoogte = hasOpenOwDummy ? 64 : 78;
  const minKaartBreedte = hasOpenOwDummy ? 41 : 50;
  const beschikbareKaartHoogteTotaal = Math.max(
    aantalKaartRijen * minKaartHoogte,
    hoogte - buitenLakenHoogtePx - lakenVastHoogtePx - extraOnderRuimtePx
  );
  const maxKaartHoogteOpHoogte = clampGetal(
    Math.floor(beschikbareKaartHoogteTotaal / aantalKaartRijen),
    minKaartHoogte,
    maxKaartHoogteCeiling
  );

  const suitGapPx =
    breedte >= 2048
      ? 16
      : breedte >= 1536
        ? 14
        : isCompactDesktop && breedte < 1360
          ? 10
          : 12;
  const voorkeursKaartBreedte =
    maxKaartHoogteOpHoogte >= maxKaartHoogteCeiling
      ? maxKaartBreedteCeiling
      : clampGetal(
          Math.round(maxKaartHoogteOpHoogte / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO),
          minKaartBreedte,
          maxKaartBreedteCeiling
        );

  const waaier13 = berekenGegroepeerdeHandWaaier(
    beschikbareHandBreedtePx,
    13,
    4,
    voorkeursKaartBreedte,
    suitGapPx
  );

  const ruweCardWidthPx = clampGetal(waaier13.cardWidthPx, minKaartBreedte, maxKaartBreedteCeiling);
  const cardHeightPx =
    ruweCardWidthPx === maxKaartBreedteCeiling && maxKaartHoogteOpHoogte >= maxKaartHoogteCeiling
      ? maxKaartHoogteCeiling
      : clampGetal(
          Math.min(
            maxKaartHoogteOpHoogte,
            Math.round(ruweCardWidthPx * BRIDGE_KAART_HOOGTE_BREEDTE_RATIO)
          ),
          minKaartHoogte,
          maxKaartHoogteCeiling
        );
  const cardWidthPx = clampGetal(
    Math.round(cardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO),
    minKaartBreedte,
    Math.min(ruweCardWidthPx, maxKaartBreedteCeiling)
  );

  const overlapFactor = beschikbareHandBreedtePx >= 1500 ? 0.17 : 0.266;
  const basisOverlap =
    cardWidthPx >= 86
      ? -Math.max(18, Math.round(cardWidthPx * overlapFactor))
      : -Math.max(14, Math.round(cardWidthPx * 0.27));
  const intraSuitOverlapPx = Math.min(basisOverlap, waaier13.overlapMarginLeftPx);

  const windroosGapX = isCompactDesktop ? 12 : cardWidthPx >= 100 ? 24 : 16;
  const windroosGapY = isCompactDesktop ? 8 : cardWidthPx >= 100 ? 16 : 12;
  const windroosBreedtePx = cardWidthPx * 3 + windroosGapX;
  const windroosHoogtePx = cardHeightPx * 2 + windroosGapY;

  const owDummyMaxRijBreedtePx = clampGetal(
    Math.floor((lakenBinnenBreedtePx - windroosBreedtePx - 32) / 2),
    180,
    460
  );

  const zijdeKaartDims = {
    widthPx: cardWidthPx,
    heightPx: cardHeightPx,
  };

  // Proportionele kaartachterkanten voor gesloten zij-/Noordhanden (1440×900 baseline blijft exact 39×60)
  const geslotenKaartDims =
    cardHeightPx >= 134
      ? (() => {
          const h = clampGetal(Math.round(cardHeightPx * 0.56), 77, 118);
          return {
            widthPx: Math.round(h / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO),
            heightPx: h,
          };
        })()
      : { widthPx: 39, heightPx: 60 };

  const handContainerExtraHoogtePx = isCompactDesktop ? 8 : 12;
  const lakenMinHoogtePx = isCompactDesktop
    ? clampGetal(hoogte - buitenLakenHoogtePx - extraOnderRuimtePx - 12, 320, 520)
    : 540;

  // Biedfase desktop kaartmaat: 73×114 op 1440×900, opgeschaald op 1536×864 (125%) en 1920×1080/2560×1440
  let biddingCardWidthPx: number;
  let biddingCardHeightPx: number;
  let biddingCompactCardWidthPx: number;
  let biddingCompactCardHeightPx: number;
  if (hoogte < 840) {
    const biedSchaal = clampGetal((hoogte - 120) / 720, 0.72, 0.96);
    biddingCardHeightPx = clampGetal(Math.round(114 * biedSchaal), 82, 111);
    biddingCardWidthPx = Math.round(biddingCardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO);
    biddingCompactCardHeightPx = clampGetal(Math.round(97 * biedSchaal), 72, 94);
    biddingCompactCardWidthPx = Math.round(
      biddingCompactCardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO
    );
  } else if (breedte >= 1500 && hoogte >= 840 && hoogte < 900) {
    // 1920×1080 bij 125% scaling (1536×864): benut de horizontale en verticale ruimte onder het biedpaneel beter
    biddingCardHeightPx = clampGetal(Math.round(156 + ((hoogte - 840) / 60) * 20), 156, 176);
    biddingCardWidthPx = Math.round(biddingCardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO);
    biddingCompactCardHeightPx = clampGetal(Math.round(biddingCardHeightPx * 0.85), 130, 150);
    biddingCompactCardWidthPx = Math.round(
      biddingCompactCardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO
    );
  } else if (breedte >= 1600 && hoogte >= 900) {
    const breedteFactor = clampGetal((breedte - 1600) / 640, 0, 1);
    const hoogteFactor = clampGetal((hoogte - 900) / 420, 0, 1);
    biddingCardHeightPx = clampGetal(
      Math.round(180 + breedteFactor * 44 + hoogteFactor * 48),
      180,
      272
    );
    biddingCardWidthPx = Math.round(biddingCardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO);
    biddingCompactCardHeightPx = clampGetal(
      Math.round(biddingCardHeightPx * 0.85),
      148,
      230
    );
    biddingCompactCardWidthPx = Math.round(
      biddingCompactCardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO
    );
  } else {
    biddingCardHeightPx = 114;
    biddingCardWidthPx = Math.round(biddingCardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO);
    biddingCompactCardHeightPx = 97;
    biddingCompactCardWidthPx = Math.round(
      biddingCompactCardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO
    );
  }

  const geschatteTotaleHoogtePx =
    buitenLakenHoogtePx + lakenVastHoogtePx + extraOnderRuimtePx + aantalKaartRijen * cardHeightPx;

  return {
    isCompactDesktop,
    cardWidthPx,
    cardHeightPx,
    biddingCardWidthPx,
    biddingCardHeightPx,
    biddingCompactCardWidthPx,
    biddingCompactCardHeightPx,
    suitGapPx,
    intraSuitOverlapPx,
    windroosGapX,
    windroosGapY,
    windroosBreedtePx,
    windroosHoogtePx,
    handContainerExtraHoogtePx,
    beschikbareHandBreedtePx,
    owDummyMaxRijBreedtePx,
    zijdeKaartDims,
    geslotenKaartDims,
    lakenMinHoogtePx,
    geschatteTotaleHoogtePx,
  };
}

export const STANDAARD_BIEDBOX_MIN_BREEDTE_PX = 1280;
export const STANDAARD_BIEDBOX_MIN_HOOGTE_PX = 680;

/**
 * Bepaalt of de compacte biedbox standaard actief moet zijn.
 * Standaard is de biedbox uitgeklapt zodra deze op het scherm past (>= 1280×680, dus ook op 1920×1080 met 125% scaling);
 * alleen op kleinere schermen of lage vensters (< 1280 breed of < 680 hoog) schakelt hij automatisch naar compact.
 */
export function gebruikCompactBiedboxStandaard(width: number, height: number): boolean {
  return width < STANDAARD_BIEDBOX_MIN_BREEDTE_PX || height < STANDAARD_BIEDBOX_MIN_HOOGTE_PX;
}

export function isSmartphoneViewport(width: number, height: number): boolean {
  const veiligeBreedte = Math.max(320, Math.round(width));
  const veiligeHoogte = Math.max(240, Math.round(height));
  return veiligeBreedte < 640 || (veiligeHoogte <= 540 && veiligeBreedte > veiligeHoogte);
}

export interface SmartphoneSpeeltafelMatenParams {
  width: number;
  height: number;
  heeftOpenZijHand: boolean;
  beideZijHandenOpen?: boolean;
  zonderWindroosMidden?: boolean;
  extraOnderRuimtePx?: number;
  suitGapPx?: number;
}

export interface SmartphoneSpeeltafelMaten {
  isSmartphone: boolean;
  isCompactLandscape: boolean;
  isSmartphonePortrait: boolean;
  verbergFooterOpSpeeltafel: boolean;
  topbarHoogtePx: number;
  cardWidthPx: number;
  cardHeightPx: number;
  owDummyCardWidthPx: number;
  owDummyCardHeightPx: number;
  owDummyMaxRijBreedtePx: number;
  windroosGapX: number;
  windroosGapY: number;
  windroosBreedtePx: number;
  windroosHoogtePx: number;
  middenGridGapPx: number;
  sideSeatBottomPadPx: number;
  geschatteTotaleHoogtePx: number;
  geschatteMiddenBreedtePx: number;
}

/**
 * Algemene smartphone-regel voor het gedeelde speeltafelpad (portrait én landscape).
 * Houdt rekening met zowel viewport-breedte als -hoogte (incl. dvh / Firefox-adresbalk)
 * zodat Noord, centrale slag, open zijhand/dummy en Zuid zonder overlap of randafsnijding passen.
 */
export function berekenSmartphoneSpeeltafelMaten(
  params: SmartphoneSpeeltafelMatenParams
): SmartphoneSpeeltafelMaten {
  const veiligeBreedte = Math.max(320, Math.round(params.width));
  const veiligeHoogte = Math.max(240, Math.round(params.height));
  const isCompactLandscape = veiligeHoogte <= 540 && veiligeBreedte > veiligeHoogte;
  const isSmartphonePortrait = veiligeBreedte < 640 && !isCompactLandscape;
  const isSmartphone = isSmartphonePortrait || isCompactLandscape;
  const verbergFooterOpSpeeltafel = isSmartphone;
  const extraOnderRuimtePx = Math.max(0, Math.round(params.extraOnderRuimtePx ?? 0));
  const beideZijHandenOpen = Boolean(params.beideZijHandenOpen);
  const zonderWindroosMidden = Boolean(params.zonderWindroosMidden);
  const suitGapPx =
    params.suitGapPx ?? (isCompactLandscape ? 8 : isSmartphonePortrait ? 4 : 10);

  const beschikbareHandBreedtePx = Math.max(
    220,
    veiligeBreedte - (veiligeBreedte < 640 ? 18 : 48)
  );

  if (isCompactLandscape) {
    const topbarHoogtePx = 34;
    const windroosGapX = 6;
    const windroosGapY = 4;
    const middenGridGapPx = 4;
    const sideSeatBottomPadPx = 0;

    // Exact verticaal budget in compact landscape (footer verborgen, topbar 34px, laken + HUD + N/Z labels = 108px)
    const vasteLandscapeChromePx = 108 + extraOnderRuimtePx;
    const maxLandscapeKaartHoogte = clampGetal(
      Math.floor((veiligeHoogte - vasteLandscapeChromePx - windroosGapY) / 4),
      28,
      58
    );
    const maxLandscapeBreedte = params.heeftOpenZijHand && !zonderWindroosMidden ? 36 : 40;
    const basisLandscapeBreedte = clampGetal(
      Math.floor(maxLandscapeKaartHoogte / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO),
      20,
      maxLandscapeBreedte
    );
    const landscapeWaaier = berekenGegroepeerdeHandWaaier(
      beschikbareHandBreedtePx,
      13,
      4,
      basisLandscapeBreedte,
      suitGapPx
    );
    const cardHeightPx = Math.min(landscapeWaaier.cardHeightPx, maxLandscapeKaartHoogte);
    const cardWidthPx = Math.min(
      landscapeWaaier.cardWidthPx,
      Math.max(18, Math.round(cardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO))
    );
    const windroosBreedtePx = cardWidthPx * 3 + windroosGapX;
    const windroosHoogtePx = cardHeightPx * 2 + windroosGapY;

    // Open zijhand/dummy in compact landscape: 4 rijen passen strikt binnen de overgebleven middenruimte
    const beschikbareMiddenHoogte =
      veiligeHoogte - (topbarHoogtePx + 14 + 20 + 4 + extraOnderRuimtePx) - 2 * (cardHeightPx + 18);
    const owDummyCardHeightPx = clampGetal(
      Math.floor((beschikbareMiddenHoogte - 26) / 4),
      16,
      Math.min(32, cardHeightPx)
    );
    const owDummyCardWidthPx = Math.max(
      11,
      Math.round(owDummyCardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO)
    );

    const binnenLakenBreedte = veiligeBreedte - 20;
    const beschikbareZijKolom = zonderWindroosMidden
      ? Math.floor((binnenLakenBreedte - middenGridGapPx) / 2)
      : Math.floor((binnenLakenBreedte - windroosBreedtePx - middenGridGapPx * 2) / 2);
    const owDummyMaxRijBreedtePx = clampGetal(beschikbareZijKolom - 8, 88, 280);

    const middenHoogtePx = params.heeftOpenZijHand
      ? Math.max(windroosHoogtePx, owDummyCardHeightPx * 4 + 26)
      : windroosHoogtePx;
    const geschatteTotaleHoogtePx =
      topbarHoogtePx + 14 + 20 + 4 + extraOnderRuimtePx + 2 * (cardHeightPx + 18) + middenHoogtePx;
    const geschatteMiddenBreedtePx =
      windroosBreedtePx + middenGridGapPx * 2 + 2 * (owDummyMaxRijBreedtePx + 8);

    return {
      isSmartphone,
      isCompactLandscape,
      isSmartphonePortrait,
      verbergFooterOpSpeeltafel,
      topbarHoogtePx,
      cardWidthPx,
      cardHeightPx,
      owDummyCardWidthPx,
      owDummyCardHeightPx,
      owDummyMaxRijBreedtePx,
      windroosGapX,
      windroosGapY,
      windroosBreedtePx,
      windroosHoogtePx,
      middenGridGapPx,
      sideSeatBottomPadPx,
      geschatteTotaleHoogtePx,
      geschatteMiddenBreedtePx,
    };
  }

  // Portrait (smartphone < 640px) én tablet/smal venster (< 1280px)
  const topbarHoogtePx = 42;
  const windroosGapX = isSmartphonePortrait ? 6 : 10;
  const windroosGapY = isSmartphonePortrait ? 6 : 8;
  const middenGridGapPx = isSmartphonePortrait ? 6 : 8;
  const sideSeatBottomPadPx = isSmartphonePortrait && params.heeftOpenZijHand ? 0 : 32;

  const basisBreedte = berekenIdealeKaartBreedte(veiligeBreedte, false, veiligeHoogte);
  const aantalRijen = params.heeftOpenZijHand ? 6 : 4;
  // Op smartphone portrait is de footer op de speeltafel verborgen en vervalt pb-8 bij open zijhand
  const vasteChromePx = isSmartphonePortrait
    ? (params.heeftOpenZijHand ? 190 : 166) + extraOnderRuimtePx
    : (params.heeftOpenZijHand ? 296 : 280) + extraOnderRuimtePx;
  const maxHoogtePerKaart = clampGetal(
    Math.floor((veiligeHoogte - vasteChromePx) / aantalRijen),
    isSmartphonePortrait ? 36 : 48,
    92
  );
  const maxBreedteOpHoogte = Math.max(
    24,
    Math.floor(maxHoogtePerKaart / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO)
  );

  const binnenLakenBreedte = veiligeBreedte - (isSmartphonePortrait ? 24 : 40);
  const geslotenZijKolomBreedte = 54;
  const maxBreedteOpZijDummy = (() => {
    if (!isSmartphonePortrait || !params.heeftOpenZijHand) {
      return basisBreedte;
    }
    if (beideZijHandenOpen) {
      if (zonderWindroosMidden) {
        // Resultaatweergave zonder middenslag: 2 open zijhanden verdelen de volledige lakenbreedte
        return clampGetal(
          Math.floor((binnenLakenBreedte - middenGridGapPx - 72) / 2),
          40,
          56
        );
      }
      // Beide zijhanden open: 2 × (cardW + 36) + (3 × cardW + windroosGapX) + 2 × gap <= binnenLakenBreedte
      return clampGetal(
        Math.floor((binnenLakenBreedte - middenGridGapPx * 2 - windroosGapX - 72) / 5),
        32,
        52
      );
    }
    // Eén open zijhand (bijv. OOST DUMMY): garandeer ademruimte voor windroos én ~41% dummy-kolom zonder randbotsing
    const gewensteDummyKolom = Math.max(136, Math.round(binnenLakenBreedte * 0.41));
    return clampGetal(
      Math.floor(
        (binnenLakenBreedte -
          middenGridGapPx * 2 -
          geslotenZijKolomBreedte -
          windroosGapX -
          gewensteDummyKolom) /
          3
      ),
      34,
      54
    );
  })();

  const begrensdeBasisBreedte = Math.min(basisBreedte, maxBreedteOpHoogte, maxBreedteOpZijDummy);
  const basisWaaier = berekenGegroepeerdeHandWaaier(
    beschikbareHandBreedtePx,
    13,
    4,
    begrensdeBasisBreedte,
    suitGapPx
  );
  const cardHeightPx = Math.min(basisWaaier.cardHeightPx, maxHoogtePerKaart);
  const cardWidthPx = Math.min(
    basisWaaier.cardWidthPx,
    Math.max(24, Math.round(cardHeightPx / BRIDGE_KAART_HOOGTE_BREEDTE_RATIO))
  );
  const windroosBreedtePx = cardWidthPx * 3 + windroosGapX;
  const windroosHoogtePx = cardHeightPx * 2 + windroosGapY;

  // Bereken dummy-rijbreedte direct uit de feitelijke kolombreedte (nul kans op rechterrand-overflow)
  const owDummyMaxRijBreedtePx = isSmartphonePortrait
    ? (() => {
        const beschikbareDummyKolom = beideZijHandenOpen
          ? zonderWindroosMidden
            ? Math.floor((binnenLakenBreedte - middenGridGapPx) / 2)
            : Math.floor((binnenLakenBreedte - middenGridGapPx * 2 - windroosBreedtePx) / 2)
          : binnenLakenBreedte -
            middenGridGapPx * 2 -
            geslotenZijKolomBreedte -
            windroosBreedtePx;
        return clampGetal(
          beschikbareDummyKolom - (zonderWindroosMidden ? 8 : 12),
          zonderWindroosMidden ? 120 : 72,
          zonderWindroosMidden ? 220 : 160
        );
      })()
    : zonderWindroosMidden
      ? Math.min(340, Math.max(180, Math.floor((binnenLakenBreedte - middenGridGapPx - 16) / 2)))
      : veiligeBreedte >= 950
        ? Math.min(
            280,
            Math.max(180, Math.floor((veiligeBreedte - windroosBreedtePx - 72) / 2))
          )
        : Math.min(
            240,
            Math.max(140, Math.floor((veiligeBreedte - windroosBreedtePx - 56) / 2))
          );

  const geschatteTotaleHoogtePx = aantalRijen * cardHeightPx + vasteChromePx;
  const geschatteMiddenBreedtePx =
    zonderWindroosMidden && beideZijHandenOpen
      ? middenGridGapPx + 2 * (owDummyMaxRijBreedtePx + 8)
      : !isSmartphonePortrait
        ? windroosBreedtePx + middenGridGapPx * 2 + 2 * (owDummyMaxRijBreedtePx + 8)
        : beideZijHandenOpen
          ? windroosBreedtePx + middenGridGapPx * 2 + 2 * (owDummyMaxRijBreedtePx + 8)
          : geslotenZijKolomBreedte +
            middenGridGapPx * 2 +
            windroosBreedtePx +
            (owDummyMaxRijBreedtePx + 8);

  return {
    isSmartphone,
    isCompactLandscape,
    isSmartphonePortrait,
    verbergFooterOpSpeeltafel,
    topbarHoogtePx,
    cardWidthPx,
    cardHeightPx,
    owDummyCardWidthPx: cardWidthPx,
    owDummyCardHeightPx: cardHeightPx,
    owDummyMaxRijBreedtePx,
    windroosGapX,
    windroosGapY,
    windroosBreedtePx,
    windroosHoogtePx,
    middenGridGapPx,
    sideSeatBottomPadPx,
    geschatteTotaleHoogtePx,
    geschatteMiddenBreedtePx,
  };
}

/**
 * Berekent deterministisch de responsieve schaling en geometrie van de Speeltafel
 * voor elke viewport (smartphone portrait/landscape, tablet landscape/portrait, desktop).
 * Puur en synchroon (Grondregel B10).
 */
export function berekenResponsiveSpeeltafelLayout(
  width: number,
  height: number,
  fase: SpeeltafelLayoutFase = 'playing'
): ResponsiveSpeeltafelLayout {
  const veiligeBreedte = Math.max(320, Math.round(width));
  const veiligeHoogte = Math.max(240, Math.round(height));
  const profiel = bepaalViewportProfiel(veiligeBreedte, veiligeHoogte);
  const isCompactLandscape = veiligeHoogte <= 540 && veiligeBreedte > veiligeHoogte;
  const isMobielOfTablet = veiligeBreedte < 1280 || isCompactLandscape;
  const singleRowCardFan = isMobielOfTablet;

  const rawScale =
    profiel === 'desktop'
      ? 1
      : Math.min(veiligeBreedte / 1280, veiligeHoogte / 820);
  const uiScale =
    profiel === 'desktop'
      ? 1
      : Number(clampGetal(rawScale, 0.58, 1.0).toFixed(3));

  const biddingLayout: 'side-by-side' | 'stacked' = isCompactLandscape
    ? 'side-by-side'
    : 'stacked';
  const autoCompactBiddingBox =
    isMobielOfTablet || gebruikCompactBiedboxStandaard(veiligeBreedte, veiligeHoogte);

  const headerHeightPx = isCompactLandscape
    ? 34
    : isMobielOfTablet
      ? 42
      : clampGetal(Math.round(veiligeHoogte * 0.065), 40, 56);

  const beschikbareHoogte = veiligeHoogte - headerHeightPx;
  const padX = isCompactLandscape ? 8 : isMobielOfTablet ? 10 : 16;
  const padY = isCompactLandscape ? 4 : isMobielOfTablet ? 6 : 12;

  const basisKaartBreedte =
    profiel === 'desktop'
      ? 64
      : berekenIdealeKaartBreedte(veiligeBreedte, isCompactLandscape, veiligeHoogte);
  const waaier13 = berekenEnkeleRijKaartWaaier(
    veiligeBreedte - padX * 2,
    13,
    basisKaartBreedte
  );
  const cardWidthPx = isMobielOfTablet ? waaier13.cardWidthPx : basisKaartBreedte;
  const cardHeightPx = isMobielOfTablet
    ? waaier13.cardHeightPx
    : profiel === 'desktop'
      ? 92
      : clampGetal(Math.round(62 * uiScale), 40, 80);
  const cardOverlapPx = isMobielOfTablet ? waaier13.overlapMarginLeftPx : 4;

  const headerBox = maakBox(0, 0, veiligeBreedte, headerHeightPx);

  if (fase === 'bidding') {
    // Zwevende Biedbox midden op het laken tussen Noord (boven) en Zuid (onder)
    const binnenBreedte = veiligeBreedte - padX * 2;
    const inhoudTop = headerHeightPx + padY;
    const inhoudHoogte = beschikbareHoogte - padY * 2;
    const gapY = isCompactLandscape ? 4 : 6;

    const noordHoogte = Math.floor(inhoudHoogte * 0.16);
    const zuidHoogte = Math.floor(inhoudHoogte * 0.24);
    const middenHoogte = inhoudHoogte - noordHoogte - zuidHoogte - gapY * 2;

    const noordHand = maakBox(padX, inhoudTop, binnenBreedte, noordHoogte);

    // Op het groene laken tussen Noord en Zuid: links/boven kompas/slag-anker, midden/rechts de zwevende Biedbox
    const kompasBreedte = Math.max(80, Math.floor(binnenBreedte * 0.22));
    const biedboxBreedte = binnenBreedte - kompasBreedte - 8;
    const middenTop = noordHand.bottom + gapY;

    const centraleSlag = maakBox(padX, middenTop, kompasBreedte, middenHoogte);
    const biddingBox = maakBox(
      padX + kompasBreedte + 8,
      middenTop,
      biedboxBreedte,
      middenHoogte
    );
    const zuidHand = maakBox(
      padX,
      middenTop + middenHoogte + gapY,
      binnenBreedte,
      zuidHoogte
    );

    return {
      width: veiligeBreedte,
      height: veiligeHoogte,
      clientHeight: veiligeHoogte,
      scrollHeight: Math.min(veiligeHoogte, zuidHand.bottom + padY),
      profiel,
      isCompactLandscape,
      isMobielOfTablet,
      singleRowCardFan,
      uiScale,
      biddingLayout,
      autoCompactBiddingBox,
      headerHeightPx,
      cardDimensions: {
        widthPx: cardWidthPx,
        heightPx: cardHeightPx,
        overlapPx: cardOverlapPx,
      },
      trickBoxSizePx: middenHoogte,
      boxes: {
        header: headerBox,
        noordHand,
        centraleSlag,
        zuidHand,
        biddingBox,
      },
    };
  }

  // Afspeelfase ('playing') of Eindscore ('scored'): Noord bovenaan, Middengebied, Zuid onderaan
  const binnenBreedte = veiligeBreedte - padX * 2;
  const inhoudTop = headerHeightPx + padY;
  const inhoudHoogte = beschikbareHoogte - padY * 2;
  const gapY = isCompactLandscape ? 4 : 6;

  const noordHoogte = Math.floor(inhoudHoogte * 0.22);
  const zuidHoogte = Math.floor(inhoudHoogte * 0.24);
  const slagHoogte = inhoudHoogte - noordHoogte - zuidHoogte - gapY * 2;
  const slagBreedte = Math.min(binnenBreedte, Math.max(160, Math.round(slagHoogte * 1.25)));
  const slagLeft = padX + Math.floor((binnenBreedte - slagBreedte) / 2);

  const noordHand = maakBox(padX, inhoudTop, binnenBreedte, noordHoogte);
  const centraleSlag = maakBox(
    slagLeft,
    noordHand.bottom + gapY,
    slagBreedte,
    slagHoogte
  );
  const zuidHand = maakBox(
    padX,
    centraleSlag.bottom + gapY,
    binnenBreedte,
    zuidHoogte
  );

  return {
    width: veiligeBreedte,
    height: veiligeHoogte,
    clientHeight: veiligeHoogte,
    scrollHeight: Math.min(veiligeHoogte, zuidHand.bottom + padY),
    profiel,
    isCompactLandscape,
    isMobielOfTablet,
    singleRowCardFan,
    uiScale,
    biddingLayout,
    autoCompactBiddingBox,
    headerHeightPx,
    cardDimensions: {
      widthPx: cardWidthPx,
      heightPx: cardHeightPx,
      overlapPx: cardOverlapPx,
    },
    trickBoxSizePx: slagHoogte,
    boxes: {
      header: headerBox,
      noordHand,
      centraleSlag,
      zuidHand,
      ...(fase === 'scored' ? { eindscoreOverlay: centraleSlag } : {}),
    },
  };
}

function overlappenBoxes(a: LayoutBoundingBox, b: LayoutBoundingBox): boolean {
  const horizontaalOverlap = a.left < b.right && a.right > b.left;
  const verticaalOverlap = a.top < b.bottom && a.bottom > b.top;
  return horizontaalOverlap && verticaalOverlap;
}

function valtBinnenViewport(
  box: LayoutBoundingBox,
  width: number,
  height: number
): boolean {
  return (
    box.left >= 0 &&
    box.top >= 0 &&
    box.right <= width &&
    box.bottom <= height &&
    box.width > 0 &&
    box.height > 0
  );
}

/**
 * Controleert dat er geen verticale scroll ontstaat en dat Zuid, Noord, Centrale Slag
 * en de Biedbox volledig binnen de viewport vallen zonder elkaar te overlappen.
 */
export function valideerViewportGeometrie(
  layout: ResponsiveSpeeltafelLayout
): ViewportGeometrieValidatie {
  const fouten: string[] = [];
  const geenVerticaleScroll = layout.scrollHeight <= layout.clientHeight;
  if (!geenVerticaleScroll) {
    fouten.push(
      `ScrollHeight (${layout.scrollHeight}) overschrijdt clientHeight (${layout.clientHeight})`
    );
  }

  const onderdelen: Array<[string, LayoutBoundingBox]> = [
    ['header', layout.boxes.header],
    ['noordHand', layout.boxes.noordHand],
    ['centraleSlag', layout.boxes.centraleSlag],
    ['zuidHand', layout.boxes.zuidHand],
  ];
  if (layout.boxes.biddingBox) {
    onderdelen.push(['biddingBox', layout.boxes.biddingBox]);
  }

  let binnenViewport = true;
  for (const [naam, box] of onderdelen) {
    if (!valtBinnenViewport(box, layout.width, layout.height)) {
      binnenViewport = false;
      fouten.push(
        `Element ${naam} valt buiten viewport (${layout.width}×${layout.height}): [${box.left},${box.top} -> ${box.right},${box.bottom}]`
      );
    }
  }

  let geenOverlap = true;
  for (let i = 0; i < onderdelen.length; i++) {
    for (let j = i + 1; j < onderdelen.length; j++) {
      const [naamA, boxA] = onderdelen[i];
      const [naamB, boxB] = onderdelen[j];
      if (overlappenBoxes(boxA, boxB)) {
        geenOverlap = false;
        fouten.push(`Ontoegankelijke overlap gedetecteerd tussen ${naamA} en ${naamB}`);
      }
    }
  }

  return {
    geenVerticaleScroll,
    binnenViewport,
    geenOverlap,
    fouten,
  };
}

/**
 * React-hook die bij schermrotatie of resize automatisch de responsieve speeltafellayout herberekent.
 */
export function useResponsiveSpeeltafelLayout(
  fase: SpeeltafelLayoutFase = 'playing',
  viewportOverride?: ViewportDimensions
): ResponsiveSpeeltafelLayout {
  const [dims, setDims] = useState<ViewportDimensions>(() => {
    if (viewportOverride) {
      return viewportOverride;
    }
    if (typeof window !== 'undefined') {
      return { width: window.innerWidth, height: window.innerHeight };
    }
    return { width: 1440, height: 900 };
  });

  useEffect(() => {
    if (viewportOverride) {
      setDims(viewportOverride);
      return;
    }
    if (typeof window === 'undefined') {
      return;
    }
    const leesHuidigeViewport = (): ViewportDimensions => {
      const vv = window.visualViewport;
      const isPinchZoom = vv !== undefined && vv !== null && Math.abs(vv.scale - 1) > 0.05;
      const width = isPinchZoom
        ? window.innerWidth
        : Math.round(vv?.width ?? window.innerWidth);
      const height = isPinchZoom
        ? window.innerHeight
        : Math.round(vv?.height ?? window.innerHeight);
      return {
        width: Math.max(320, width || window.innerWidth),
        height: Math.max(240, height || window.innerHeight),
      };
    };

    const handleResize = () => {
      setDims(leesHuidigeViewport());
    };

    let rafId: number | null = null;
    const timers: number[] = [];
    const handleOrientationChange = () => {
      handleResize();
      if (typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(handleResize);
      }
      timers.push(window.setTimeout(handleResize, 120));
      timers.push(window.setTimeout(handleResize, 300));
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationChange);
    const visualVp = window.visualViewport;
    visualVp?.addEventListener('resize', handleResize);
    return () => {
      if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
      for (const timerId of timers) {
        window.clearTimeout(timerId);
      }
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationChange);
      visualVp?.removeEventListener('resize', handleResize);
    };
  }, [viewportOverride?.width, viewportOverride?.height]);

  const effectieveDims = viewportOverride ?? dims;
  return berekenResponsiveSpeeltafelLayout(
    effectieveDims.width,
    effectieveDims.height,
    fase
  );
}
