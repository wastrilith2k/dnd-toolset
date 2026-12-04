"""Fill and check the Beast tables' hit riders and traits against the SRD 5.2.1 text.

  python3 -I beast-riders.py SRD_FLOW_TXT REPO_DIR            check: exit 1 on any difference, print the counts
  python3 -I beast-riders.py SRD_FLOW_TXT REPO_DIR --write    write riders and traits into src/beasts.ts and src/beasts-high.ts

The SRD text is two columns flowed into one, so a stat block's paragraphs sit near its name, not strictly under it: an attack or trait is
tied to a Beast by its name, attack bonus, dice and damage type, and by being within NEAR lines of that Beast's header.
"""
import json, re, sys

SRD, REPO = sys.argv[1], sys.argv[2]
WRITE = '--write' in sys.argv
NEAR = 220
FILES = [REPO + '/src/beasts.ts', REPO + '/src/beasts-high.ts']
TRAITS = ['Pack Tactics', 'Bloodied Fury', 'Nimble Escape']  # the stat block traits a rule reads (src/traits.ts)

lines = open(SRD, encoding='utf-8').read().replace('’', "'").split('\n')
START = next(i for i, l in enumerate(lines) if l.strip() == 'Animals' and i > 56000)

# creature headers: a line that is a table Beast's name (the "<Size> Beast, Unaligned" line under it is often flowed elsewhere)
NAMES = {m for f in FILES for m in re.findall(r'^  "([^"]+)": \{ cr: ', open(f, encoding='utf-8').read(), re.M)}
headers = [(i, lines[i].strip()) for i in range(START, len(lines)) if lines[i].strip() in NAMES]
print('Beasts in the tables:', len(NAMES), '; with a header line in the SRD section:', len({n for _, n in headers}))
print('attack sentences in the SRD section:', sum(l.count('Attack Roll:') for l in lines[START:]))
def near(line):
    return {n for i, n in headers if abs(i - line) <= NEAR}

# paragraphs with their first line number
paras, buf, at = [], [], START
for i in range(START, len(lines)):
    if lines[i].strip():
        if not buf: at = i
        buf.append(lines[i].strip())
    elif buf:
        paras.append((at, ' '.join(buf))); buf = []
if buf: paras.append((at, ' '.join(buf)))
# a section heading flowed onto the paragraph under it isn't part of an attack's name
paras = [(at, re.sub(r'^(?:(?:Traits|Bonus Actions|Actions|Reactions)\s+)+', '', p)) for at, p in paras]
# a sentence cut by a page break ("... the target has the" / "Prone condition, and ..."): joined to its end, found within 70 lines
for k, (at, p) in enumerate(paras):
    if p.endswith(' has the'):
        rest = next((q for a2, q in paras[k + 1:] if a2 - at <= 70 and re.match(r'(Prone|Grappled|Poisoned|Restrained) condition', q)), None)
        if rest: paras[k] = (at, p + ' ' + rest)

ATTACK = re.compile(r"([A-Z][A-Za-z']+(?: [A-Z][a-z']+)*)(?: \(Recharge [^)]*\))?\. (?:Melee|Ranged|Melee or Ranged) Attack Roll: \+(\d+)( \(with Advantage if the target doesn't have all its Hit Points\))?, (?:reach|range) [^.]*\. Hit: (\d+)(?: \(([^)]+)\))? (\w+) damage")
TITLE = re.compile(r"\s[A-Z][a-z']+(?: [A-Z][a-z']+)*(?: \([^)]*\))?\. (?=The |Dexterity |Wisdom |Strength |Constitution |Trigger|Melee |Ranged |While )")
SIZE = r'(Tiny|Small|Medium|Large|Huge|Gargantuan)'
DICE = r'\d+ \(([^)]+)\)'

def parse_tail(tail):
    """the sentences after an attack's first damage -> (riders, what was left unread)"""
    riders, t = [], tail.strip()
    def take(rx, fn):
        nonlocal t
        m = re.search(rx, t)
        if m:
            r = fn(m)
            if r is not None: riders.append(r)
            t = (t[:m.start()] + ' ' + t[m.end():]).strip()
    nd = lambda d: d.replace(' ', '')
    take(r'^\s*plus ' + DICE + r' \w+ damage\.?', lambda m: None)  # a second damage part: the table's damage list has it
    take(r'^,? or ' + DICE + r' \w+ damage if the target is Bloodied\.', lambda m: {'bloodied': True, 'dice': nd(m.group(1))})
    take(r'^,? or ' + DICE + r' \w+ damage if the [\w ]+ moved (\d+)\+ feet straight toward the target immediately before the hit\.', lambda m: {'charge': int(m.group(2)), 'dice': nd(m.group(1))})
    take(r"^,? and the target has the (\w+) condition until the start of the [\w ]+'s next turn\.", lambda m: {'conditions': [m.group(1)], 'until': 'start'})
    take(r'^,? and the target has the (\w+) condition until the end of its next turn\.', lambda m: {'conditions': [m.group(1)], 'until': 'targetEnd'})
    def cond(m):
        r = {'conditions': [m.group('c')] + (['Restrained'] if m.group('restr') else []), 'size': m.group('size')}
        if m.group('esc'): r['escape'] = int(m.group('esc'))
        if m.group('feet'): r['charge'] = int(m.group('feet'))
        if m.group('xd'): r['damage'] = [{'dice': nd(m.group('xd')), 'type': m.group('xt').lower()}]
        return r
    take(r"If (?:the )?target is (?:an? )?" + SIZE.replace('(', '(?P<size>') + r" or smaller(?: creature)?(?: and the [\w ]+ moved (?P<feet>\d+)\+ feet straight toward it immediately before the hit)?, (?:it|the target) (?:takes an extra \d+ \((?P<xd>[^)]+)\) (?P<xt>\w+) damage and )?has the (?P<c>\w+) condition(?: \(escape DC (?P<esc>\d+)\))?(?: from [\w ]+)?(?:, and the [\w ]+ can make one \w+ attack against it[^.]*)?\.(?P<restr> While Grappled, the target has the Restrained condition(?: and can't be targeted by the [\w ]+'s \w+)?\.)?", cond)
    return riders, t.strip()

records = []  # (line, attack name, toHit, dice, type, riders, unread)
for at, p in paras:
    ms = list(ATTACK.finditer(p))
    for k, m in enumerate(ms):
        tail = p[m.end():(ms[k + 1].start() if k + 1 < len(ms) else len(p))]
        tail = tail.lstrip('.').strip() if tail.startswith('.') else tail
        cut = TITLE.search(' ' + tail)
        if cut: tail = (' ' + tail)[:cut.start()]
        riders, unread = parse_tail(tail)
        dice = (m.group(5) or m.group(4)).replace(' ', '').replace('−', '-').replace('–', '-')
        records.append((at, m.group(1), int(m.group(2)), dice, m.group(6).lower(), riders, unread, bool(m.group(3))))

trait_recs = []  # (line, trait, noun)
for at, p in paras:
    for t in TRAITS:
        for m in re.finditer(re.escape(t) + r"\. (?:The|While Bloodied, the) ([a-z ]+?) (?:has|takes)", p):
            trait_recs.append((at, t, m.group(1)))

# the tables
BEAST = re.compile(r'^  "([^"]+)": \{ cr: ', re.M)
ATK = re.compile(r'\{ name: "([^"]+)", toHit: (-?\d+), damage: \[\{ dice: "([^"]+)", type: "(\w+)" \}')
problems, nearest, n_riders, n_adv, n_traits = [], [], 0, 0, {t: 0 for t in TRAITS}
def ts(v):
    if isinstance(v, bool): return 'true'
    if isinstance(v, (int, float)): return str(v)
    if isinstance(v, str): return json.dumps(v)
    if isinstance(v, list): return '[' + ', '.join(ts(x) for x in v) + ']'
    return '{ ' + ', '.join(f'{k}: {ts(x)}' for k, x in v.items()) + ' }'

for f in FILES:
    src = open(f, encoding='utf-8').read()
    heads = list(BEAST.finditer(src))
    out, last = [], 0
    for k, h in enumerate(heads):
        name, end = h.group(1), heads[k + 1].start() if k + 1 < len(heads) else len(src)
        block = src[h.start():end]
        # traits
        mine = sorted({t for at, t, noun in trait_recs if name in near(at) and name.lower().endswith(noun)})
        # a noun shared by two Beasts near each other (wolf: Dire Wolf, Wolf): each trait paragraph goes to one of them; take the count
        for t in mine: n_traits[t] += 1
        has = re.search(r'traits: (\[[^\]]*\])', block)
        want_t = ts(mine) if mine else None
        if (has.group(1) if has else None) != want_t:
            if WRITE:
                block = re.sub(r'traits: \[[^\]]*\], ', '', block)
                if want_t: block = block.replace('attacks: [', f'traits: {want_t}, attacks: [', 1)
            else: problems.append(f'{name}: traits {has.group(1) if has else None} != SRD {want_t}')
        # riders
        pos = 0
        while True:
            m = ATK.search(block, pos)
            if not m: break
            depth, i = 0, m.start()
            while True:
                depth += block[i] == '{'; depth -= block[i] == '}'
                if depth == 0: break
                i += 1
            obj = block[m.start():i + 1]
            cands = [r for r in records if r[1] == m.group(1) and r[2] == int(m.group(2)) and r[3] == m.group(3) and r[4] == m.group(4) and name in near(r[0])]
            if len({json.dumps(r[5], sort_keys=True) for r in cands}) > 1:  # two Beasts' same-looking attacks near each other: the nearest to this Beast's header
                mine_at = min(i for i, n in headers if n == name)
                cands = sorted(cands, key=lambda r: abs(r[0] - mine_at))[:1]
                nearest.append(f'{name} {m.group(1)} (SRD line {cands[0][0] + 1})')
            sets = {json.dumps(r[5], sort_keys=True) for r in cands}
            unread = {r[6] for r in cands if r[6]}
            if not cands: problems.append(f'{name} {m.group(1)}: no SRD attack +{m.group(2)} {m.group(3)} {m.group(4)} near its stat block')
            if len(sets) > 1: problems.append(f'{name} {m.group(1)}: {len(sets)} different SRD riders near it: {sorted(sets)}')
            if unread: problems.append(f'{name} {m.group(1)}: SRD text not read: {sorted(unread)}')
            want = json.loads(sorted(sets)[0]) if len(sets) == 1 else []
            adv = any(r[7] for r in cands)
            if want: n_riders += 1
            if adv: n_adv += 1
            cur = re.search(r'((?:, advHurt: true)?(?:, riders: \[.*\])?) \}$', obj)
            want_r = (', advHurt: true' if adv else '') + (f', riders: {ts(want)}' if want else '') or None
            if (cur.group(1) or None) != want_r:
                if WRITE:
                    base = obj[:cur.start()] + ' }'
                    new = base[:-2] + f'{want_r} }}' if want_r else base
                    block = block[:m.start()] + new + block[i + 1:]
                    i = m.start() + len(new) - 1
                else: problems.append(f'{name} {m.group(1)}: table "{cur.group(1)}" != SRD "{want_r}"')
            pos = i + 1
        out.append(src[last:h.start()] + block); last = end
    out.append(src[last:])
    if WRITE: open(f, 'w', encoding='utf-8').write(''.join(out))

print(f'SRD attack records read: {len(records)}; Beast attacks with a rider: {n_riders}; with Advantage on a hurt target: {n_adv}; traits: {n_traits}')
print('picked by nearness to the header (check by eye):', '; '.join(nearest) or 'none')
for p in problems: print('PROBLEM', p)
sys.exit(1 if problems and not WRITE else 0)
