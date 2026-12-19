from html import escape
from pathlib import Path
import textwrap

src = Path("artifacts/evidence/verification-transcript.txt").read_text(encoding="utf-8").splitlines()
lines = []
for line in src:
    lines.extend(textwrap.wrap(line, width=118, replace_whitespace=False, drop_whitespace=False) or [""])
height = 150 + len(lines) * 27
svg = [
    f'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="{height}" viewBox="0 0 1600 {height}">',
    '<rect width="100%" height="100%" fill="#111827"/>',
    '<rect x="0" y="0" width="1600" height="96" fill="#1f2937"/>',
    '<text x="32" y="40" fill="#fbbf24" font-family="Consolas,monospace" font-size="23" font-weight="bold">SAVED POWERSHELL OUTPUT — RENDERED TRANSCRIPT</text>',
    '<text x="32" y="74" fill="#fca5a5" font-family="Consolas,monospace" font-size="17">Not a live terminal screenshot; rendered from the saved command transcript.</text>',
]
for i, line in enumerate(lines):
    svg.append(f'<text x="32" y="{132 + i * 27}" fill="#d1fae5" font-family="Consolas,monospace" font-size="17">{escape(line)}</text>')
svg.append("</svg>")
Path("artifacts/evidence/verification-transcript.svg").write_text("\n".join(svg), encoding="utf-8")
