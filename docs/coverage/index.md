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
| [rules.md](rules.md) | 80 | 2 | 19 | 13 | 0 | 0 | 114 | 73 |
| [classes.md](classes.md) | 150 | 0 | 35 | 10 | 0 | 0 | 195 | 128 |
| [species-feats.md](species-feats.md) | 28 | 0 | 15 | 7 | 0 | 0 | 50 | 25 |
| [spells.md](spells.md) | 106 | 72 | 14 | 16 | 0 | 0 | 208 | 68 |
| [monsters.md](monsters.md) | 43 | 1 | 10 | 2 | 0 | 0 | 56 | 35 |
| [equipment.md](equipment.md) | 23 | 0 | 15 | 7 | 0 | 0 | 45 | 22 |
| **all** | 430 | 75 | 108 | 55 | 0 | 0 | 668 | 351 |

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

## Gaps

None open: C14 to C16 built the recommended scope (completion.md Q26), C17 the features of level 17 and higher and the epic boons (Q27 to Q38), C18 the wards and a readied spell (Q39 to Q47), C19 the shape-changing spells (Q50 to Q59), and C20 the first batch of the 2026-12-04 evaluation's findings (1, 2, 3, 5, 6, 8: Q60 to Q74; C21 findings 7 and 10: Q75 to Q89; findings 4 and 9 are later batches). What the owner chose not to build is `deferred` ([deferred.md](deferred.md)). A new gap gets a row, then a fix.

C23b (finding 4, the `generic` rows that aren't spells; completion.md Q150 to Q159) moved 65 of those 66 rows to `tool`. Three stay `generic`: a condition put on directly (the route itself, for a rule from outside the SRD's tables), the eight sample traps (split from the poisons: their level tables aren't built) and a swallowed creature cut free (split from Swallow: it needs a tally of damage by dealer and turn). The spell rows are C23a's.

Not counted as gaps, but the model's to remember: an area that deals damage every turn (Moonbeam and Spirit Guardians are by name; Cloudkill or a Swallow's acid is a new `save` or `damage` call each turn; with `by` on a tracked turn the tool keeps "only once per turn"), and a monster attack's rider (`condition` after the hit).

## Keeping it current

- A change that adds, removes or changes a rule edits its row in the same commit: the status, the tool and input. A plan in `docs/plans/` names the rows it closes.
- Mark a row `tool` only after confirming it in `src/`, and where it can be run, by running it through `dndTools` with the schema parsed (then add `[run]`). The README is not evidence.
- A new gap found by an app or a playtest gets a row first, then a fix.
- Recount after editing and update the table above: `grep -c '| .gap. |' docs/coverage/*.md` (and the same for `tool`, `generic`, `app`, `excluded`); `grep -c '\[run\]' docs/coverage/*.md` for the run column, less the one mention in each file's introduction. (This file's own key table and gap list match too: count the six others.)
- When the SRD text is regenerated, the line numbers move: they are a pointer for a reader, not a key.
