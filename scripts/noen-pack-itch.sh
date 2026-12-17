#!/usr/bin/env bash
# noen-pack-itch.sh
# Builds a self-contained, itch.io-ready HTML5 ZIP directly from static/noen-demo/
# and static/images/, rewriting /images/ and ../images/ paths to relative images/ paths.
#
# Output: dist/NOEN_itch_web_<version>.zip

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
VERSION="$(node -e "console.log(require('$SCRIPT_DIR/noen-version.json').version)")"
OUT_DIR="$ROOT/dist"
STAGE_DIR="$(mktemp -d)"
ZIP_PATH="$OUT_DIR/NOEN_itch_web_${VERSION}.zip"

cleanup() { rm -rf "$STAGE_DIR"; }
trap cleanup EXIT

mkdir -p "$OUT_DIR" "$STAGE_DIR/images"

# Copy index.html and manifest.json and rewrite root-relative /images/ and ../images/ to relative images/
python3 - "$ROOT/static/noen-demo/index.html" "$STAGE_DIR/index.html" <<'PY'
import re, sys
src, dst = sys.argv[1], sys.argv[2]
txt = open(src, 'r', encoding='utf-8').read()
txt = re.sub(r'(?<=["\'\(])(?:\.\./|/)images/', 'images/', txt)
open(dst, 'w', encoding='utf-8').write(txt)
PY

python3 - "$ROOT/static/noen-demo/manifest.json" "$STAGE_DIR/manifest.json" <<'PY'
import re, sys
src, dst = sys.argv[1], sys.argv[2]
txt = open(src, 'r', encoding='utf-8').read()
txt = re.sub(r'(?<=["\'])(?:\.\./|/)images/', 'images/', txt)
txt = txt.replace('"/noen-demo/"', '"./"').replace('"/noen-demo/index.html"', '"./index.html"')
open(dst, 'w', encoding='utf-8').write(txt)
PY

# Copy only referenced images so the itch.io ZIP stays fast and clean
python3 - "$STAGE_DIR/index.html" "$STAGE_DIR/manifest.json" "$ROOT/static" "$STAGE_DIR" <<'PY'
import re, shutil, sys
from pathlib import Path

html_path, man_path, static_dir, stage_dir = map(Path, sys.argv[1:5])
refs = set()
pat = re.compile(r'images/[a-zA-Z0-9_./-]+\.(?:jpg|jpeg|png|webp|svg)')
for p in (html_path, man_path):
    refs.update(pat.findall(p.read_text(encoding='utf-8')))

missing = []
for rel in sorted(refs):
    src = static_dir / rel
    dst = stage_dir / rel
    if not src.exists():
        missing.append(rel)
        continue
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)

if missing:
    print(f"ERROR: Missing {len(missing)} referenced asset(s): {missing}", file=sys.stderr)
    sys.exit(1)
print(f"Staged {len(refs)} referenced image asset(s) for itch.io bundle.")
PY

rm -f "$ZIP_PATH"
(cd "$STAGE_DIR" && zip -q -r "$ZIP_PATH" .)

SIZE_MB="$(du -h "$ZIP_PATH" | cut -f1)"
FILE_COUNT="$(unzip -Z1 "$ZIP_PATH" | wc -l | tr -d ' ')"
echo "Built itch.io package: $ZIP_PATH ($FILE_COUNT files, $SIZE_MB)"
