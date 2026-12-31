# Summoners Showdown

A top-down 3v3 arena game in the browser, with six original champions: Viper, Mire, Ember, Ivory, Crypt and Cinder. Practice alone, or play online in two teams of up to three.

## The match

Blue starts at the bottom left, Red at the top right. Bring down the other team's titan to win.

1. **Towers.** Two for each team, one in each lane. Their shots hit harder the longer you stay.
2. **Guardians.** Four around each titan. They can't be hurt until one of their team's towers falls.
3. **Titans.** Each living guardian blocks a quarter of the damage to its titan, so four guardians block it all.
4. **The Gold Titan.** Wakes in the middle at 1:30, and again 3 minutes after he falls. The team that takes him deals 20% more damage for 90 seconds.

From 6 minutes on, buildings take 25% more damage with every minute, so matches end.

Standing near your own titan heals you. Tall grass hides you, and teammates and buildings share what they see.

## Minions

From 0:20, and every 30 seconds after, each team sends 3 Golemlings and 2 Shardlings down both lanes. Every third wave brings a Brute, and so does every wave against a team with no guardians left. They fight each other, then buildings, then champions. Towers shoot minions first, unless a champion there is hurting another champion, so walk in behind a wave.

## Gold and items

You start with 500 gold and earn more over time, for the last hit on a minion, for kills and assists, and when your team destroys a building. Teammates near a minion you finish get 40% of its gold.

Press **P**, or the gold button, to open the shop. You can buy near your own titan or while you wait to come back. There are six slots, and owned parts come off the price of an upgrade. In practice everything is free.

| Item | Price | Gives | Built from |
| --- | --- | --- | --- |
| Sword | 350 | +30 Attack Power | |
| Curse | 800 | +50 magical power, enemies you hurt heal 30% less | |
| Wand Plus | 350 | +25 magical power | |
| Magical Text | 200 | +15 magical power | |
| Amulet | 300 | +20 magical power | |
| Vampire Sword | 1,150 | +30 Attack Power, +30 magical power, 30% Attack Power lifesteal | Sword |
| Cursed Katana | 2,600 | +70 Attack Power, +60% attack speed, enemies you hurt heal 60% less | Sword, Curse |
| Cursed Spell Book | 2,500 | +90 magical power, enemies you hurt heal 60% less | Wand Plus, Magical Text, Curse |
| Vampire Amulet | 1,000 | +40 magical power, 20% magical power lifesteal | Amulet |

Lifesteal returns a share of the physical (Attack Power) or magic (magical power) damage you deal, half as much from minions and none from buildings. A healing cut lasts 3 seconds after your last hit. Only the strongest one counts, and it doesn't touch the healing at your base.

## Bots

Short on players? In a room, choose **Fill with bots**, or add them one seat at a time, and set them to Easy, Normal or Hard. Someone who joins later takes a bot's seat, and when a player leaves a match with bots in it, a bot steps in. Bots use the same numbers as players, and earn gold and buy items too. On Easy they also deal 35% less damage.

## Run it

You need Node 20 or newer.

    npm install
    npm start

Open http://localhost:3000. `npm test` checks the server.

## Put it on Render

1. In Render, choose **New > Blueprint** and pick this repository. `render.yaml` holds the settings.
2. Open the address Render gives you, pick a champion, and choose **Quick match** or **Create private room**.
3. Use **Copy invite link** to bring in the others. The match starts when everyone is ready and both teams have someone.

On the free plan the server sleeps when nobody is using it, so the first visit after a break takes longer. Rooms live in the server's memory: run one instance only, and expect a restart or new deploy to end the games in progress.

## Controls

Right-click moves or attacks. Q, W, E and R use abilities toward the pointer. A attacks the nearest enemy, S stops, P opens the shop, Tab shows the scores, the wheel zooms.

## Where things are

| File | What it holds |
| --- | --- |
| `server.js` | Serves the game, runs the lobby, matches and reconnecting |
| `public/siege.js` | Rules and numbers for towers, guardians, titans, respawns and winning. The server and practice both run this file |
| `public/store.js` | Items, prices, gold and what bots buy. Shared by the server and the browser |
| `public/waves.js` | Minion numbers, waves, paths and fights. Shared by the server and practice |
| `public/mobs.js`, `shop.js` | How minions and the shop look and act on screen |
| `public/land.js` | The shape of the map: lanes, paths, grass and walls |
| `public/world.js`, `titans.js`, `field.js` | How the map and the buildings look and act on screen |
| `bots.js` | How bots think, move and use each champion |
| `public/nav.js` | Walking, walls and sight, shared by the game and the bots |
| `public/baked/` | Each champion's finished shapes, so nothing is built during a match. Made by `tools/bake.mjs` |
| `public/champions.js` | Loads champions in the lobby and reuses them between matches |
| `public/kit.js` | Every champion's numbers: damage, cooldowns, ranges |
| `public/game.js` | Main loop, movement, combat, screen and lobby |
| `public/net.js` | Online play |
| `public/bog.js`, `coven.js`, `tempest.js`, `reaper.js`, `inferno.js` | Ability rules for Mire, Ember, Ivory, Crypt and Cinder. Viper's are in `game.js` |
| `public/hero.js`, `frog.js`, `witch.js`, `ronin.js`, `gunner.js`, `magma.js` | Animation for each champion |
| `public/vesper.js`, `mire/`, `ember/`, `ivory/`, `crypt/`, `cinder/` | The 3D models |

## After changing a champion's model

The game shows the finished shapes in `public/baked`, so a change to a model's code won't appear until you bake it again:

    npm run bake

Open the address it prints, wait for "All done", and commit the files. Animations, abilities and numbers don't need this.

## How online play works

The server runs the match: the clock, every building's and minion's health and attacks, gold, items, kills, respawns and who wins. It checks that anyone damaging a building is alive, close enough, and not hitting faster than a champion can. A player who drops out has 60 seconds to get their seat back, and the game reconnects by itself.

Each player's browser still runs its own champion and decides what hurts it. That is fine among friends, but a modified browser could cheat, so ranked or public play would need the champion fights moved to the server too.
