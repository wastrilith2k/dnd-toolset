# C7: class features, traits and Metamagic against the SRD

Findings F1 to F13 and M1 to M4 in `docs/srd-audit.md`. Tests first (`test/srd-features.test.ts`), each from the SRD sentence, not from the code.

## How

| # | Change |
|---|---|
| F1, F5 | `release` (called when a creature can't act, drops or dies) also ends its Rage and its Turn Undead |
| F6 | `bearing` skips an Aura of Protection whose Paladin can't act or is out |
| F2 | A lasting failure remembers that it's magical (`repeat.magic`); its later saves give Magic Resistance only then. `spell: true` on `save` means a spell or another magical effect; Turn Undead and Divine Spark are magical |
| F3 | `cost` is gone: a legendary action spends one use |
| F4 | `effect` takes Careful (`careful`) and Heightened for its save spells |
| F7 | The first use of Legendary Resistance or Indomitable records the count (`legendaryMax`, `indomitableMax`); a Long Rest restores it. Either rest recharges |
| F8, F13 | Knock Out's text; Cunning Strike needs Rogue level 5 when the level is known |
| F9, F10 | Martial Arts' DEX not in armor or with a Shield; Divine Spark never on the Cleric |
| F11 | `death_save` takes `indomitable`. The saves the library rolls by itself (repeat, concentration) stay without it: a `ponytail:` ceiling (no way to ask the player mid-call) |
| F12 | A raging creature casts no spell through `save` |
| M1 | `castSlot` keeps the turn's rule: Quickened Spell and another level 1+ spell never share a turn (any tracked turn, the caster's own) |
| M2 | `concMeta` on the caster: Extended gives Advantage on its concentration saves. Extended is refused on a table spell with no duration of a minute |
| M3 | Heightened's target keeps Disadvantage: on the failure's repeat saves (`repeat.dis`) and on the running spell's later calls (`concMeta`) |
| M4 | Quickened is refused on a reaction spell |

## Review (2026-12-01)

First pass: CHANGES REQUIRED. Fixed: Extended and Heightened did nothing on the damaging concentration spells (the tests only used Web and Bless); Indomitable's reroll ignored Chill Touch and the result showed the old die; a Long Rest could lower Indomitable or Legendary Resistance; `spell: true` meant both casting and "magical", so a raging or dead creature's magic was refused (now `magical`). Also: Extended and Heightened are refused on a running spell's later call.
