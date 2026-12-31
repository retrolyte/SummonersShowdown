// Every number in Viper's kit, in one place. Change it here and the game, tooltips and kill marker all follow.
// Distances are in League-style units. 25 of them are 1 unit in the 3D world.
export const U = 25;
export const KIT = {
  hp: 1150, speed: 345, range: 190, attackSpeed: 1.15, windup: .2,
  ad: [72, 96, 120, 144, 168],
  passive: { bonus: .15 },
  dot: { max: 5, lasts: 4, tick: .5, poison: [6, 8, 10, 12, 14], bleed: [4, 6, 8, 10, 12], bleedAD: .04 }, // damage per stack, per second
  Q: { cd: [14, 13, 12, 11, 10], lasts: 6, haste: 1 }, // haste: 100% more attack speed while it lasts
  W: { cd: [12, 11, 10, 9, 8], dash: 500, width: 85, time: .22, slow: .4, slowFor: 1, mark: 2, base: [55, 85, 115, 145, 175], ad: .6, burst: [40, 60, 80, 100, 120], burstAD: .4 },
  E: { cd: [20, 18, 16, 14, 12], channel: 3, radius: 1500 },
  R: { cd: [90, 80, 70], dash: 400, time: .34, radius: 325, perStack: [15, 25, 35], remaining: 1, missing: .5, reset: 2 },
};
export const rankR = rank => [0, 0, 1, 1, 2][rank];
export const adOf = rank => KIT.ad[rank];
export const poisonPerSec = rank => KIT.dot.poison[rank];
export const bleedPerSec = (rank, ad = adOf(rank)) => KIT.dot.bleed[rank] + KIT.dot.bleedAD * ad;
export const ARMOURS = { viper: 28, mire: 45, ember: 22, ivory: 25, crypt: 30, cinder: 22 };
export const armour = v => 100 / (100 + v);
// Rupture & Decay on one target: all the DoT damage still to come, plus a flat amount per stack consumed,
// raised by up to 50% as the target's health falls. True damage, so nothing reduces it. No stacks, no damage.
export function rupture(foe, rank) {
  const n = foe.poison.n + foe.bleed.n; if (!n) return { total: 0, stacks: 0, left: 0, flat: 0, mult: 1 };
  const left = (foe.poison.n * foe.poison.t * poisonPerSec(rank) + foe.bleed.n * foe.bleed.t * bleedPerSec(rank)) * KIT.R.remaining;
  const flat = n * KIT.R.perStack[rankR(rank)], mult = 1 + KIT.R.missing * (1 - foe.hp / foe.max);
  return { total: (left + flat) * mult, stacks: n, left, flat, mult };
}
// ---- Mire ----
export const MIRE = {
  hp: 1750, speed: 330, range: 165, attackSpeed: .95, windup: .24,
  ad: [64, 84, 104, 124, 144],
  P: { haste: .25, slow: .3, heal: .025, lasts: 7, every: 3, sweep: 1.4, sweepRange: 230 },
  Q: { cd: [12, 11, 10, 9, 8], reach: 525, width: 55, base: [70, 110, 150, 190, 230], ad: .6, stun: .7 },
  W: { cd: [15, 14, 13, 12, 11], leap: 450, radius: 190, base: [60, 95, 130, 165, 200], ad: .5, up: .75, slowFor: 1.5, bounces: 3, more: .25, window: 2.5 },
  E: { cd: [16, 15, 14, 13, 12], lasts: 2, guard: .5, radius: 325, base: [50, 80, 110, 140, 170], push: 200, pop: [45, 70, 95, 120, 145], popStun: .75 },
  R: { cd: [100, 85, 70], reach: 500, spin: 1.7, turns: 3, arm: 240, hit: [90, 140, 190], weight: .1, throw: 650, crash: [200, 325, 450], radius: 225, wall: .3, stun: 1.5, whiff: 8 },
};
// ---- Ember ----
export const EMBER = {
  hp: 1100, speed: 335, range: 525, attackSpeed: .95, windup: .26, regen: 14,
  ad: [48, 62, 76, 90, 104],
  P: { lasts: 8, silenceAt: 3, silence: 1.5, stunAt: 5, stun: 1.25, bolt: 34 },
  Q: { cd: [16, 15, 14, 13, 12], channel: 2, radius: 600, base: [140, 190, 240, 290, 340], perAlly: .1, cost: .2, broken: .5 }, // cost and broken are shares of her current health
  W: { cd: [14, 13, 12, 11, 10], reach: 700, lasts: 8, boost: .1, pull: .42 },
  E: { cd: [13, 12, 11, 10, 9], reach: 850, width: 95, speed: 1150, base: [70, 115, 160, 205, 250], slow: .4, slowFor: 2, disarm: 1.5, curses: 2, fear: 1.25 },
  R: { cd: [120, 105, 90], reach: 500, lasts: 25, hp: [1200, 1800, 2400], hit: [50, 80, 110], fire: [90, 140, 190], fireRadius: 130, every: 3, range: 350, rate: 1 },
  ally: { hp: 1000, start: .45, dmg: 30, down: 7 },
};
// ---- Ivory ----
export const IVORY = {
  hp: 980, speed: 345, range: 550, attackSpeed: .95, cap: 2.5, windup: .2,
  ad: [60, 76, 92, 108, 124], haste: [.1, .25, .4, .55, .7], // haste: bonus attack speed from rank
  knife: 1650,
  P: { every: 5, health: .1 }, // share of the target's max health
  Q: { cd: [10, 9.5, 9, 8.5, 8], knives: 2, lasts: 6, radius: 165, base: [40, 65, 90, 115, 140], ad: .4, slow: .3, slowFor: .5 },
  W: { cd: [16, 15, 14, 13, 12], lasts: 1.75, pace: .6, returns: 1 },
  E: { cd: [14, 13, 12, 11, 10], reach: 900, width: 55, speed: 1750, base: [60, 95, 130, 165, 200], ad: .5, holds: 4, pull: .42, dash: 210, dashTime: .24 },
  R: { cd: [95, 80, 65], bonus: 1.5, lasts: 7 },
};
// ---- Crypt ----
export const CRYPT = {
  hp: 1180, speed: 330, attackSpeed: .8, windup: .22,
  ad: [66, 86, 106, 126, 146],
  shrapnel: { range: 300, pellets: 7, spread: .3, share: .2, perStack: 2, bleed: [6, 8, 10, 12, 14] }, // share of his attack damage per pellet, a Bleed stack per 2 pellets, bleed per stack each second
  slug: { range: 600, ad: 1.15, pierce: .25, speed: 2700 },
  P: { cd: 300, time: 3.2, health: .5 },
  Q: { cd: [15, 14, 13, 12, 11], count: [2, 2, 3, 3, 4], radius: 150, base: [70, 105, 140, 175, 210], ad: .4, speed: 410, fuse: 7 },
  W: { cd: [14, 13, 12, 11, 10], reach: 600, radius: 185, delay: .4, root: [1.25, 1.4, 1.55, 1.7, 1.85], base: [50, 80, 110, 140, 170] },
  E: { cd: [1.5, 1.5, 1.5, 1.5, 1.5] },
  R: { cd: [110, 95, 80], under: .3, base: [200, 325, 450], ad: .8, width: 55, speed: 5200, aim: 8, refund: 6 },
};
// ---- Cinder ----
export const CINDER = {
  hp: 1050, speed: 335, range: 500, attackSpeed: .85, windup: .24, regen: 16,
  ad: [46, 56, 66, 76, 86], mana: [600, 750, 900, 1050, 1200], manaRegen: .03, // a share of his maximum mana each second
  cost: { Q: 45, W: 70, E: 65, R: 110 },
  P: { power: .25, base: [20, 35, 50, 65, 80] }, // magic power: a base from rank, plus 25% of his maximum mana
  burn: { lasts: 3, base: [10, 15, 20, 25, 30], ap: .08 }, // damage a second
  Q: { cd: [7, 6.5, 6, 5.5, 5], needles: 3, reach: 800, width: 32, speed: 2100, base: [66, 105, 144, 183, 222], ap: .55, melt: .08, stacks: 4, lasts: 6 }, // damage is for all three needles
  W: { cd: [15, 14, 13, 12, 11], lasts: 4, shield: [90, 135, 180, 225, 270], shieldAP: .4, radius: 300, base: [70, 110, 150, 190, 230], ap: .5 },
  E: { cd: [17, 15.5, 14, 12.5, 11], reach: 475, time: .72 },
  R: { cd: [105, 90, 75], reach: 750, delay: .8, core: 165, radius: 400, base: [180, 290, 400], ap: .7, up: 1.15, slow: .4, lasts: 3 },
};
export const powerOf = (rank, extra = 0) => CINDER.P.base[rank] + CINDER.P.power * (CINDER.mana[rank] + extra);
