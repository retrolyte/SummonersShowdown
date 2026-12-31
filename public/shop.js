// The shop panel, and the gold and items under the health bar. What things cost and do is in store.js.
import { ITEMS, SLOTS, about, price, worth } from './store.js';
import { WARES } from './icons.js';
const $ = id => document.getElementById(id), make = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
// me: { gold, items }. open: can you buy right here? buy, sell: ask for it
export function createShop({ me, open, buy, sell, endless }) {
  const shop = { on: false }, cards = {}, slots = [], bag = []; let said = '', saidT = 0, was = '';
  for (const id in ITEMS) { const I = ITEMS[id], b = make('button', 'ware', `<span class="pic">${WARES[id]}</span><span class="tx"><strong>${I.name}</strong>${about(id).map(t => `<small>${t}</small>`).join('')}</span><span class="cost"></span>`); if (I.from) { const r = make('span', 'from', 'Built from '); for (const c of I.from) r.append(make('i', '', WARES[c]), ITEMS[c].name + (c === I.from.at(-1) ? '' : ' ')); b.querySelector('.tx').append(r); } b.onclick = () => buy(id); $(I.from ? 'made' : 'plain').append(b); cards[id] = b; }
  for (let i = 0; i < SLOTS; i++) { const s = make('span', 'it'); $('gear').append(s); slots.push(s); const b = make('button', 'own'); b.onclick = () => me.items[i] && sell(i); $('bag').append(b); bag.push(b); }
  shop.toggle = (v = !shop.on) => { shop.on = v; $('shop').hidden = !v; $('gold').setAttribute('aria-expanded', v); was = ''; shop.draw(); };
  $('gold').onclick = () => shop.toggle(); $('shopX').onclick = () => shop.toggle(false);
  shop.say = t => { said = t; saidT = performance.now() + 3500; was = ''; };
  shop.draw = () => { const here = open(), note = performance.now() < saidT ? said : here ? 'Pick something to buy. Tap an item you own to sell it.' : 'You can only buy at your base, or while you wait to come back.', gold = Math.floor(me.gold), k = [gold, me.items, here, note, shop.on].join('|'); if (k === was) return; was = k; $('goldN').textContent = endless() ? 'Free' : gold.toLocaleString('en-US'); $('gold').classList.toggle('can', here && Object.keys(ITEMS).some(id => ITEMS[id].from && !me.items.includes(id) && price(me.items, id).cost <= gold));
    slots.forEach((s, i) => { const id = me.items[i] || ''; if (s.dataset.id !== id) { s.dataset.id = id; s.innerHTML = id ? WARES[id] : ''; s.title = id ? ITEMS[id].name + ': ' + about(id).join(', ') : ''; } }); if (!shop.on) return; $('shopSay').textContent = note; $('shop').classList.toggle('shut', !here);
    for (const id in cards) { const b = cards[id], c = price(me.items, id).cost, has = !!ITEMS[id].from && me.items.includes(id); b.classList.toggle('poor', c > gold); b.classList.toggle('has', has); b.querySelector('.cost').textContent = has ? 'Owned' : endless() ? 'Free' : c.toLocaleString('en-US'); b.disabled = has || !here || c > gold; b.querySelectorAll('.from i').forEach((e, i) => e.classList.toggle('got', me.items.includes(ITEMS[id].from[i]))); }
    bag.forEach((b, i) => { const id = me.items[i]; b.innerHTML = id ? `${WARES[id]}<small>${endless() ? 'Remove' : 'Sell ' + worth(id)}</small>` : ''; b.disabled = !id || !here; b.setAttribute('aria-label', id ? `Sell ${ITEMS[id].name}` : 'Empty slot'); }); };
  return shop;
}
export const strip = items => { const s = make('span', 'mini'); for (const id of items || []) if (WARES[id]) { const i = make('i', '', WARES[id]); i.title = ITEMS[id].name; s.append(i); } return s; };
