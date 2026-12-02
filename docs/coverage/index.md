# Coverage: which SRD 5.2.1 rules the tools hold

Written 2026-12-02 for finding E10 of [the evaluation](../evaluation-2026-12-02.md): one row for each combat or rest rule, class feature, species trait, feat, spell, stat-block rule and piece of combat gear in the SRD 5.2.1, with what the library does about it. The goal it is measured against ([completion.md](../completion.md)): every combat and rest rule with a fixed answer, that the library's state can hold, is a tool's job, so a model running a fight never decides a rule by itself.

Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## The status key

| Status | Means |
|---|---|
| `tool` | A tool computes and applies it. The row names the tool and the input, or the Scene field that switches it on. |
| `generic` | No tool knows the rule by name, but a generic route resolves it with numbers the model reads from the rule: `effect` with `custom`, `condition`, `damage`, `save` with its own dice and conditions, `check`, `heal` with dice, `mode`, `onceDice`. The dice, HP and bookkeeping are still the tool's; choosing the right numbers is the model's. |
| `app` | The app holds the data or makes the call, because the Scene can't: the row says why (a sheet's number, inventory, time, a combatant the app adds). |
| `excluded` | Out of scope by decision: distances and positions, magic items beyond healing potions, narration and judgement. |
| `gap` | A rule with a fixed answer that the library could hold but doesn't: the model has to decide it, or can't do it at all. |

## Counts

| File | tool | generic | app | excluded | gap | rows | run |
|---|---|---|---|---|---|---|---|
| [rules.md](rules.md) | 67 | 9 | 16 | 13 | 5 | 110 | 61 |
| [classes.md](classes.md) | 59 | 48 | 39 | 10 | 39 | 195 | 48 |
| [species-feats.md](species-feats.md) | 6 | 10 | 15 | 7 | 12 | 50 | 7 |
| [spells.md](spells.md) | 86 | 73 | 14 | 16 | 16 | 205 | 45 |
| [monsters.md](monsters.md) | 21 | 14 | 12 | 2 | 5 | 54 | 21 |
| [equipment.md](equipment.md) | 12 | 9 | 15 | 7 | 2 | 45 | 11 |
| **all** | 251 | 163 | 111 | 55 | 79 | 659 | 193 |

"run" counts the rows confirmed by running the handler through `dndTools` with the input schema parsed first, as a model's call is (`[run]` in the row). Every other `tool` row was confirmed in `src/` (its tables, input schemas and the handler's code), not run. `generic` rows were mostly reasoned from the generic tool's inputs: only those marked `[run]` were tried. A row is a rule, or a group of rules that share one answer, so the counts measure the table, not the size of the rules.

## Files

- [rules.md](rules.md): Playing the Game and the Rules Glossary: D20 Tests, actions, combat, damage and healing, rests, each condition.
- [classes.md](classes.md): the 12 classes and their SRD subclasses, feature by feature.
- [species-feats.md](species-feats.md): species traits and feats.
- [spells.md](spells.md): every SRD spell, by level.
- [monsters.md](monsters.md): stat-block rules, the traits that recur, the SRD Beasts.
- [equipment.md](equipment.md): weapon properties and masteries, armor, combat gear.

"SRD line" is the line in `srd-flow.txt`, the SRD 5.2.1 PDF as text in reading order (kept outside the repository: completion.md, Q16). It points at the rule's heading or its first sentence; a grouped row points at the first of its group.

## The gaps, ranked by how likely an ordinary fight is to hit one

1. **Concentration on a spell that gives no condition and no modifier isn't recorded.** `save` refuses `concentration` without conditions, and `effect` `custom` refuses an effect with no mods. Wall of Fire, Heat Metal, Cloudkill, Darkness, Fog Cloud, Spike Growth, Conjure Animals and the rest of the 29 rows marked "conc. untracked" in spells.md, and any utility concentration spell (Fly, Levitate): the slot is spent, but a second concentration spell doesn't end the first and damage rolls no save for it.
2. **A reaction that isn't an attack or one of `react`'s four does nothing.** Counterspell (no reaction spent, the countered casting not undone), a monster's listed reaction, Stone's Endurance, Superior Hunter's Defense, Cutting Words, Countercharm, Slow Fall.
3. **Actions with no tool aren't counted.** Dash, Disengage, Help, Ready, Search, Study, Utilize don't take the turn's action; a monster's own Bonus Action and Steady Aim's don't take the Bonus Action. An Attack action after a Dash goes through.
4. **Great Weapon Fighting and Two-Weapon Fighting.** The tool rolls the damage, so a 1 or 2 can't become a 3; `offhand` always strips the modifier.
5. **An attacker that sees an Invisible creature** (Truesight, Blindsight, See Invisibility) still gets Disadvantage and gives Advantage; only Faerie Fire switches Invisible off.
6. **Common class features with no input.** Brutal Strike (Barbarian 9), Tactical Mind (Fighter 2), Studied Attacks (Fighter 13), Horde Breaker (Hunter 3), Steady Aim (Rogue 3), Potent Cantrip (Evoker 3), Disciple of Life, Preserve Life's cap and Supreme Healing (Life Cleric), Restoring Touch (Paladin 14), Eldritch Smite.
7. **Advantage that belongs to a creature, not to a call.** Dwarven Resilience, Fey Ancestry and Brave (saves against one condition), Precise Hunter, Grappler's Attack Advantage, Remarkable Athlete on Initiative; and Elusive, which should remove Advantage. Each is `mode` only if the model remembers.
8. **Mirror Image, Sanctuary, Warding Bond, Resistance (the cantrip).** They redirect or reduce an attack or its damage; nothing models that.
9. **Shape-changing other than Wild Shape.** Polymorph, Animal Shapes, Shapechange, True Polymorph, a monster's Shape-Shift: no tool swaps statistics.
10. **An HP maximum reduction other than Harm's.** Life Drain (Wight, Wraith, Specter, Vampire): the app must edit `maxHp`.
11. **No bare die.** Confusion's d10, Blink's d6, Prismatic Spray's d8, Boon of Spell Recall's d4: every tool needs a target, so the model rolls these itself.
12. **Resources moved off a rest.** Wild Resurgence, Font of Inspiration's slot for a use, Magical Cunning, Eldritch Master, Uncanny Metabolism, Tireless's Exhaustion on a Short Rest, Sorcery Incarnate's 2 points.
13. **High-level or rarer features.** Persistent Rage's clock (15), Beast Spells (18), two Metamagic options (Sorcerer 7), Arcane Apotheosis (20), Relentless Hunter (13), Foe Slayer (20), Indomitable Might (18), Survivor's 18-20 (18), Supreme Sneak, Elusive, Stroke of Luck, Disciplined Survivor, Peerless Skill, Dark One's Own Luck, Punch and Grab, the Epic Boons of Combat Prowess, Fate and Irresistible Offense.
14. **Single spells.** Power Word Kill (no tool kills outright), Power Word Stun (`condition` can't carry the repeat save), Sorcerous Burst's exploding dice, Reduce.
15. **Small ones.** Armor worn without training, a Healer's Kit (Stable with no check), a Swarm regaining HP, a readied spell.

Found while running the handlers, and not a missing rule but a fault: `effect` with `custom` `damage: { dice: "-1d4" }` passes the input schema, and from then on every weapon hit by the bearer throws "Bad dice expression: -1d4" instead of returning an `{error}` (Reduce's row in spells.md).

Not counted as gaps, but the model's to remember: an area that deals damage every turn (Moonbeam and Spirit Guardians are by name; Cloudkill or a Swallow's acid is a new `save` or `damage` call each turn), and a monster attack's rider (`condition` after the hit).

## Keeping it current

- A change that adds, removes or changes a rule edits its row in the same commit: the status, the tool and input. A plan in `docs/plans/` names the rows it closes.
- Mark a row `tool` only after confirming it in `src/`, and where it can be run, by running it through `dndTools` with the schema parsed (then add `[run]`). The README is not evidence.
- A new gap found by an app or a playtest gets a row first, then a fix.
- Recount after editing and update the table above: `grep -c '| .gap. |' docs/coverage/*.md` (and the same for `tool`, `generic`, `app`, `excluded`); `grep -c '\[run\]' docs/coverage/*.md` for the run column, less the one mention in each file's introduction. (This file's own key table and gap list match too: count the six others.)
- When the SRD text is regenerated, the line numbers move: they are a pointer for a reader, not a key.
