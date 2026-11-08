# Slice 10: Grapple and Shove

**Why:** they are the commonest things a melee character does besides an attack, and the model was building them from `save` plus
`condition` by hand: picking the target's save, working out the DC, remembering who holds the grapple.

## What changes

- `src/unarmed.ts`, `resolveGrapple`: an Unarmed Strike's Grapple or Shove option.
  - The target saves with STR or DEX, its better one (a player can pick, `ability`, and roll their own `d20`). The DC is 8 + `checks.str` + `prof`;
    Martial Arts uses DEX when it's better.
  - A failed grapple: Grappled, held by the attacker (`condition`'s `by`: Disadvantage on attacks at anyone else; it ends when the attacker can't act
    or the creature escapes with `check`'s `ends`). The text gives the escape DC.
  - A failed shove: Prone (`shove: "prone"`), or a 5 ft push, said and not moved (`"push"`).
  - Refused when:
    - the target is more than one size larger;
    - the target is already Grappled by this attacker, or already Prone for a Prone shove;
    - the target is immune;
    - the attacker can't act, or has no STR or prof in the scene;
    - on a tracked turn, it isn't the attacker's turn.
  - On a tracked turn, a grapple or shove counts as one of the Attack action's attacks (`countAttack`, taken out of `attack.ts`).
- Tools: `grapple` and `shove` (`prone: true` or a push).

## Ponytails

- No grapple or shove as an opportunity attack (2024 allows an Unarmed Strike there).
- The attacker's free hand is the app's to check.
- Dragging a grappled creature is narration.

## Tests (`test/unarmed.test.ts`)

- The target's better save, the DC, Grappled with its escape DC, its Disadvantage, escaping by a check.
- A shove to Prone, a push, already Prone.
- The size limit, no prof, not the attacker's turn, a player's pick and d20.
- The Attack action's count; Martial Arts' DC.
- Both tools through a Session.

## Review (2026-11-07)

Fixed:
- Slow's one attack per Attack action counts a grapple or shove.
- A grapple or shove clears the last hit, so no smite follows it.
- Charmed bars grappling or shoving the charmer.

The target's "better save" is picked by its bonus alone (ponytail).
