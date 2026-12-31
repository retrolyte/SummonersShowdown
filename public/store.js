// The shop: what is for sale, what it does, and how gold is earned. The server and the browser both use this file.
// Change a price or a number here and the shop, the bots and the rules all follow.
export const SLOTS = 6, SELLS = .7, CUT_LASTS = 3;
// ad: Attack Power. ap: magical power. as: attack speed. lifeAd, lifeAp: the share of physical or magic damage that comes back
// as health. cut: how much less the enemies you damage can heal. from: what it is built out of. cost: the full price
export const ITEMS = {
  sword: { name: 'Sword', cost: 350, ad: 30 },
  curse: { name: 'Curse', cost: 800, ap: 50, cut: .3 },
  wand: { name: 'Wand Plus', cost: 350, ap: 25 },
  text: { name: 'Magical Text', cost: 200, ap: 15 },
  amulet: { name: 'Amulet', cost: 300, ap: 20 },
  vsword: { name: 'Vampire Sword', cost: 1150, from: ['sword'], ad: 30, ap: 30, lifeAd: .3 },
  katana: { name: 'Cursed Katana', cost: 2600, from: ['sword', 'curse'], ad: 70, as: .6, cut: .6 },
  book: { name: 'Cursed Spell Book', cost: 2500, from: ['wand', 'text', 'curse'], ap: 90, cut: .6 },
  vamulet: { name: 'Vampire Amulet', cost: 1000, from: ['amulet'], ap: 40, lifeAp: .2 },
};
export const GOLD = { start: 500, from: 15, perSec: 1.8, kill: 130, assist: 50, near: 45, share: .4, tower: 120, guardian: 80, gold: 200, shop: 34 }; // near: how close a teammate must be for an assist or a share of a minion. shop: how close to your titan you can buy
// how magical power adds to abilities that are written as plain numbers: a share for each kind of hit
export const POWER = { hit: .35, big: .6, dot: .04, small: .25, heal: .6 };
const KEYS = ['ad', 'ap', 'as', 'lifeAd', 'lifeAp'];
export function stats(items) { const s = { ad: 0, ap: 0, as: 0, lifeAd: 0, lifeAp: 0, cut: 0 }; for (const id of items) { const i = ITEMS[id]; if (!i) continue; for (const k of KEYS) s[k] += i[k] || 0; s.cut = Math.max(s.cut, i.cut || 0); } return s; }
// what an item costs someone who already has these, and what they would be left with
export function price(items, id) { const left = [...items]; let cost = ITEMS[id].cost; for (const c of ITEMS[id].from || []) { const i = left.indexOf(c); if (i >= 0) { left.splice(i, 1); cost -= ITEMS[c].cost; } } left.push(id); return { cost, left }; }
// who: { gold, items }. Gives '' when it worked, or why it did not
export function buy(who, id) { if (!Object.hasOwn(ITEMS, id)) return 'There is no such item'; if (ITEMS[id].from && who.items.includes(id)) return 'You already have one'; const { cost, left } = price(who.items, id); if (left.length > SLOTS) return 'No room. Sell something first'; if (cost > who.gold) return `You need ${Math.ceil(cost - who.gold)} more gold`; who.gold -= cost; who.items = left; return ''; }
export const worth = id => Math.round(ITEMS[id].cost * SELLS);
export function sell(who, slot) { const id = who.items[slot]; if (!id) return false; who.items = who.items.filter((_, i) => i !== slot); who.gold += worth(id); return true; }
// the lines under an item's name
const pct = v => Math.round(v * 100) + '%';
export const about = id => { const i = ITEMS[id]; return [i.ad && `+${i.ad} Attack Power`, i.ap && `+${i.ap} magical power`, i.as && `+${pct(i.as)} attack speed`, i.lifeAd && `${pct(i.lifeAd)} Attack Power lifesteal`, i.lifeAp && `${pct(i.lifeAp)} magical power lifesteal`, i.cut && `Enemies you hurt heal ${pct(i.cut)} less`].filter(Boolean); };
// what the bots save up for, in order
export const BUILDS = { viper: ['vsword', 'katana'], mire: ['vsword', 'katana'], ivory: ['katana', 'vsword'], crypt: ['katana', 'vsword'], ember: ['vamulet', 'book'], cinder: ['book', 'vamulet'] };
export function wants(champ, who) { const goal = BUILDS[champ].find(id => !who.items.includes(id)); if (!goal) return null; if (price(who.items, goal).cost <= who.gold) return goal; const have = [...who.items]; for (const c of ITEMS[goal].from) { const i = have.indexOf(c); if (i >= 0) have.splice(i, 1); else if (ITEMS[c].cost <= who.gold && who.items.length < SLOTS) return c; } return null; }
