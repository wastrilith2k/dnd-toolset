# dnd-toolset: independent evaluation at 24edeb0 (2026-12-04)

By a fresh agent that did not build the library. The text below is its report as returned; its findings are its own reproductions. The scripts it names were scratch files and are not kept. Rules quoted and paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## Verdict: not complete

What is built is well built. Every spell table read against the SRD 5.2.1 text had the right numbers, and the core d20, damage, condition, death-save, rest, ward, readied-spell and shape-changing rules held when run. `npm test` (653), `tsc --noEmit` and the playtest pass. But "whenever the rules fix an answer, a tool computes and applies it" is not true yet, for four reasons:

1. The turn economy is enforced only on the actor's own tracked turn, and only for creatures the app opted in. With every switch on, a caster can still cast any number of action and Bonus Action spells on someone else's turn.
2. A class of leveled spells (Misty Step, Dimension Door, Dispel Magic, Feather Fall) cannot be cast through any tool, so their slot and action are never spent.
3. 164 of 663 coverage rows are `generic`: the model types the dice, save ability, DC and duration from memory, which is the failure the library was built to remove. Several `tool` rows do the same.
4. A monster at 0 HP can still take its turn and attack.

Most of these are small fixes. Until then, "complete" means "complete for the rules the tables know, on the actor's own turn, for an app that maps every switch".

All reproductions below were run through `dndTools` with the input schema parsed. Findings credited to `spells/` and `classes/` scripts were run by two sub-evaluators; I re-ran the ones marked with a `core/` script myself.

## Findings, in priority order

### 1. Off the actor's own turn, nothing is counted (high)

- **Reproduction** (`core/p6.ts`, `core/p7.ts`): every combatant has `attacksPerAction` and `slots`; `initiative`, then `turn` to the Ogre. On the Ogre's turn Elric calls `save` Fireball (slot spent, 31 damage), `save` Fireball again (26 damage), `heal` Cure Wounds, `damage` Magic Missile. All succeed.
- Also accepted off-turn: `effect` Bless, Shield of Faith, Dodge, Rage; `mark` Hex; `inspire`; `wild_shape`; `font_of_magic`; `heal` Healing Word and Second Wind; `save` Sacred Flame; `rest`. No reaction is spent.
- Refused correctly off-turn: `attack` (takes the reaction, then refuses a second), `act`, `hide`, `grapple`, `focus`.
- **Cause**: `src/economy.ts` `takeBonus`, `takeMagic` and `takeSlot` return early when `s.turn.actor !== by.id`. The code comment says "ponytail: off by's turn nothing is counted or refused (the app's)".
- **SRD**: "On your turn, you can move … and take one action"; a Bonus Action is taken on your turn.
- **Why it matters**: the likeliest model error is forgetting `turn`. An attack then visibly becomes a reaction; a spell goes through silently with no economy.
- **Confidence**: certain. **Effort**: small. Refuse an action or Bonus Action casting off the caster's tracked turn unless it is a held spell, a reaction spell, a legendary action or `free`.

### 2. A leveled spell with no save, attack, modifier or concentration can't be cast (high)

- **Reproduction** (`core/p11.ts`; also `spells/p2.ts`, `spells/p7.ts`):
  - `act {action: "Magic", spell: "Misty Step", level: 2, bonus: true}` returns "spell and level ready a spell: they go with the Ready action itself".
  - `effect {name: "Misty Step", custom: {spellLevel: 2, bonusAction: true}}` returns "custom changes nothing: give some mods".
  - `act {action: "Bonus Action", feature: "Misty Step"}` returns "has no Misty Step (a trait, or an entry in uses)".
  - Slots unchanged after all three.
- Dispel Magic through `end` (the route coverage gives) spends no slot and no action (`spells/p3.ts`).
- **Affected**: Misty Step, Dimension Door, Dispel Magic, Feather Fall, Teleport, Knock, Identify and the like. Coverage marks them `excluded` (positions), but the slot, the action type and one-slot-a-turn are fixed answers.
- **Confidence**: certain. **Effort**: small. A cast path on `act` (spell, level, bonus or reaction).

### 3. Non-table spells cost nothing without the right flag (high)

- `save {source: "Wall of Fire", by, ability, damage: 5d8, concentration: true}` without `spell: true` went through after the Magic action was already taken, with no slot (`spells/p1.ts`).
- `heal {dice: "4d8+15", by, level: 7, source: "Regenerate"}` spent no slot and no action, though the description says "With by, the tool spends the slot" (`spells/p5.ts`).
- An attack spell the table doesn't know, with no `level`, spends no slot (`spells/p1.ts`; this one is documented).
- Searing Smite without `dc`: the result says "at the start of each of its turns Orc takes 1d6 Fire damage", then `turn` to the Orc does nothing (`classes/b6.ts`).
- **Confidence**: certain. **Effort**: small to medium. Refuse `level` without a spend; make `heal` honour `level`; require `dc` for Searing Smite.

### 4. The model still supplies fixed numbers (high, by the principle as written)

- **`generic` rows**: 164 in all, 77 of 208 spells. Most played at levels 1 to 5 with model-typed dice, ability and duration: Command, Charm Person, Grease, Heat Metal, Spike Growth, Blindness/Deafness, Phantasmal Force, Fear, Stinking Cloud, Sleet Storm, Banishment, Wall of Fire, Black Tentacles, Confusion, Cloudkill, Insect Plague, Dominate Person, Stoneskin, Fire Shield, Aid, Death Ward. Healing spells the tool doesn't know: Mass Heal, Regenerate, Power Word Heal, Aura of Vitality (`spells/p3.ts`).
- **`tool` rows that only do bookkeeping**:
  - Second Wind accepted `dice: "5d10+50"` and rolled 86 (`core/p11.ts`, `classes/b1.ts`). SRD: "1d10 plus your Fighter level".
  - Divine Spark accepted `9d8+3` (`classes/b2.ts`). SRD: 1d8 + WIS, more dice at 7, 13, 18.
  - Turn Undead needs the model's `ability`, `conditions`, `rounds` and `hurtEnds`, and turned an Orc typed `humanoid` (`classes/b2.ts`).
  - Dragonborn Breath Weapon with no damage spent the use and dealt nothing (`classes/b3.ts`).
  - Rage and `inspire` take `level` from the call and ignore `Combatant.level`: a level 1 sheet got Rage +4 with `level: 20` and a d12 die with `level: 15`; with level omitted a level 9 sheet got +2 (`classes/b1.ts`, `b6.ts`).
- **A known spell accepts overriding dice**: `source: "Fireball"` with `damage: 20d6` rolled 20d6 (`spells/p6.ts`).
- **Spell save DC and spellcasting modifier** are typed by the model on every `save`, `effect`, `heal` and `smite` call. `Combatant` has no field for them, though `toHit` is on the sheet (read in `src/types.ts`).
- **Monster hit riders**: `wild_shape` Wolf gives `attacks: [{Bite, 1d6+2}]`, no traits, and the result never mentions Prone (`classes/b3.ts`, `b6.ts`). SRD Wolf Bite: "If the target is a Medium or smaller creature, it has the Prone condition"; the Wolf also has Pack Tactics. `Attack` has no rider field, so this applies to every Polymorph form and mapped monster.
- **Confidence**: certain on each reproduction. **Effort**: medium overall. Table rows of the existing shape; `spellDc` and `spellMod` on `Combatant`; a rider on `Attack`; read `level` from the sheet; refuse given dice for a named spell or feature.

### 5. A monster at 0 HP can still act (medium)

- **Reproduction** (`core/p2.ts`, `core/p3.ts`): `damage` 50 to the Goblin ("Goblin 0/10 HP, down"); `turn {actor: "Goblin"}` succeeds; `attack` Goblin Scimitar on Elric hits for 7. `act` Dash, `hide`, `check` and `save` with `by` also succeed. Only `effect` skips it ("is at 0 HP: skipped").
- **Cause**: `cantAct` (`src/conditions.ts`) reads `dead` and conditions; a creature without `deathSaves` at 0 HP has neither. `attack` checks the target's `inPlay`, not the attacker's.
- **SRD**: "A monster dies as soon as it drops to 0 Hit Points."
- **Confidence**: certain. **Effort**: small. Use `inPlay` for the actor.

### 6. Enforcement is opt-in per creature and silent when off (medium)

- Without `attacksPerAction`, a tracked turn counts only the Bonus Action: the Ogre attacked three times and the Wizard cast Fireball then Fire Bolt (`core/p1.ts`); two Fireballs in one turn (`classes/b3.ts`); three Bites, two Fireballs and a Dash (`spells/p4.ts`).
- The same holds for traits and pools. Reckless Attack was accepted from a Fighter with no trait, and after an attack; Stunning Strike with no hit and no Focus; Lay on Hands `amount: 500` with no pool (`core/p11.ts`, `classes/b1.ts`, `b2.ts`). Brutal Strike, Cunning Action and the `regain` features do require the trait, so the checking is inconsistent.
- This is the owner's earlier decision (completion.md Q7, Q8, Q32) and the README's switch table says it. But the model can't see which switches are on, nothing warns an app that left one out, and `test/helpers.ts`'s own fixtures have no `attacksPerAction`.
- **Confidence**: certain. **Effort**: small. Default `attacksPerAction` to 1 on a tracked turn; export a `checkScene(scene)` that lists what is not switched on.

### 7. Rules that hold only if the model remembers (medium)

- **Reactions**: a hit lands at once unless the attack call passed `hold: true`. A target with the Uncanny Dodge trait took 13, and `react` then said "No hit is waiting for a reaction" (`core/p9.ts`). The tool knows the target's traits and could hold by itself.
- **Once per turn on emanations**: Spirit Guardians damaged the same Ogre twice in one turn, 15 then 12 (`core/p11.ts`, `spells/p2.ts`). SRD: "A creature makes this save only once per turn."
- **Half-built `tool` spells**:
  - Acid Arrow: a miss reads only "Miss", and a hit has no end-of-turn 2d4 (`spells/p1.ts`). SRD: "On a miss, the arrow splashes the target with acid for half as much of the initial damage".
  - Vitriolic Sphere: no 5d4 at the end of the next turn (`spells/p6.ts`).
  - Chromatic Orb: rolled [4, 4, 2] with no leap offered (`spells/p3.ts`). SRD: "If you roll the same number on two or more of the d8s, the orb leaps".
- **Costs with no route**: the Deflect Attacks redirect and Quivering Palm cost Focus Points that no tool spends; `react` Deflect says the Monk "may spend 1 Focus Point", focus stays 2/5, and `act` refuses `feature: "Quivering Palm"` (`classes/b5.ts`). The `focus` description says "Never count Focus Points yourself".
- **Per-turn areas** (Cloudkill, a Swallow's acid) are a new call each turn; coverage says so.
- **Confidence**: certain. **Effort**: small each.

### 8. Silent acceptance of nonsense (medium)

- **Unknown keys are stripped**: `attack {advantage: true, bonusDamage: "3d6", sneakAttack: true}` resolved as a plain attack with no note (`core/p12.ts`). The JSON schema says `additionalProperties: false`, but the parse isn't strict.
- **Unknown conditions and damage types**: "Sleepy" is stored (`core/p2.ts`); "Bananas" and "paralysed" too, and damage type "banana" deals full damage (`spells/p6.ts`). Whether "paralysed" gets Paralyzed's rules was not run; by reading, it would not.
- A creature can attack itself (`core/p2.ts`).
- `turn {actor}` out of order is accepted with no note that others were skipped, and the round then advances (`core/p1.ts`, `p12.ts`).
- A Long Rest is accepted in the middle of a tracked fight and leaves `scene.turn` in place (`core/p8.ts`).
- `effect` `custom` takes anything: +10 AC, +10 attack, Resistance to all; AC reached 37 after stacking (`core/p8.ts`). Expected of a generic route, but an open door.
- `check` with a skill ignores the ability named: INT (Athletics) used the Athletics bonus (`core/p2.ts`).
- Trait names are free strings read in about 55 places with no exported list. A typo does nothing silently, and so does the SRD's own name for one trait: the SRD calls it "Luck", the library reads "Halfling Luck".
- **Confidence**: certain. **Effort**: small. `.strict()` schemas; validate the 15 conditions and 13 damage types with an explicit escape; export the trait list.

### 9. Usability by a model (medium)

- **No tool reads the state.** There is no `status` tool and no exported summary helper. The model learns HP, slots, uses, conditions and whose turn it is only from result texts and refusals, unless the app writes its own.
- **Size**: 26 tools, 77,089 characters of descriptions and JSON schemas (roughly 19,000 tokens on every request). `attack` is 3,190 characters of description with 34 inputs; `effect` 3,655; `save` 2,369 with 36 inputs.
- The descriptions were accurate where I checked them, and error messages are specific and name the fix.
- "On a tracked turn" and "a creature with counted attacks" appear in most descriptions, but the model cannot tell whether either is true.
- **Confidence**: certain on the facts; the effect on a real model is a judgement. **Effort**: small for a `status` tool; medium to trim descriptions.

### 10. Smaller rules points (low)

- Attack cantrips don't scale by level (a level 9 caster's Fire Bolt rolled the sheet's 1d10) while save cantrips do (`spells/p1.ts`). Documented as the app's, but inconsistent.
- Legendary Resistance is always spent on a failure; a dragon at 173 HP burned one to halve a 10-damage trap (`spells/p4.ts`). SRD: "it can choose to succeed instead". Arguably judgement.
- Rest recovery needs `back` on every `uses` entry; unset, a Short Rest restores nothing for Rage, Action Surge or Channel Divinity (`classes/b4.ts`).
- Superior Inspiration, Perfect Focus and Evergreen Wild Shape are `app` while Persistent Rage and Uncanny Metabolism are `regain`.
- `indomitable: ["pc"]` on a creature with no Indomitable is ignored with no note (`classes/b5.ts`).
- No Unarmed Strike unless the app lists one (`classes/b4.ts`).
- Thrown gear (Acid, Alchemist's Fire, Net, Oil) isn't counted as one of the Attack action's attacks. Not run; from the coverage row.
- A flat-damage entry ("7") deals 7 on a critical hit, so apps must map dice, not averages (`spells/p4.ts`, `p5.ts`). Correct by the rules; a mapping note.
- Character building has no coverage row: class tables, Proficiency Bonus, the Multiclass Spellcaster table. Arguably the sheet's.
- **Effort**: small each.

## The deliberate exclusions

- **Distances and positions**: a fair scope line, but it makes "complete" conditional. Ranged attacks in melee, Opportunity Attack triggers, aura and emanation membership, `within5` and `ally` are fixed answers the model supplies. Call it "complete without a grid".
- **Magic items** and **narration or judgement**: fine as exclusions. The one leak is finding 2: a positional spell's cost is not positional.

## Adoption readiness

- Building to a temporary directory with `tsc -p tsconfig.build.json --outDir` and importing the package as a consumer worked: 175 exports, `.ts` imports rewritten, `dndTools` ran an attack with only zod present (`build/use.mjs`).
- `main` equals `origin/main`, and the working tree is clean.
- `docs/setup.md` and the README install section are clear and agree with each other.
- Gaps for an app:
  - no scene validator or strict mode (finding 6);
  - no state summary for the prompt (finding 9);
  - the README is 54 KB with the switches spread across lists, and no single typed example of a fully switched-on PC and monster;
  - `test/helpers.ts`'s fixtures give an uncounted fight if copied.
- Not tried: an install from GitHub, a Docker build (no installs were allowed).

## What I checked

- **Core rules, by run** (`core/p1.ts` to `p4.ts`, `p8.ts`, `p12.ts`): 21 condition cases on attacks, saves and checks; Resistance then Vulnerability order (25 fire became 24); immunity; temporary HP not stacking; concentration DC 10 and 13, and its end on Stunned with Haste's lethargy; Exhaustion to 6 and death; death saves, a critical hit at 0 HP giving two failures, death, healing a dying creature (wakes, stays Prone); Short Rest dice and refusal of too many; Long Rest; Extra Attack and Action Surge counting; one slot a turn; half cover. All held.
- **Combinations, by run** (`core/p5.ts`, `p9.ts`, `p10.ts`): Warding Bond with a Fireball on both creatures, with Death Ward, and with its caster dropping; Mirror Image taking a hit; Polymorph (CR limit against level and CR, unwilling WIS save, overflow damage 50 on 11 temporary HP leaving 5 HP, Second Wind and Wild Shape refused in form, a Polymorph over a Wild Shape ending it); Shapechange keeping slots and casting; a readied Fireball ending Polymorph, released for the reaction with no second slot. All held.
- **Spells** (sub-evaluator): `SAVE_SPELLS`, `ATTACK_SPELLS`, `EFFECTS`, `HEALS`, `RESTORES` and smites read against the SRD for dice, save ability, half on a success, upcast, concentration and casting time: no wrong number. Run: Fireball upcast, Scorching Ray's rays, Spiritual Weapon, Slow, Hold Person's Humanoid check, Counterspell, Hypnotic Pattern, Harm, Multiattack, Recharge, legendary actions, Magic Resistance, Pack Tactics, Regeneration, Undead Fortitude.
- **Classes** (sub-evaluator), held when run: Extra Attack, Action Surge, Superior Critical; Sneak Attack conditions and Cunning Strike gates; Rage Resistance and no spells; Divine Smite, Lay on Hands pool, Aura of Protection; Flurry, Deflect Attacks maths; Metamagic costs, Font of Magic, Arcane Recovery, Pact slots, Eldritch Blast beams; Wild Shape CR gates; off-hand and Nick, Cleave, Push, Great Weapon Fighting, Savage Attacker, Halfling Luck.
- Every tool's description and schema in full; `npm test` (653 pass), `tsc --noEmit`, playtest (20 fights of 60 calls from seed 900: no broken rule).
- Earlier documents, read after my own probing: the 2026-12-02 evaluation's E1 to E10 are fixed as far as I ran them (reactions, Haste, custom effects, knock-out, the `player` marker). Findings 1, 2, 3 and 5 are not among `completion.md`'s questions; finding 6 is Q7, Q8 and Q32; a dead creature forcing a save is Q12.

## What I did not check

- Epic boons and most level 15 to 20 capstones by run (rows read only).
- Sanctuary's WIS save by run: my one Sanctuary cast was refused by the one-slot rule, correctly, and I did not repeat it.
- Metamagic, Countercharm, Cutting Words, the Life domain, Animal Shapes, True Polymorph's `permanent`, Ice Knife's two halves when readied.
- Spells of level 6 to 9 beyond the table read; the Beast tables' statistics line by line; Frightful Presence; Life Drain.
- Species save advantages (Dwarf, Elf, Halfling), Stone's Endurance, Healer's Kit, armor training, poisons beyond Basic.
- A real model driving the tools: usability is judged from the descriptions and from scripted mistakes.
- solo-adventuring's branch; completion.md Q27 to Q59 one by one.
