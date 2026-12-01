// The rule paths the gate insists were played, not only offered: each is seen in a call that succeeded, by its input or by what its text says
// happened. A tool succeeding says little; a Cleave, a Deflect or a Seeking reroll that never landed was never checked.
import type { Move } from "./moves.ts";

type Seen = (tool: string, input: Record<string, unknown>, text: string) => boolean;
const flag = (tools: string[], key: string): Seen => (t, i) => tools.includes(t) && !!i[key];
const says = (re: RegExp): Seen => (_t, _i, text) => re.test(text);
const strikes = ["attack", "grapple", "shove"];

export const PATHS: Record<string, Seen> = {
  "off-hand attack": flag(["attack"], "offhand"),
  "Nick": says(/Nick: part of the Attack action/),
  "Cleave's second attack": flag(["attack"], "cleave"),
  "Flurry strike": flag(strikes, "flurry"),
  "Martial Arts strike": flag(strikes, "martialArts"),
  "legendary action": says(/Legendary action: \d/),
  "Action Surge": flag(["attack", "save", "effect", "heal", "grapple", "shove", "hide"], "extraAction"),
  "beam": says(/Beam [2-9] of/),
  "Sneak Attack": says(/Sneak Attack \d/),
  "Cunning Strike": says(/Cunning Strike \(/),
  "Metamagic on an attack": (t, i) => t === "attack" && !!i.metamagic,
  "Metamagic on a save": (t, i) => t === "save" && !!i.metamagic,
  "Metamagic on an effect": (t, i) => t === "effect" && !!i.metamagic,
  "free casting": flag(["attack", "save", "effect", "heal", "mark", "smite", "damage"], "free"),
  "slot spent": says(/Level \d slot spent/),
  "uses spent": says(/: \d+ of \d+ left\./),
  "Lay on Hands' cure": flag(["heal"], "cure"),
  "Arcane Recovery": says(/Arcane Recovery:/),
  "held hit": (t) => t === "app:hold",
  "Deflect Attacks": says(/Deflect Attacks:/),
  "Shield": (t, i) => t === "app:react" && i.name === "Shield",
  "recharge roll": says(/recharge \d?d6/),
  "Regeneration": says(/Regeneration: /),
  "concentration broken or replaced": says(/concentration on [^.]+ ends/),
  "dying": says(/is Unconscious and dying/),
  "Stable": says(/is Stable \(/),
  "death": says(/ dies\./),
  "a check ending a condition": flag(["check"], "ends"),
  "Undead Fortitude": says(/Undead Fortitude:/),
  "Relentless Rage": says(/Relentless Rage:/),
};

export const pathsOf = (move: Move, text: string): string[] => {
  const tool = "tool" in move ? move.tool : `app:${move.app}`;
  return Object.keys(PATHS).filter((k) => PATHS[k]!(tool, move.input, text));
};
