# Review of docs/completion.md, Q27 to Q214 (2026-12-09)

By an independent Opus subagent, reading each entry against the SRD 5.2.1 text and the code at 4c27efd. Nothing was fixed. 153 entries (Q27–47, 50–89, 100–114, 120–131, 150–214; the other numbers were never written). **7 are wrong against the SRD, about 13 doubtful, 13 stale, 11 decisions are the owner's.** The subagent re-checked everything it lists as wrong or stale; it took the lane reviewers' word on Q124, Q125, Q126, Q131 (Guardian of Faith), Q150, Q156 and Q52.

## The owner decides (ranked by cost of being wrong; all recommended: keep)

**Answered 2026-12-10: keep, all eleven.** The alternatives below stay unbuilt.

1. **Q169** a class feature needs an owner (a `uses` entry, the trait, or the class level in `levels`). Reverses the opt-in answers of Q7, Q8, Q32 for sheets without `levels`. Alternative: a scene flag for the old free-for-all. A mapping requirement for every adopting app.
2. **Q75** `attack` holds a hit itself when the target has a usable Reaction. Alternative: hold only on `hold: true`. Touches `Scene.pending` and every prompt. (The real-model playtest: the model answered every held hit itself with one `react` call; the scripted answers never fired.)
3. **Q210** one call queue per `dndTools` value; several values or processes over one scene are the app's to serialise. Alternative: a per-scene lock (needs `Session` to name the scene).
4. **Q39** a readied spell is released by calling its ordinary tool. No `release` tool. The real-model playtest has not tested a release yet.
5. **Q179 with Q60** `free: true` is an unchecked escape hatch, off-turn too. Alternative: allow it only for a running spell's later call, or require `free: "<payer>"`.
6. **Q209** a fight ends by itself when the creatures still up in its order are all `player` or all not; `newFight` is otherwise the model's word.
7. **Q50** non-SRD stat blocks come from the app in `Scene.forms`. Alternative (additive): an inline stat block.
8. **Q170** a class level grants the SRD subclass's features (any Monk 6 has Wholeness of Body). Alternative: a `subclass` field (additive).
9. **Q160** `status` shows monsters' full numbers. Alternative: a player view (`summarize(scene, who)` narrows it already).
10. **Q166 with Q187** names within 1 or 2 letters of a known name are refused, even "Fire Ball". Alternative: `homebrew: true`.
11. **Q191** a `uses` entry for an item or feat with no `casts` pays for any spell. Alternative: require `casts`.

## Wrong against the SRD

- **Q58** a rest ends Animal Shapes. SRD: Duration 24 hours; nothing ends it at a rest. `restForms` (`src/forms.ts:221`) does, after C27's `restEnds` already ages clocks correctly. Drop the `l.left !== undefined` branch.
- **Q67** an unlisted spell or ranged attack off the caster's turn goes as a Reaction "as an Opportunity Attack does". SRD: a Reaction to make one *melee* attack. Off-turn, refuse spell and ranged attacks unless readied, a legendary action, or an earlier spell acting again (`free`, `src/tools.ts:63`; Glyph/Symbol, `src/save-names.ts:22`) (`src/attack.ts:280-308`). The real-model playtest found the same path booking any non-actor's attack on a tracked turn as that creature's Reaction (`src/attack.ts:286`): refuse it without `reaction: true` or `legendaryAction: true` (`docs/playtest-2026-12-09.md`, finding 1).
- **Q114** Aura of Protection reads `spellMod` before CHA. SRD: the Charisma modifier. A Paladin/Cleric with a WIS `spellMod` gets WIS (`src/lasting.ts:394`). Read `checks.cha` first.
- **Q127** (`src/effects-more.ts:15-16`) Calm Emotions lifts Charmed and Frightened for good. SRD: "suppressed for the duration". Needs a suppress-and-restore mechanism (also for Q150's auras). Moderate.
- **Q128** Conjure Minor Elementals' extra 2d8 should ride any attack, including spell attacks, type chosen per attack (code adds nothing to spell attacks, `src/attack.ts:532`); Magic Weapon touches one nonmagical weapon (code covers every weapon).
- **Q130** (`src/lasting.ts:527`; `src/heal.ts:170` is a stated ponytail) Beacon of Hope maximises only when every target bears it. SRD: each target regains the maximum. Maximise per bearer.
- **Q154** Divine Intervention is one Magic action whatever the spell's casting time. Today the cast spell's own action is charged (`src/freecast.ts:81-84`, and `src/tools.ts:63` FREE_TEXT teaches "the casting's action still taken"): Healing Word through it costs the Bonus Action.

**Cross-cutting, in no entry (fix before an app adopts, they change what apps map):**
- **Jack of All Trades** is folded into `checks` (`src/types.ts:90`): the 2014 rule. 2024 adds it only to skill checks using a skill you lack proficiency in. `checks` is read as the plain ability modifier in `src/sheet.ts:28,54`, the Initiative fallback (`src/checks.ts:196`) and the CHA counts, so a Bard sheet built to that comment is half a Proficiency Bonus too high on all of those (weapon attacks use `toHit`, not `checks`). `docs/coverage/classes.md:39` and the comment at `src/checks.ts:35` need the same fix.
- **Character level used as class level**: Indomitable (`src/saves.ts:114-117`, SRD: Fighter level), Deflect Attacks (`src/pending.ts:107-122`, Monk level), the Monk focus features (`src/focus.ts:65,77,78`). The same `.level` read is also at `src/death.ts:118-124` (Indomitable on a death save), `src/reactions.ts:19` (Deflect Attacks), `src/brutal.ts:20,24` (Barbarian 17), `src/attack.ts:245-248` (Cunning Strike tiers), `src/scene.ts:94-98` (Relentless Rage, Barbarian level), `src/preserve.ts:17-22` (Cleric level), `src/regain.ts:98-104` (Uncanny Metabolism), `src/direct.ts:145,163` (Slow Fall), `src/boosts.ts:15` (Peerless Skill). Right on character level, leave: `src/spells.ts:330,332`, `src/fixed.ts:67`, `src/feature-effects.ts:49`. Wrong for multiclass sheets. `classLevel()` exists (`src/sheet.ts:51`).

**The rule fixes the answer but the tool only tells the model:**
- **Q180** Command's Halt: "takes no action or Bonus Action". The marker is on the creature (`src/turns.ts:69-79`); the action is not refused.
- **Q129** Confusion's "can't take Bonus Actions or Reactions" is said each turn and enforced nowhere.

**Doubtful, low stakes:** Q152 (Giant Ancestry's Fire's Burn / Frost's Chill not doubled on a crit), Q156 (Sacred Weapon's Radiant choice dropped), Q150 (the auras end Frightened rather than suspending it; Rage is right), Q172 (Stunning Strike accepts any hit; stated ponytail), Q124 (Conjure Elemental upcast should grow the repeat 4d8), Q125, Q131 (Guardian of Faith probably `late`), Q203 (an Elf's Trance keeps consciousness), and Q36, Q42, Q47, Q54, Q65 (defensible readings, cite the SRD).

## Stale

- **Q56 is broken**: since C27 (Q208), `save` with `source: "True Polymorph"` is refused ("resolved by the effect tool", `src/save-names.ts:27-28`, `src/ready.ts:44-47`), but `src/tools.ts:482`, README line 122 and `docs/coverage/spells.md:263` still teach it. Let `save` take True Polymorph with no `form`, with a test.
- Superseded: Q32 (by Q169), Q64 (by Q178/Q212), Q65/Q68 (C22 added `spellAbility`/`spellDc`; the comment at `src/cast.ts:89` is stale), Q100 (`notSheet` on smite exists, `src/smite.ts:30`), Q102 (by `levels`, Q163/Q170; the comment at `src/sheet.ts:37-39` is stale), Q103 (by Q181), Q111 (Elemental Affinity is checked through `Combatant.affinity`, `src/fixed.ts:242`; the 2024 type is chosen at level 6), Q122 (by Q180), Q131's Stinking Cloud part (by Q196), Q164 (such a use returns on a Long Rest), Q172 (needs a `focus` pool now), Q182 duplicates Q82.
- Wording: Q192 ("held to once": Font of Inspiration pays a slot each time, Wild Resurgence is once a turn); Q214 names the Night Hag, the 24-hour Disguise Self is the Green Hag's.

## Right and current, no action

Q27–31, 33–35, 37, 38, 40, 41, 43, 45, 46, 51–53, 55, 57, 59, 61–63, 69–73, 76–78, 80–83, 87, 88, 101, 104–110, 112, 113, 120, 121, 123, 126, 151, 153, 155, 157–159, 171, 173–178, 181, 183–186, 188, 190, 193–198, 201, 202, 205, 206, 208, 212, 213. No rule involved: Q28, 66, 161–163, 165, 167, 168, 189, 199, 200, 204, 207, 211. Q27 is not costly after all (an optional field read by two features). Q88 needs an adoption note: an app that only calls `startTurn` never deals the later acid. Q44 conflicts with Q82/Q182 (Legendary Resistance never spent against Sanctuary but spent by default elsewhere): align or explain.

## The document itself

- Batch to question ranges by the commits: C17 Q27–38, C18 Q39–47, C19 Q50–59, C24 Q160–168, C25 Q169–188, C26 Q189–200, C27 Q201–214. The table rows for C17–C19 and C24–C26 name none; C27 says "Q201 to Q211"; STATUS.md disagrees.
- Q7's change note doesn't render (5 cells under a 4-column header, line 52). Supersessions are unmarked. Non-questions are mixed in (Q38, 74, 89, 107, 157). The "Costly" tags are inconsistent (Q27, Q28 tagged but cheap; Q75, Q169, Q210 untagged). A status column (open / settled / superseded by Qn) would let the owner filter to the 11 above.
