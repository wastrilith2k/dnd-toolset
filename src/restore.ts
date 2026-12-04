// The restoring spells (2024): Spare the Dying (a creature at 0 HP becomes Stable), Revivify, Raise Dead and Resurrection (a dead creature returns to
// life; the last two with a -4 penalty to D20 Tests that Long Rests wear off), Lesser Restoration (one condition) and Greater Restoration (an
// Exhaustion level, Charmed or Petrified, or an HP maximum reduction). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the
// Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has, title } from "./conditions.ts";
import type { Rng } from "./dice.ts";
import { takeBonus, takeMagic } from "./economy.ts";
import { cureConditions, endLasting, entry, reveal } from "./lasting.ts";
import { find, names } from "./scene.ts";
import { castSlot } from "./slots.ts";
import { heldLevel } from "./ready.ts";
import type { Outcome, Scene } from "./types.ts";

type Kind = "stable" | "revive" | "lesser" | "greater";
/** level: the spell's (0: a cantrip); minutes: how long a creature may have been dead; hp: what it returns with ("all": its maximum); penalty: the -4
 * to D20 Tests; bonus: its casting time is a Bonus Action; slow: its casting time is 1 hour */
export const RESTORES: Record<string, { name: string; level: number; kind: Kind; minutes?: number; hp?: number | "all"; penalty?: number; undead?: true; bonus?: true; slow?: true }> = {
  "spare the dying": { name: "Spare the Dying", level: 0, kind: "stable" },
  "revivify": { name: "Revivify", level: 3, kind: "revive", minutes: 1, hp: 1 },
  "raise dead": { name: "Raise Dead", level: 5, kind: "revive", minutes: 10 * 24 * 60, hp: 1, penalty: 4, undead: true, slow: true },
  "resurrection": { name: "Resurrection", level: 7, kind: "revive", minutes: 100 * 365 * 24 * 60, hp: "all", penalty: 4, undead: true, slow: true },
  // (C25) "dead for no longer than 200 years ... revived with all its Hit Points ... If the creature was Undead, it is restored to its
  // non-Undead form": no penalty, and no bar on an Undead
  "true resurrection": { name: "True Resurrection", level: 9, kind: "revive", minutes: 200 * 365 * 24 * 60, hp: "all", slow: true },
  "lesser restoration": { name: "Lesser Restoration", level: 2, kind: "lesser", bonus: true },
  "greater restoration": { name: "Greater Restoration", level: 5, kind: "greater" },
};
export const RESTORE_SPELLS = Object.values(RESTORES).map((x) => x.name);

/** caster's spell on target. deadMinutes: how long it has been dead (Revivify: 1 or less; Raise Dead: 10 days; Resurrection: a century); remove: Lesser
 * Restoration's condition (Blinded, Deafened, Paralyzed, Poisoned) or Greater Restoration's effect (Exhaustion, Charmed, Petrified, HP maximum). ponytail:
 * how long it has been dead, a death of old age and missing body parts are the app's; Greater Restoration's curses and ability scores too */
export interface RestoreInput { caster: string; target: string; spell: string; level?: number; deadMinutes?: number; remove?: string; free?: boolean; extraAction?: boolean }

export function resolveRestore(scene: Scene, input: RestoreInput, rng: Rng = Math.random): Outcome<{ spell: string; target: string; text: string }> {
  const s = structuredClone(scene), sp = entry(RESTORES, input.spell), by = find(s, input.caster), on = find(s, input.target);
  if (!sp) return { error: `${input.spell.slice(0, 30)} isn't a restoring spell this tool knows: ${RESTORE_SPELLS.join(", ")}.` };
  if (!by) return { error: `No combatant "${input.caster}". In the scene: ${names(s)}.` };
  if (!on) return { error: `No combatant "${input.target}". In the scene: ${names(s)}.` };
  const stuck = cantAct(by);
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
  if (by.untrained) return { error: `${by.name} wears armor without training: it can't cast spells.` };
  const mute = (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells);
  if (mute) return { error: `${by.name} is in a ${mute.name}: it can't cast spells.` };
  const level = input.level ?? heldLevel(s, input.caster, sp.name) ?? sp.level;
  if (sp.level && (!Number.isInteger(level) || level < sp.level || level > 9)) return { error: `${sp.name} takes a level ${sp.level} or higher slot.` };
  let text = "";
  switch (sp.kind) {
    case "stable":
      if (on.dead) return { error: `${on.name} is dead: ${sp.name} is for a creature at 0 HP that isn't.` };
      if (on.hp > 0) return { error: `${on.name} has ${on.hp} HP: ${sp.name} is for a creature at 0 HP.` };
      if (on.stable) return { error: `${on.name} is Stable already.` };
      on.stable = true;
      if (on.deathSaves) on.deathSaves = { success: 0, fail: 0 };
      text = `${on.name} is Stable (still at 0 HP and Unconscious).`;
      break;
    case "revive": {
      if (!on.dead) return { error: `${on.name} isn't dead: ${sp.name} is for a creature that has died.` };
      if (input.deadMinutes === undefined) return { error: `${sp.name} needs deadMinutes: how long ${on.name} has been dead (it can be up to ${sp.minutes} minutes).` };
      if (input.deadMinutes > sp.minutes!) return { error: `${sp.name} reaches a creature dead ${sp.name === "Revivify" ? "a minute" : sp.name === "Raise Dead" ? "10 days" : sp.name === "True Resurrection" ? "200 years" : "a century"} at most: ${on.name} has been dead ${input.deadMinutes} minutes.` };
      if (sp.undead && /^undead$/i.test(on.type ?? "")) return { error: `${sp.name} can't revive a creature that was Undead when it died.` };
      endLasting(s, (l) => l.on === on.id && l.name === "Knocked Out"); // (it died while knocked out)
      endLasting(s, (l) => l.on === on.id && !!l.penalty); // a new revival's penalty replaces the old
      if (on.exhaustion) { on.exhaustion -= 1; if (!on.exhaustion) delete on.exhaustion; } // it returns with 1 fewer Exhaustion level
      delete on.dead;
      delete on.dying;
      delete on.stable;
      if (on.deathSaves) on.deathSaves = { success: 0, fail: 0 };
      on.hp = sp.hp === "all" ? on.maxHp : Math.min(on.maxHp, sp.hp!);
      // it wakes; Raise Dead and Resurrection also neutralize the poisons of its death (an effect that holds a condition ends with it: cureConditions)
      cureConditions(s, on, sp.penalty ? ["Unconscious", "Poisoned"] : ["Unconscious"]);
      if (sp.penalty) s.lasting = [...(s.lasting ?? []), { name: "Back from the dead", by: on.id, on: on.id, penalty: sp.penalty, mods: { attack: `-${sp.penalty}`, save: `-${sp.penalty}`, check: { dice: `-${sp.penalty}` } } }];
      // Resurrection for a creature dead 365 days or longer taxes its caster: no spells and Disadvantage on D20 Tests until a Long Rest
      const toll = sp.name === "Resurrection" && input.deadMinutes >= 365 * 24 * 60;
      if (toll) s.lasting = [...(s.lasting ?? []), { name: "Resurrection's toll", by: by.id, on: by.id, noSpells: true, untilRest: true, mods: { d20dis: true } }];
      text = `${toll ? `${by.name} is taxed: no spells and Disadvantage on D20 Tests until a Long Rest. ` : ""}${on.name} returns to life with ${on.hp} HP${sp.penalty ? `, a -${sp.penalty} penalty to D20 Tests that falls by 1 at each Long Rest` : ""}.${sp.slow ? ` ${sp.name} takes an hour to cast: not during a fight.` : ""}`;
      break;
    }
    case "lesser": {
      const k = input.remove?.trim().toLowerCase();
      if (!k || !["blinded", "deafened", "paralyzed", "poisoned"].includes(k)) return { error: "Lesser Restoration ends one of Blinded, Deafened, Paralyzed or Poisoned: name it in remove." };
      if (!has(on.conditions, k)) return { error: `${on.name} isn't ${title(k)}.` };
      text = cureConditions(s, on, [title(k)]).trim();
      break;
    }
    case "greater": {
      const k = input.remove?.trim().toLowerCase();
      if (!k || !["exhaustion", "charmed", "petrified", "hp maximum"].includes(k)) return { error: "Greater Restoration removes one effect: name it in remove (Exhaustion, Charmed, Petrified or HP maximum). A curse or an ability score reduction is the app's." };
      if (k === "exhaustion") {
        if (!on.exhaustion) return { error: `${on.name} has no Exhaustion.` };
        on.exhaustion -= 1;
        if (!on.exhaustion) delete on.exhaustion;
        text = `${on.name}'s Exhaustion is ${on.exhaustion ?? 0}.`;
      } else if (k === "hp maximum") {
        if (!on.maxHpLoss) return { error: `${on.name}'s HP maximum hasn't been reduced.` };
        on.maxHp += on.maxHpLoss;
        text = `${on.name}'s HP maximum is back to ${on.maxHp}.`;
        delete on.maxHpLoss;
      } else {
        if (!has(on.conditions, k)) return { error: `${on.name} isn't ${title(k)}.` };
        text = cureConditions(s, on, [title(k)]).trim();
      }
      break;
    }
  }
  // the casting: the Bonus Action or the Magic action, and a slot above a cantrip
  const turn = by && sp.bonus ? takeBonus(s, by, sp.name, input.free) : sp.slow ? undefined : takeMagic(s, by, sp.name, input.extraAction, input.free);
  if (turn) return turn;
  const slot = castSlot(s, by, sp.name, sp.level ? level : 0, rng, input.free, sp.level);
  if ("error" in slot) return slot;
  return { scene: s, result: { spell: sp.name, target: on.name, text: `${sp.name}: ${text}${slot.text}${reveal(s, by)}` } };
}
