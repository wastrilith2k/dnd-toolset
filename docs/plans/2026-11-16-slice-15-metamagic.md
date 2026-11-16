# Slice 15: Metamagic (Sorcerer)

**Why:** slice 5's "Next" list. A Sorcerer's Metamagic is pure bookkeeping the model gets wrong (points, which options stack, which dice reroll).

Source: SRD 5.2.1, Sorcerer, Metamagic (om_runner `src/play/arcane.ts` is the reference).

## Rules (SRD 5.2.1)

- Sorcery Points (SP) pay for each option. One option per spell, except Empowered and Seeking, which join another.
- Costs: Careful 1, Distant 1, Empowered 1, Extended 1, Heightened 2, Quickened 2, Seeking 1, Subtle 1, Transmuted 1, Twinned = the spell's level (min 1).
- Careful: up to CHA modifier (min 1) chosen creatures automatically succeed, and take no damage if they'd take half.
- Heightened: Disadvantage on the first target's save.
- Empowered: reroll up to CHA modifier (min 1) damage dice, and the new rolls stand.
- Seeking: a spell attack that missed rerolls its d20 (the new roll stands). SP are spent only on a miss.
- Transmuted: the spell's damage type becomes acid, cold, fire, lightning, poison or thunder.
- Extended: duration doubled (up to 24 hours).
- Distant, Quickened, Subtle, Twinned: spent and reported; the library has no distances, Bonus Action economy for spells, or targets to add.

## What changes

- `Combatant.sorcery: { left, max }` and `Combatant.metamagic: string[]` (the options it knows, any case).
- `src/metamagic.ts`: the table, `spendMeta` (validates and spends), `rollEmpowered` (rolls damage expressions and rerolls the lowest dice, across parts).
- `save` takes `metamagic`, `careful` (names) and `transmute` (a damage type); `by` is the caster. `attack` takes `metamagic` and `transmute`, spell attacks only. `effect` takes `metamagic` (Extended, Distant, Quickened, Subtle, Twinned).
- A Long Rest brings Sorcery Points back to max (`rest.ts`). Sorcerous Restoration (a Short Rest's half) is the app's.

## Ponytails

- Empowered rerolls only dice that rolled under their die's average, lowest first (a reroll that must stand can only help there), and only positive dice groups.
- Seeking's reroll is the tool's d20 even for a player who rolled their own.
- Sorcery Incarnate's second option, Innate Sorcery, Font of Magic's slot conversions and Sorcerous Restoration are the app's.
- Twinned: the tool charges for it; the second target is a second `attack`/`effect` call without Metamagic.

## Tests (`test/metamagic.test.ts`)

- Costs and SP spent; too few SP refused, unknown option refused, unlearned option refused; two options refused, Empowered plus another allowed.
- Heightened Disadvantage on the first target only; Careful auto-success and no damage; Empowered's rerolls on a Fireball; Transmuted's type; Extended's rounds.
- Seeking's reroll on a miss (SP spent) and nothing spent on a hit.
- An error changes nothing; Long Rest restores SP; the `save` tool schema carries the new inputs.
