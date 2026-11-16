# Slice 18: Deflect Attacks, Feral Instinct, Aura of Protection

**Why:** the cheap rest of om_runner's Phase 6 that fits the library's state (no spell slots, no distances).

Source: SRD 5.2.1, Monk (Deflect Attacks), Barbarian (Feral Instinct), Paladin (Aura of Protection).

## Rules

- Deflect Attacks (Monk reaction): when hit by an attack whose damage includes Bludgeoning, Piercing or Slashing, reduce its total damage by 1d10 + DEX modifier + Monk level. At level 13 it takes an attack of any damage type (Deflect Energy). Reduced to 0, 1 Focus Point redirects it.
- Feral Instinct: Advantage on Initiative rolls.
- Aura of Protection: the Paladin and allies within 10 ft add the Paladin's CHA modifier (at least +1) to saving throws while the Paladin isn't Incapacitated.

## What changes

- `resolvePending`'s `Reacted` adds `{ kind: "deflect" }`: needs the `Deflect Attacks` trait, `level` and `checks.dex`; the reaction is spent like Shield's. The redirect is said, not run.
- `resolveInitiative` reads the `Feral Instinct` trait.
- `effect` knows "Aura of Protection" (`mod`: CHA modifier; `targets`: the creatures in range): `Mods.saves` on every ability. Effects' `mods` functions now get the input `mod`.

## Ponytails

- The aura has no distances (the app names the targets) and doesn't end when the Paladin can't act (`end` it).
- Focus Points, Flurry of Blows, Patient Defense and Step of the Wind aren't counted (the Bonus Action economy is slice 8's); Arcane Recovery needs spell slots, which the library doesn't track; Repelling Blast's push has no distances.

## Tests (`test/class-features.test.ts`)

Deflect at level 5 (physical only) and 13 (any type), its refusals, Feral Instinct's Advantage, the aura on a save and its +1 floor.

## Review (2026-11-16)

Fixed (slice 18; slice 17 had no defect):
- Deflect Attacks cuts the attack's total damage, not only its physical parts, and an attack with no Bludgeoning, Piercing or Slashing part is refused below level 13.
- A reaction (Deflect, Shield, Uncanny Dodge) is refused for a creature that can't act.
- Aura of Protection is `Mods.saveAll`: it reaches death saves too.

Not changed (ponytail): two Paladins' auras on one creature use the first listed (effects dedupe by name), not the better.
