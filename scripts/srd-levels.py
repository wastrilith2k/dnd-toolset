"""The SRD 5.2.1 spells' levels, and the Concentration spells that last an hour or longer: prints the tables src/srd-levels.ts holds.

    python3 -I scripts/srd-levels.py path/to/srd-flow.txt   (the SRD's text in reading order, one column: `pdftotext` without -layout)

A spell's block is its name, "Level N School (classes)" or "School Cantrip (classes)", then Casting Time, Range, Components and Duration.
The script stops unless every name of src/srd-spells.ts is found exactly once.
"""
import re
import sys

names = re.findall(r'"([^"]+)"', open("src/srd-spells.ts").read().split("[", 1)[1])
low = {n.lower(): n for n in names}
head = re.compile(r"^(?:Level (\d) \w+|\w+ Cantrip) \(")
lines = [l.strip() for l in open(sys.argv[1], encoding="utf8").read().replace("’", "'").split("\n") if l.strip()]
levels: dict[str, int] = {}
hours: dict[str, int] = {}
for i, line in enumerate(lines):
    m = head.match(line)
    # the name is the line above, or above a page's footer when the block starts a page
    j = i - 1
    while re.match(r"^\d+$|^System Reference Document", lines[j]):
        j -= 1
    name = lines[j].lower() if lines[j].lower() in low else None
    if not m or name is None:
        continue
    if name in levels:
        sys.exit(f"twice: {name}")
    levels[name] = int(m.group(1) or 0)
    dur = next((l for l in lines[i + 1:i + 14] if l.startswith("Duration:")), "")
    d = re.search(r"Concentration,? up to (\d+) (hour|day)", dur)
    if d:
        hours[name] = int(d.group(1)) * (24 if d.group(2) == "day" else 1)
# the spells whose block a column break cuts apart in that text (the name on one page, its level line on another): read from the PDF
BY_HAND = {"animal messenger": 2, "animate dead": 3, "antipathy/sympathy": 8, "black tentacles": 4, "earthquake": 8, "elementalism": 0, "goodberry": 1, "guardian of faith": 4, "light": 0,
           "power word heal": 9, "private sanctum": 4, "regenerate": 7, "scrying": 5, "secret chest": 4, "starry wisp": 0, "summon dragon": 5, "sunbeam": 6, "wall of force": 5}
levels = {**BY_HAND, **levels}
# the same breaks put two Duration lines under the wrong name, and hide two
for wrong in ("create food and water", "programmed illusion"):
    del hours[wrong]
hours.update({"control weather": 8, "summon dragon": 1})
missing = [n for n in low if n not in levels]
if missing:
    sys.exit(f"not found: {missing}")
def table(d: dict[str, int]) -> str:
    out, row = [], "  "
    for n, v in sorted(d.items()):
        cell = f'"{n}": {v}, '
        if len(row) + len(cell) > 170:
            out.append(row.rstrip())
            row = "  "
        row += cell
    return "\n".join(out + [row.rstrip()])


print(f"// {len(levels)} spells\n{table(levels)}")
print(f"// {len(hours)} Concentration spells of an hour or longer\n{table(hours)}")
