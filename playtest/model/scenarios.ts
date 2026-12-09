// The five fights of the model playtest: the scene, what opens it, and what each player says on their turns (in order, then round again).
import type { Combatant, Scene } from "../../src/types.ts";
import { barbarian, cleric, dragon, fighter, goblin, ogre, rogue, wizard } from "./sheets.ts";

export interface Scenario {
  name: string; scene: () => Scene; open: string; lines: Record<string, string[]>; maxMessages: number;
  /** what a player character says when a hit on them is held for their reaction (the library holds it for Uncanny Dodge, Shield and the like) */
  reactions?: Record<string, string>;
  /** creatures that join at the start of this round */
  arrive?: { round: number; who: () => Combatant[]; say: string };
  /** once the first fight is won: this rest, then a second fight against these */
  second?: { rest: string; who: () => Combatant[]; open: string };
}

const BRANN = [
  "I attack the nearest enemy twice with my longsword.",
  "I use Second Wind, then attack the most hurt enemy with my longsword, both attacks.",
  "I use Action Surge and attack the nearest enemy with my longsword as many times as I can.",
  "I throw javelins at the enemy furthest from me.",
];

export const SCENARIOS: Scenario[] = [
  {
    name: "melee",
    scene: () => ({ combatants: [fighter(), rogue(), goblin("goblin1", "Goblin Red"), goblin("goblin2", "Goblin Blue"), goblin("goblin3", "Goblin Green")] }),
    open: "Three goblins ambush us on the road, about 20 feet away. Start the fight.",
    lines: {
      brann: BRANN,
      vesh: [
        "I shoot the nearest goblin still standing with my shortbow. If Brann is next to it, I get Sneak Attack.",
        "I Disengage as a bonus action, then stab the nearest goblin still standing with my shortsword.",
        "I hide as a bonus action, then shoot whoever is most hurt.",
      ],
    },
    reactions: { vesh: "I use Uncanny Dodge." },
    maxMessages: 16,
  },
  {
    name: "casters",
    scene: () => ({ combatants: [wizard(), cleric(), ogre(), goblin("goblin1", "Goblin Red"), goblin("goblin2", "Goblin Blue")] }),
    open: "An ogre and two goblins charge out of a ruin, 40 feet away. Start the fight.",
    lines: {
      orla: [
        "I cast Fireball so that it catches both goblins and the ogre.",
        "I cast Scorching Ray at the ogre.",
        "I cast Fire Bolt at the ogre. If anything hits me before my next turn, I cast Shield.",
        "I cast Magic Missile at the most hurt enemy.",
      ],
      ada: [
        "I cast Bless on Orla and myself.",
        "I cast Healing Word on whoever is most hurt and then hit the nearest enemy with my mace.",
        "I cast Guiding Bolt at the ogre.",
        "I use Turn Undead if there is anything undead; otherwise I cast Sacred Flame on the ogre.",
      ],
    },
    reactions: { orla: "I cast Shield." },
    maxMessages: 16,
  },
  {
    name: "dragon",
    scene: () => ({ combatants: [fighter(), cleric(), wizard(), dragon()] }),
    open: "A wounded white dragon rears up from the ice, 30 feet away. Start the fight, and use its legendary actions.",
    lines: {
      brann: BRANN,
      ada: ["I cast Bless on all three of us.", "I cast Guiding Bolt at the dragon.", "I cast Mass Healing Word on the party.", "I hit the dragon with my mace."],
      orla: ["I cast Fireball on the dragon.", "I cast Fire Bolt at the dragon. If it hits me, I cast Shield.", "I cast Scorching Ray at the dragon."],
    },
    reactions: { orla: "I cast Shield." },
    maxMessages: 16,
  },
  {
    name: "rest",
    scene: () => ({ combatants: [barbarian(), fighter(), goblin("goblin1", "Goblin Red"), goblin("goblin2", "Goblin Blue")] }),
    open: "Two goblins jump us in the mine. Start the fight.",
    lines: {
      korga: ["I rage and attack the nearest goblin with my greataxe.", "I attack recklessly, both attacks, at the nearest goblin still standing.", "I attack the nearest goblin still standing."],
      brann: BRANN,
    },
    maxMessages: 18,
    second: {
      rest: "We take a Short Rest. Brann spends two Hit Point Dice, and so does Korga if she is hurt.",
      who: () => [goblin("goblin3", "Goblin Black"), goblin("goblin4", "Goblin White")],
      open: "After the rest, two more goblins burst in: Goblin Black and Goblin White. Start the new fight.",
    },
  },
  {
    name: "reinforcements",
    scene: () => ({ combatants: [fighter(), rogue(), ogre()] }),
    open: "An ogre blocks the tunnel, 15 feet away. Start the fight.",
    lines: {
      brann: BRANN,
      vesh: ["I shoot the nearest enemy still standing with my shortbow, with Sneak Attack if I get it.", "I stab the most hurt enemy with my shortsword.", "I use Uncanny Dodge if I am hit, and shoot the nearest enemy still standing."],
    },
    reactions: { vesh: "I use Uncanny Dodge." },
    maxMessages: 16,
    arrive: { round: 2, who: () => [goblin("goblin1", "Goblin Red"), goblin("goblin2", "Goblin Blue")], say: "Two goblins, Goblin Red and Goblin Blue, rush in from a side passage and join the fight." },
  },
];
