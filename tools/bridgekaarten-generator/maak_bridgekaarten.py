#!/usr/bin/env python3
"""
Genereert overzichtelijke Bridge Jumbo-kaarten (waarde + soort) als SVG in NL, EN, DE en FR.
Geen externe afhankelijkheden (alleen Python 3.8+).

Ontworpen voor optimale leesbaarheid op de Speel- en Analysetafel:
- Grote, vette hoek-index in de linkerbovenstrook zodat overlappende waaiers van 5+ kaarten
  altijd haarscherp leesbaar blijven (ook voor de '10').
- Rustig kaartmidden met één helder soortsymbool (zonder visuele ruis op kleine formaten).
- Subtiele schaduwrand aan de linkerzijde voor duidelijke scheiding tussen overlappende kaarten.

Gebruik:
    python3 tools/bridgekaarten-generator/maak_bridgekaarten.py --out public/cards/set1-2color --palette standard
    python3 tools/bridgekaarten-generator/maak_bridgekaarten.py --out public/cards/set2-4color --palette four
"""
import argparse
from pathlib import Path

RANKS = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"]

LANG = {
    "nl": {"A": "A", "K": "H", "Q": "V", "J": "B"},
    "en": {"A": "A", "K": "K", "Q": "Q", "J": "J"},
    "de": {"A": "A", "K": "K", "Q": "D", "J": "B"},
    "fr": {"A": "A", "K": "R", "Q": "D", "J": "V"},
}

PALETTES = {
    "standard": {"S": "#0f172a", "H": "#dc2626", "D": "#dc2626", "C": "#0f172a"},
    "four":      {"S": "#0f172a", "H": "#dc2626", "D": "#ea580c", "C": "#15803d"},
    "four-blue": {"S": "#0f172a", "H": "#dc2626", "D": "#1d4ed8", "C": "#15803d"},
}

SUIT_SHAPES = {
    "H": '<path d="M50 92 C20 67 5 50 5 30 C5 15 17 5 30 5 C40 5 47 10 50 18 '
         'C53 10 60 5 70 5 C83 5 95 15 95 30 C95 50 80 67 50 92 Z"/>',
    "D": '<path d="M50 3 L90 50 L50 97 L10 50 Z"/>',
    "S": '<path d="M50 3 C80 28 95 45 95 64 C95 80 83 90 70 90 C60 90 53 85 50 77 '
         'C53 90 56 95 63 98 L37 98 C44 95 47 90 50 77 C47 85 40 90 30 90 '
         'C17 90 5 80 5 64 C5 45 20 28 50 3 Z"/>',
    "C": '<circle cx="50" cy="27" r="22"/><circle cx="26" cy="63" r="22"/>'
         '<circle cx="74" cy="63" r="22"/>'
         '<path d="M50 50 C50 74 45 88 35 98 L65 98 C55 88 50 74 50 50 Z"/>',
}

W, H = 224, 348


def suit(code, x, y, size, color):
    s = size / 100
    return (f'<g transform="translate({x} {y}) scale({s})" fill="{color}">'
            f'{SUIT_SHAPES[code]}</g>')


def card_svg(code, rank, label, color, font):
    # Compacte breedte voor "10" zodat hij in een 5+ kaartwaaier altijd binnen de linkerstrook blijft
    extra_attrs = ' textLength="56" lengthAdjust="spacingAndGlyphs"' if label == "10" else ""
    corner_rank = (
        f'<text x="38" y="64" font-size="58" text-anchor="middle"{extra_attrs} '
        f'font-family="{font}, Liberation Sans, DejaVu Sans, Arial, sans-serif" '
        f'font-weight="900" fill="{color}">{label}</text>'
    )
    corner_suit = suit(code, 18, 76, 40, color)
    corner = corner_rank + corner_suit
    corner_br = f'<g transform="rotate(180 {W/2} {H/2})">{corner}</g>'

    # Rustig midden met één helder symbool (geen groot cijfer dat in rijen van 13 kaarten overheerst)
    centre = suit(code, W / 2 - 46, H / 2 - 46, 92, color)

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" '
        f'width="{W}" height="{H}">\n'
        f'<title>{label} {code}</title>\n'
        f'<rect x="2" y="2" width="{W-4}" height="{H-4}" rx="14" ry="14" '
        f'fill="#ffffff" stroke="#94a3b8" stroke-width="3"/>\n'
        f'<line x1="4" y1="16" x2="4" y2="{H-16}" stroke="#cbd5e1" stroke-width="3"/>\n'
        f'{corner}\n{corner_br}\n{centre}\n</svg>\n'
    )


def main():
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--out", default="kaarten", help="uitvoermap (standaard: kaarten)")
    p.add_argument("--palette", choices=PALETTES, default="standard",
                   help="standard = zwart/rood, four = vierkleuren (ruiten oranje), four-blue = ruiten blauw")
    p.add_argument("--font", default="Liberation Sans", help="lettertype voor de indices")
    args = p.parse_args()

    colors = PALETTES[args.palette]
    total = 0
    for lang, letters in LANG.items():
        folder = Path(args.out) / lang
        folder.mkdir(parents=True, exist_ok=True)
        for code in "SHDC":
            for rank in RANKS:
                label = letters.get(rank, rank)
                svg = card_svg(code, rank, label, colors[code], args.font)
                (folder / f"{code}_{label}.svg").write_text(svg, encoding="utf-8")
                total += 1
    print(f"{total} kaarten geschreven naar {Path(args.out).resolve()}")


if __name__ == "__main__":
    main()
