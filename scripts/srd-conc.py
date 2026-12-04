"""The SRD 5.2.1 spells whose Duration is Concentration, with each one's level: prints the table src/srd-conc.ts holds.

    python3 -I scripts/srd-conc.py path/to/srd.txt   (the SRD's text from `pdftotext -layout`: two columns side by side, pages split by form feeds)

Each page is cut into its two columns at the column where its right-hand text most often starts, and read left column first. A spell's block
is then its name, "Level N School (classes)" or "School Cantrip (classes)", Casting Time, Range, Components and Duration. The script stops
unless every Concentration Duration line finds, right above its level line, one of src/srd-spells.ts's names.
"""
import re
import sys
from collections import Counter

names = re.findall(r'"([^"]+)"', open("src/srd-spells.ts").read().split("[", 1)[1])
low = {n.lower(): n for n in names}
head = re.compile(r"^(?:Level (\d) \w+|\w+ Cantrip) \(")
text: list[str] = []
for page in open(sys.argv[1], encoding="utf8").read().replace("’", "'").split("\f"):
    rows = page.split("\n")
    starts = Counter(m.end() for r in rows for m in re.finditer(r"\S {2,}(?=\S)", r) if 45 <= m.end() <= 80)
    cut = starts.most_common(1)[0][0] if starts else 999
    text += [r[:cut].strip() for r in rows] + [r[cut:].strip() for r in rows]
lines = [l for l in text if l]
out: dict[str, int] = {}
bad = []
total = 0
for i, line in enumerate(lines):
    if not line.startswith("Duration:") or "Concentration" not in line:
        continue
    total += 1
    j = next((j for j in range(i, i - 8, -1) if head.match(lines[j])), None)
    if j is None or lines[j - 1].lower() not in low:
        bad.append((line, lines[max(0, i - 7):i]))
        continue
    out[low[lines[j - 1].lower()]] = int(head.match(lines[j]).group(1) or 0)
if bad:
    sys.exit("\n".join(f"no spell found for: {b}" for b in bad))
print(f"// {len(out)} spells ({total} Duration lines)")
print(", ".join(f'"{n.lower()}": {lv}' for n, lv in sorted(out.items())))
