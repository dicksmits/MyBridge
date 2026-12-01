#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

function stripTranslationsFromContent(content) {
  const hadCrlf = content.includes('\r\n');
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  let removedNl = 0;
  let removedEn = 0;
  const kept = [];

  for (const line of lines) {
    if (/^comment_NL=/i.test(line)) {
      removedNl++;
      continue;
    }
    if (/^comment_EN=/i.test(line)) {
      removedEn++;
      continue;
    }
    kept.push(line);
  }

  const joined = kept.join('\n');
  const output = hadCrlf ? joined.replace(/\n/g, '\r\n') : joined;

  return {
    output,
    removedNl,
    removedEn,
    changed: removedNl > 0 || removedEn > 0,
  };
}

function collectRrsFiles(targets) {
  if (targets.length === 0) {
    const defaultDir = path.resolve(import.meta.dirname, '../toernooien');
    if (!fs.existsSync(defaultDir)) return [];
    return fs
      .readdirSync(defaultDir)
      .filter((f) => f.toLowerCase().endsWith('.rrs'))
      .sort()
      .map((f) => path.join(defaultDir, f));
  }

  const files = [];
  for (const t of targets) {
    const resolved = path.resolve(t);
    if (!fs.existsSync(resolved)) {
      console.warn(`⚠️  Pad niet gevonden: ${resolved}`);
      continue;
    }
    if (fs.statSync(resolved).isDirectory()) {
      files.push(
        ...fs
          .readdirSync(resolved)
          .filter((f) => f.toLowerCase().endsWith('.rrs'))
          .sort()
          .map((f) => path.join(resolved, f))
      );
    } else {
      files.push(resolved);
    }
  }
  return files;
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const targets = args.filter((a) => !a.startsWith('--'));

  const files = collectRrsFiles(targets);
  if (files.length === 0) {
    console.log('Geen .rrs-bestanden gevonden.');
    return;
  }

  let totalNl = 0;
  let totalEn = 0;
  let changedFiles = 0;

  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const { output, removedNl, removedEn, changed } = stripTranslationsFromContent(raw);

    totalNl += removedNl;
    totalEn += removedEn;

    if (!changed) {
      console.log(`⏭️  ${path.basename(filePath)}: geen comment_NL / comment_EN gevonden.`);
      continue;
    }

    changedFiles++;
    if (dryRun) {
      console.log(
        `🔍 [DRY-RUN] ${path.basename(filePath)}: zou ${removedNl}x comment_NL en ${removedEn}x comment_EN verwijderen.`
      );
    } else {
      fs.writeFileSync(filePath, output, 'utf8');
      console.log(
        `🧹 ${path.basename(filePath)}: ${removedNl}x comment_NL en ${removedEn}x comment_EN verwijderd.`
      );
    }
  }

  console.log(
    `${dryRun ? '🔍 Dry-run klaar' : '✅ Klaar'}: ${changedFiles} bestand(en), ${totalNl}x comment_NL en ${totalEn}x comment_EN ${dryRun ? 'te verwijderen' : 'verwijderd'}.`
  );
}

main();