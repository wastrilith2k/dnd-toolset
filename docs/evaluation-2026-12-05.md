# dnd-toolset at d874001: independent evaluation (C27)

Third independent evaluation (a fresh Fable agent, probing before it read earlier claims), saved here from its report. No fix batch has been started: the owner decides. Finding 1 was re-run by the coordinating session and reproduced.

## Verdict: not complete (close)

**Bar applied:** on a scene `auditScene` passes, a cooperative model following the tool definitions and `help`, wired the way the README shows, must (a) end every step with the stored scene true, (b) get no free resource, (c) be able to play an SRD stat block's own actions, and (d) not be left holding a rule the SRD fixes.

It fails (a) once, in the wiring rather than the rules, and (b) and (c) on a handful of small fixes. No wrong number against the SRD turned up in several hundred checked results.

`npm test` (988 pass), `npx tsc --noEmit` (clean) and `npm run playtest -- 200 200 511000` ("no broken rule") all pass. The repository is untouched. Scratch scripts are in `/home/james/.claude/jobs/95a1f1d1/tmp/c27eval/` (mine at the top level; `a/`, `b/`, `c/` from three parallel probes, whose top findings I re-ran).

## Findings, in priority order

### Blocks adoption

**1. Tool calls made in one model step overwrite each other (high).**
- **Repro:** `race3.ts`, through `generateText` with a mock model emitting three Scorching Ray `attack` calls in one step. All three return "Beam 1 of 3 … Ogre 61/68 HP"; the stored scene has the Ogre at 61 (21 dealt, 7 kept) and one slot spent.
- `race2.ts` shows the same with a fully synchronous in-memory Session.
- **Cause:** `execute` awaits `getSession` and `load`, runs, then saves, and the AI SDK runs a step's tool calls concurrently. Last write wins.
- **Normal play:** yes. Models batch calls (rays, Extra Attack) by default.
- Nothing in the README, `docs/setup.md`, the tool descriptions or the earlier evaluations mentions it, and the contract test only ever puts one call in a step.
- **Confidence:** certain. **Effort:** small. Chain each `dndTools` instance's executes on one promise, or document that parallel tool calls must be off.

**2. Timed effects survive rests, so the next fight's Rage is free (medium-high).**
- **Repro:** `a/s3d.ts`, `c/r2.ts`. Rage, then `rest {kind:"long", fightOver:true}`: status still shows "on it: Rage, Reckless Attack" with Rage 3/3. In the next fight `effect Rage` returns "extends its Rage", spends no use, and applies +2 damage.
- A Short Rest also leaves Bless, Blur and Haste running with concentration, plus Dodge and Nature's Veil.
- **SRD:** "The Rage lasts until the end of your next turn"; Bless is "Concentration, up to 1 minute".
- Marked `ponytail:` in `src/rest.ts`, but the rest result gives the model no cue to end them.
- **Normal play:** yes, any Barbarian whose fight ends mid-Rage. **Confidence:** high. **Effort:** small.

**3. Stat block shapes the documented mapping can't play (medium).**
- **"Makes N attacks and uses X":** `a/s12b.ts`. A Mummy with `attacksPerAction: 2` and Dreadful Glare in `actions`: after two fists, `save {source:"Dreadful Glare", by}` returns "has taken its action this turn"; `free: true` gets the same refusal. SRD: "The mummy makes two Rotting Fist attacks and uses Dreadful Glare." About 19 SRD blocks have this shape (vampire, chuul, behir, marilith, kraken and others).
- **X/Day "level N version":** `b/c2.ts`. The SRD Mage's "2/Day Each: Fireball (level 4 version)", mapped as `uses` plus `versions`, returns "no level 4 slot left". It works only with an undocumented `level: 4` on the `uses` entry, and `auditScene` passes the broken mapping.
- **Vampire's Charm** (a Bonus Action casting Charm Person) is refused by name.
- **Normal play:** yes for an app with monsters. **Effort:** small to medium.

**4. `save` casts spells free when the name is not one it knows (medium).**
- **Another tool's spell:** `b/u3.ts`. `save {source:"Hold Person", by, targets, ability:"wis", dc:18, conditions:["Paralyzed"]}` returns "gob is Paralyzed", with no slot, action, concentration or repeat save. The errors lead there ("Give dc", then "Give the save's ability"); `damage` and `act` redirect to the right tool, `save` doesn't.
- **An SRD spell no tool knows:** `b/u2.ts`. Tsunami with typed dice and no `level` deals 6d10 at no cost, and Gust of Wind follows on the same turn. About 35 SRD spells are in this state (Bestow Curse, Levitate, Wall of Stone and others), though `SRD_SPELLS` already lists them.
- **Normal play:** plausible; one forgotten `level`, or following the error text. **Effort:** small.

### Fix soon, but an app can start without them

**5. `initiative {who:[newcomer]}` mid-fight replaces the whole order (medium).** `s6.ts`: after it, the order is "Goblin 2" alone, turn tracking is gone, and `turn` cycles that one creature. Normal play when reinforcements arrive. Small.

**6. Shapechange drops `spellDc`, `spellMod` and `spellAbility` (medium).** `c/p5.ts`: the result says "it can still cast its spells", then Fireball returns "no spell save DC … give dc" and any typed DC is accepted. SRD: "If you have the Spellcasting feature, you retain it too." Level 17+ only. Small.

**7. Wholeness of Body and Tireless take no action (medium).** `a/s4c.ts`: both can be used twice a turn, off-turn, and on another creature. SRD: "As a Bonus Action…" and "As a Magic action…". Uses are still spent. Small.

**8. Smaller gaps a normal game meets (medium-low, each small).**
- **Wild Shape uses are two pools:** `wild.left`, and a `uses` entry for Wild Companion (`c/d4.ts`). Mapped the README way, Wild Companion is refused; mapped both ways, uses double.
- **Wild Shape keeps the Druid's skills:** a Wolf form hides at +2 where the Beast has +4 (`ponytail:`, but unsaid in the result).
- **Potent Spellcasting** adds nothing to an attack cantrip built from the table (`c/z1.ts`: Produce Flame 2d8, no WIS).
- **Aura of Protection** is not applied to the Paladin itself from the trait; only after an `effect` call (`a/s7b.ts`).
- **Ready with Scorching Ray** spends the slot and can never be released (`a/s10.ts`).
- **A Warlock's spells** are refused until the model types the pact slot's level; only `mark` picks it.

**9. Low.**
- **Cooperative model, occasionally:**
  - A stat action's "can't take this action again until the start of its next turn" (Lich's Disrupt Life, `lich2.ts`) is not held.
  - Reckless Attack is accepted after the first attack.
  - Persistent Rage, Uncanny Metabolism and Magical Cunning work mid-turn.
  - Sorcerous Restoration needs an unaudited `uses` entry.
  - Nature Magician is missing, though coverage says "as Wild Resurgence".
  - `save` with Power Word Kill returns "Give dc" rather than pointing to `damage`.
  - A ranged attack with `within5: true` gets no Disadvantage (coverage lists this as excluded).
- **Unusual input only:**
  - `arcane: true` instead of `{level}` crashes `rest` with a TypeError; `auditScene` doesn't check shapes.
  - `damage` accepts dice "-5".
  - An unknown skill name rolls silently.
  - Any attack can be a legendary action.

## What held

- **Fuzz:** about 450,000 schema-valid random calls, in and out of tracked fights. No crash, no `{error}` that changed state, no HP, slot or uses bound broken.
- **Core rules:** every condition's effect on attacks, saves and checks; Exhaustion; cover; resistance before vulnerability; massive damage; death saves; Raise Dead's penalty; falls.
- **Turn economy:** one action, Bonus Action and slot a turn; Nick; Action Surge once a turn; opportunity attacks; Shield held and resolved; skipped-turn notes. Legal patterns (Bonus Action spell plus cantrip, reaction spells off-turn, potions) were not refused.
- **Earlier evaluators' unchecked ground:**
  - All ten Metamagic options and Font of Magic.
  - Counterspell and Dispel Magic end to end.
  - About 75 save spells, 45 effect spells and 17 attack spells against the SRD text.
  - Polymorph, True Polymorph, Animal Shapes and Wild Shape, with exact reverts.
  - 18 Beast stat blocks.
  - Epic boons and capstones.
  - Gear DCs and Influence.
  - Bard, Ranger, Rogue, Monk and Barbarian features to level 20.
  - An Adult Red Dragon and a Lich with legendary actions and at-will spell versions.
- **Earlier findings re-run:** features need an owner, dragon swaps work, `act` tracks Fly's concentration, `free` says nothing paid, attack spells build from `spellMod`.

## Adoption readiness

- **Build:** `tsc -p tsconfig.build.json` to a scratch directory gave 144 files, 219 exports and 28 tools; `exampleScene()` ran an attack and `auditScene` returned `[]`. The in-repo `dist/` is stale (90 files) but gitignored and rebuilt on `prepare`.
- **Docs:** the README, mapping table and `docs/setup.md` agree with the code. Tool definitions are about 40,700 characters with schemas.
- **Missing from the docs:** the parallel-call hazard (1), the `arcane` shape, and how to map the stat block shapes in 3.
- **Coverage:** `docs/coverage/` shows 0 gaps. I would reopen Multiattack ("and uses"), Archdruid, Shapechange's casting, and the rest rows.

## Decision

Fix 1 to 4 before an app adopts; each is small, and 1 corrupts state in ordinary play. Items 5 to 9 can be fixed as an app meets them. After 1 to 4 I would call it done.

## Not checked

- An install from GitHub, a Docker build, or a run with a real model.
- Mastra's tool execution order.
- Greater Divine Intervention, Wish, and Counterspell against a legendary-action spell.
- Known Forms count and True Polymorph into an object.
- Searing and Shining Smite, and Hex in play.
- More than one or two seeds per scripted fight.
