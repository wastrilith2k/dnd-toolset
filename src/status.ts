// The state read (C24): what a game master needs to know before the next call, from the Scene, compact. summarize gives it as data (for an
// app's prompt or screen), statusText as the text the status tool returns. It reads the scene and changes nothing.
// ponytail: nothing is hidden (the model is the game master, and an attack's result already carries a monster's HP); an app with a
// player-facing model passes who, or filters summarize's creatures itself.
import { auditScene } from "./audit.ts";
import { inPlay } from "./conditions.ts";
import { acOf } from "./lasting.ts";
import { find, names } from "./scene.ts";
import type { Combatant, Scene } from "./types.ts";

export interface CreatureStatus {
  name: string; hp: number; maxHp: number; tempHp?: number; ac: number;
  /** dead, dying (making death saves), stable, or out (at 0 HP with no death saves) */
  state?: "dead" | "dying" | "stable" | "out";
  deathSaves?: { success: number; fail: number };
  conditions: string[]; exhaustion?: number; concentrating?: string;
  /** "L1 3/4", by level; uses and pools as "Rage 1/2" */
  slots: string[]; uses: string[]; pools: string[];
  /** the lasting effects and marks on it: "Bless (by Orla, concentration)" */
  effects: string[];
  reactionSpent: boolean;
  /** what the tools don't count or check for it (audit.ts): the fields its sheet lacks, and what each means */
  notCounted: { field: string; note: string }[];
}
export interface Status {
  round?: number; order?: string[];
  /** whose turn; tracked: the turn tool started it, so the turn's economy is counted; spent: what of it is used */
  turn?: { actor: string; tracked: boolean; spent: string[] };
  /** a hit waiting for the react tool; spells readied and held */
  pending?: string; readied: string[];
  creatures: CreatureStatus[];
  /** scene-wide gaps (audit.ts) */
  notCounted: string[];
}

const frac = (x: { left: number; max: number }) => `${x.left}/${x.max}`;

function creature(s: Scene, c: Combatant, gaps: ReturnType<typeof auditScene>): CreatureStatus {
  const name = (id: string) => s.combatants.find((x) => x.id === id)?.name ?? id;
  const pools = [
    c.focus && `Focus Points ${frac(c.focus)}`, c.sorcery && `Sorcery Points ${frac(c.sorcery)}`, c.wild && `Wild Shape ${c.wild.left} left`,
    ...(c.hitDice ?? []).map((h) => `Hit Dice d${h.die} ${frac(h)}`), c.indomitable !== undefined && `Indomitable ${c.indomitable}`, c.legendary !== undefined && `Legendary Resistance ${c.legendary}`,
    c.legendaryActions && `legendary actions ${c.legendaryActions - (c.legendarySpent ?? 0)}/${c.legendaryActions}`, ...(c.recharge ?? []).map((r) => `${r.name} ${r.spent ? `spent (Recharge ${r.min}-6)` : "ready"}`),
    c.inspiration && `Bardic Inspiration die ${c.inspiration}`, c.heroic && "Heroic Inspiration", c.arcane && `Arcane Recovery ${c.arcane.used ? "used" : "ready"}`,
  ].filter((x): x is string => !!x);
  const effects = [
    ...(s.lasting ?? []).filter((l) => l.on === c.id && !l.held).map((l) => `${l.name}${l.form ? ` (form: ${l.form})` : ""}${l.by === l.on && !l.conc ? "" : ` (by ${name(l.by)}${l.conc ? ", concentration" : ""})`}`), // (C25) an effect timed by its own bearer's turns (a rider's, Command's) has no other "by"
    ...(s.marks ?? []).filter((m) => m.on === c.id).map((m) => `${m.spell} (by ${name(m.by)})`),
    ...(s.effects ?? []).filter((e) => e.on === c.id).map((e) => `${e.mastery} (by ${name(e.by)})`),
  ];
  return {
    name: c.name, hp: c.hp, maxHp: c.maxHp, ...(c.tempHp ? { tempHp: c.tempHp } : {}), ac: acOf(s, c).ac,
    ...(c.dead ? { state: "dead" as const } : c.stable ? { state: "stable" as const } : c.hp > 0 ? {} : inPlay(c) && (c.dying || c.deathSaves) ? { state: "dying" as const } : inPlay(c) ? {} : { state: "out" as const }),
    ...(c.deathSaves && c.hp <= 0 && !c.dead ? { deathSaves: c.deathSaves } : {}),
    conditions: c.conditions ?? [], ...(c.exhaustion ? { exhaustion: c.exhaustion } : {}), ...(c.concentrating ? { concentrating: c.concentrating } : {}),
    slots: (c.slots ?? []).map((x) => `L${x.level}${x.pact ? " pact" : ""} ${frac(x)}`), uses: (c.uses ?? []).map((u) => `${u.name} ${frac(u)}${u.away ? " (its true form's)" : ""}`), pools, effects,
    reactionSpent: !!c.reacted, notCounted: gaps.filter((g) => g.who === c.name).map(({ field, note }) => ({ field, note })),
  };
}

/** what of the tracked turn is spent, in the words the tools' refusals use */
function spent(s: Scene): string[] {
  const t = s.turn!, actor = s.combatants.find((c) => c.id === t.actor), per = actor?.attacksPerAction ?? 1;
  return [
    t.attacks && `Attack action (${t.attacks} of ${per * Math.max(1, t.actions ?? 1)} attacks made)`, t.magic && `Magic action (${t.magic})`, t.acted && `action (${t.acted})`, t.also && `Multiattack's ${t.alsoWhat}${t.also > 1 ? ` (${t.also} times)` : ""}`,
    t.bonus && `Bonus Action (${t.bonus})`, t.slot && `the turn's one spell slot (${t.slot})`, t.surged && "Action Surge", t.hasted && "Haste's action", t.offhand && "off-hand attack",
    t.sneak?.length && "Sneak Attack", t.smite && "smite", t.disengaged && "Disengaged",
  ].filter((x): x is string => !!x);
}

/** the scene's state; who: only these creatures (names or ids), everyone when left out */
export function summarize(scene: Scene, who?: string[]): Status | { error: string } {
  const picked: Combatant[] = [];
  for (const w of who ?? []) {
    const c = find(scene, w);
    if (!c) return { error: `No combatant "${w}". In the scene: ${names(scene)}.` };
    picked.push(c);
  }
  const gaps = auditScene(scene), t = scene.turn, name = (id: string) => scene.combatants.find((x) => x.id === id)?.name ?? id, p = scene.pending;
  return {
    ...(scene.round !== undefined ? { round: scene.round } : {}), ...(scene.order ? { order: scene.order.map(name) } : {}),
    ...(t ? { turn: { actor: name(t.actor), tracked: !!t.tracked, spent: t.tracked ? spent(scene) : [] } } : {}),
    ...(p ? { pending: `${name(p.by)}'s ${p.attack} hit on ${name(p.on)} is held (${p.parts.map((x) => `${x.amount} ${x.type}`).join(" + ")}): call react (reaction "none" lands it)` } : {}),
    readied: (scene.lasting ?? []).filter((l) => l.held).map((l) => `${name(l.by)} holds ${l.name} (level ${l.held!.level}), readied: its own tool releases it for the Reaction`),
    creatures: (who?.length ? picked : scene.combatants).map((c) => creature(scene, c, gaps)),
    notCounted: gaps.filter((g) => !g.who).map((g) => g.note),
  };
}

/** a Status as compact text: a line for the turn, one a creature, then what isn't counted (detail: each gap's sentence; else its field only) */
export function statusText(st: Status, detail = false): string {
  const lines: string[] = [];
  if (st.round !== undefined || st.order) lines.push([st.round !== undefined ? `Round ${st.round}.` : "", st.order ? `Order: ${st.order.join(", ")}.` : ""].filter(Boolean).join(" "));
  lines.push(!st.turn ? "No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted."
    : !st.turn.tracked ? `${st.turn.actor} acted last, but the turn is not tracked (call turn at every turn): actions, Bonus Actions and slots a turn are not counted.`
    : `${st.turn.actor}'s turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: ${st.turn.spent.join("; ") || "nothing yet"}.`);
  if (st.pending) lines.push(st.pending);
  lines.push(...st.readied);
  for (const c of st.creatures) {
    lines.push([
      `${c.name}: ${c.hp}/${c.maxHp} HP${c.tempHp ? ` + ${c.tempHp} temporary` : ""}${c.state ? ` (${c.state}${c.deathSaves ? `: death saves ${c.deathSaves.success} successes, ${c.deathSaves.fail} failures` : ""})` : ""}, AC ${c.ac}`,
      c.conditions.length ? c.conditions.join(", ") : "", c.exhaustion ? `Exhaustion ${c.exhaustion}` : "", c.concentrating ? `concentrating on ${c.concentrating}` : "",
      c.slots.length ? `slots ${c.slots.join(", ")}` : "", c.uses.length ? `uses ${c.uses.join(", ")}` : "", ...c.pools, c.effects.length ? `on it: ${c.effects.join(", ")}` : "", c.reactionSpent ? "Reaction spent" : "",
    ].filter(Boolean).join("; ") + ".");
  }
  const gaps = [...st.notCounted, ...st.creatures.filter((c) => c.notCounted.length).map((c) => `${c.name}: ${detail ? c.notCounted.map((n) => n.note).join("; ") : [...new Set(c.notCounted.map((n) => n.field))].join(", ")}`)];
  if (gaps.length) lines.push(`Not counted or checked by the tools (the scene lacks it: keep these yourself)${detail ? "" : ", by missing field (status with who says what each means)"}: ${gaps.join(". ")}.`);
  return lines.join("\n");
}
