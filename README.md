# STARWARDEN — Chart the Shattered Belt

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/DullVentura/make-fun-best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/DullVentura/make-fun-best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Pilot the survey ship **SS Kestrel** across the Shattered Belt: chart six worlds, recover three lost beacon fragments, and wake the Ancient Beacon at the far rim — before your fuel runs out. Fuel is the only thing between you and the dark: every burn, every scan, every detour is a decision. Thrust with drift you can feel (and a visible engine trail), scan to reveal anomalies, harvest planets for Helium-3, Titanium, Xenocrystal and Data Cores, and watch the discovery log fill up sol by sol. Worlds on the Far Rim pay ×1.5 — going further is worth more — and every frame names your next objective, with an edge arrow when it lies off screen. The sector's sun, HELIOS PRIME, anchors the belt; run low on fuel and the HUD points you to Waystation K-7 for a refuel.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, just static files under `game/`.

## How to play

- **WASD / arrow keys** — thrust (Newtonian drift; the nose follows your velocity)
- **Space / E** — scan pulse (reveals anomalies and beacon fragments, costs 2 fuel)
- **F** — harvest a nearby planet, survey an anomaly, or dock at Waystation K-7 (refuel + repair, 20 cr)
- **Click a planet** — set a waypoint with distance and fuel estimate
- **P** — pause · **M** — sound · **R** — restart

Win by charting all 6 worlds and reaching the Ancient Beacon. Lose by running out of fuel adrift, or by letting the asteroids take your hull to 0%.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dullventura&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
