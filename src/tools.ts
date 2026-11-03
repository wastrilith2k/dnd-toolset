// The rules as LLM tools, in the AI SDK's shape ({ description, inputSchema, execute }): the AI SDK takes them as they are, a Mastra Agent
// takes them too, and Mastra's createTool takes the same fields (wrap them there when execute needs Mastra's requestContext).
import { z } from "zod";
import { resolveAttack } from "./attack.ts";
import type { Rng } from "./dice.ts";
import { placeMark } from "./marks.ts";
import { resolveSmite } from "./smite.ts";
import type { Outcome, Scene } from "./types.ts";

/** where a tool call's Scene comes from and goes back to: the app's storage for this call (its user, its encounter) */
export interface Session {
  load(): Scene | Promise<Scene>;
  save(scene: Scene): void | Promise<void>;
  /** the dice; Math.random when unset (a playtest passes seeded(n)) */
  rng?: Rng;
}

const who = (role: string) => z.string().describe(`${role}: a combatant's name or id`);

const attackInput = z.object({
  attacker: who("Who attacks"),
  attack: z.string().describe('The attack\'s name as the attacker\'s attacks list it, e.g. "Rapier", "Eldritch Blast"'),
  target: who("Who is attacked"),
  mode: z.enum(["normal", "advantage", "disadvantage", "both"]).optional()
    .describe("Advantage or Disadvantage on the attack roll from circumstances (the Help action, an unseen attacker); both: it has each. Leave out conditions, Vex and Sap: the tool adds them"),
  cleave: z.boolean().optional().describe("true: Cleave's extra attack, when the last hit's result offered it"),
  reaction: z.boolean().optional().describe("true: an opportunity attack or other attack off the attacker's turn"),
  offhand: z.boolean().optional().describe("true: the Light weapon's extra attack (two-weapon fighting): no positive ability modifier on its damage"),
  ally: z.boolean().optional().describe("true: an ally of the attacker (not Incapacitated) is within 5 ft of the target (Sneak Attack)"),
  d20: z.array(z.number().int().min(1).max(20)).min(1).max(2).optional()
    .describe("The player's own d20 roll for their character's attack: the die's face before any bonus, both faces with Advantage or Disadvantage. Leave out and the tool rolls"),
});

const smiteInput = z.object({
  caster: who("Who smites"),
  spell: z.string().describe('"Divine Smite", "Searing Smite" or "Shining Smite"'),
  level: z.number().int().min(1).max(9).describe("The spell slot's level"),
  target: who("The creature just hit (defaults to it)").optional(),
});

const markInput = z.object({
  caster: who("Who cast it"),
  spell: z.string().describe('"Hex" or "Hunter\'s Mark"'),
  target: who("The creature it marks"),
});

const ATTACK =
  "One attack roll: a weapon attack, or a spell attack such as Eldritch Blast or Fire Bolt. The tool rolls to hit against the target's AC and, " +
  "only on a hit, rolls the damage (with the attacker's Hex or Hunter's Mark when it is on the target, and doubled dice on a critical hit), " +
  "applies the target's resistances and changes its HP. Each Eldritch Blast beam is its own call; the tool counts the beams. The weapon's " +
  "mastery is the tool's too (Vex, Sap, Slow, Topple, Graze, Push; Advantage and Disadvantage from Vex and Sap included): narrate what the " +
  "text says. When a hit offers Cleave, call again on the second creature with cleave: true. An opportunity attack takes reaction: true. " +
  "A Rogue's Sneak Attack is the tool's too, once per turn (say ally: true when an ally is next to the target). " +
  "Never roll or apply this attack's damage yourself: narrate from the result's text. An {error} changed nothing.";

const SMITE =
  "Divine Smite, Searing Smite or Shining Smite, right after the caster's melee weapon hit: its dice on the creature just hit, doubled when that " +
  "hit was a critical hit (Divine Smite: 1d8 more on a Fiend or an Undead). One a turn. Spend the slot yourself. Never roll it by hand. An {error} changed nothing.";

const MARK =
  "Hex or Hunter's Mark: put the caster's mark on a creature, or move it once the marked creature drops to 0 HP. From then on each of the " +
  "caster's attack hits on that creature adds the mark's die by itself: never roll it. An {error} changed nothing.";

/** the tools, each loading its Scene from getSession(ctx), where ctx is execute's second argument (Mastra's context with requestContext,
 * or the AI SDK's call options: v7's context, v6's experimental_context). An {error} result is never saved. */
export function dndTools<C = unknown>(getSession: (ctx: C) => Session | Promise<Session>) {
  const bind = <S extends z.ZodType, R>(description: string, inputSchema: S, run: (input: z.infer<S>, scene: Scene, rng: Rng) => Outcome<R>) => ({
    description,
    inputSchema,
    execute: async (input: z.infer<S>, ctx: C): Promise<R | { error: string }> => {
      const session = await getSession(ctx), out = run(input, await session.load(), session.rng ?? Math.random);
      if ("error" in out) return { error: out.error };
      await session.save(out.scene);
      return out.result;
    },
  });
  return {
    attack: bind(ATTACK, attackInput, (i, s, rng) => resolveAttack(s, i, rng)),
    mark: bind(MARK, markInput, (i, s) => placeMark(s, { by: i.caster, spell: i.spell, target: i.target })),
    smite: bind(SMITE, smiteInput, (i, s, rng) => resolveSmite(s, i, rng)),
  };
}
