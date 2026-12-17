# NOEN 2045 Optimization & Automation Scripts

Automation toolkit for **NOEN: The Gray Noise (Elyria, 2045)** inside `sagaeon-core`.

## Commands

| Script | Purpose | Example |
| :--- | :--- | :--- |
| `scripts/noen-version-sync.mjs` | Syncs canonical version from `scripts/noen-version.json` across Hugo pages and `noen-demo/index.html` | `node scripts/noen-version-sync.mjs --version v18.1` |
| `scripts/noen-audit.mjs` | Automated QA gate: JS syntax, iOS Baseline JPEG check, asset integrity, version parity, plus optional Playwright desktop/mobile boot test | `node scripts/noen-audit.mjs --browser` |
| `scripts/noen-asset-sync.py` | Ingests Procreate portraits (`1024x1024`) & Maya rooms (`1920x1080`) into web baseline JPEGs + optional Unity 6 high-res masters | `python3 scripts/noen-asset-sync.py --check` |
| `scripts/noen-pack-itch.sh` | Builds a self-contained `dist/NOEN_itch_web_<version>.zip` with rewritten relative `images/` paths | `bash scripts/noen-pack-itch.sh` |
