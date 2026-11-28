#!/usr/bin/env python3
"""
Bouwt vanuit de CC0 Public Domain RevK® SVG-set (revk-cards/assets) zowel de
2-kleurenset (set3-2color) als de 4-kleurenset (set4-4color) voor NL, EN, DE en FR.

- Behoudt de originele wiskundig 100% symmetrische RevK-opbouw en hofkaart-illustraties.
- Vervangt het <symbol id="V{SUIT}{RANK}"> door gelokaliseerde vector-strokepaden
  (H/V/B voor NL, K/Q/J voor EN, K/D/B voor DE, R/D/V voor FR) in exact dezelfde
  lijndikte (stroke-width="80") als de originele letters, zonder font-afhankelijkheid.
- Kleurt ruiten (#ea580c) en klaveren (#15803d) om voor de 4-kleurenset.
"""
import argparse
import re
import sys
from pathlib import Path

SUITS = ("S", "H", "D", "C")
RANKS = ("A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2")

LANG_LETTERS = {
    "nl": {"A": "A", "K": "H", "Q": "V", "J": "B"},
    "en": {"A": "A", "K": "K", "Q": "Q", "J": "J"},
    "de": {"A": "A", "K": "K", "Q": "D", "J": "B"},
    "fr": {"A": "A", "K": "R", "Q": "D", "J": "V"},
}

# Vector-strokepaden binnen RevK's viewBox="-500 -500 1000 1000" (stroke-width="80")
LETTER_PATHS = {
    "H": "M-230 -460L-230 460M230 -460L230 460M-230 0L230 0",
    "V": "M-250 -460L0 460L250 -460",
    "B": (
        "M-220 -460L-220 460M-220 -460L60 -460C220 -460 220 -20 40 -20L-220 -20"
        "M40 -20C250 -20 250 460 60 460L-220 460"
    ),
    "D": "M-220 -460L-220 460M-220 -460L20 -460C280 -460 280 460 20 460L-220 460",
    "R": (
        "M-220 -460L-220 460M-220 -460L60 -460C240 -460 240 -20 50 -20L-220 -20"
        "M30 -20L230 460"
    ),
}

PALETTES = {
    "standard": {"S": "#0f172a", "H": "#dc2626", "D": "#dc2626", "C": "#0f172a"},
    "four":     {"S": "#0f172a", "H": "#dc2626", "D": "#ea580c", "C": "#15803d"},
}


def transform_revk_svg(raw: str, suit: str, rank: str, label: str, target_color: str) -> str:
    svg = raw

    # 1. Vervang de letter in <symbol id="V{suit}{rank}" ...> wanneer gelokaliseerd (H, V, B, D, R)
    if label in LETTER_PATHS:
        sym_id = f"V{suit}{rank}"
        new_path = (
            f'<path d="{LETTER_PATHS[label]}" stroke="{target_color}" stroke-width="80" '
            f'stroke-linecap="square" stroke-linejoin="miter" stroke-miterlimit="1.5" fill="none"></path>'
        )
        svg = re.sub(
            r'(<symbol\b[^>]*\bid="' + re.escape(sym_id) + r'"[^>]*>).*?(</symbol>)',
            rf"\1{new_path}\2",
            svg,
            count=1,
            flags=re.S,
        )

    # 2. Harmoniseer de soortkleur (zwart -> #0f172a of #15803d, rood -> #dc2626 of #ea580c)
    if suit in ("S", "C"):
        svg = re.sub(r'fill="black"', f'fill="{target_color}"', svg)
        svg = re.sub(r'stroke="black"', f'stroke="{target_color}"', svg)
        # De buitenrand van de kaart moet wel donkergrijs/zwart blijven (#64748b / #0f172a), niet groen bij klaveren
        svg = re.sub(
            r'(<rect\b[^>]*\bwidth="239"[^>]*\bstroke=")[^"]+(")',
            r"\1#64748b\2",
            svg,
            count=1,
        )
    else:
        svg = re.sub(r'fill="red"', f'fill="{target_color}"', svg)
        svg = re.sub(r'stroke="red"', f'stroke="{target_color}"', svg)

    return svg


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument(
        "--src",
        default=str(Path.home() / "Documents/kaarten/revk-cards/assets"),
        help="Map met de RevK SVG-assets (S-A.svg .. C-2.svg)",
    )
    p.add_argument("--out-2color", default="public/cards/set3-2color", help="Uitvoermap 2-kleurenset")
    p.add_argument("--out-4color", default="public/cards/set4-4color", help="Uitvoermap 4-kleurenset")
    args = p.parse_args()

    src = Path(args.src)
    if not src.is_dir():
        sys.exit(f"Bronmap niet gevonden: {src}")

    for out_dir in (Path(args.out_2color), Path(args.out_4color)):
        for lang in LANG_LETTERS:
            d = out_dir / lang
            if d.is_dir():
                for old in d.glob("*.svg"):
                    old.unlink()

    total = 0
    for suit in SUITS:
        for rank in RANKS:
            src_file = src / f"{suit}-{rank}.svg"
            if not src_file.is_file():
                sys.exit(f"Ontbrekend RevK bronbestand: {src_file}")
            raw_svg = src_file.read_text(encoding="utf-8")

            for pal_name, out_base in (("standard", Path(args.out_2color)), ("four", Path(args.out_4color))):
                target_color = PALETTES[pal_name][suit]
                for lang, mapping in LANG_LETTERS.items():
                    label = mapping.get(rank, rank)
                    target_dir = out_base / lang
                    target_dir.mkdir(parents=True, exist_ok=True)
                    rendered = transform_revk_svg(raw_svg, suit, rank, label, target_color)
                    (target_dir / f"{suit}_{label}.svg").write_text(rendered, encoding="utf-8")
                    total += 1

    print(f"{total} RevK bridgekaarten geschreven naar {args.out_2color} en {args.out_4color}")


if __name__ == "__main__":
    main()
