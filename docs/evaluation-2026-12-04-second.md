# dnd-toolset at c6a2f89: independent evaluation

Second independent evaluation (a fresh Fable agent, probing before it read earlier claims), saved here from its report. Its findings are batch C25.

## Verdict: not complete (close)

**Bar applied:** on a scene that `auditScene` passes with nothing listed, a model that follows the tool definitions and `help` (a) cannot get a free or unlimited resource, (b) can play an SRD stat block's own actions, and (c) is not left holding a rule the SRD fixes.

The library fails (a) and (b) on two findings, each a small fix. Everything else I probed held. `npm test` (919 pass), `npx tsc --noEmit` (clean) and `npm run playtest -- 200 200 461000` ("no broken rule") all pass, and the repository is untouched.

## Findings, in priority order

### 1. Action Surge and several class features are free for any creature (high)

- **Reproduction, Action Surge:** `exampleScene()` (audit `[]`), `turn` Aria (a Paladin), two Longsword attacks, then `attack {..., extraAction: true}` returns "Attack 3 of 4". Nothing is spent.
- **Reproduction, a monster:** an Adult Red Dragon mapped from its stat block (audit `[]`) made Fire Breath plus 3 Rends in round 1, and 5 Rends in each of rounds 2 and 3 (all five tried; nothing refused), all through `extraAction: true`.
- **The refusals advertise it.** Every action refusal, to any creature, ends "Only Action Surge (once a turn) gives another: extraAction: true."
- **Same pattern on the example Paladin:**
  - `effect` Rage and Reckless Attack are accepted.
  - `heal` with `source: "Second Wind"` rolls 1d10+5, and `source: "Wholeness of Body"` rolls too.
  - `save` with `source: "Stunning Strike"` goes through with no hit and no Focus.
- **Magical Cunning repeats.** A Warlock with the trait and no `uses` entry got a Pact slot back on two consecutive `regain` calls. SRD: "Once you use this feature, you can't do so again until you finish a Long Rest." The coverage row says `tool`, "once a Long Rest".
- **Cause:** a feature is spent only "when by lists it" in `uses` (`src/economy.ts`, `src/regain.ts`). `auditScene` asks for the entry only from the owning class, and never for Magical Cunning, Persistent Rage or Wild Resurgence.
- **Inconsistent:** Brutal Strike, Cunning Action, Steady Aim, Innate Sorcery and Martial Arts are refused without the trait.
- **Confidence:** certain. **Effort:** small. Refuse `extraAction`, Rage, Second Wind and the like when the creature has neither the `uses` entry nor the class, treat the once-a-rest `regain` features as one use by default, and drop the Action Surge hint for creatures that lack it.

### 2. A stat block's spell inside Multiattack or as a legendary action is refused (high)

- **SRD, Adult Red Dragon:** "The dragon makes three Rend attacks. It can replace one attack with a use of Spellcasting to cast Scorching Ray." Its legendary action is "Fiery Rays. The dragon uses Spellcasting to cast Scorching Ray."
- **Reproduction, Multiattack:** after one Rend, `attack` Scorching Ray returns "Dragon has attacked this turn: Scorching Ray takes the Magic action too." The same happens with `atWill`, with a `uses` entry carrying `replaces: true`, and with `free: true`.
- **Reproduction, legendary action:** `attack {attack: "Scorching Ray", legendaryAction: true}` returns "Scorching Ray can't be made off Dragon's turn."
- **What does work:** Commanding Presence, because Command goes through `save`.
- **Scope:** `replaces` exists only for save abilities. The "replace one attack with Spellcasting" wording appears on other SRD stat blocks too; I only ran the red dragon.
- **Docs disagree:** `docs/coverage/monsters.md` calls a mixed Multiattack `app` ("the model's reading"), but the tool refuses it. It lists `legendaryAction` on `attack` as `tool`.
- **Confidence:** certain. **Effort:** small to medium. Honour `replaces` for a spell attack, and allow a beam spell as a legendary action.

### 3. `act` casts a concentration spell without tracking concentration (medium)

- **Reproduction:** `act {action: "Magic", spell: "Fly", level: 3}` spends the slot and the action; `status` shows no concentration. The next turn, `effect` Haste goes through with nothing ended.
- **Scope:** 155 of 339 SRD spell names are known to no tool. Those with concentration include Fly, Levitate, Darkness, Fog Cloud, Silence, Gust of Wind, Wall of Force and Globe of Invulnerability.
- **Why a model hits it:** `help "act"` says `act` is for spells without concentration, but the short description a model is sent does not, and `act` does not refuse an SRD spell that needs it. The working route is `effect` with `custom {spellLevel, concentration}`.
- **Confidence:** certain. **Effort:** small. A concentration flag on `act`, or a table of SRD concentration spells that `act` refuses or records.

### 4. `free: true` bypasses every slot and turn limit, and the refusals name it (medium)

- **Reproduction:** the Paladin, with no level 3 slot, calls `save` Fireball with `free: true` and deals 8d6. A Wizard off its own turn does the same.
- The off-turn refusal text itself mentions `free: true`. The result does not say that nothing paid.
- This is the deliberate escape for untracked items, so it is a design risk, not a bug.
- **Effort:** small. Say "nothing paid (free)" in the result, and consider requiring a reason string.

### 5. Command's outcome is the model's to remember (medium-low)

- **Reproduction:** a failed Grovel returns "on its next turn ... (call condition then)". The victim's `turn` then says only "Sly's turn."
- Nothing is recorded and nothing reminds, unlike every other lasting spell I ran.
- **Effort:** small. A lasting marker that `turn` reports.

### 6. Attack spells "known by name" still need a sheet entry (low-medium)

- **Reproduction:** `help "names"` lists Guiding Bolt and Scorching Ray under `attack`. A Cleric with `spellMod` and `prof` gets "has no attack \"Guiding Bolt\"".
- `save` by name needs only `spellDc`, so the two routes differ.
- An app must map every attack spell. The README's `attacks` row implies this but does not say it.
- **Effort:** small. Build the attack from `spellMod` and `prof`, or state it in the mapping table.

### 7. Smaller points (low)

- **Crash:** `help {topic: "constructor"}` or `"__proto__"` throws a TypeError out of `execute` (`src/help.ts:80`). This was the only crash in 18,000 fuzzed calls.
- **Hex on Pact slots:** Hex with only level 3 Pact slots is refused ("no level 1 slot") until `level: 3` is given. It could take the lowest slot available.
- **`smite` needs `level`** even for the free Paladin's Smite use.
- **Stabilize needs `ability`:** `check {stabilize}` returns "Give the check's ability", though the rule fixes WIS (Medicine) and the tool already sets DC 10.
- **Indomitable after a Long Rest:** a sheet persisted with `indomitable: 0` and no `indomitableMax` stays at 0.
- **True Resurrection** is unknown to `restore`.
- **Lay on Hands at full HP** spends 5 points to heal 0.
- **Legendary Resistance** is spent by default on a half-damage save worth 7; `keepLegendary` is opt-out.
- **`fightOver: true`** is accepted with a healthy enemy in the scene.
- **Cosmetic:** `status` shows "Ghoul's Claw (by Mira)".

## What held

- **Spell numbers:** dice and upcast for 56 save spells, tabulated through `save` and compared with the SRD text, all matched. This included Ice Storm, Flame Strike, Disintegrate and Circle of Death.
- **Turn economy:**
  - one action, one Bonus Action and one slot a turn;
  - off-turn calls refused;
  - Quickened Spell with a cantrip;
  - Nick, Flurry of Blows, Steady Aim;
  - Haste and its lethargy;
  - readied Fire Bolt and Fireball, released for the Reaction;
  - an automatic hold for Shield, Deflect Attacks and Uncanny Dodge.
- **Running spells:** Spirit Guardians once a turn, Moonbeam, Web, Hold Person's repeat save, concentration saves, and concentration ending on Stunned and at 0 HP.
- **Monsters:**
  - recharge rolled at turn start;
  - legendary actions, one after each turn;
  - Legendary Resistance;
  - Ghoul paralysis "until the end of its next turn";
  - Crocodile grapple and escape;
  - Troll regeneration and its death by fire;
  - Evasion and Danger Sense.
- **Death and rests:** a natural 20, damage at 0 HP, a critical hit for two failures, massive damage, Revivify; Hit Point Dice plus CON, Arcane Recovery's limit, one-per-Short-Rest returns, Exhaustion dropping by 1.
- **Class features:** Wild Shape's CR limit, Font of Magic's limits, Innate Sorcery's +1 DC, cover, Reliable Talent, Hex doubled on a critical hit.
- **Fuzz:** 18,000 random calls on a shared scene object produced no `{error}` that changed state and no broken HP, slot or uses bounds.
- **Model-facing tools:** `status`, `help`, near-miss names and refusal texts are specific and accurate.

## Against the docs (read afterwards)

- The 2026-12-04 evaluation's findings 1, 2, 5, 7, 8 and 9 are fixed, as far as I re-ran them.
- Its finding 6 (opt-in, inconsistent checking) is my finding 1, narrowed but still open.
- `docs/coverage/` shows 0 gaps. I would reopen three rows: mixed Multiattack, legendary spell attacks, and Magical Cunning's "once".

## Adoption readiness

- **Build:** `tsc -p tsconfig.build.json` to a scratch directory, imported as `dnd-toolset` with only zod present: 212 exports, 28 tools, an attack ran.
- **Docs:** the README's Session, usage, mapping table and `example.ts` are clear, and `docs/setup.md` agrees with them. Tool definitions total 44,990 characters.
- **Before an app adopts:** fix findings 1 and 2, or its monsters get Action Surge and its dragons cannot use their stat blocks. Document finding 6 in the mapping table.

## What I did not check

- An install from GitHub, a Docker build, or a run with a real model.
- High-level features and boons, Polymorph and Shapechange forms, Metamagic beyond Quickened, Bard and Ranger features, Counterspell and Dispel Magic end to end, gear checks, Influence.
- Most `effect` spells by name (only Bless, Haste, Hold Person, Rage, Dodge and Innate Sorcery were run).

Scratch scripts are in `/home/james/.claude/jobs/95a1f1d1/tmp/c25eval/` (`s2.ts` to `s17.ts`, `fuzz.ts`, `dice.ts`, `names.ts`, `a1.ts`).
