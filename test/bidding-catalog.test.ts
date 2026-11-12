import { describe, it, expect } from 'vitest';
import {
  getBiddingRuleCatalog,
  getBiddingRuleCatalogStats,
  getImplementedRules,
  getPlannedRules,
} from '../src/engine/bridge/biddingRuleCatalog';

describe('Sessie 105 — BiddingRuleCatalog (Regelcatalogus & Status-vinkjes)', () => {
  it('bevat een volledige lijst van regels en conventies met correcte status', () => {
    const catalog = getBiddingRuleCatalog();
    expect(catalog.length).toBeGreaterThanOrEqual(15);

    // Bevat NBB Groen regels
    const nbbOpening = catalog.find((r) => r.id === 'NBB_GROEN_1_OPENING');
    expect(nbbOpening).toBeDefined();
    expect(nbbOpening?.status).toBe('implemented');
    expect(nbbOpening?.source).toContain('NBB Biedermeijer Groen');

    // Bevat ZAR-punten evaluatie
    const zarRule = catalog.find((r) => r.id === 'ZAR_POINTS_EVAL');
    expect(zarRule).toBeDefined();
    expect(zarRule?.status).toBe('implemented');

    // Bevat verdedigende conventies (Lebensohl en Zwakke Twee)
    const lebensohl = catalog.find((r) => r.id === 'CONV_LEBENSOHL');
    expect(lebensohl).toBeDefined();
    expect(lebensohl?.status).toBe('implemented');

    // Bevat geplande / wensenlijst conventies (RKCB 1430 en Splinters)
    const rkcb = catalog.find((r) => r.id === 'CONV_RKCB_1430');
    expect(rkcb).toBeDefined();
    expect(rkcb?.status).toBe('planned');

    const splinters = catalog.find((r) => r.id === 'CONV_SPLINTERS');
    expect(splinters).toBeDefined();
    expect(splinters?.status).toBe('planned');
  });

  it('berekent catalogus-statistieken correct', () => {
    const stats = getBiddingRuleCatalogStats();
    expect(stats.total).toBeGreaterThanOrEqual(15);
    expect(stats.implemented).toBeGreaterThanOrEqual(10);
    expect(stats.planned).toBeGreaterThanOrEqual(5);
    expect(stats.implemented + stats.planned).toBe(stats.total);
    expect(stats.implementedPercentage).toBeGreaterThan(0);
    expect(stats.implementedPercentage).toBeLessThanOrEqual(100);
  });

  it('filtert correct op geïmplementeerde versus geplande regels', () => {
    const implemented = getImplementedRules();
    const planned = getPlannedRules();

    expect(implemented.every((r) => r.status === 'implemented')).toBe(true);
    expect(planned.every((r) => r.status === 'planned')).toBe(true);
  });
});
