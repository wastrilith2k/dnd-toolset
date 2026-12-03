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
| `deferred` | A gap the owner chose not to build now ([deferred.md](deferred.md), with how to run it meanwhile). |

## Counts

| File | tool | generic | app | excluded | deferred | gap | rows | run |
|---|---|---|---|---|---|---|---|---|
| [rules.md](rules.md) | 71 | 9 | 16 | 13 | 1 | 0 | 110 | 64 |
| [classes.md](classes.md) | 60 | 48 | 39 | 10 | 9 | 29 | 195 | 49 |
| [species-feats.md](species-feats.md) | 14 | 10 | 15 | 7 | 4 | 0 | 50 | 15 |
| [spells.md](spells.md) | 93 | 76 | 14 | 16 | 6 | 0 | 205 | 51 |
| [monsters.md](monsters.md) | 27 | 13 | 12 | 2 | 0 | 0 | 54 | 25 |
| [equipment.md](equipment.md) | 14 | 9 | 15 | 7 | 0 | 0 | 45 | 13 |
| **all** | 279 | 165 | 111 | 55 | 20 | 29 | 659 | 217 |

"run" counts the rows confirmed by running the handler through `dndTools` with the input schema parsed first, as a model's call is (`[run]` in the row). Every other `tool` row was confirmed in `src/` (its tables, input schemas and the handler's code), not run. `generic` rows were mostly reasoned from the generic tool's inputs: only those marked `[run]` were tried. A row is a rule, or a group of rules that share one answer, so the counts measure the table, not the size of the rules.

## Files

- [rules.md](rules.md): Playing the Game and the Rules Glossary: D20 Tests, actions, combat, damage and healing, rests, each condition.
- [classes.md](classes.md): the 12 classes and their SRD subclasses, feature by feature.
- [species-feats.md](species-feats.md): species traits and feats.
- [spells.md](spells.md): every SRD spell, by level.
- [monsters.md](monsters.md): stat-block rules, the traits that recur, the SRD Beasts.
- [equipment.md](equipment.md): weapon properties and masteries, armor, combat gear.
- [deferred.md](deferred.md): the gaps not being built now.

"SRD line" is the line in `srd-flow.txt`, the SRD 5.2.1 PDF as text in reading order (kept outside the repository: completion.md, Q16). It points at the rule's heading or its first sentence; a grouped row points at the first of its group.

## The gaps, ranked by how likely an ordinary fight is to hit one

1. **Common class features with no input.** Brutal Strike (Barbarian 9), Tactical Mind (Fighter 2), Studied Attacks (Fighter 13), Horde Breaker (Hunter 3), Steady Aim (Rogue 3), Potent Cantrip (Evoker 3), Disciple of Life, Preserve Life's cap and Supreme Healing (Life Cleric), Restoring Touch (Paladin 14), Eldritch Smite.
2. **Advantage that belongs to a creature, not to a call.** Precise Hunter, Remarkable Athlete on Initiative; and Elusive, which should remove Advantage. Each is `mode` only if the model remembers.
3. **Mirror Image, Sanctuary, Warding Bond.** They redirect or reduce an attack or its damage; nothing models that.
4. **Shape-changing other than Wild Shape.** Polymorph, Animal Shapes, Shapechange, True Polymorph, a monster's Shape-Shift: no tool swaps statistics.
5. **Resources moved off a rest.** Wild Resurgence, Font of Inspiration's slot for a use, Magical Cunning, Eldritch Master, Uncanny Metabolism, Tireless's Exhaustion on a Short Rest, Sorcery Incarnate's 2 points.
6. **High-level or rarer features.** Persistent Rage's clock (15), Beast Spells (18), two Metamagic options (Sorcerer 7), Arcane Apotheosis (20), Relentless Hunter (13), Foe Slayer (20), Indomitable Might (18), Survivor's 18-20 (18), Supreme Sneak, Elusive, Stroke of Luck, Disciplined Survivor, Peerless Skill, Dark One's Own Luck, the Epic Boons of Combat Prowess, Fate and Irresistible Offense.
7. **Small ones.** A readied spell.

Not counted as gaps, but the model's to remember: an area that deals damage every turn (Moonbeam and Spirit Guardians are by name; Cloudkill or a Swallow's acid is a new `save` or `damage` call each turn), and a monster attack's rider (`condition` after the hit).

## Keeping it current

- A change that adds, removes or changes a rule edits its row in the same commit: the status, the tool and input. A plan in `docs/plans/` names the rows it closes.
- Mark a row `tool` only after confirming it in `src/`, and where it can be run, by running it through `dndTools` with the schema parsed (then add `[run]`). The README is not evidence.
- A new gap found by an app or a playtest gets a row first, then a fix.
- Recount after editing and update the table above: `grep -c '| .gap. |' docs/coverage/*.md` (and the same for `tool`, `generic`, `app`, `excluded`); `grep -c '\[run\]' docs/coverage/*.md` for the run column, less the one mention in each file's introduction. (This file's own key table and gap list match too: count the six others.)
- When the SRD text is regenerated, the line numbers move: they are a pointer for a reader, not a key.
