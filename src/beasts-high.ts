// The SRD 5.2.1 Beasts above CR 1 (CR 2 to 8), as BEASTS's rows (beasts.ts): the forms Polymorph, Animal Shapes, Shapechange and True Polymorph
// take beyond Wild Shape's (forms.ts). ponytail: as BEASTS, a stat block's traits, its attacks' riders (a Prone, a Grapple) and its save actions
// (a Giant Ape's Boulder Toss) aren't here: the model runs those with save, condition and damage; a rider on Attack would hold them. Swarms
// ("Swarm of Tiny Beasts") are left out, as in BEASTS. From the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Beast } from "./beasts.ts";

export const HIGH_BEASTS: Record<string, Beast> = {
  "Allosaurus": { cr: 2, size: "Large", ac: 13, hp: 51, speed: { walk: 60 }, str: 4, dex: 1, con: 3, int: -4, wis: 1, cha: -3, skills: { "Perception": 5 },
    attacks: [{ name: "Bite", toHit: 6, damage: [{ dice: "2d10+4", type: "piercing" }] }, { name: "Claws", toHit: 6, damage: [{ dice: "1d8+4", type: "slashing" }], riders: [{ charge: 30, conditions: ["Prone"], size: "Large" }] }] },
  "Ankylosaurus": { cr: 3, size: "Huge", ac: 15, hp: 68, speed: { walk: 30 }, str: 4, dex: 0, con: 2, int: -4, wis: 1, cha: -3, saves: { str: 6 }, multi: 2,
    attacks: [{ name: "Tail", toHit: 6, damage: [{ dice: "1d10+4", type: "bludgeoning" }], riders: [{ conditions: ["Prone"], size: "Huge" }] }] },
  "Archelon": { cr: 4, size: "Huge", ac: 17, hp: 90, speed: { walk: 20, swim: 80 }, str: 4, dex: 3, con: 1, int: -3, wis: 2, cha: -2, skills: { "Stealth": 5 }, multi: 2,
    attacks: [{ name: "Bite", toHit: 6, damage: [{ dice: "3d6+4", type: "piercing" }] }] },
  "Elephant": { cr: 4, size: "Huge", ac: 12, hp: 76, speed: { walk: 40 }, str: 6, dex: -1, con: 3, int: -4, wis: 0, cha: -2, multi: 2,
    attacks: [{ name: "Gore", toHit: 8, damage: [{ dice: "2d8+6", type: "piercing" }], riders: [{ charge: 20, conditions: ["Prone"], size: "Huge" }] }] },
  "Giant Ape": { cr: 7, size: "Huge", ac: 12, hp: 168, speed: { walk: 40, climb: 40 }, str: 6, dex: 2, con: 4, int: -3, wis: 1, cha: -2, skills: { "Athletics": 9, "Perception": 4, "Survival": 4 }, multi: 2,
    attacks: [{ name: "Fist", toHit: 9, damage: [{ dice: "3d10+6", type: "bludgeoning" }] }] },
  "Giant Boar": { cr: 2, size: "Large", ac: 13, hp: 42, speed: { walk: 40 }, str: 3, dex: 0, con: 3, int: -4, wis: -2, cha: -3, saves: { str: 5 },
    traits: ["Bloodied Fury"], attacks: [{ name: "Gore", toHit: 5, damage: [{ dice: "2d6+3", type: "piercing" }], riders: [{ charge: 20, conditions: ["Prone"], damage: [{ dice: "2d6", type: "piercing" }], size: "Large" }] }] },
  "Giant Constrictor Snake": { cr: 2, size: "Huge", ac: 12, hp: 60, speed: { walk: 30, swim: 30 }, str: 4, dex: 2, con: 1, int: -5, wis: 0, cha: -4, skills: { "Perception": 2 },
    attacks: [{ name: "Bite", toHit: 6, damage: [{ dice: "2d6+4", type: "piercing" }] }] },
  "Giant Crocodile": { cr: 5, size: "Huge", ac: 14, hp: 85, speed: { walk: 30, swim: 50 }, str: 5, dex: -1, con: 3, int: -4, wis: 0, cha: -2, skills: { "Stealth": 5 }, multi: 2,
    attacks: [{ name: "Bite", toHit: 8, damage: [{ dice: "3d10+5", type: "piercing" }], riders: [{ conditions: ["Grappled", "Restrained"], escape: 15, size: "Large" }] }, { name: "Tail", toHit: 8, damage: [{ dice: "3d8+5", type: "bludgeoning" }], riders: [{ conditions: ["Prone"], size: "Large" }] }] },
  "Giant Scorpion": { cr: 3, size: "Large", ac: 15, hp: 52, speed: { walk: 40 }, str: 3, dex: 1, con: 2, int: -5, wis: -1, cha: -4, multi: 3,
    attacks: [{ name: "Claw", toHit: 5, damage: [{ dice: "1d6+3", type: "bludgeoning" }], riders: [{ conditions: ["Grappled"], escape: 13, size: "Large" }] }, { name: "Sting", toHit: 5, damage: [{ dice: "1d8+3", type: "piercing" }, { dice: "2d10", type: "poison" }] }] },
  "Giant Shark": { cr: 5, size: "Huge", ac: 13, hp: 92, speed: { walk: 5, swim: 60 }, str: 6, dex: 0, con: 5, int: -5, wis: 0, cha: -3, skills: { "Perception": 3 }, multi: 2,
    attacks: [{ name: "Bite", toHit: 9, damage: [{ dice: "3d10+6", type: "piercing" }], advHurt: true }] },
  "Hippopotamus": { cr: 4, size: "Large", ac: 14, hp: 82, speed: { walk: 30, swim: 30 }, str: 5, dex: -2, con: 2, int: -4, wis: 1, cha: -3, skills: { "Perception": 3 }, saves: { str: 7 }, multi: 2,
    attacks: [{ name: "Bite", toHit: 7, damage: [{ dice: "2d10+5", type: "piercing" }] }] },
  "Hunter Shark": { cr: 2, size: "Large", ac: 12, hp: 45, speed: { walk: 5, swim: 40 }, str: 4, dex: 2, con: 2, int: -5, wis: 0, cha: -3, skills: { "Perception": 2 },
    attacks: [{ name: "Bite", toHit: 6, damage: [{ dice: "3d6+4", type: "piercing" }], advHurt: true }] },
  "Killer Whale": { cr: 3, size: "Huge", ac: 12, hp: 90, speed: { walk: 5, swim: 60 }, str: 4, dex: 2, con: 1, int: -4, wis: 1, cha: -2, skills: { "Perception": 3, "Stealth": 4 },
    attacks: [{ name: "Bite", toHit: 6, damage: [{ dice: "5d6+4", type: "piercing" }] }] },
  "Mammoth": { cr: 6, size: "Huge", ac: 13, hp: 126, speed: { walk: 50 }, str: 7, dex: -1, con: 5, int: -4, wis: 0, cha: -2, saves: { str: 10, con: 8 }, multi: 2,
    attacks: [{ name: "Gore", toHit: 10, damage: [{ dice: "2d10+7", type: "piercing" }], riders: [{ charge: 20, conditions: ["Prone"], size: "Huge" }] }] },
  "Plesiosaurus": { cr: 2, size: "Large", ac: 13, hp: 68, speed: { walk: 20, swim: 40 }, str: 4, dex: 2, con: 3, int: -4, wis: 1, cha: -3, skills: { "Perception": 3, "Stealth": 4 },
    attacks: [{ name: "Bite", toHit: 6, damage: [{ dice: "2d6+4", type: "piercing" }] }] },
  "Polar Bear": { cr: 2, size: "Large", ac: 12, hp: 42, speed: { walk: 40, swim: 40 }, str: 5, dex: 2, con: 3, int: -4, wis: 1, cha: -2, skills: { "Perception": 5, "Stealth": 4 }, resist: ["cold"], multi: 2,
    attacks: [{ name: "Rend", toHit: 7, damage: [{ dice: "1d8+5", type: "slashing" }] }] },
  "Rhinoceros": { cr: 2, size: "Large", ac: 13, hp: 45, speed: { walk: 40 }, str: 5, dex: -1, con: 2, int: -4, wis: 1, cha: -2,
    attacks: [{ name: "Gore", toHit: 7, damage: [{ dice: "2d8+5", type: "piercing" }], riders: [{ charge: 20, conditions: ["Prone"], damage: [{ dice: "2d8", type: "piercing" }], size: "Large" }] }] },
  "Saber-Toothed Tiger": { cr: 2, size: "Large", ac: 13, hp: 52, speed: { walk: 40 }, str: 4, dex: 3, con: 2, int: -4, wis: 1, cha: -1, skills: { "Perception": 5, "Stealth": 7 }, saves: { str: 6, dex: 5 }, multi: 2,
    traits: ["Nimble Escape"], attacks: [{ name: "Rend", toHit: 6, damage: [{ dice: "2d6+4", type: "slashing" }] }] },
  "Triceratops": { cr: 5, size: "Huge", ac: 14, hp: 114, speed: { walk: 50 }, str: 6, dex: -1, con: 3, int: -4, wis: 0, cha: -3, multi: 2,
    attacks: [{ name: "Gore", toHit: 9, damage: [{ dice: "2d12+6", type: "piercing" }], riders: [{ charge: 20, conditions: ["Prone"], damage: [{ dice: "2d8", type: "piercing" }], size: "Huge" }] }] },
  "Tyrannosaurus Rex": { cr: 8, size: "Huge", ac: 13, hp: 136, speed: { walk: 50 }, str: 7, dex: 0, con: 4, int: -4, wis: 1, cha: -1, skills: { "Perception": 4 }, saves: { str: 10, wis: 4 }, multi: 2,
    attacks: [{ name: "Bite", toHit: 10, damage: [{ dice: "4d12+7", type: "piercing" }], riders: [{ conditions: ["Grappled", "Restrained"], escape: 17, size: "Large" }] }, { name: "Tail", toHit: 10, damage: [{ dice: "4d8+7", type: "bludgeoning" }], riders: [{ conditions: ["Prone"], size: "Huge" }] }] },
};
