# skyward-ember-coast

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/zyian2022/skyward-ember-coast/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/zyian2022/skyward-ember-coast/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Skyward — Ember Coast Patrol**: a complete browser flight game. Chase view over a golden-hour coast — patchwork fields, sea, river, harbour road, snow-capped mountains — with your jet large in frame, afterburners lit, and a full instrument HUD (heading tape, airspeed, altitude, pitch ladder, radar, hull, fuel, weapons).

Thread the glowing target rings (centre them for PERFECT), down rogue drones with cannon and lock-on missiles, grab fuel / repair / missile pickups, mind the towers and the clock, then slow down and land on runway 27. Five missions to dusk, three aircraft to choose from, and an upgrade after every touchdown.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or hand it in / build the judge's dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **Mouse or ← → ↑ ↓ / WASD** — steer (bank and pitch)
- **Shift / Ctrl** — throttle up / down
- **Space / mouse button** — cannon (watch the heat gauge)
- **F / right-click** — fire a missile once the drone lock is red
- **1 / 2 / 3** — choose aircraft on the title screen, upgrade after landing
- **P** pause · **M** mute · **Enter** take off / fly again

Fully offline static files under `game/` — no build step, no network requests, procedural WebAudio sound. Deterministic with `?seed=N`; staged screenshots via `?shot=cover|title|win|loss&seed=7`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
