# Deferred: rules with a fixed answer that are not being built now

The owner's call (2026-12-03, completion.md Q26): build the gaps an ordinary fight meets and the small ones (C14 to C16), and write the rest down. Each row here has status `deferred` in its coverage table. Until one is built, the rule is the model's or the app's; the last column says how to run it with what the tools have. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## Why these

| Group | Why not now |
|---|---|
| Shape-changing other than Wild Shape | needs a stat block for any creature the spell can name, and the swap back; the library holds only the SRD Beasts |
| Redirecting or sharing an attack or its damage | needs state the Scene doesn't have (duplicates, a ward that redirects targeting, a bond between two creatures) |
| A readied spell | a spell cast now and released later: a slot, concentration and a trigger the app judges |
| Features of level 17 and higher, and epic boons | rarely reached at a table |

## The rows, and how to run each meanwhile

| Rule | Meanwhile |
|---|---|
| Polymorph | the app swaps the combatant's AC, attacks, size and saves, and keeps the old ones; `effect` `custom` with `concentration` holds the spell |
| Animal Shapes | as Polymorph |
| Shapechange, True Polymorph | as Polymorph |
| Mirror Image | the model rolls a d6 for each duplicate (`roll`, from C15) before an `attack`, and doesn't call `attack` when a duplicate takes the hit |
| Sanctuary | before targeting the warded creature, `save` (WIS) for the attacker; on a failure choose another target |
| Warding Bond | `effect` `custom` for the +1 AC and saves and the Resistance; after damage, `damage` the same amount on the caster |
| Ready: a readied spell | `effect` `custom` with `concentration` holds it; cast it as the reaction later with `free: true` and spend the slot yourself |
| Beast Spells (Druid 18) | the app casts it with `by` unset and spends the slot itself |
| Indomitable Might (Barbarian 18) | read a STR check's total as at least the STR score |
| Survivor, Defy Death (Champion 18) | `death_save` with `mode: "advantage"`; a roll of 18 or 19 is read as a 20 by the app |
| Elusive (Rogue 18) | pass `mode` so no Advantage applies against the Rogue |
| Supreme Sneak (Thief 17) | after the attack, `condition` the Rogue Invisible again |
| Stroke of Luck (Rogue 20) | the app treats the failed test as a 20 and applies the result |
| Arcane Apotheosis (Sorcerer 20) | after the cast, give the Sorcery Points back |
| Eldritch Master (Warlock 20) | the app sets the Pact slots back |
| Foe Slayer (Ranger 20) | the app adds the difference of the larger die with `damage` |
| Boon of Combat Prowess | the app applies the hit's damage with `damage` after a miss |
| Boon of Fate | the app adjusts the one roll's outcome |
| Boon of Irresistible Offense | the app adds the extra damage with `damage`, and says Resistance doesn't apply |
| Boon of Spell Recall | `roll` (C15) the d4; on a 4 or the slot's level, cast with `free: true` |
