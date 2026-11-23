import { useState, useEffect } from 'react';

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

export type ViewportProfiel =
  | 'smartphone-landscape'
  | 'smartphone-portrait'
  | 'tablet-landscape'
  | 'tablet-portrait'
  | 'desktop';

export interface LayoutBoundingBox {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ResponsiveSpeeltafelLayout {
  width: number;
  height: number;
  clientHeight: number;
  scrollHeight: number;
  profiel: ViewportProfiel;
  isCompactLandscape: boolean;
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
  };
}

export interface ViewportGeometrieValidatie {
  geenVerticaleScroll: boolean;
  binnenViewport: boolean;
  geenOverlap: boolean;
  fouten: string[];
}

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
  if (!isLandscape && width <= 1024) {
    return 'tablet-portrait';
  }
  if (isLandscape && width <= 1280 && height <= 900) {
    return 'tablet-landscape';
  }
  return 'desktop';
}

/**
 * Berekent deterministisch de responsieve schaling en geometrie van de Speeltafel
 * voor elke viewport (smartphone landscape, tablet landscape/portrait, desktop).
 * Puur en synchroon (Grondregel B10).
 */
export function berekenResponsiveSpeeltafelLayout(
  width: number,
  height: number,
  fase: 'bidding' | 'playing' = 'playing'
): ResponsiveSpeeltafelLayout {
  const veiligeBreedte = Math.max(320, Math.round(width));
  const veiligeHoogte = Math.max(320, Math.round(height));
  const profiel = bepaalViewportProfiel(veiligeBreedte, veiligeHoogte);
  const isCompactLandscape = veiligeHoogte <= 540 && veiligeBreedte > veiligeHoogte;

  const rawScale =
    profiel === 'desktop'
      ? 1
      : Math.min(veiligeBreedte / 1280, veiligeHoogte / 820);
  const uiScale =
    profiel === 'desktop'
      ? 1
      : Number(clampGetal(rawScale, 0.58, 1.0).toFixed(3));

  // Side-by-side biedlayout uitsluitend op compact landscape (smartphones met max-height 540px);
  // op desktop en grote schermen blijft de oorspronkelijke full-width stacked weergave behouden.
  const biddingLayout: 'side-by-side' | 'stacked' = isCompactLandscape
    ? 'side-by-side'
    : 'stacked';
  const autoCompactBiddingBox =
    isCompactLandscape || veiligeBreedte < 900 || veiligeHoogte <= 820;

  const headerHeightPx = isCompactLandscape
    ? 36
    : clampGetal(Math.round(veiligeHoogte * 0.065), 40, 56);

  const beschikbareHoogte = veiligeHoogte - headerHeightPx;
  const padX = isCompactLandscape ? 8 : 16;
  const padY = isCompactLandscape ? 6 : 12;

  const cardWidthPx = profiel === 'desktop' ? 56 : clampGetal(Math.round(44 * uiScale), 28, 56);
  const cardHeightPx = profiel === 'desktop' ? 80 : clampGetal(Math.round(62 * uiScale), 40, 80);
  const cardOverlapPx = isCompactLandscape ? -6 : 4;

  const headerBox = maakBox(0, 0, veiligeBreedte, headerHeightPx);

  if (fase === 'bidding') {
    if (biddingLayout === 'side-by-side') {
      // Biedfase in landscape: Speeltafel (Noord + Kompas + Zuid-handwaaier) links, Biedbox rechts
      const gap = isCompactLandscape ? 8 : 16;
      const binnenBreedte = veiligeBreedte - padX * 2;
      const linkerBreedte = Math.floor((binnenBreedte - gap) * 0.54);
      const rechterBreedte = binnenBreedte - gap - linkerBreedte;
      const inhoudTop = headerHeightPx + padY;
      const inhoudHoogte = beschikbareHoogte - padY * 2;

      const noordHoogte = Math.floor(inhoudHoogte * 0.24);
      const slagHoogte = Math.floor(inhoudHoogte * 0.34);
      const zuidHoogte = inhoudHoogte - noordHoogte - slagHoogte - 8;

      const noordHand = maakBox(padX, inhoudTop, linkerBreedte, noordHoogte);
      const centraleSlag = maakBox(
        padX,
        noordHand.bottom + 4,
        linkerBreedte,
        slagHoogte
      );
      const zuidHand = maakBox(
        padX,
        centraleSlag.bottom + 4,
        linkerBreedte,
        zuidHoogte
      );
      const biddingBox = maakBox(
        padX + linkerBreedte + gap,
        inhoudTop,
        rechterBreedte,
        inhoudHoogte
      );

      const maxBottom = Math.max(zuidHand.bottom, biddingBox.bottom) + padY;
      return {
        width: veiligeBreedte,
        height: veiligeHoogte,
        clientHeight: veiligeHoogte,
        scrollHeight: Math.min(veiligeHoogte, maxBottom),
        profiel,
        isCompactLandscape,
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
          biddingBox,
        },
      };
    }

    // Biedfase in portrait (bijv. Tablet Portrait 768×1024): gestapeld zonder scrollen
    const binnenBreedte = veiligeBreedte - padX * 2;
    const inhoudTop = headerHeightPx + padY;
    const inhoudHoogte = beschikbareHoogte - padY * 2;
    const gapY = 8;

    const noordHoogte = Math.floor(inhoudHoogte * 0.14);
    const slagHoogte = Math.floor(inhoudHoogte * 0.18);
    const biddingHoogte = Math.floor(inhoudHoogte * 0.42);
    const zuidHoogte =
      inhoudHoogte - noordHoogte - slagHoogte - biddingHoogte - gapY * 3;

    const noordHand = maakBox(padX, inhoudTop, binnenBreedte, noordHoogte);
    const centraleSlag = maakBox(
      padX,
      noordHand.bottom + gapY,
      binnenBreedte,
      slagHoogte
    );
    const biddingBox = maakBox(
      padX,
      centraleSlag.bottom + gapY,
      binnenBreedte,
      biddingHoogte
    );
    const zuidHand = maakBox(
      padX,
      biddingBox.bottom + gapY,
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
        biddingBox,
      },
    };
  }

  // Afspeelfase ('playing'): Noord bovenaan, Centrale Slag in het midden, Zuid onderaan
  const binnenBreedte = veiligeBreedte - padX * 2;
  const inhoudTop = headerHeightPx + padY;
  const inhoudHoogte = beschikbareHoogte - padY * 2;
  const gapY = isCompactLandscape ? 4 : 8;

  const noordHoogte = Math.floor(inhoudHoogte * 0.24);
  const zuidHoogte = Math.floor(inhoudHoogte * 0.26);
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
  fase: 'bidding' | 'playing' = 'playing',
  viewportOverride?: ViewportDimensions
): ResponsiveSpeeltafelLayout {
  const [dims, setDims] = useState<ViewportDimensions>(() => {
    if (viewportOverride) {
      return viewportOverride;
    }
    if (typeof window !== 'undefined') {
      return { width: window.innerWidth, height: window.innerHeight };
    }
    return { width: 1280, height: 820 };
  });

  useEffect(() => {
    if (viewportOverride) {
      setDims(viewportOverride);
      return;
    }
    if (typeof window === 'undefined') {
      return;
    }
    const handleResize = () => {
      setDims({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [viewportOverride?.width, viewportOverride?.height]);

  const effectieveDims = viewportOverride ?? dims;
  return berekenResponsiveSpeeltafelLayout(
    effectieveDims.width,
    effectieveDims.height,
    fase
  );
}
