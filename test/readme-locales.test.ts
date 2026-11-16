import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('Meertalige README bestanden (NL / EN / FR)', () => {
  it('README.md, README.en.md en README.fr.md bestaan alle drie en linken naar elkaar', () => {
    const nlPath = path.resolve(root, 'README.md');
    const enPath = path.resolve(root, 'README.en.md');
    const frPath = path.resolve(root, 'README.fr.md');

    expect(fs.existsSync(nlPath)).toBe(true);
    expect(fs.existsSync(enPath)).toBe(true);
    expect(fs.existsSync(frPath)).toBe(true);

    const nl = fs.readFileSync(nlPath, 'utf8');
    const en = fs.readFileSync(enPath, 'utf8');
    const fr = fs.readFileSync(frPath, 'utf8');

    expect(nl).toContain('README.en.md');
    expect(nl).toContain('README.fr.md');
    expect(en).toContain('README.md');
    expect(en).toContain('README.fr.md');
    expect(fr).toContain('README.md');
    expect(fr).toContain('README.en.md');
  });

  it('README.en.md is in het Engels en bevat de kernsecties', () => {
    const en = fs.readFileSync(path.resolve(root, 'README.en.md'), 'utf8');
    expect(en).toContain('# MyBridge');
    expect(en).toContain('## Status');
    expect(en).toContain('## What It Is');
    expect(en).toContain('## What It Is Not');
    expect(en).toContain('## Development & Architecture');
    expect(en).toContain('Double Dummy Solver');
  });

  it('README.fr.md is in het Frans en bevat de kernsecties', () => {
    const fr = fs.readFileSync(path.resolve(root, 'README.fr.md'), 'utf8');
    expect(fr).toContain('# MyBridge');
    expect(fr).toContain('## Statut');
    expect(fr).toContain("Ce qu'est MyBridge");
    expect(fr).toContain("Ce que n'est pas MyBridge");
    expect(fr).toContain('## Développement & Architecture');
    expect(fr).toContain('Double Dummy Solver');
  });
});
