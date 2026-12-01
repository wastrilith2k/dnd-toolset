# C4: limited-use features

**Why:** "spend the use yourself" is the same gap as spell slots: a model can Rage with no Rages left, or heal from an empty Lay on Hands pool. Hide and Dodge as actions, and Cunning Action, were left from C2.

## Opt-in

`Combatant.uses: [{ name, left, max, back? }]`. A feature is tracked only when an entry has its name (any case). `back`: `"long"` (default: all on a Long Rest), `"short"` (all on either rest), `"short-one"` (one on a Short Rest, all on a Long Rest). The app sets it from the class (Rage, Second Wind, Channel Divinity: `short-one`; Action Surge: `short`; Bardic Inspiration: `long`, `short` from Bard level 5).

## What spends

| Entry | Spent by |
|---|---|
| `Rage` | `effect` "Rage" (any `effect` that isn't a spell spends the entry of its name) |
| `Action Surge` | whatever uses `extraAction` to take the second action |
| `Second Wind` | `heal` with `by` and `source: "Second Wind"` (a Bonus Action) |
| `Lay on Hands` (a pool: `left` is hit points) | `heal` with `by`, `source: "Lay on Hands"`, `amount`; `cure: "Poisoned"` costs 5 more (a Bonus Action) |
| `Channel Divinity` | `save` or `heal` with `source` "Turn Undead" or "Divine Spark" (the Magic action) |
| `Bardic Inspiration` | `inspire` with a `bard` (a Bonus Action) |
| a spell's name | its casting, before a slot (a monster's X/Day; Paladin's Smite as `Divine Smite`, Favored Enemy as `Hunter's Mark`). With none left, a slot if the scene has slots |
| any other ability's name | `save` (`source`), `attack` (the attack's name) or `heal` (`source`, with `by`): a monster's X/Day |
| `Sorcerous Restoration` | a Short Rest, by itself: Sorcery Points up to half the maximum, rounded down |

`rest` brings uses back by `back`.

## Actions

`Turn.acted` is any other action taken (Hide, Dodge). The Attack action, the Magic action and these share the turn's one action; Action Surge adds one. `hide` takes `cunning` (Cunning Action, the trait: a Bonus Action) and `extraAction`. Patient Defense's Dodge takes no action.

## Ponytails

- Second Wind's and Lay on Hands' amounts are the caller's `dice` and `amount` (the pool caps the second).
- Cunning Action's Dash and Disengage have no tool.
- A use isn't given back when an app undoes a call.

## Tests (`test/uses.test.ts`)

Each row spending and refusing (changing nothing), unlisted features untouched, rests by `back`, Sorcerous Restoration, Hide and Dodge as actions, Cunning Action, the tools in the AI SDK shape.

## Review (2026-12-01)

First pass: CHANGES REQUIRED. Fixed:
- Lay on Hands and Divine Spark heal one creature, Second Wind its user; all three need a user who can act.
- A use casts a spell at one level only (the entry's `level`, else the spell's lowest): a higher casting takes a slot or is refused.
- Shield spends its own listed uses.
- Lay on Hands' cure takes Poisoned out of every effect on the creature.
- An off-table concentration ability paid from uses stays concentrated on when all save, so it isn't paid again.
- An ability that is an attack and a save (a Gore and its knockdown) spends one use (`Turn.paired`, as Ice Knife).
- `free`'s description no longer tells the model to skip a listed use; free-text names never spend a feature that has its own tool; `inspire` needs a Bard who can act; Rage while raging spends no second use; Lay on Hands and Second Wind without `by` are refused when someone lists them; descriptions.

Not changed (ponytail): Sorcerous Restoration applies by itself on a Short Rest whenever points are missing (the rule makes it a choice).

Second pass: CHANGES REQUIRED. Fixed: the attack-and-save pairing for uses is no longer the turn's single pairing slot. Each creature keeps its unmatched halves (`Combatant.halves`, `spendHalf`): on or off its turn, any case, one per attack, cleared at every turn start; Ice Knife keeps its own pairing. Divine Spark's save takes one creature; "Channel Divinity" as a source spends it; a paid concentration ability is concentrated on even when its attack paid and all save; SMITE's description.

This replaces the "`Turn.paired`, as Ice Knife" note above. Not changed (ponytail): an attack that misses still leaves its save half to be used (the app only saves on a hit); a spell entry with no `level` is the spell's lowest, so a monster whose uses cast higher sets `level`.
