# dnd-toolset

D&D 2024 rules (SRD 5.2.1) as pure functions and as LLM tools, for solo-adventuring, obvious_mimic_runner and a future automatic playtest.

**The principle:** whenever the rules fix an answer, a tool computes and applies it. The model declares intent ("Tomas casts Eldritch Blast at the goblin") and narrates the result. It never adds dice, decides a hit or applies damage. A model that holds the rules itself gets them wrong: a missed Eldritch Blast beam dealing damage, Weapon Mastery ignored. See [docs/design.md](docs/design.md).

## What's in it

The tools (`dndTools`), each in detail below:
- Rolls: `attack` (an attack roll, resolved whole), `save` (a saving throw for one creature or many), `check` (an ability check), `initiative`, `death_save`.
- HP: `damage` (no attack roll, no save), `heal` (healing and temporary HP).
- Unarmed Strike's options: `grapple`, `shove`. Actions: `hide`.
- Class features: `focus` (a Monk's Focus Points), `wild_shape` (a Druid's Beast form), `font_of_magic` (a Sorcerer's points and slots).
- What is built, generic, the app's, excluded or still a gap, rule by rule: `docs/coverage/`.
- Dice with no target: `roll`.
- Resources off a rest: `regain` (Font of Inspiration, Wild Resurgence, Magical Cunning, Uncanny Metabolism, Persistent Rage).
- Class features by trait: `attack` `brutal`, `horde`, `peerless`, `cuttingWords`; `check` `tacticalMind`, `peerless`, `darkLuck`, `cuttingWords`; `save` `darkLuck`, `survivor`, `countercharm`; `heal` Disciple of Life, Supreme Healing, `Preserve Life` with `split`, Restoring Touch's `cure`; `damage` `slowFall`; `smite` `Eldritch Smite`; `effect` `Steady Aim`, `Innate Sorcery`; and on the sheet `Studied Attacks`, `Precise Hunter`, `Relentless Hunter`, `Remarkable Athlete`, `Tireless`, `Persistent Rage`, `Potent Cantrip`, `Sorcery Incarnate`.
- Features of level 17 and higher and the epic boons (`src/capstones.ts`, `src/boons.ts`): `strokeOfLuck` on `attack`, `check`, `save` and `death_save` (a failure's d20 becomes a 20); `attack` `prowess` (the Boon of Combat Prowess's Peerless Aim) and `cunning: "stealth"` (Supreme Sneak); `fate`, with `fatePenalty` and `save`'s `fateOn` (a Boon of Fate's 2d4 on one roll); and on the sheet `Indomitable Might` (with `scores.str`), `Survivor` (Defy Death, Heroic Rally), `Elusive`, `Foe Slayer`, `Arcane Apotheosis`, `Eldritch Master`, `Boon of Irresistible Offense` (with `scores.str` or `scores.dex`), `Boon of Spell Recall`; Beast Spells from `wild.level` 18. Each answer to a roll is asked beforehand and spent only when it changes the result.
- Modifiers the tools read off the sheet: `See Invisibility`, `Truesight`, `Blindsight`; `Great Weapon Fighting` (an attack's `twoHanded`), `Two-Weapon Fighting`, `Grappler` (`grapple` `punch`); `Dwarven Resilience`, `Fey Ancestry`, `Brave`; `Swarm`; `untrained` armor; an attack's or `save`'s `lowersMax` (Life Drain); `check` `stabilize` with a Healer's `kit`; `damage` `Power Word Kill`; `effect` `Resistance`, `Reduce`, `See Invisibility`, `Power Word Stun`.
- Wards and a readied spell (`src/wards.ts`, `src/ready.ts`): `effect` `Mirror Image`, `Sanctuary`, `Warding Bond`; `attack` `instead` (the new target if Sanctuary's save fails) and its results `mirror` and `sanctuary`; `act` `Ready` with `spell` (and `level`).
- Other actions: `act` (Dash, Disengage, Help, Ready, Search, Study, Utilize, Influence, Magic; a feature's Bonus Action or Reaction).
- `act` counts them: the turn's action (Haste's extra one takes Dash, Disengage or Utilize; `extraAction`: Action Surge), or with `bonus` the Bonus Action (`feature` or Cunning Action). Disengage (Patient Defense's and Step of the Wind's too) refuses Opportunity Attacks on the creature for the rest of its turn. Help: `target` gives the next attack roll on it by another creature Advantage; `ally` and `skill` that ally's next check. `react` also takes Stone's Endurance, Superior Hunter's Defense, and any reaction named in the target's traits with `ac`, `reduce` or `resist`. Counterspell is a save spell by name. A spell with nothing to hold on anyone (Wall of Fire, Fly) is concentrated on through `save` with `concentration` or `effect` `custom` with `concentration`. Ready with `spell` (and `level`) casts the spell now: the slot is spent, the caster's earlier concentration ends, and the spell is held with Concentration until the start of its next turn (a casting time other than an action is refused for the spells the tools know). The spell's own tool then releases it (`attack`, `save`, `effect`, `damage`, `heal`, `restore`, called as usual with the caster): the Reaction, no slot, no action; broken concentration, a Counterspell or the caster's next turn loses it; a release that gives no level is at the level readied, and Ice Knife's attack and burst are one release (one Reaction, either order). A spell with two or more beams or rays can't be released off the caster's turn, and in untracked play a released attack says `reaction: true`.
- Restoring spells: `restore` (Spare the Dying, Revivify, Raise Dead, Resurrection, Lesser and Greater Restoration).
- Reactions: `attack` with `hold` waits for the target's reaction; `react` lands it (Shield, Uncanny Dodge, Deflect Attacks, Parry, or none).
- Rests: `rest` (Short, with Hit Point Dice, or Long).
- Effects and conditions: `effect` (a spell or feature that lasts), `condition` (put on directly), `end` (concentration, an effect, a condition), `mark` (Hex, Hunter's Mark), `smite`, `inspire` (Bardic Inspiration).
- Time: `turn` (the next creature's turn, with what ends and starts then).

In detail:

- `attack`: one attack roll, resolved whole.
  - It rolls to hit against the target's AC, or takes a player's own `d20` faces (two with Advantage or Disadvantage: it refuses the wrong count and says why).
  - Only on a hit, it rolls the damage.
  - A natural 20 (or a 19 or 18 with Improved or Superior Critical) hits and doubles every damage part's dice (riders too); a natural 1 misses.
  - Each part goes through the target's resistances, vulnerabilities and immunities, then temp HP and HP take the damage.
  - Each Eldritch Blast beam is its own call, and the tool counts the beams per turn.
  - The weapon's 2024 mastery, applied by the tool:
    - Graze: a miss still deals the ability modifier.
    - Vex: the next attack roll on that creature has Advantage.
    - Sap: the creature's next attack roll has Disadvantage.
    - Slow: −10 ft Speed, recorded.
    - Topple: the tool rolls the CON save, and a failure means Prone.
    - Push: up to 10 ft, said but not moved, because the library has no distances.
    - Cleave: the result offers one more attack, made with `cleave: true`.
  - Vex and Sap reach the roll they apply to and cancel each other. `startTurn` expires them.
  - The attacker's and the target's conditions are the tool's too:
    - Advantage and Disadvantage from Blinded, Frightened, Invisible, Poisoned, Prone (Advantage within 5 ft, Disadvantage at range), Restrained, Paralyzed, Petrified, Stunned and Unconscious.
    - A hit on a Paralyzed or Unconscious creature from within 5 ft (`within5`) is a crit.
    - An attacker who can't act is refused.
    - Exhaustion is -2 per level.
  - `mode` is the model's Advantage or Disadvantage from circumstances only (`both` when it has each). The tool adds the conditions, Vex and Sap. `within5` says whether the attacker is within 5 ft, which decides Prone and the Critical Hit on a Paralyzed or Unconscious target; left out, a melee weapon and the touch spells the tool knows (Chill Touch, Shocking Grasp, Vampiric Touch) are, a ranged attack and any other spell aren't. Vex lasts to the end of the attacker's next turn (with `turn`; an app that only calls `startTurn` ends no turn, so there it lasts to the start of the one after).
  - `cover`: the target's half (+2 AC) or three-quarters (+5 AC) cover.
  - A spell attack the tool knows by name (`ATTACK_SPELLS`) takes `level`, its slot: Guiding Bolt, Chromatic Orb, Ray of Sickness, Acid Arrow, Spiritual Weapon and Vampiric Touch add their dice; Scorching Ray has 3 rays and one more a level (each its own call, counted like beams). Eldritch Blast's beams come from the caster's `level` when the attack leaves `beams` out. The attacks list carries a cantrip's dice at its caster's level.
  - Vampiric Touch and Spiritual Weapon are concentration spells: the first attack casts them. Rage refuses a spell attack. Scorching Ray's later rays keep the first one's count.
  - Its rider on a hit (on a held hit, once it lands; on a dying target too): Guiding Bolt (the next attack roll against the target before the end of the caster's next turn has Advantage, spent by that roll), Chill Touch (no HP regained until the end of the caster's next turn), Ray of Sickness (Poisoned until then), Shocking Grasp (no Opportunity Attacks until the target's turn), Ray of Frost (the Speed drop is said), Vampiric Touch (the caster regains half the damage dealt).
  - `offhand: true` (the Light weapon's extra attack) leaves a positive ability modifier off the damage, as Cleave's attack does.
  - An opportunity attack starts no turn. During a turn the app started, that's automatic. Without one, the model says `reaction: true`.
  - The economy below (reactions, legendary actions, Recharge, the Attack action's count) is kept on tracked turns only (`nextTurn`, `startTurn`): without them the library never sees a turn with no attack in it, so it couldn't give anything back. (A reaction to a held hit marks `reacted` either way.) Off a tracked turn, `reaction: true` says what is off-turn; on one, the tracker does.
  - Reactions: one a round (`reacted`). An attack off the attacker's turn and a reaction to a held hit (Shield, Uncanny Dodge) spend it; a second is refused until the start of the creature's turn.
  - `legendaryAction: true`: an attack at the end of another creature's turn (one after each) that spends one of the monster's `legendaryActions` instead of its reaction; they come back at the start of its turn.
  - A Recharge attack (its name in the attacker's `recharge`) is spent when used and refused until the d6 at the start of its turn (`nextTurn`, `startTurn`, or its first attack) brings it back. An attack with no damage roll (a breath weapon) is refused: it's a `save`. Pack Tactics (a trait) gives Advantage with `ally: true`.
  - The Attack action's attacks, for a creature with `attacksPerAction` (Extra Attack, a Multiattack's weapon attacks): each weapon attack on its own turn counts, one past the count is refused, and `extraAction: true` opens another Attack action (Action Surge, once a turn). The off-hand attack needs one of them first and is one a turn; it takes the Bonus Action unless the weapon has Nick. Without `attacksPerAction` the attacks, actions and spell slot of the turn aren't counted (the Bonus Action still is).
  - Sneak Attack (a combatant's `sneak` dice): once per turn on a Finesse or Ranged weapon's hit with Advantage, or with `ally: true` and no Disadvantage. It's the weapon's type, doubled on a crit, and never spent on a blow that drops the target by itself. `cunning` (Cunning Strike, Rogue level 5) gives up d6s: Poison (1: a CON save or Poisoned for 1 minute, saving again at the end of each turn), Trip (1: a DEX save or Prone, Large or smaller) or Withdraw (1); Devious Strikes at `level` 14: Daze (2: a CON save or only one of move, action or Bonus Action next turn), Obscure (3: a DEX save or Blinded to the end of its next turn), Knock Out (6: a CON save or Unconscious for 1 minute, a save again at the end of each of its turns, damage ends it); all at DC 8 + `checks.dex` + `prof` (not on a held hit). Against Undead Fortitude, Sneak Attack isn't held back for a blow that drops it. Improved Critical (the trait) scores a Critical Hit on a 19 and Superior Critical on an 18, which hits whatever the AC, for weapon and Unarmed Strike attacks. Halfling Luck rerolls a natural 1 on any d20 Test. Savage Attacker rolls the weapon's damage dice twice once a turn and uses the better. `heroicDamage` rerolls the lowest die of the weapon's damage with Heroic Inspiration (not spent when that die is at or above its average). Halfling Luck's reroll is the tool's, even for a player's own `d20`. `knockOut: true` on a melee attack that would reduce the target to 0 HP leaves it at 1 HP and Unconscious instead (Knocking Out a Creature): it ends at a Short Rest, on any healing, or when someone administers first aid (`check` with `stabilize`: a DC 10 Wisdom (Medicine) check), and the Unconscious condition ends its concentration.
- 0 HP and death saves, for a creature with `deathSaves` set (a PC, an important NPC: set it to `{ success: 0, fail: 0 }`): At 0 HP, damage that temporary HP soak is damage all the same.
  - Dropped to 0 HP, it's Unconscious and `dying`; damage left over that reaches its HP maximum kills it (`dead`).
  - Damage while dying is a death save failure (two from a critical hit; Unconscious makes a hit from within 5 ft one), and damage reaching its HP maximum kills. Three failures kill; a Stable creature that takes damage is dying again.
  - `death_save` (one a turn; `indomitable` rerolls a failure with the Fighter level added): d20 (Bless and Exhaustion count), 10 or higher a success, a natural 1 two failures, a natural 20 1 HP back; three successes make it `stable`. `turn` says when one is due. A player's own `d20` works as in `attack`.
  - A creature without `deathSaves` (a monster) is out at 0 HP. An app that counts death saves itself sets only `dying`: the library then lets it be attacked and counts nothing.
- `heal`: healing or temporary HP, rolled once for every target.
  - By name: Cure Wounds, Healing Word, Mass Healing Word, Mass Cure Wounds, Prayer of Healing (their dice at the slot `level`, plus `mod`, the caster's spellcasting modifier; Prayer of Healing adds none, takes 10 minutes, which the result says (not something for a fight: the library can't tell when one is over), reaches a creature once between its Long Rests, and also gives a Short Rest's benefits: call `rest` for them), Heal (70, +10 a level; it ends Blinded, Deafened and Poisoned), False Life (temporary HP, the caster's own), the Potions of Healing (Greater, Superior, Supreme).
  - Or `dice` (Second Wind: "1d10+5") or an `amount` (Lay on Hands), with `temp: true` for temporary HP.
  - A creature under Chill Touch regains no HP (temporary HP still come; Heal's conditions still end; Vampiric Touch gives nothing; a natural 20 death save is a success, no HP).
  - HP never pass the maximum; a dying creature wakes (no longer Unconscious but still Prone, its tally reset). Temporary HP don't stack: the higher stays, unless `replaceTemp` says the creature takes the new ones. A healing spell ends its caster's Hidden. A dead creature, or a monster at 0 HP, can't be healed.
- `restore`: Spare the Dying (a creature at 0 HP that isn't dead becomes Stable), Revivify (`deadMinutes` 1 at most: back with 1 HP), Raise Dead (10 days at most, not Undead: 1 HP and a -4 penalty to D20 Tests that a Long Rest lowers by 1), Resurrection (all HP, the same penalty; for a creature dead 365 days or longer its caster can't cast spells and has Disadvantage on D20 Tests until a Long Rest), Lesser Restoration (`remove`: Blinded, Deafened, Paralyzed or Poisoned) and Greater Restoration (`remove`: Exhaustion, Charmed, Petrified or HP maximum). The casting costs what it costs (slot, Magic action; Lesser Restoration is a Bonus Action). How long a creature has been dead, old age and missing body parts are the app's; a curse or an ability score reduction (Greater Restoration) too. Harm's failed save lowers the target's HP maximum by the Necrotic damage it took, never below 1 (`maxHpLoss`).
- `hold: true` on `attack` rolls a hit's damage but leaves it on `scene.pending`; the `react` tool lands it after the target's reaction: `none`, `Shield` (+5 AC, a miss below the new AC, never on a crit; the +5 stays on the target until the start of its next turn; a slot when the scene has them), `Uncanny Dodge` (halves it), `Deflect Attacks`, or `Parry` (`ac`: its stat block's bonus; a melee attack). The last three need the trait. One reaction a round. While a hit waits, another `attack` and the `turn` tool are refused, and no other tool drops it (only the library's `startTurn`, the app's own call, does), so it can't be forgotten; a hit whose creature has left the scene blocks nothing. A held hit carries no weapon mastery, Cunning Strike or smite. Parry's bonus is for that hit only.  an `{error}` from `react` leaves it waiting. (`resolvePending` is the same with a raw `kind`.)
- `save`: a saving throw for one creature or many (a spell, a trap, a breath weapon). `legendaryAction: true` makes it one of `by`'s legendary actions (`effect` takes it too), with `attack`'s limits. A monster's ability it lists (`uses` or `recharge`: Fire Breath) is its action on a counted turn, so Fire Breath and a full Multiattack don't share a turn; `replaces: true` on that `uses` or `recharge` entry (a Dragonborn's Breath Weapon, a dragon's Sleep Breath) makes it one attack of the Attack action instead.
  - Each target rolls d20 + its save bonus against the DC, with its conditions (Paralyzed, Petrified, Stunned and Unconscious fail STR and DEX saves unrolled; Restrained: Disadvantage on DEX saves), Exhaustion, and its cover on a DEX save.
  - Traits by name (`traits`): Magic Resistance (Advantage on a save against a spell or another magical effect: `spell: true` for a spell, `magical: true` for magic that isn't one; table spells and Channel Divinity count by themselves, and so do a failure's later saves), Danger Sense (DEX saves, unless it can't act), Evasion (on a DEX save for half: none on a success, half on a failure).
  - Legendary Resistance (`legendary`: uses left) turns a failure into a success, and spends a use.
  - Damage is rolled once for all the targets. A success takes half (`half: false`: none), each target's share through its own defenses.
  - A failure gives the `conditions` named, unless the target is immune or already in them. A target at 0 HP that isn't dying is skipped.
  - Topple's CON save goes through the same roll, so Exhaustion and Legendary Resistance count there too.
  - `rolls`: a player's own d20 for their character, by target, while the tool rolls everyone else's (the damage is still rolled once).
  - "Exhaustion" among the `conditions` adds a level. Legendary Resistance is kept when failing would change nothing.
  - `by` with `concentration` and/or `repeat` (and `source`, the spell's name) makes a failure's conditions last: they end with the caster's concentration, or when the target's repeat save succeeds (Entangle, Blindness, any save spell `effect` doesn't list). `until` (the start or end of `by`'s next turn: Stunning Strike), `rounds` (1 minute: 10) and `hurtEnds` (taking damage ends them: Turn Undead) time them too.
  - `by` and `source` naming a Recharge ability (Fire Breath) spend it, as an attack does.
  - `indomitable`: Fighters who reroll a failed save with their `level` added (Indomitable, while `indomitable` has a use).
  - A spell by name (`source`, with `level` for its slot and `by` for its caster) brings its own ability, damage, targets and failure (`src/spells.ts`, `SAVE_SPELLS`):
    - Cantrips: Acid Splash, Sacred Flame (cover doesn't help), Vicious Mockery (Disadvantage on the target's next attack roll before the end of its next turn). Their dice grow at the caster's `level` 5, 11 and 17.
    - Burning Hands, Dissonant Whispers (the target's reaction is spent fleeing), Entangle, Hellish Rebuke (the caster's reaction, on a tracked turn), Ice Knife's burst, Inflict Wounds, Thunderwave (the push is said).
    - Flaming Sphere, Mind Spike, Moonbeam, Shatter (a Construct: Disadvantage), Web, Call Lightning, Fireball, Hypnotic Pattern (Charmed and Incapacitated until damage), Lightning Bolt, Spirit Guardians.
    - Blight (a Plant fails), Ice Storm, Vitriolic Sphere, Cone of Cold, Flame Strike, Chain Lightning, Circle of Death, Disintegrate (0 HP is dust), Harm, Sunbeam (Blinded to the start of the caster's next turn), Finger of Death, Fire Storm, Sunburst (Blinded, a CON save each turn), Meteor Swarm.
    - Sleep: Incapacitated on the caster's concentration; a failed save at the end of its turn turns it Unconscious with no more saves, damage wakes it, and a creature with Trance or immune to Exhaustion never sleeps.
    - A feature by name: Stunning Strike (`by` the Monk): Stunned to the start of the Monk's next turn; a success halves its Speed and gives the next attack roll on it Advantage. No Magic Resistance, no slot.
    - Web and Entangle keep their caster concentrating with no one held in them. Spirit Guardians takes `damageType: "necrotic"` for an evil caster, kept on later calls. A failed Moonbeam save ends Wild Shape. In Wild Shape a concentration spell already running can still be called.
    - Each slot level above the lowest adds its dice (Fireball at 5: 10d6). Given `damage` wins and isn't scaled. `by` is needed for a cantrip's dice (its `level`) when no `damage` is given, and to spend anything of the caster's: its slot, uses, action or Metamagic. Without `by`, what reads a caster (concentration, how long a failure lasts, Hellish Rebuke's reaction) isn't tracked, and the text says so: an app keeping those itself needn't name one.
    - A concentration spell's caster concentrates from the call that casts it, whoever saves. A later call on the same spell (Spirit Guardians on a later turn, a creature entering the Web) continues it; `cast: true` is a new casting, ending the first; another concentration spell ends it.
    - The table's failure stands whatever else the call says: its conditions, how long they last, and whether concentration holds them. Legendary Resistance counts a failure's rider (Vicious Mockery, Dissonant Whispers) as a change.
- `effect`: a spell or feature that lasts, on creatures. The tools apply it from then on. Guidance (`skill`) adds its d4 to that skill's checks. Any other spell or feature that lasts goes through `custom` (a name the table doesn't know): `resist`, `ac`, `acMin`, `attack` and `save` dice, `saves`, `saveAll`, `advSaves`, `advChecks`, `against`, `own`, `immune`, `damage` (`{ dice: "+1" }`), `maxHp` (Aid: the maximum and current HP rise, and fall when it ends), `ward` (Death Ward: the first drop to 0 HP leaves 1 and ends it), `retaliate` (Fire Shield: a melee attacker within 5 ft takes it), `concentration`, `rounds` (10 = a minute) and `spellLevel` (a spell: its slot, the Magic action, concentration refused in Rage; without it a feature or item), `bonusAction`. It covers Stoneskin, Protection from Energy, Aid, Magic Weapon, Fire Shield, Death Ward and Beacon of Hope; the tool doesn't check the mods against the SRD spell, and the number of targets is the model's. Mirror Image, Sanctuary (`dc`) and Warding Bond (on another creature) are by name (`src/wards.ts`): `attack` rolls Mirror Image's d6s on every hit (a duplicate's hit reads `hit: false` with `mirror`, no damage) and Sanctuary's WIS save for the attacker before the roll (`instead`: who is attacked on a failure; left out, the attack is lost with what it cost); `save` (a spell the table knows that is aimed at creatures) and `damage` (Magic Missile) roll that save too and lose the spell on the warded creature; Sanctuary ends on its bearer's attack roll, spell or damage dealt (`save` and `damage` with `by`); every damage a creature under Warding Bond takes (after its +1 AC and saves and its Resistance to all damage) is dealt to the bond's caster too, untyped, and the bond ends when its caster drops to 0 HP or the spell is cast again on either of them (its 60 feet are the caller's: `end`).
  - Bless and Bane (±1d4 on attack rolls and saves), Shield of Faith (+2 AC), Faerie Fire (attack rolls against it have Advantage, and it gets nothing from the Invisible condition, as attacker or target), Haste (+2 AC, Advantage on DEX saves; one more action each turn, taking one attack beyond Extra Attack or Hide; Incapacitated until the end of its next turn when it ends), Heroism (immune to Frightened), Blur, Barkskin (AC at least 17), Hold Person and Hold Monster (Paralyzed), Hideous Laughter (Prone and Incapacitated, a save again with Advantage on taking damage), Invisibility (ends after the bearer's attack roll), Greater Invisibility, Enlarge (+1d4 weapon damage, Advantage on STR saves; give `dc` for an unwilling creature's CON save), Divine Favor (+1d4 radiant on weapon hits: not an Unarmed Strike or a Beast form's attacks).
  - Protection from Evil and Good (attack rolls against it by aberrations, celestials, elementals, fey, fiends and undead have Disadvantage: `Mods.foes`; and they can't make it Charmed or Frightened, through `save` or `condition` with `by`).
  - Slow (AC -2, DEX saves -2, no reactions, one attack an Attack action, a WIS save at the end of each of its turns; `Mods.saves`, `noReact`). A Slowed creature's spell with a Somatic component fails 25% of the time: yours to roll, since the tools don't know components.
  - Features and actions: Dodge, Rage (Resistance to bludgeoning, piercing and slashing; +2/+3/+4 on damage of an attack using Strength by `level` (`ability` on the attack: a Finesse weapon uses the higher of STR and DEX, a ranged one DEX unless it says `str`); Advantage on STR saves; no spells; it lasts to the end of the Barbarian's next turn and goes on only if an attack roll, a forced save or the Bonus Action (`effect` Rage again) extends it on a tracked turn, 10 minutes at most; it ends when the Barbarian can't act or drops to 0 HP, after Relentless Rage; Heavy armor ending it is the app's), Reckless Attack.
  - A save spell (Bane, Faerie Fire, Hold Person, Hideous Laughter) rolls each target's save with `dc`; a failure takes it. Target counts follow the slot `level`.
  - Each effect counts once on a creature, however many casters gave it. An effect's conditions go when it ends, unless another effect still gives them.
  - Hold Person refuses a creature whose `type` is set and isn't humanoid. An immunity an effect gives (Heroism's) ends that condition. Invisibility ends after its bearer's attack roll or a spell it casts through the tools (a spell attack, effect, mark, smite, Shield, Magic Missile through `damage` with `by`).
- Concentration (`concentrating`): a concentration spell (Hex and Hunter's Mark too) ends its caster's earlier one. Damage rolls the CON save (DC 10 or half the damage, at most 30; War Caster: Advantage) and a failure ends the spell and its effects; so do 0 HP and an Incapacitating condition. A smite's damage joins its hit's: one save against their total's DC. A spell gone from its last creature ends its concentration.
- `end`: a creature's concentration, an effect (Rage, Dodge), a mark, or a condition (Prone, when it stands up). A condition an effect holds ends with the effect instead.
- `check`: an ability check, with a skill or not. Its bonus is the skill's (`skills`: the proficient ones, Expertise included) or the ability's (`checks`). Poisoned and Frightened give Disadvantage; Exhaustion; Rage and Enlarge give Advantage on STR checks; Guidance's d4 on its skill; Reliable Talent floors a proficient skill's d20 at 10. Against a `dc`, a success can end a condition (`ends`: escaping a grapple, or an effect's Restrained, which ends that effect on it). Ending a condition (`ends`) is the creature's action: it must be able to act, on its own tracked turn (`extraAction`: Action Surge). Escaping a grapple uses the grapple's own DC (`grapple`'s, or `condition`'s `escape`) and takes only Strength (Athletics) or Dexterity (Acrobatics). That covers any condition a grapple holds (a Restrained that comes with it); a `save` whose failure is Grappled takes `escape` too. `stabilize` is the Help action on a dying creature: a DC 10 Wisdom (Medicine) check makes it Stable.
- Heroic Inspiration (`heroic`, given by `inspire` with `heroic: true`): `heroic` on `attack`, `check`, `death_save` (true) or `save` (the targets) rerolls a failed d20 (the lower one with Advantage or Disadvantage), the new roll standing; before Bardic Inspiration's die. It isn't spent when no reroll could turn the roll, nor (with Bardic Inspiration and Indomitable) on a save whose stated damage and conditions are the same either way.
- `inspire`: a Bard gives another creature its Bardic Inspiration die (`inspiration`: d6, d8 at Bard level 5, d10 at 10, d12 at 15). A later attack, save, check or death save with `inspired` adds it if that roll fails (not a natural 1), spending it; a success keeps it.
- Regeneration (`regenerate`: `{ hp, stop?, zero? }`): its HP back at the start of its turn; damage of a `stop` type (a Troll's acid and fire) switches it off on its next turn; without `zero` it needs 1 HP, with `zero` (a Troll) it stays in the fight at 0 HP, Unconscious, waking Prone when it regenerates, and dies only when it starts its turn there and doesn't regenerate. Chill Touch stops it too. It runs at every turn start (`beginTurn`: `nextTurn`, `startTurn`).
- Metamagic (`sorcery`: `{ left, max }` Sorcery Points; `metamagic`: the options it knows): `metamagic` on `save` (`by` casts), spell `attack` and `effect` spends the points and applies the option, one per spell, Empowered and Seeking joining another. Costs: Careful, Distant, Empowered, Extended, Seeking, Subtle, Transmuted, Twinned 1; Heightened, Quickened 2. Heightened: Disadvantage on the first target's save. Careful (`careful`: names, up to CHA modifier): automatic success, no damage. Empowered: up to CHA modifier dice under their average rerolled, the new ones standing. Seeking: a missed spell attack rerolls its d20 (the point is spent only then). Transmuted (`transmute`): acid, cold, fire, lightning, poison or thunder. Extended doubles `save`'s `rounds` and a counted effect's duration. Quickened makes the casting the turn's Bonus Action instead of the Magic action. Twinned raises the spell's effective level by 1, so it goes only on a spell that targets one more creature per slot level (Bless, Hold Person, Chain Lightning; on `save`, a spell the table doesn't know is taken on the app's word), and that spell takes one more creature. No attack spell qualifies. Distant and Subtle are spent and said (no distances here). A Long Rest restores the points. `effect` takes Careful (`careful`) and Heightened for its save spells. Heightened's target keeps the Disadvantage on the spell's later saves. Extended is only for a spell lasting 1 minute or longer, and gives Advantage on the saves to keep its concentration (a spell the table doesn't know is taken on the app's word). Quickened needs a casting time of an action (no reaction spell), and on a tracked turn it never shares the turn with another level 1+ spell, before or after.
- `wild_shape` (`wild`: `{ level, left }`, the Druid level and uses): an SRD Beast of CR 1 or less (`BEASTS`) within the level's CR (1/4, 1/2 at 4, 1 at 8; no Fly Speed before 8) takes the Druid's place: its AC, attacks (a Multiattack's count too), size, STR, DEX and CON, temporary HP equal to the Druid level, no spells (Concentration holds). It is a lasting effect ("Wild Shape"): half the Druid level in hours, `end` with `what: "Wild Shape"`, and it ends by itself when the Druid can't act, drops to 0 HP or dies, or rests. A Short Rest gives one use back, a Long Rest all. The Ape's Rock is a Recharge 6.
- The shape-changing spells (`effect` with `form`, the new form's name): Polymorph (a Beast of the target's `cr`, or its `level` when it has none, or lower; `dc` only for an unwilling target, which makes a WIS save), Animal Shapes (any number of willing creatures, so a `dc` is refused; a Large or smaller Beast of CR 4 or lower, one `form` for all or one each), Shapechange (the caster; any form but a Construct or an Undead, of its own `cr` or `level` or lower) and True Polymorph (creature into creature: any form of the target's `cr` or `level` or lower). A form is an SRD Beast (`BEASTS`, and `HIGH_BEASTS` for CR 2 to 8) or a stat block the app put in `Scene.forms` (a `Form`: a Combatant's own keys plus `cr`, with `hp` as its Hit Points); the model only names it.
  - The target's whole stat block is replaced (AC, attacks, saves, checks, skills, size, traits, defenses, class resources, Legendary Resistance) and kept in the effect's `was`; its HP, Hit Point Dice, conditions, concentration, death saves, `level` and `cr` stay its own, and effects on it carry over (an effect's Resistance still applies; its own `resist` goes with the stat block). On top, each spell keeps what its text says: the creature type (all but True Polymorph), INT, WIS and CHA (Animal Shapes, Shapechange), spell slots and spell attacks (Shapechange). The others bar spells. Its own limited `uses` (Action Surge, Rage, Second Wind, Lay on Hands, a Breath Weapon) stay listed in the form as `away` and are refused there, as are features its traits gave: in a form it has the form's features only.
  - The form's Hit Points become its temporary HP (replacing any it had). Polymorph ends when none are left, the damage beyond them landing on the creature's own HP; the others last at 0. Every form ends with its caster's concentration, with `end` (Dispel Magic, a target leaving Animal Shapes), on a failed save against Moonbeam, at a rest, when another form replaces it (one form at a time, a Wild Shape included), and when its bearer dies (or is at 0 HP with no death saves). Unlike a Wild Shape it stays through Incapacitated and through 0 HP while dying. The form's temporary HP go with it.
  - Calling Animal Shapes or Shapechange again for creatures already in it transforms them again: a Magic action, no slot, the temporary HP as they are. `permanent: true` (True Polymorph, after the full hour's concentration: the caller's word) makes it last until dispelled.
  - A creature with the trait `Immutable Form` is refused. True Polymorph's creature into object is a `save` call (WIS, `source: "True Polymorph"`, `concentration`, Incapacitated), and its object into creature is a combatant the app adds.
- Deflect Attacks (a trait, with `level` and `checks.dex`): `react` with `Deflect Attacks` (`resolvePending` with `{ kind: "deflect" }`) takes 1d10 + DEX modifier + level off a held hit's total damage when it includes Bludgeoning, Piercing or Slashing (any attack at level 13) and spends the reaction. Feral Instinct (a trait): Advantage on `initiative`. Aura of Protection (`effect`, `mod`: the CHA modifier, at least +1; `targets`: the creatures in range): that bonus on their saves, none while the Paladin can't act. Turn Undead (through `save`, `source: "Turn Undead"`) ends when its Cleric can't act or dies.
- Mage Armor (`effect`): while higher than its own, the target's AC starts at 13 + its `checks.dex` (read at each attack, so a Beast form's DEX counts; `mod` only for a creature with none) plus its `shield`; Shield of Faith and the like add to it. 8 hours, no concentration. A creature with `armor` is refused.
- Bonus Actions (tracked turns, the actor's own): one a turn, taken by `inspire` (Bardic Inspiration), `font_of_magic` creating a slot, `hide` with `cunning`, Second Wind and Lay on Hands through `heal`, `smite`, `attack`'s `offhand` (not with Nick, which makes it part of the Attack action) and `martialArts`, a Spiritual Weapon attack, `mark`, `wild_shape`, `heal` with `by` (Healing Word, a potion), Rage, Shield of Faith, Divine Favor and Barkskin through `effect`, Quickened Spell, and `focus`.
- `focus` (`focus`: `{ left, max }` Focus Points, all back on any rest): Flurry of Blows (1 point; two Unarmed Strikes with `attack`'s `flurry`, three at level 10), Patient Defense (Disengage; 1 point adds Dodge), Step of the Wind (Dash; 1 point adds Disengage). `save`'s Stunning Strike spends a point, once a turn.
- A beam spell is one casting: Metamagic chosen on its first beam carries to the later ones, paid once (Empowered and Seeking can join on any beam, once). Two Auras of Protection: the better counts. `cunningAlso`: a second Cunning Strike at Rogue level 11. Patient Defense with a point gives temporary HP from Monk level 10. Flaming Sphere's later call is a Bonus Action. An attack with `light` set is checked for the off-hand attack. A dead creature's place in the order still counts its timed effects down.
- The Magic action and the spell slot (a tracked turn, a creature with `attacksPerAction`; a caster with no Extra Attack sets 1): one Magic action a turn, so a spell with an action and the Attack action need Action Surge (`extraAction`), which never gives a second Magic action; and one spell slot a turn, across `save`, `attack`, `effect`, `heal`, `mark`, `smite` and `damage` (Magic Missile with `by`).
- Spell slots (`slots`: `[{ level, left, max, pact? }]`, tracked only when set): casting spends one at the level cast at, Pact Magic's first, in `attack`, `save`, `effect`, `heal` (with `by`), `mark` (`level`), `smite`, `damage` (Magic Missile with `by`) and `resolvePending`'s Shield; cantrips and a concentration spell already running spend none; `free: true` when a feature or an item pays. The tools know a spell's level from their tables; for any other leveled spell the call must give `level` (`save` with `spell: true`, a spell `attack`), or no slot is spent or counted. `rest` brings them back (all on a Long Rest; Pact Magic's on a Short Rest), with Arcane Recovery (`recover`; `arcane`). `font_of_magic` turns a slot into Sorcery Points and points into a slot.
- Limited uses (`uses`: `[{ name, left, max, back? }]`, tracked only for what is listed): `Rage` through `effect`, `Action Surge` through `extraAction`, `Second Wind` and `Lay on Hands` (a pool; `cure: "Poisoned"` for 5) through `heal` with `by` and `source`, `Channel Divinity` through Turn Undead and Divine Spark, `Bardic Inspiration` through `inspire`, a monster's X/Day by the ability's name, and a spell's own uses before a slot. `rest` brings them back by `back`; Sorcerous Restoration on a Short Rest. `hide` and Dodge take the turn's action (`cunning`: Cunning Action).
- Relentless Rage (a trait): raging, dropped to 0 HP and not killed outright, a CON save (DC 10, then 5 more each use until a rest) leaves it at twice its `level` HP.
- Undead Fortitude (a trait): dropped to 0 HP by damage that isn't Radiant or a Critical Hit, a CON save (DC 5 + the damage) leaves it at 1 HP.
- `initiative`: everyone's Initiative, a DEX check (`initiative`, else `checks.dex`; Invisible Advantage, Incapacitated or `surprised` Disadvantage), highest first. The order becomes the scene's (`order`, `round`), and `turn` with no actor follows it, skipping the dead and those out at 0 HP, and counting rounds.
- `grapple` and `shove`: an Unarmed Strike's options, each one of the Attack action's attacks on a tracked turn.
  - The target saves with STR or DEX, its better one; a player can pick (`ability`) and roll their own `d20`.
  - The DC is 8 + `checks.str` + `prof`. Martial Arts uses DEX when it's better, not in armor or with a Shield.
  - A failed grapple: Grappled, held by the attacker; the text gives the escape DC (`check` with `ends: "Grappled"`). A failed shove: Prone (`prone: true`) or a 5 ft push, said, not moved.
  - Refused for a target more than one size larger, or one already Grappled by this attacker (or already Prone, for a Prone shove). Refused off the attacker's turn on a tracked turn.
- `hide`: the Hide action, a DC 15 DEX (Stealth) check (Exhaustion, Guidance, Reliable Talent and a player's `d20` count). A success makes the creature Invisible through a "Hidden" effect. It ends at the hider's attack roll or spell, or with `end` once a WIS (Perception) check against its Stealth total (in the text) finds it. Refused off its own tracked turn.
- `rest`: a Short or Long Rest for the creatures named, each with at least 1 HP. A Long Rest also restores an HP maximum Harm lowered and lowers Raise Dead's penalty by 1.
  - Short: `spend` lists the Hit Point Dice (`hitDice`: `{ die, left, max }` per size) each creature spends, biggest first unless `die` says. Each die heals its roll + `checks.con`, at least 1.
  - Long: all HP and Hit Point Dice back, temporary HP gone, a level of Exhaustion off, concentration ended, Legendary Resistance and Indomitable back to their counts (`legendaryMax`, `indomitableMax`, recorded at the first use).
  - Either rest brings back a spent Recharge ability.
  - Spell slots in the scene come back (all on a Long Rest, Pact Magic's on a Short Rest too), and the listed uses by their `back`; what the scene doesn't list stays the app's.
- `damage`: damage with no attack roll and no save (Magic Missile, a fall, a trap), rolled once and dealt to each creature named (twice for two darts), each through its defenses, concentration and death saves. `fall` (feet) is a fall's 1d6 Bludgeoning a 10 ft (at most 20d6), landing Prone when it took any. `source: "Magic Missile"` with no `damage` is 1d4+1 Force a dart: 3 darts and one more a `level` above 1, a target named for each. With `by`, a Charmed creature's damage can't target its charmer (`save` too). A creature under Shield takes no Magic Missile damage; `shield` names the targets who cast it in answer (their reaction and a slot).
- `condition`: conditions put on directly (a hit's Grappled or Prone; Stunning Strike goes through `save`, which rolls it and spends its Focus Point), until ended or, with `by` and `until`, until the start or end of that creature's next turn. Immunities, Exhaustion as a level (6 kills), and the end of concentration as in `save`. `escape` keeps a grapple's escape DC.
  - With `by` alone, `by` holds them: Grappled by the Orc gives Disadvantage on attacks at anyone but the Orc, and ends when the Orc can't act or drops (or the grappled creature escapes: `check`'s `ends`, or `end`); Charmed by the Vampire bars attacking it.
- `turn` (`nextTurn`): the next creature's turn, in initiative order. It ends the last turn first (its creature's repeat saves: Hold Person, Hideous Laughter), then starts this one: Dodge, Shield, Vex and Sap end, Heroism gives its temporary HP (`effect`'s `mod`: the caster's spellcasting modifier), Searing Smite burns and then rolls its CON save (`smite`'s `dc`: the caster's spell save DC).
- `smite`: Divine, Searing or Shining Smite right after the caster's melee weapon hit, on that creature. Its dice are doubled when the hit was a crit, Divine Smite deals +1d8 to a fiend or undead (a combatant's `type`), and there's one smite a turn. Shining Smite's glow is an effect on the caster's concentration (attack rolls against the target have Advantage). It spends the caster's slot, or its listed `Divine Smite` use, when the scene has them (`free` when something else pays); otherwise the slot is the app's. Searing Smite lasts 10 rounds at most; Shining Smite ends the caster's earlier concentration even if its damage drops the target.
- `mark`: Hex (1d6 necrotic) or Hunter's Mark (1d6 force) on a creature. Each of the caster's hits on it adds the die. Once the creature drops to 0 HP, calling it again moves it (no slot; Hex only on a turn after the drop); called while it is up, it is a new casting. Hex's `ability` gives its creature Disadvantage on those checks.
- Pure functions: `resolveAttack`, `resolvePending`, `resolveSave`, `saveThrow`, `resolveDeathSave`, `resolveHeal`, `resolveCheck`, `resolveInitiative`, `resolveDamage`, `resolveCondition`, `resolveEffect`, `resolveEnd`, `resolveGrapple`, `resolveRest`, `resolveHide`, `resolveInspire`, `resolveWildShape`, `resolveFocus`, `resolveFontOfMagic`, `endConcentration`, `endLasting`, `concentrationSave`, `resolveSmite`, `placeMark`, `endMarks`, `nextTurn`, `startTurn`, `beginTurn`, `land`, `hurt`, `roll`, `seeded`. `EFFECTS` is the effect table; `BEASTS` and `HIGH_BEASTS` the SRD Beasts; `findForm(scene, name)` the form a name means and `formOf(scene, combatant)` the form a creature is in (a Wild Shape or a spell's).

## The Scene and the Session

The library works on its own `Scene` (`src/types.ts`): combatants with AC, HP, defenses and attacks, the marks, the masteries' effects, and the current turn. Your app keeps its own storage and supplies a `Session` per call:

```ts
interface Session {
  load(): Scene | Promise<Scene>;
  save(scene: Scene): void | Promise<void>;
  rng?: Rng; // Math.random when unset; seeded(n) for a repeatable playtest
}
```

`dndTools(getSession)` builds the tools. `getSession(ctx)` gets execute's second argument. An `{ error }` result is never saved.

What the app maps for the masteries:
- An attack's `mastery`, only when the character can use it (Weapon Mastery and its chosen weapons). D&D Beyond leaves out the rest. An attack's `ability` (a thrown Javelin's `str`) says which ability it uses, for Rage's damage.
- Its `mod`: the attack's ability modifier, already in the first damage part's dice.
- An attack's `ranged` and `finesse` (Sneak Attack and smites). A combatant's `sneak` and `type`.
- A combatant's `prof`, `saves` and `size` (Push). `saves` lists every ability's bonus, proficient or not. Topple skips a creature with no `con`; the `save` tool rolls a missing one at +0 and says so.
- A combatant's `traits` (Evasion, Danger Sense, Magic Resistance, War Caster, Reliable Talent, Improved Critical, Superior Critical, Halfling Luck, Savage Attacker, by name) and `legendary` (Legendary Resistance uses left). `onceDice`: `[{ name: "Colossus Slayer", dice: "1d8", hurtOnly: true }]`, extra damage on a weapon hit once a turn (doubled on a critical hit; `hurtOnly`: the target is missing HP).
- A combatant's `skills` (the proficient ones, with their bonus), `checks` (each ability's check bonus) and `initiative` (when it isn't `checks.dex`).
- A monster's `legendaryActions` (a round's count) and `recharge` (`[{ name: "Fire Breath", min: 5 }]`); back from the scene: `reacted`, `legendarySpent`, a recharge's `spent`.
- A PC's `deathSaves` (its tally), to have the library run its 0 HP; and back from the scene: `hp`, `tempHp`, `conditions`, `exhaustion`, `dying`, `stable`, `dead`.
- `immune` takes conditions too (`"prone"`), as a 2024 stat block's Immunities line does.
- When `mod`, `prof` or a CON save is missing, the attack still resolves and the text names the mastery it skipped.

What an app switches on. Each is tracked only when the scene has it; without it, that part stays the app's, as before:

| Set on a combatant | The tools then |
|---|---|
| `player` (on the player characters) | refuse a `d20` for a creature without it, once any creature has it: the tool rolls a monster's dice |
| `attacksPerAction` (a caster with no Extra Attack: 1) | on its tracked turn: count its attacks, its one action (Attack, Magic, Hide, Dodge; Action Surge adds one) and one spell slot a turn |
| `slots` (`[{ level, left, max, pact? }]`) | spend a slot for each leveled casting whose level they know (a table spell, or the call's `level`), refuse with none left, restore them at rests; Arcane Recovery with `arcane` |
| `uses` (`[{ name, left, max, back?, level? }]`) | spend a feature's, pool's or X/Day ability's uses by name, and restore them by `back` |
| `sorcery`, `metamagic` | apply Metamagic; Font of Magic too, with `slots` |
| `focus` | run Flurry of Blows, Patient Defense, Step of the Wind and Stunning Strike's cost |
| `wild` | run Wild Shape |
| `deathSaves` | run its 0 HP: dying, death saves, massive damage |
| `legendaryActions`, `recharge`, `regenerate`, `legendary` | run a monster's legendary actions, Recharge, Regeneration, Legendary Resistance |
| `traits`, `sneak`, `inspiration`, `heroic`, `indomitable` | apply the features they name |
| `armor`, `shield` | refuse Mage Armor for a creature in armor and add its Shield on top; refuse Martial Arts' strike with either |
| `light` (on one of its `attacks`) | check the off-hand attack against the Light property |
| `cr` (a monster's Challenge Rating; a character's `level`) | limit the form Polymorph and True Polymorph give it, and Shapechange gives itself; with neither, those spells are refused |
| `forms` (on the Scene: `[{ name, cr, hp, ac, type, size, attacks, saves, ... }]`) | let Shapechange and True Polymorph name a stat block that isn't an SRD Beast (the app's data: the model never types one) |

A Bonus Action is counted on every tracked turn (`startTurn`, `nextTurn`), whatever is set. Pass `by` to `heal`, `save` and `damage` wherever a creature does it: without it nothing of that creature's is spent. The Scene is plain JSON; keep every field the tools return (`turn`, `halves`, `concentratingAt` and the rest).

Things the app does itself:
- Call `nextTurn(scene, actorId, rng)` (or let the model call `turn`) from its initiative order, at every turn, including a turn with no attack. `startTurn(scene, actorId)` does the same without the rolls (no repeat saves, no burn, no temporary HP).
  - From then until the next call, an attack by anyone else is off-turn (an opportunity attack). It doesn't touch the actor's beams, Cleave or effects.
  - Without `startTurn`, an attack by a different actor starts that actor's turn as a fallback. When nothing attacks between two of a creature's turns (the foe only moved), the library never sees its new turn: its beams stay used and its Sap lingers.
- Keep the whole Scene the tools return: `lasting`, `effects`, `marks`, `turn` and a combatant's `concentrating` are the library's, and all JSON.
- Remove Prone (Topple's) when the creature stands up: the `end` tool, or the app's own condition tool. The library doesn't model movement.
- When concentration ends some way the library doesn't see (the caster chose to, an app-side condition), call `endConcentration(scene, caster)` (or `end`); `endMarks` still ends only marks.
- Create the Rng once (per playtest, or per encounter), not inside `getSession`. A fresh `seeded(n)` per call rolls the same dice every time.

## Using it

AI SDK (v5 and later): the tools are already in its shape. Close over the request:

```ts
import { generateText } from "ai";
import { dndTools } from "dnd-toolset";

const tools = dndTools(() => sessionFor(userId)); // per request
await generateText({ model, tools, prompt });
```

(AI SDK v7 also passes `toolsContext`, keyed by tool name, to execute as `options.context`; v6 called it `experimental_context`.)

Mastra: wrap each tool in `createTool` so execute gets Mastra's context, with `requestContext`:

```ts
import { createTool } from "@mastra/core/tools";
import type { RequestContext } from "@mastra/core/request-context";
import { dndTools } from "dnd-toolset";

const t = dndTools((ctx: { requestContext?: RequestContext }) => sessionFor(ctx.requestContext));
export const attackTool = createTool({ id: "attack", ...t.attack });
```

A Mastra Agent also accepts the AI SDK-shaped tools directly. Mastra then passes only the AI SDK call options, without `requestContext`.

## Install

A new machine: [docs/setup.md](docs/setup.md).

The repository is private: [wastrilith2k/dnd-toolset](https://github.com/wastrilith2k/dnd-toolset). The package is built on `prepare`, so a git dependency pinned to a commit works:

```
npm install dnd-toolset@github:wastrilith2k/dnd-toolset#<commit>
```

npm clones it with git (the lockfile records `git+ssh://git@github.com/...`), so a machine needs read access to the repository. In Docker, install git and give `npm ci` a token as a BuildKit secret, rewriting the SSH URL to HTTPS only in that step's environment, so no layer keeps it (solo-adventuring's `Dockerfile` does this; build with `GH_TOKEN=$(gh auth token) docker compose build`):

```dockerfile
RUN apk add --no-cache git
RUN --mount=type=secret,id=gh_token,env=GH_TOKEN \
    GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0="url.https://x-access-token:${GH_TOKEN}@github.com/.insteadOf" GIT_CONFIG_VALUE_0="ssh://git@github.com/" \
    npm ci
```

For local work on the library and an app together, `npm install ../dnd-toolset` (a link to the working tree; build it with `npm run build`). zod 4 is a peer dependency.

## Develop

```
npm test          # node --test, TypeScript run directly (Node 22.18+)
npm run typecheck
npm run build     # dist/: .js and .d.ts
npm run playtest  # seeded random fights through the tools: [fights] [steps] [first seed]
```

`test/ai-sdk.test.ts` runs the tools through `generateText` with a mock model (the AI SDK contract).

The playtest (`playtest/`, not shipped) plays random fights through `dndTools` with schema-checked inputs and the scene kept as JSON between calls, and checks after every call that the state still obeys what the library promises (resource bounds, concentration matching its effects, nothing held by a creature that can't act, and so on). `npm test` plays fights as a gate, from seed 1 (at least 60) until every tool and every rule path in `playtest/paths.ts` has been played, and fails if 400 fights aren't enough; a failure names the seed and step that replay it.

## Roadmap

See [docs/design.md](docs/design.md#roadmap-one-plan-per-slice). Done: attacks, masteries, riders, conditions, saves, lasting effects and concentration, the turn's clock, death saves and healing, checks, direct damage and conditions, initiative, reactions, legendary actions, recharge, the Attack action's attacks, the common spells by name, Grapple and Shove, rests, Hide, Stunning Strike, Sleep, Slow, Indomitable, Relentless Rage, Heroic Inspiration, falling, Regeneration, Protection from Evil and Good, Metamagic, Wild Shape, Devious Strikes, Deflect Attacks, Feral Instinct, Aura of Protection. Done since: Bonus Actions, Nick, Monk Focus Points, spell slots, limited uses, the turn's actions and a seeded playtest. Adoption by the apps waits until the library is complete (`STATUS.md`).

## Attribution

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
