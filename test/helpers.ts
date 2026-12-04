import type { Rng } from "../src/dice.ts";
import type { Session } from "../src/tools.ts";
import type { Scene } from "../src/types.ts";

/** an Rng that rolls these faces in order: [face, sides] each */
export const faces = (...fs: [number, number][]): Rng => {
  let i = 0;
  return () => {
    const f = fs[i++];
    if (!f) throw new Error(`faces: roll ${i} not scripted`);
    return (f[0] - 1) / f[1] + 1e-9;
  };
};

/** Tomas (Eldritch Blast, 2 beams; Rapier), a Goblin and an Orc. Bare on purpose (nothing is switched on, so a test adds only what it tests): never the
 * model for an app's mapping. That is src/example.ts, which auditScene passes with nothing listed. */
export const scene = (): Scene => ({
  combatants: [
    { id: "pc", name: "Tomas", ac: 15, hp: 30, maxHp: 30, attacks: [
      { name: "Eldritch Blast", toHit: 5, damage: [{ dice: "1d10", type: "force" }], spell: true, beams: 2, ranged: true },
      { name: "Rapier", toHit: 5, damage: [{ dice: "1d8+3", type: "piercing" }] },
    ] },
    { id: "goblin", name: "Goblin", ac: 13, hp: 7, maxHp: 7 },
    { id: "orc", name: "Orc", ac: 13, hp: 15, maxHp: 15 },
  ],
});

/** a Session over one in-memory scene, counting saves */
export const memory = (s: Scene, rng = faces([15, 20], [5, 8])) => {
  const m = { scene: s, saves: 0, session: {} as Session };
  m.session = { load: () => m.scene, save: (x) => { m.scene = x; m.saves++; }, rng };
  return m;
};
