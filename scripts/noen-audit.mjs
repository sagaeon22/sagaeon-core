#!/usr/bin/env node
/**
 * noen-audit.mjs
 * Automated QA, Regression, Asset & 5-Minute Demo Gate for NOEN: The Gray Noise (Elyria, 2045).
 *
 * Checks:
 *  1. Inline JavaScript syntax validity across all <script> blocks (vm.Script).
 *  2. All referenced static images exist and JPEGs are iOS-Safari-safe Baseline (SOF0, not Progressive SOF2).
 *  3. Version sync parity across Hugo pages and noen-demo/index.html (via scripts/noen-version.json).
 *  4. Presence of key research-backed pillars (AUDIO_PACK, Post-Case Flowcharts C1-C4, Playtest Telemetry, Settings).
 *  5. Optional headless browser smoke test (--browser or auto-detected Python Playwright + Chrome):
 *     - Boots fresh save on Desktop (1280x720) & Mobile (390x844) with 0 pageerrors / TDZ crashes.
 *     - Verifies 0 failed local asset requests (HTTP >= 400).
 *     - Toggles Cinema mode on mobile and verifies no fatal overlap.
 *
 * Usage:
 *   node scripts/noen-audit.mjs            # static + version + asset audit
 *   node scripts/noen-audit.mjs --browser  # include headless Playwright boot & mobile check
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEMO_HTML = path.join(ROOT, 'static', 'noen-demo', 'index.html');
const STATIC_DIR = path.join(ROOT, 'static');
const VERSION_FILE = path.join(__dirname, 'noen-version.json');

const runBrowser = process.argv.includes('--browser');
const strictSize = process.argv.includes('--strict-size');

let errors = 0;
let warnings = 0;

function pass(msg) { console.log(`  [PASS] ${msg}`); }
function warn(msg) { warnings++; console.warn(`  [WARN] ${msg}`); }
function fail(msg) { errors++; console.error(`  [FAIL] ${msg}`); }

/**
 * Inspect JPEG markers to detect Progressive (SOF2 = 0xFFC2) vs Baseline (SOF0 = 0xFFC0).
 */
function inspectJpegEncoding(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    return { valid: false, encoding: 'not-jpeg' };
  }
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) break;
    while (offset < buf.length && buf[offset] === 0xff) offset++;
    if (offset >= buf.length) break;
    const marker = buf[offset++];
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    if (marker === 0xc0) return { valid: true, encoding: 'baseline' };
    if (marker === 0xc2) return { valid: true, encoding: 'progressive' };
    if (marker === 0xc1) return { valid: true, encoding: 'extended-sequential' };
    if (offset + 1 >= buf.length) break;
    const segLen = buf.readUInt16BE(offset);
    offset += segLen;
  }
  return { valid: true, encoding: 'unknown' };
}

console.log('=== NOEN 2045 AUTOMATED QA & REGRESSION AUDIT ===\n');

const html = fs.readFileSync(DEMO_HTML, 'utf8');

// 1. JS Syntax Check
console.log('1) JavaScript Syntax & Structure');
const scriptRegex = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
let scriptIdx = 0;
let m;
while ((m = scriptRegex.exec(html)) !== null) {
  const tag = m[0].slice(0, m[0].indexOf('>') + 1);
  if (/\bsrc\s*=/.test(tag)) continue; // external script
  const code = m[1];
  if (!code.trim()) continue;
  scriptIdx++;
  try {
    new vm.Script(code, { filename: `noen-demo/index.html#script-${scriptIdx}` });
    pass(`Inline script #${scriptIdx} parsed cleanly (${(code.length / 1024).toFixed(1)} KB)`);
  } catch (err) {
    fail(`Inline script #${scriptIdx} syntax error: ${err.message}`);
  }
}
if (scriptIdx === 0) fail('No inline <script> blocks found in noen-demo/index.html');

// 2. Referenced Asset Existence + Baseline JPEG Check
console.log('\n2) Asset Integrity & iOS Safari Baseline-JPEG Check');
const refSet = new Set();
const imgRe = /(?:\.\.\/|\/)?(images\/[a-zA-Z0-9_./-]+\.(?:jpg|jpeg|png|webp|svg))/g;
while ((m = imgRe.exec(html)) !== null) {
  refSet.add(m[1]);
}
const manifestPath = path.join(ROOT, 'static', 'noen-demo', 'manifest.json');
if (fs.existsSync(manifestPath)) {
  const man = fs.readFileSync(manifestPath, 'utf8');
  while ((m = imgRe.exec(man)) !== null) refSet.add(m[1]);
}

let missingAssets = 0;
let progressiveJpegs = 0;
let oversizedAssets = 0;
let totalBytes = 0;

for (const rel of [...refSet].sort()) {
  const full = path.join(STATIC_DIR, rel);
  if (!fs.existsSync(full)) {
    fail(`Missing referenced asset: static/${rel}`);
    missingAssets++;
    continue;
  }
  const sz = fs.statSync(full).size;
  totalBytes += sz;
  if (/\.(jpg|jpeg)$/i.test(rel)) {
    const info = inspectJpegEncoding(full);
    if (!info.valid) {
      fail(`Corrupt JPEG: static/${rel}`);
    } else if (info.encoding === 'progressive') {
      fail(`Progressive JPEG (iOS Safari risk): static/${rel} — run scripts/noen-asset-sync.py --optimize-existing`);
      progressiveJpegs++;
    }
  }
  if (sz > 500 * 1024) {
    oversizedAssets++;
    const msg = `Large asset (${(sz / 1024).toFixed(0)} KB > 500 KB): static/${rel}`;
    if (strictSize) fail(msg); else warn(msg);
  }
}

if (missingAssets === 0) pass(`All ${refSet.size} referenced game assets exist (${(totalBytes / 1024 / 1024).toFixed(2)} MB total)`);
if (progressiveJpegs === 0) pass('All referenced JPEGs are iOS-Safari-safe Baseline encoded');

// 3. Version Sync Check
console.log('\n3) Canonical Version Sync Check');
if (!fs.existsSync(VERSION_FILE)) {
  fail('Missing scripts/noen-version.json');
} else {
  const res = spawnSync(process.execPath, [path.join(__dirname, 'noen-version-sync.mjs'), '--check'], {
    encoding: 'utf8',
  });
  if (res.status === 0) {
    const { version } = JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8'));
    pass(`All Hugo pages and noen-demo/index.html match canonical version ${version}`);
  } else {
    fail(`Version drift detected:\n${(res.stderr || res.stdout).trim()}`);
  }
}

// 4. Research Pillar & Critical Hook Verification
console.log('\n4) Research-Backed Pillars & Runtime Hooks');
const requiredHooks = [
  ['AUDIO_PACK drop-in studio hook', /var AUDIO_PACK\s*=/],
  ['Case 01-04 Post-Case Flowcharts', /flowchart-c4-nodes/],
  ['Global Choice Percentage Bar Renderer', /renderFlowchartCards/],
  ['Blind-Playtest Hesitation Telemetry', /NOEN_PLAYTEST_TELEMETRY/],
  ['fetchLater full-session analytics polyfill', /globalThis\.fetchLater/],
  ['Settings & Accessibility Modal', /id="modal-settings"/],
  ['Evidence Corkboard', /modal-corkboard/],
  ['Live Cross-Examination', /modal-cross-exam/],
];
for (const [label, re] of requiredHooks) {
  if (re.test(html)) pass(label);
  else fail(`Missing required hook: ${label}`);
}

// 5. Optional Headless Browser Smoke Test
async function runHeadlessBrowserTest() {
  console.log('\n5) Headless Browser Boot & Mobile Cinema Smoke Test');

  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.mp3': 'audio/mpeg',
  };

  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    let target = path.join(STATIC_DIR, cleanUrl === '/' ? 'noen-demo/index.html' : cleanUrl);
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      target = path.join(target, 'index.html');
    }
    if (!fs.existsSync(target)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/noen-demo/index.html`;

  const pyScript = `
import json, sys
from playwright.sync_api import sync_playwright

url = sys.argv[1]
results = {"desktop": {}, "mobile": {}}

def test_viewport(pw, name, width, height, check_cinema=False):
    browser = pw.chromium.launch(headless=True)
    ctx = browser.new_context(viewport={"width": width, "height": height})
    page = ctx.new_page()
    page_errors = []
    failed_local = []
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith("http://127.0.0.1") or route.request.url.startswith("data:") else route.abort())
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("response", lambda r: failed_local.append(f"{r.status} {r.url}") if r.url.startswith("http://127.0.0.1") and r.status >= 400 else None)
    page.goto(url, wait_until="domcontentloaded", timeout=15000)
    page.wait_for_timeout(600)
    state_ok = page.evaluate("""() => {
        const tel = typeof NOEN_PLAYTEST_TELEMETRY !== 'undefined' ? NOEN_PLAYTEST_TELEMETRY.getSummary() : null;
        return {
            hasState: typeof state !== 'undefined' && !!state.scene,
            scene: typeof state !== 'undefined' ? state.scene : null,
            hasTelemetry: !!tel && tel.roomsVisited >= 1,
            hasFlowchartHelper: typeof renderFlowchartCards === 'function',
            hasFetchLater: typeof globalThis.fetchLater === 'function',
            title: document.title
        };
    }""")
    cinema_overlap = None
    if check_cinema:
        cinema_overlap = page.evaluate("""() => {
            if (typeof toggleCinemaFullscreen === 'function') toggleCinemaFullscreen();
            const bar = document.getElementById('cinema-exit-bar');
            const stage = document.getElementById('scene-stage');
            if (!bar || !stage) return { checked: false };
            const br = bar.getBoundingClientRect();
            const sr = stage.getBoundingClientRect();
            return { checked: true, barBottom: Math.round(br.bottom), stageTop: Math.round(sr.top), overlapPx: Math.round(br.bottom - sr.top) };
        }""")
    browser.close()
    return {
        "pageErrors": page_errors,
        "failedLocal": failed_local,
        "state": state_ok,
        "cinemaOverlap": cinema_overlap,
    }

with sync_playwright() as pw:
    results["desktop"] = test_viewport(pw, "desktop", 1280, 720, False)
    results["mobile"] = test_viewport(pw, "mobile", 390, 844, True)

print(json.dumps(results))
`;

  try {
    const py = await new Promise((resolve) => {
      const child = spawn('python3', ['-c', pyScript, baseUrl], { stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => { stdout += d.toString(); });
      child.stderr.on('data', (d) => { stderr += d.toString(); });
      const timer = setTimeout(() => { child.kill('SIGKILL'); resolve({ status: 1, stdout, stderr: stderr + '\nTimeout after 60s' }); }, 60000);
      child.on('close', (code) => { clearTimeout(timer); resolve({ status: code ?? 1, stdout, stderr }); });
    });
    if (py.status !== 0) {
      fail(`Playwright smoke test failed to run: ${(py.stderr || py.stdout).trim().slice(0, 600)}`);
    } else {
      const report = JSON.parse(py.stdout.trim());
      for (const vp of ['desktop', 'mobile']) {
        const r = report[vp];
        if (r.pageErrors.length === 0) pass(`${vp} boot: 0 uncaught JS / TDZ errors (scene=${r.state.scene})`);
        else fail(`${vp} boot errors: ${r.pageErrors.join(' | ')}`);
        if (r.failedLocal.length === 0) pass(`${vp} local assets: 0 failed requests`);
        else fail(`${vp} failed local assets: ${r.failedLocal.join(', ')}`);
        if (!r.state.hasTelemetry) fail(`${vp}: NOEN_PLAYTEST_TELEMETRY not initialized`);
        if (!r.state.hasFlowchartHelper) fail(`${vp}: renderFlowchartCards not defined`);
        if (!r.state.hasFetchLater) fail(`${vp}: fetchLater polyfill not registered`);
      }
      const ov = report.mobile.cinemaOverlap;
      if (ov && ov.checked) {
        if (ov.overlapPx <= 8) pass(`Mobile Cinema layout check: barBottom=${ov.barBottom}px, stageTop=${ov.stageTop}px (no overlap)`);
        else warn(`Mobile Cinema layout: barBottom=${ov.barBottom}px overlaps stageTop=${ov.stageTop}px by ${ov.overlapPx}px`);
      }
    }
  } finally {
    server.close();
  }
}

if (runBrowser) {
  await runHeadlessBrowserTest();
}

console.log(`\n=== AUDIT SUMMARY: ${errors} error(s), ${warnings} warning(s) ===`);
process.exit(errors > 0 ? 1 : 0);
