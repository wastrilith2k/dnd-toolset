# C9: spells and stat blocks against the SRD

Findings S1 to S22 in `docs/srd-audit.md` (S2 was fixed with C7's F6). Tests first (`test/srd-spells.test.ts`), each from the SRD sentence.

## How

| # | Change |
|---|---|
| S1 | Web and Entangle hold an area: their last Restrained ending doesn't end the concentration |
| S3 | Prayer of Healing adds no modifier, says it takes 10 minutes, heals a creature once between its Long Rests (`prayed`), and says to give the Short Rest's benefits with `rest` |
| S4 | A creature under Shield takes no Magic Missile damage; `damage`'s `shield` names those casting it in answer (their reaction, a slot) |
| S5, S18 | The Ape's Rock is Recharge 6 in its Beast form; Mule and Octopus added |
| S6, S7 | A mark cast on a new creature while the old one is up is a new casting (a slot); Hex moves only on a turn after the kill; Hex takes `ability`, and its creature has Disadvantage on those checks |
| S8, S9 | Divine Favor's die is on weapons only (not an Unarmed Strike, not a Beast form's attacks); False Life is the caster's own |
| S10 | `effect` on Enlarge with a `dc`: a target other than the caster saves (CON) |
| S11 | Protection from Evil and Good: no Charmed or Frightened from those creature types, through `save` and `condition` with `by` |
| S13 | Spirit Guardians takes `damageType: "necrotic"` for an evil caster, kept on later calls |
| S14 | A failed Moonbeam save ends Wild Shape |
| S16, S17 | Searing Smite lasts 10 rounds; Shining Smite ends earlier concentration even when it drops the target |
| S19 | In Wild Shape a running concentration spell can still be called |
| S20, S22 | Extended refused on a later attack of a running spell; `save` with only `escape` reads properly |
| S21 | Sneak Attack's immunity probe survives Resistance |

S12 can't happen: Vampiric Touch and both marks are concentration spells, so the library adds no other damage to its hit.

Ceilings, said to the model where it matters: Protection from Evil and Good's Advantage on new saves for a creature already Charmed or Frightened isn't built; Slow's 25% failure of a spell with a Somatic component (S15: the tools don't know components); Moonbeam's "can't shape-shift while in it" (no positions); the Ape's Rock isn't kept out of its Multiattack; a monster's natural attacks still take Divine Favor outside Wild Shape; Hex's ability stays what it was when it moves.

## Review (2026-12-01)

First pass: CHANGES REQUIRED. Fixed: the `mark` tool dropped Hex's `ability` (the tests only called the handler); Prayer of Healing stayed refused after a fight, as a tracked turn outlasts it (now said, not refused); a Hex move could be blocked for good without tracked turns (kept on tracked turns only; a rest ends it); the model wasn't told Enlarge's `dc` means unwilling. Also: Shield stops Magic Missile with given damage; Moonbeam's rider no longer spends Legendary Resistance for nothing; Heightened and Careful go with Enlarge's save.
