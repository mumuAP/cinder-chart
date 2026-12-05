# Cinder Chart

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mumuAP/cinder-chart/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mumuAP/cinder-chart/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A space exploration game for the desktop browser. One survey ship, one tank, one window of
days. Chart the outer system, find what the places give up, and reach the Lattice before the
window closes.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. Or serve `game/` with any static server, for example
`python -m http.server --directory game 8080`. No build step and no network request.

| Control | What it does |
| --- | --- |
| Click a place | add it to the route, or take the last stop off again |
| ENTER | engage the route: burn, coast, brake, and stop on the dock point |
| Hold SPACE | survey the place you are parked at |
| W A S D | fly by hand |
| X | brake |
| 1 2 3 | DRIFT, CRUISE, BURN cruise speeds |
| Drag | slide the chart |
| Wheel | zoom |
| C | centre the chart on the ship |
| P | pause |
| R | new voyage |

## How it plays

Fuel and days are the budget. A leg costs fuel for the speed you choose, not for the distance,
so flying fast buys days and spends fuel; flying slow does the opposite. The route card prices
every leg before you leave, and it prices the whole plan: a stop's discovery is applied as the
plan reaches it, so a route that surveys the Shoal and then flies to Bellwether is shown riding
the current the Shoal gives up.

Surveying a place writes it into the logbook and changes the next move: a current that halves
the fuel of one leg, a cache that turns a world into a depot, a wider scanner, a leaner drive,
more days, a bigger tank, or a new place on the chart. Three deep sites hold the keys; the
Lattice only answers to all three.

## Layout

```
game/index.html        the page
game/src/              the game, one file per job
main.ts                hands game/ and screenshots/ to the grader
serve.ts               a local static server
shots.json             the four screenshot poses
screenshots/           four renders of the game itself
vendor/makefun-game.ts the kit's dossier library, unchanged
```

The four screenshots are taken by loading `game/index.html?shot=<pose>`. Each pose drives the
real game with the real rules until the moment the picture should show.

## Licence

MIT. See LICENSE.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
