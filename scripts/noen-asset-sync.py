#!/usr/bin/env python3
"""
noen-asset-sync.py
Automated Procreate / Maya Art Drop & Web/Unity Asset Pipeline for NOEN: The Gray Noise (Elyria, 2045).

Capabilities:
  1. --check
     Audits all images in static/images/ for iOS-safe Baseline JPEG encoding, dimensions,
     size budgets, and Hero 5 hand-drawn art readiness.
  2. --input <file_or_dir> [--unity-export <dir>]
     Automatically routes incoming Procreate portraits (1024x1024) and Maya->Procreate
     environments (1920x1080) to static/images/portraits/ or static/images/scenes/,
     encoding sRGB Baseline JPEGs (progressive=False) for web and exporting full-res
     masters to Unity 6 if --unity-export is provided.
  3. --optimize-existing [--quality 86] [--dry-run]
     Safely re-encodes oversized or progressive JPEGs in static/images/ to sRGB Baseline JPEGs
     while keeping visual crispness and reporting byte savings.
"""

import argparse
import os
import sys
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
IMG_ROOT = ROOT / "static" / "images"

PORTRAIT_NAMES = {
    "noen", "sombra", "vael", "echo", "mina", "marco", "solis", "sylvia",
    "cleo", "unit7", "elena", "vesper", "ryker", "lyra", "cartographer", "nemesis09",
}

SCENE_NAMES = {
    "sanctuary", "sanctuary_echo", "alley", "clinic", "alcove", "spy_closet",
    "chapel_nave", "crypt_archive", "chapel_balcony", "undergrid_market",
    "solis_bunker", "corp_atrium", "vael_lab", "containment_core",
    "fractured_corridor", "badlands", "aurelia_spire", "veridian_harbor",
    "blackwall", "neurasync_clinic", "circuitwave_plant", "elyria_world_map",
    "forensic_noen_office", "forensic_corpo_office", "forensic_cyber_blackmarket",
    "forensic_biolab", "forensic_wetware_vault",
}

HERO_5 = ["noen.jpg", "sombra.jpg", "vael.jpg", "echo.jpg", "sanctuary.jpg"]


def is_progressive_jpeg(path: Path) -> bool:
    data = path.read_bytes()
    if len(data) < 4 or data[0] != 0xFF or data[1] != 0xD8:
        return False
    i = 2
    while i + 4 < len(data):
        if data[i] != 0xFF:
            break
        while i < len(data) and data[i] == 0xFF:
            i += 1
        if i >= len(data):
            break
        marker = data[i]
        i += 1
        if marker in (0xD9, 0xDA):
            break
        if marker == 0xC2:
            return True
        if marker == 0xC0:
            return False
        if i + 1 >= len(data):
            break
        seg_len = (data[i] << 8) | data[i + 1]
        i += seg_len
    return False


def save_baseline_jpeg(img: Image.Image, dest: Path, max_size: tuple[int, int] | None, quality: int = 86) -> int:
    dest.parent.mkdir(parents=True, exist_ok=True)
    out = ImageOps.exif_transpose(img).convert("RGB")
    if max_size is not None:
        out.thumbnail(max_size, Image.Resampling.LANCZOS)
    out.save(dest, format="JPEG", quality=quality, optimize=True, progressive=False, subsampling=1)
    return dest.stat().st_size


def normalize_stem(filename: str) -> str:
    stem = Path(filename).stem.lower().strip()
    for prefix in ("port_", "scene_", "noen_"):
        if stem.startswith(prefix) and stem[len(prefix):] in (PORTRAIT_NAMES | SCENE_NAMES):
            stem = stem[len(prefix):]
    return stem


def cmd_check() -> int:
    print("=== NOEN ASSET PIPELINE AUDIT ===\n")
    total_bytes = 0
    issues = 0
    files = sorted(p for p in IMG_ROOT.rglob("*") if p.is_file())
    large = []
    for p in files:
        sz = p.stat().st_size
        total_bytes += sz
        rel = p.relative_to(IMG_ROOT)
        if p.suffix.lower() in (".jpg", ".jpeg"):
            prog = is_progressive_jpeg(p)
            if prog:
                print(f"  [FAIL] Progressive JPEG (iOS risk): {rel}")
                issues += 1
        if sz > 350 * 1024:
            with Image.open(p) as im:
                large.append((sz, f"{im.width}x{im.height}", str(rel)))
    print(f"Total assets: {len(files)} files | {total_bytes / 1024 / 1024:.2f} MB")
    if large:
        print("\nTop assets > 350 KB (candidates for --optimize-existing):")
        for sz, dims, rel in sorted(large, reverse=True):
            print(f"  {sz / 1024:6.0f} KB  ({dims:9s})  {rel}")
    print("\nHero 5 drop-in targets:")
    for h in HERO_5:
        folder = "scenes" if h == "sanctuary.jpg" else "portraits"
        target = IMG_ROOT / folder / h
        status = f"OK ({target.stat().st_size / 1024:.0f} KB)" if target.exists() else "MISSING"
        print(f"  - static/images/{folder}/{h}: {status}")
    return 1 if issues else 0


def cmd_ingest(input_path: Path, unity_export: Path | None, quality: int) -> int:
    sources = [input_path] if input_path.is_file() else sorted(
        p for p in input_path.rglob("*") if p.is_file() and p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")
    )
    if not sources:
        print(f"No supported image files found in {input_path}")
        return 1

    processed = 0
    for src in sources:
        stem = normalize_stem(src.name)
        with Image.open(src) as im:
            if stem in PORTRAIT_NAMES:
                web_dest = IMG_ROOT / "portraits" / f"{stem}.jpg"
                web_sz = save_baseline_jpeg(im, web_dest, (512, 512), quality=quality)
                print(f"  [PORTRAIT] {src.name} -> {web_dest.relative_to(ROOT)} ({web_sz / 1024:.0f} KB, 512x512 baseline)")
                if unity_export:
                    u_dest = unity_export / "Portraits" / f"PORT_{stem.capitalize()}.jpg"
                    u_sz = save_baseline_jpeg(im, u_dest, (1024, 1024), quality=92)
                    print(f"             Unity master -> {u_dest} ({u_sz / 1024:.0f} KB, 1024x1024)")
                processed += 1
            elif stem in SCENE_NAMES:
                web_dest = IMG_ROOT / "scenes" / f"{stem}.jpg"
                web_sz = save_baseline_jpeg(im, web_dest, (960, 540), quality=quality)
                print(f"  [SCENE]    {src.name} -> {web_dest.relative_to(ROOT)} ({web_sz / 1024:.0f} KB, 960x540 baseline)")
                if unity_export:
                    u_dest = unity_export / "ScenePlates" / f"{stem}.jpg"
                    u_sz = save_baseline_jpeg(im, u_dest, (1920, 1080), quality=92)
                    print(f"             Unity master -> {u_dest} ({u_sz / 1024:.0f} KB, 1920x1080)")
                processed += 1
            else:
                print(f"  [SKIP]     {src.name} (stem '{stem}' not in NOEN portrait/scene manifest)")
    print(f"\nIngested {processed} asset(s).")
    return 0


def cmd_optimize_existing(quality: int, dry_run: bool) -> int:
    saved_total = 0
    touched = 0
    for p in sorted(IMG_ROOT.rglob("*.jpg")):
        before = p.stat().st_size
        prog = is_progressive_jpeg(p)
        if not prog and before < 220 * 1024:
            continue
        rel = p.relative_to(IMG_ROOT)
        max_dim = (512, 512) if "portraits" in p.parts else (1280, 1280) if len(p.relative_to(IMG_ROOT).parts) == 1 else (1280, 720)
        if dry_run:
            print(f"  [DRY-RUN] Would optimize {rel} ({before / 1024:.0f} KB, progressive={prog})")
            continue
        with Image.open(p) as im:
            tmp = p.with_suffix(".tmp.jpg")
            after = save_baseline_jpeg(im, tmp, max_dim, quality=quality)
            if prog or after < before * 0.92:
                tmp.replace(p)
                saved_total += max(0, before - after)
                touched += 1
                print(f"  [OPT] {rel}: {before / 1024:.0f} KB -> {after / 1024:.0f} KB (saved {(before - after) / 1024:.0f} KB)")
            else:
                tmp.unlink(missing_ok=True)
    print(f"\nOptimized {touched} JPEG(s), saved {saved_total / 1024:.0f} KB total.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="NOEN 2045 Procreate/Maya Asset Pipeline")
    parser.add_argument("--check", action="store_true", help="Audit all static/images/ assets")
    parser.add_argument("--input", type=Path, help="Ingest a Procreate/Maya file or folder")
    parser.add_argument("--unity-export", type=Path, help="Optional Unity 6 high-res master export folder")
    parser.add_argument("--optimize-existing", action="store_true", help="Optimize oversized/progressive JPEGs in place")
    parser.add_argument("--quality", type=int, default=86, help="Web JPEG quality (default: 86)")
    parser.add_argument("--dry-run", action="store_true", help="Preview optimizations without writing files")
    args = parser.parse_args()

    if args.check:
        return cmd_check()
    if args.input:
        return cmd_ingest(args.input, args.unity_export, args.quality)
    if args.optimize_existing:
        return cmd_optimize_existing(args.quality, args.dry_run)
    parser.print_help()
    return 0


if __name__ == "__main__":
    sys.exit(main())
