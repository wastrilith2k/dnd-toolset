# C21: rules that held only if the model remembered, and the smaller rules points

The second batch of fixes for `docs/evaluation-2026-12-04.md`: its findings 7 and 10, and the notes left from C20's review. Finding 4 (numbers on the sheet, monster riders, healing spells the tool doesn't know) is C22, built at the same time in another branch and not touched here. Tests first (`test/c21-*.test.ts`), each through `dndTools` with the input schema parsed. SRD lines are `srd-flow.txt`'s.

Rules quoted and paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## 1. Finding 7: rules the model had to remember

| Rule | SRD | Change |
|---|---|---|
| A hit on a creature with a usable reaction | Uncanny Dodge, Deflect Attacks (11154), Parry, Shield, Stone's Endurance, Superior Hunter's Defense: each "when ... hits you ... you can take a Reaction" | `attack` with `hold` left out holds the hit by itself when the target has a reaction the tool knows and can take it now (`reactions.ts`): the trait (Shield: the trait or a `uses` entry), its Reaction unspent, able to act, and the reaction's own terms (Parry: a melee attack; Deflect Attacks: Bludgeoning, Piercing or Slashing before level 13; Shield: not up, a slot or use left). The text names them. `hold: false` lands it at once (the target declines). A held hit now carries what an unheld one does: the weapon mastery, Cleave's offer, Cunning Strike and Brutal Strike land with it in `react` (`PendingHit.after`) |
| Once a turn on an emanation or area | "A creature makes this save only once per turn" (Spirit Guardians 31049, Moonbeam 29269, Cloudkill 25010, Black Tentacles 24636, Blade Barrier 24671, Conjure Animals 25225, Conjure Celestial 25255, Conjure Woodland Beings 25349, Incendiary Cloud 28302, Insect Plague 28337, Wall of Thorns 32147) | `save` with `by` and one of those names (`ONCE_A_TURN`, table spell or not) on a tracked turn records each target in `Turn.saved`; a second save for the same creature that turn is refused, naming it |
| Acid Arrow | "On a hit ... 4d4 Acid damage and 2d4 Acid damage at the end of its next turn. On a miss ... half as much of the initial damage only"; both grow 1d4 a slot level (23851) | a miss rolls the initial dice and lands half; a hit leaves a `Lasting` with `tick.end`, dealt by `turn` at the end of the target's next turn |
| Vitriolic Sphere | "another 5d4 Acid damage at the end of its next turn" on a failed save (31974) | the same `tick.end` on each creature that failed |
| Chromatic Orb | "If you roll the same number on two or more of the d8s, the orb leaps to a different target ... a new damage roll"; leaps at most the slot's level, each creature once (24889) | a hit whose own d8s show a pair offers the leap (`Turn.leap`); `attack` with `leap: true` on another creature makes it: no action, no slot, the same level |
| Deflect Attacks' redirect | "If you reduce the damage to 0, you can expend 1 Focus Point ... Dexterity saving throw or take damage equal to two rolls of your Martial Arts die plus your Dexterity modifier. The damage is the same type dealt by the attack" (11154); DC 8 + WIS + Proficiency Bonus (11122) | `react` Deflect Attacks takes `redirect` (a creature): used only when the damage fell to 0; it spends the Focus Point and rolls the save and the damage |
| Quivering Palm | "When you hit a creature with an Unarmed Strike, you can expend 4 Focus Points ... take an action to end them ... or forgo one of the attacks ... Constitution saving throw, taking 10d12 Force damage on a failed save or half" (11337) | `focus` `quivering_palm` with `target` (the creature the Monk's Unarmed Strike just hit: `Turn.fist`) spends 4 and sets the vibrations; `save` with source "Quivering Palm" and `by` ends them: one of the Attack action's attacks, the Monk's DC |
| Other half-built table spells | Starry Wisp: "until the end of your next turn, it ... can't benefit from the Invisible condition" (31108); Moonbeam's once a turn; the attack cantrips' Cantrip Upgrade (finding 10) | Starry Wisp is an `ATTACK_SPELLS` row with its light; the rest as their own rows here |

Per-turn areas with no such sentence (a Swallow's acid) stay a new call each turn, as coverage says.

## 2. Finding 10: the smaller rules points

| Point | SRD | Change, or whose job it is |
|---|---|---|
| Attack cantrips don't scale | "Cantrip Upgrade. The damage increases by 1d10 when you reach levels 5 (2d10), 11 (3d10), and 17" (Fire Bolt 26984) | the attack cantrips the SRD has are `ATTACK_SPELLS` rows (Fire Bolt, Poison Spray, Produce Flame, Sorcerous Burst, Starry Wisp, with Chill Touch, Ray of Frost, Shocking Grasp): with the caster's `level` in the scene the first damage part has the level's number of dice, whatever count the sheet gave (1d10 or 2d10 at level 5: 2d10) |
| Legendary Resistance always spent | "it can choose to succeed instead" (44090) | `save` takes `keepLegendary` (targets that don't spend it). Spending stays the default |
| Rest recovery needs `back` | Rage, Second Wind, Channel Divinity: "regain one expended use when you finish a Short Rest" (4705, 10602, 7513); Action Surge, Stroke of Luck, Adrenaline Rush: "until you finish a Short or Long Rest" (10630, 13902, 19926); Bardic Inspiration with Font of Inspiration (5889) | an entry with no `back` named for one of those gets the SRD's (`uses.ts` `BACK`); a set `back` wins |
| Superior Inspiration, Perfect Focus, Evergreen Wild Shape | "When you roll Initiative ..." (6097, 11274, 9280) | `initiative` applies each by its trait |
| `indomitable` for a creature with none | (an input the tool ignored) | refused: no `indomitable` in the scene, or no level. With none left the save stands and the text says no reroll was made (an existing test expects the plain failure) |
| No Unarmed Strike unless listed | "Your bonus to the roll equals your Strength modifier plus your Proficiency Bonus. On a hit ... Bludgeoning damage equal to 1 plus your Strength modifier" (34496) | `attack` "Unarmed Strike" for a creature that doesn't list one is made from `checks.str` and `prof`. A Monk's Martial Arts die is its sheet's: list it |
| Thrown gear | "When you take the Attack action, you can replace one of your attacks with throwing ..." Acid, Alchemist's Fire, Holy Water, Net, Oil: a DEX save, DC 8 + DEX + Proficiency Bonus (21407, 21417, 22303, 22408, 22423); Burning (32870) | `save` rows by name with `by`: one of the Attack action's attacks, the DC computed, Alchemist's Fire's burning (1d4 at each turn start), Holy Water only on a Fiend or Undead, the Net's Restrained (Huge or larger succeeds), Oil's 5 Fire on the next Fire damage |
| A flat damage entry on a critical hit | a Critical Hit doubles dice, not numbers | correct by the rules: a mapping note in the README (map dice, not averages). The sheet's job |
| Character building | class tables, Proficiency Bonus, the Multiclass Spellcaster table | the sheet's job by the SRD's own terms ("record on your character sheet"): coverage rows, `app` |

## 3. Notes left from C20's review

- `act` `Ready` with a `CASTS` spell (Dispel Magic, Dimension Door) and no level reads the table's level, and `act` releases it; the release text says "its Reaction".
- `heal`, `damage` and `act` take `legendaryAction`.
- A creature with no `attacksPerAction` refused a second attack is told which scene field sets more.
- `Lasting.level`'s doc comment sits on `level`.
- `TURN_COSTS` no longer speaks of `free` (each tool's own input does).
- `save`, `damage` and `heal` descriptions: a leveled spell the tool doesn't know needs `level`.
- A first tracked turn after an untracked attack names who was skipped.

## 4. Files

| File | What |
|---|---|
| `src/reactions.ts` (new) | `reactionsOf`: the reactions a target can take to a hit |
| `src/later.ts` (new) | `acidLater`: damage at the end of a creature's next turn (`turns.ts` deals it; lit oil is `scene.ts` `land`) |
| `src/gear.ts` (new) | the thrown gear's one attack and save DC (`thrown`, `ownDc`), Quivering Palm's end |
| `src/reactions.ts` (new) | `reactionsOf`: the reactions a target could answer a hit with |
| `src/attack.ts`, `pending.ts` | auto-hold, `after`, the leap, Acid Arrow's miss, the Unarmed Strike, cantrip dice |
| `src/spells.ts`, `saves.ts` | rows, once a turn, Quivering Palm, `keepLegendary`, `indomitable` |
| `src/focus.ts`, `turns.ts`, `checks.ts`, `uses.ts`, `ready.ts`, `cast.ts`, `act.ts`, `heal.ts`, `direct.ts` | as above |
| `src/types.ts` | `Turn.saved`, `leap`, `fist`; `Lasting.tick.end`, `oil`; `PendingHit.after`, `level` |
| `src/tools.ts` | inputs and descriptions |
| `playtest/` | moves and PATHS |

## 5. Judgement calls (Q75 onward in `docs/completion.md`)

Listed there with a guess each: when a hit is held by itself; that a held hit carries its mastery; refusing (not skipping) a second save in a turn; the Orb's leap as a second call; `redirect` named before the roll; Quivering Palm's two calls; the cantrip's dice count overriding the sheet's; `keepLegendary`; the default `back`; the computed DC overriding the call's; the Unarmed Strike made up from the sheet.

## 6. Simplifications (`ponytail:` in the code)

- The tool knows six reactions; another trait's reaction still needs `hold: true`.
- Once a turn is kept on tracked turns only, and needs `by`.
- The later acid is dealt by `turn` (an app that only calls `startTurn` deals it itself: the text says when).
- A leap isn't offered off the caster's own turn, and one not taken before the caster's next attack is given up.
- A leap is offered at the roll, also when a reaction then turns the hit into a miss; a readied Orb released off its caster's turn leaps only on a tracked turn.
- Quivering Palm's days aren't counted; an Unarmed Strike off the Monk's turn can't start it.
- Oil's minute is 10 rounds of the thrower's turns.

## 7. Verification

`npx tsc --noEmit`, `npm test`, `npm run build`, `npm run playtest -- 1500 400 341000`.
