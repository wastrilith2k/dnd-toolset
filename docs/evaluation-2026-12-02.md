# Independent evaluation (2026-12-02)

After C9 the builders called the library complete. A fresh evaluator on another model (Fable 5.2) judged it against the owner's goal, starting from the SRD text and the code, not from the docs, and ran the tools through their input schemas as an LLM would. Its verdict: **not yet complete**. The built parts held up (Advantage and Disadvantage, damage order, death saves, rests, the action limits); what was missing is below. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

Each row says where it is fixed. A finding stays open until its item is merged.

| # | Finding | Item |
|---|---|---|
| E1 | Reactions to a hit weren't tools (`hold`, `resolvePending`): Shield, Uncanny Dodge, Deflect Attacks, Parry | C10 (merged) |
| E2 | Haste: the tool refuses the extra action it grants and skips Incapacitated and Speed 0 when it ends | C11 (merged) |
| E3 | No lasting effect outside the 23-name table, and no tool changes defenses (Stoneskin, Protection from Energy, Aid, Death Ward, Sanctuary, Mirror Image, Warding Bond, Fire Shield, Magic Weapon, Beacon of Hope) | C11 (merged) |
| E4 | Champion's Improved Critical (19-20); Halfling Luck, Savage Attacker, Heroic Inspiration rerolling any die; once-a-turn rider dice (Colossus Slayer) lose crit doubling through `damage` | C12 (merged) |
| E5 | Rage never ends by itself (end of next turn, extended by an attack roll, a forcing save or a Bonus Action), and its damage follows "an attack using Strength", not "melee" | C11 (merged) |
| E6 | Faerie Fire doesn't take away the Invisible condition's benefit | C11 (merged) |
| E7 | The action economy counts only attacks and spells: save-based and breath legendary actions, Fire Breath then a full Multiattack | C12 (merged) |
| E8 | Knocking out (reduce to 1 HP, Unconscious); Revivify and raising the dead; stabilizing without a check (Spare the Dying); removing Exhaustion before a rest; Harm's HP-maximum reduction | C13 |
| E9 | A model can pass its own `d20` for a monster | C13 (a `player` marker) |
| E10 | No document lists which SRD class features, spells and stat-block actions are built, generic or excluded | C13 (coverage table) |
