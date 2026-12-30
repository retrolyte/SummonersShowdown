# Summoners Showdown

A top-down arena game in the browser, with six original champions: Viper, Mire, Ember, Ivory, Crypt and Cinder. Practice alone against targets and bots, or play online in two teams of up to three.

## Run it

You need Node 20 or newer.

    npm install
    npm start

Open http://localhost:3000. `npm test` checks the server.

## Put it on Render

1. In Render, choose **New > Blueprint** and pick this repository. `render.yaml` holds the settings.
2. Open the address Render gives you, set **Play** to **Online, in teams**, and pick a champion.
3. In the game, open **Menu** and choose **Copy invite link** to bring in the others.

On the free plan the server sleeps when nobody is using it, so the first visit after a break takes longer. Rooms live in the server's memory: run one instance only, and expect a restart or new deploy to end the games in progress.

## Controls

Right-click moves or attacks. Q, W, E and R use abilities toward the pointer. A attacks the nearest enemy, S stops, the wheel zooms.

## Where things are

| File | What it holds |
| --- | --- |
| `server.js` | Serves the game, runs rooms, picks teams, keeps score |
| `public/kit.js` | Every champion's numbers: damage, cooldowns, ranges |
| `public/game.js` | Main loop, movement, combat, screen and lobby |
| `public/net.js` | Online play |
| `public/bog.js`, `coven.js`, `tempest.js`, `reaper.js`, `inferno.js` | Ability rules for Mire, Ember, Ivory, Crypt and Cinder. Viper's are in `game.js` |
| `public/hero.js`, `frog.js`, `witch.js`, `ronin.js`, `gunner.js`, `magma.js` | Animation for each champion |
| `public/vesper.js`, `mire/`, `ember/`, `ivory/`, `crypt/`, `cinder/` | The 3D models |

## How online play works

Each player's browser runs its own champion and tells the room what it does. The server passes messages on, limits their size and rate, and keeps score, but it does not check damage. That is fine among friends. Public matches would need the server to run the fight itself, or a modified browser could cheat.
