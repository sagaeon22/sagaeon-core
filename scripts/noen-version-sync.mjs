#!/usr/bin/env node
/**
 * noen-version-sync.mjs
 * Single source of truth for NOEN version strings across Hugo showcase pages
 * and the live playable demo (sagaeon.com/noen-demo/).
 *
 * Usage:
 *   node scripts/noen-version-sync.mjs                  # sync from scripts/noen-version.json
 *   node scripts/noen-version-sync.mjs --version v18.1  # bump & sync
 *   node scripts/noen-version-sync.mjs --check          # CI check (exit 1 on drift)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VERSION_FILE = path.join(__dirname, 'noen-version.json');

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const verIdx = args.indexOf('--version');
const cliVersion = verIdx !== -1 ? args[verIdx + 1] : null;

const meta = JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8'));
if (cliVersion) {
  if (!/^v\d+\.\d+(\.\d+)?$/.test(cliVersion)) {
    console.error(`Invalid version format "${cliVersion}". Expected e.g. v18.1`);
    process.exit(1);
  }
  meta.version = cliVersion;
  meta.updated = new Date().toISOString().slice(0, 10);
  if (!checkOnly) {
    fs.writeFileSync(VERSION_FILE, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  }
}

const V = meta.version;

const targets = [
  {
    file: 'content/_index.md',
    patterns: [
      { re: /(Play NOEN Prototype \()v\d+\.\d+(\))/g, rep: `$1${V}$2` },
      { re: /(Jugar Prototipo NOEN \()v\d+\.\d+(\))/g, rep: `$1${V}$2` },
    ],
  },
  {
    file: 'content/projects.md',
    patterns: [
      { re: /(Play NOEN Full Edition \()v\d+\.\d+(\))/g, rep: `$1${V}$2` },
    ],
  },
  {
    file: 'content/gamedev.md',
    patterns: [
      { re: /(PLAYABLE EDITION )v\d+\.\d+/g, rep: `$1${V}` },
      { re: /(Play NOEN Full Edition \()v\d+\.\d+(\))/g, rep: `$1${V}$2` },
      { re: /(Jugar NOEN Edición Completa \()v\d+\.\d+(\))/g, rep: `$1${V}$2` },
      { re: /(playable )v\d+\.\d+( edition)/g, rep: `$1${V}$2` },
      { re: /(LIVE IN PLAYABLE )v\d+\.\d+/g, rep: `$1${V}` },
      { re: /(Elyria 2045 Prototype )v\d+\.\d+/g, rep: `$1${V}` },
    ],
  },
  {
    file: 'static/noen-demo/index.html',
    patterns: [
      { re: /(NOEN • Field OS )v\d+\.\d+/g, rep: `$1${V}` },
    ],
  },
];

let driftCount = 0;
let updatedFiles = 0;

for (const target of targets) {
  const fullPath = path.join(ROOT, target.file);
  const original = fs.readFileSync(fullPath, 'utf8');
  let next = original;
  for (const { re, rep } of target.patterns) {
    next = next.replace(re, rep);
  }
  if (next !== original) {
    driftCount++;
    if (checkOnly) {
      console.error(`DRIFT: ${target.file} does not match canonical version ${V}`);
    } else {
      fs.writeFileSync(fullPath, next, 'utf8');
      updatedFiles++;
      console.log(`SYNCED: ${target.file} -> ${V}`);
    }
  } else {
    console.log(`OK:     ${target.file} (${V})`);
  }
}

if (checkOnly && driftCount > 0) {
  console.error(`\nVersion drift detected in ${driftCount} file(s). Run: node scripts/noen-version-sync.mjs`);
  process.exit(1);
}

console.log(checkOnly ? `\nAll files match canonical NOEN version ${V}.` : `\nVersion sync complete (${V}, updated ${updatedFiles} file(s)).`);
