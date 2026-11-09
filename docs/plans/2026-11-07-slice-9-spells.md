# Slice 9: the common spells by name

**Why:** casting a damage spell is the most common thing in play, and the tools still took its dice from the model. Fireball at level 5 is
10d6, Sacred Flame at level 11 is 3d8, Guiding Bolt's hit gives the next attack Advantage, Chill Touch stops healing. Each is arithmetic or
bookkeeping the rules fix, so the tools should do it. Source: the SRD 5.2.1 spell texts (solo-adventuring's `src/reference/srd-2024.json`).

## What changes

- `src/spells.ts` (new): the table and its riders.
  - `SAVE_SPELLS`, by name. Each entry has: its level, its save ability, its damage parts with what each slot level above adds, `half: false` (none on a success), the
    most targets, and what a failure does (conditions, how long they last, concentration). Cantrips grow at character levels 5, 11 and 17.
  - `ATTACK_SPELLS`, by name. Each entry has its level, the dice each slot level above adds (Guiding Bolt +1d6), its ray count (Scorching Ray: 3, +1 per slot level), and its rider.
- `Combatant.level`: the character level (a cantrip's dice, Eldritch Blast's beams when `beams` is unset).
- `save`: `source` naming a table spell fills `ability`, `damage`, `half`, `conditions`, the lasting failure and `spell: true` from the table, at
  `level` (the slot). It needs `by` (the caster: its level for a cantrip, its concentration, its Invisibility and Rage). Given `damage` wins (Spirit
  Guardians' Necrotic, Dragon's Breath's type) and isn't scaled.
  - Concentration spells: the caster concentrates from the call that casts them. A later call on the same spell (Spirit Guardians on a later turn, a
    creature entering the Web) continues it and doesn't end it.
  - Riders on a failure:
    - Vicious Mockery: Disadvantage on the target's next attack roll before the end of its next turn.
    - Dissonant Whispers: the target's reaction is spent.
    - Thunderwave: the push is said, not moved.
    - Disintegrate: 0 HP turns the target to dust (dead).
  - Riders that change the save itself:
    - Sacred Flame ignores cover.
    - Shatter: a Construct has Disadvantage.
    - Blight: a Plant fails.
  - Hellish Rebuke spends the caster's reaction (on tracked turns).
- `attack`: `level` upcasts a table attack spell's first damage part. Riders on a hit:
  - Guiding Bolt: the next attack roll against the target before the end of the caster's next turn has Advantage, and that roll spends it.
  - Chill Touch: the target can't regain HP until the end of the caster's next turn.
  - Ray of Sickness: Poisoned until the end of the caster's next turn.
  - Shocking Grasp: no Opportunity Attacks until the start of the target's next turn.
  - Ray of Frost: the Speed drop is said, not tracked.
  - Vampiric Touch: the caster regains half the damage dealt.
- `damage`: `source: "Magic Missile"` with no `damage` gives 1d4+1 Force per dart, 3 darts plus one a slot level above 1. Name exactly that many
  targets (a creature twice for two darts).
- `heal`: a creature under Chill Touch regains no HP (temporary HP still come).
- `Mods.own`: Advantage or Disadvantage on the bearer's own attack rolls. `Lasting.next`: the effect is spent by the bearer's next attack roll
  (`"attack"`) or by the next attack roll against it (`"against"`). `Lasting.noHeal` and `Lasting.noOA`.

## Ponytails

- Acid Arrow's miss and its later damage, and Vitriolic Sphere's later damage, aren't done. The text says to deal the later damage with `damage`.
- Harm's lower HP maximum, Chromatic Orb's leap, Sorcerous Burst's exploding d8s and Starry Wisp's light aren't done.
- Sleep's two-stage save isn't done either.
- The attacks list carries an attack cantrip's dice at its caster's level (an app's sheet has them). Only Eldritch Blast's beams come from
  `level` when `beams` is unset.
- Vampiric Touch heals half of everything the hit dealt (Hex's Necrotic too).

## Tests (`test/spells.test.ts`)

- Fireball by name: 8d6 at level 3, 10d6 at level 5, half on a success.
- Sacred Flame: 2d8 at caster level 5, cover ignored, an error with no level.
- Vicious Mockery: Disadvantage on the target's next attack roll, then spent; it ends at the end of the target's next turn.
- Spirit Guardians: concentration on the first call, kept on the next, ended by a new concentration spell.
- Guiding Bolt at level 2: 5d6, then Advantage for the next attacker, spent by that roll.
- Chill Touch blocks `heal`. Shocking Grasp refuses the target's opportunity attack until its turn. Ray of Sickness: Poisoned, then gone.
- Magic Missile: dart count and wrong-count error. Hellish Rebuke and Dissonant Whispers spend reactions.
- Shatter on a Construct, Blight on a Plant, Disintegrate's dust, Chain Lightning's target limit.
- Hypnotic Pattern: Charmed and Incapacitated, damage ends it. Sunburst: Blinded with a repeat save.
- Scorching Ray: 3 beams at level 2, 4 at level 3. Eldritch Blast's beams from `level`.
- A source the table doesn't know still needs `ability`; given `damage` overrides the table.

## Review (2026-11-07)

The tables match the SRD texts. Fixed:
- Riders now apply to a dying target and to a held hit once it lands.
- A held concentration spell concentrates even when everyone saves.
- A table spell's conditions and durations come from the table only, whatever the call adds.
- `cast: true` marks a new casting: a second Web ends the first.
- Legendary Resistance counts a failure's rider as a change.
- Heal's conditions end even under Chill Touch. Chill Touch also stops Vampiric Touch's healing and a natural 20's 1 HP.
- A later Web trigger that deals no damage leaves Invisibility up.
- Scorching Ray's later rays keep the first ray's count.
- Vampiric Touch and Spiritual Weapon concentrate. Rage refuses a spell attack.

## Without a caster (2026-11-08)

solo-adventuring's `save` tool has no caster field, and its tracker keeps concentration itself. So `by` is needed only for a cantrip's dice when
no damage is given. Without `by`, a table spell still brings its dice, its targets and its failure's conditions. Its concentration, the timing of its
failure and its reaction are left out, and the text says so.
