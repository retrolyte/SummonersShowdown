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

## Bots

Short on players? In a room, choose **Fill with bots**, or add them one seat at a time, and set them to Easy, Normal or Hard. Someone who joins later takes a bot's seat, and when a player leaves a match with bots in it, a bot steps in. Bots use the same numbers as players. On Easy they also deal 35% less damage.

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

Right-click moves or attacks. Q, W, E and R use abilities toward the pointer. A attacks the nearest enemy, S stops, Tab shows the scores, the wheel zooms.

## Where things are

| File | What it holds |
| --- | --- |
| `server.js` | Serves the game, runs the lobby, matches and reconnecting |
| `public/siege.js` | Rules and numbers for towers, guardians, titans, respawns and winning. The server and practice both run this file |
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

The server runs the match: the clock, every building's health and attacks, kills, respawns and who wins. It checks that anyone damaging a building is alive, close enough, and not hitting faster than a champion can. A player who drops out has 60 seconds to get their seat back, and the game reconnects by itself.

Each player's browser still runs its own champion and decides what hurts it. That is fine among friends, but a modified browser could cheat, so ranked or public play would need the champion fights moved to the server too.
