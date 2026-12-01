# SRD 5.2.1 audit (2026-12-01)

The built rules against the official SRD 5.2.1 PDF (<https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf>), by three read-only reviewers. It started because C6 found Twinned Spell built to the 2014 rule, with tests that agreed with the code. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

Each finding is a claim to check against the text before fixing it. Mark each fixed, or declared as a `ponytail:` ceiling with the reason.

## C7: class features, traits, Metamagic

All fixed in C7 (`docs/plans/2026-12-01-c7-srd-features.md`; `test/srd-features.test.ts`), F11 with one ceiling: the saves the library rolls by itself take no Indomitable.

| # | Finding |
|---|---|
| F1 | Rage must end on Incapacitated or 0 HP (after Relentless Rage); today it only lapses, so Resistance returns free after healing |
| F2 | Magic Resistance: repeat saves are all treated as spell saves (Cunning Strike's Poison gets Advantage); non-spell magic (Turn Undead, Divine Spark) gets none |
| F3 | Legendary actions use one use each (2024); the `cost` 1 to 3 is the 2014 rule |
| F4 | Heightened and Careful are refused on `effect`'s save spells |
| F5 | Turn Undead ends early when the Cleric is Incapacitated or dies |
| F6 | Aura of Protection is inactive while the Paladin is Incapacitated |
| F7 | Rests leave Recharge spent; a Long Rest leaves Indomitable and Legendary Resistance spent |
| F8 | Knock Out's text invents "an action to shake it awake" |
| F9 | A Monk in armor or with a Shield gets no Martial Arts DEX on grapple and shove |
| F10 | Divine Spark targets another creature, never the Cleric |
| F11 | Indomitable isn't offered on death saves or on automatic repeat and concentration saves |
| F12 | A raging caster can cast a spell the table doesn't know through `save` |
| F13 | Cunning Strike is Rogue level 5 |
| M1 | Quickened: no level 1+ spell on the same turn, before or after |
| M2 | Extended: Advantage on the concentration saves; only a duration of 1 minute or longer (refused on Fireball, Fire Bolt) |
| M3 | Heightened: Disadvantage on the target's later saves against the spell too |
| M4 | Quickened needs a casting time of an action (refused on Hellish Rebuke) |

## C8: core combat and rest rules

All fixed in C8 (`docs/plans/2026-12-01-c8-srd-core.md`; `test/srd-core.test.ts`), with the ceilings the plan lists.

| # | Finding |
|---|---|
| K1 | Escaping a grapple (`check`, `ends: "Grappled"`) takes an action and a creature that can act; the DC is the grapple's, not the model's |
| K2 | The within-5-ft condition rules (Paralyzed and Unconscious auto-crit, Prone) follow the `ranged` flag; a ranged spell without it counts as melee, and a point-blank ranged attack can't count as within 5 ft |
| K3 | Vex ends at the end of the attacker's next turn, not the start of the one after |
| K4 | At 0 HP, damage soaked by temporary HP is still damage: a death save failure, or death when it reaches the HP maximum |
| K5 | A healing spell ends its caster's Hidden |
| K6 | Petrified is immune to Poisoned |
| K7 | Ending a directly applied Unconscious leaves Prone |
| K8 | A Charmed creature can't target its charmer with damaging `save` or `damage` |
| K9 | Temporary HP don't stack, but the creature chooses which to keep (today the higher always stays) |
| K10 | `rest`'s error says "stabilize it", but no tool stabilizes a creature (Help with Medicine) |

## C9: spells and stat blocks

Fixed in C9 (`docs/plans/2026-12-01-c9-srd-spells.md`; `test/srd-spells.test.ts`), except: S2 was fixed with F6; S12 can't happen (Vampiric Touch and the marks are all concentration, so no extra damage joins its hit); S15 is said to the model and left to the app (the tools don't know components).

| # | Finding |
|---|---|
| S1 | Escaping the last Web or Entangle Restrained ends concentration, so the next save casts anew |
| S2 | (as F6) |
| S3 | Prayer of Healing: 10-minute casting, 2d8 with no modifier, a Short Rest's benefits, once per Long Rest each |
| S4 | A creature under Shield takes no Magic Missile damage, and Shield can answer it |
| S5 | The Ape's Rock is Recharge 6 and outside its two-Fist Multiattack |
| S6 | Hex and Hunter's Mark can be recast on a new target while the old one lives (a new casting); Hex moves only on a later turn than the kill |
| S7 | Hex: Disadvantage on checks with a chosen ability |
| S8 | Divine Favor boosts weapon attacks only, not Unarmed Strikes or natural attacks |
| S9 | False Life is on the caster only |
| S10 | Enlarge: an unwilling target saves (CON) |
| S11 | Protection from Evil and Good: no Charmed or Frightened from those creature types |
| S12 | Vampiric Touch heals half the Necrotic damage only |
| S13 | Spirit Guardians is Radiant or Necrotic by the caster's alignment |
| S14 | A failed Moonbeam save ends Wild Shape |
| S15 | Slow: a spell with a Somatic component fails 25% of the time |
| S16 | Searing Smite lasts 1 minute at most |
| S17 | Shining Smite ends earlier concentration even when its damage drops the target |
| S18 | Two CR ≤1 Beasts are missing: Mule, Octopus |
| S19 | Wild Shape stops casting, but a concentration spell already running can still be called (C7's review) |
| S20 | A later Vampiric Touch (or Spiritual Weapon) attack still takes Extended and spends its point for nothing (C7's re-check) |
| S21 | Sneak Attack never applies to a Petrified target: the probe for an immunity halves 1 damage to 0 (C8's review) |
| S22 | `save` with only `escape` prints "()" after the conditions, and its missing-`by` error leaves `escape` out (C8's re-check) |
