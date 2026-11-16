import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Productie-CSS bundling via Tailwind Vite', () => {
  it('src/index.css bevat @import "tailwindcss"', () => {
    const cssBron = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    expect(cssBron).toMatch(/@import\s+["']tailwindcss["']\s*;/);
  });

  it('src/main.tsx importeert ./index.css bovenaan vóór ./App', () => {
    const mainBron = fs.readFileSync(
      path.resolve(process.cwd(), 'src/main.tsx'),
      'utf8'
    );
    const indexCssPos = mainBron.search(/import\s+['"]\.\/index\.css['"]\s*;/);
    const appPos = mainBron.search(/import\s+App\s+from\s+['"]\.\/App(?:\.tsx)?['"]\s*;/);

    expect(indexCssPos).toBeGreaterThanOrEqual(0);
    expect(appPos).toBeGreaterThan(indexCssPos);
  });

  it('src/main.tsx gebruikt geen .tsx/.ts extensie in imports (compatibel zonder allowImportingTsExtensions)', () => {
    const mainBron = fs.readFileSync(
      path.resolve(process.cwd(), 'src/main.tsx'),
      'utf8'
    );
    expect(mainBron).not.toMatch(/from\s+['"][^'"]+\.tsx?['"]/);
    expect(mainBron).toMatch(/import\s+App\s+from\s+['"]\.\/App['"]\s*;/);
  });
});
