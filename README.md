# EMBERWOOD: THE LONG NIGHT

*Three nights. One fire. No second chances.*

An original atmospheric 2.5D woodland survival game built for the Make.fun Best Survival Game bounty (`best-survival-game-20261130-2200`).

## Run Locally
```bash
node serve.ts
# Open http://localhost:8080
```

## Structure
- `game/index.html` & `game/styles.css` — 16:9 viewport and game-native overlays
- `game/src/config.js` — Tuned survival constants, structures, and seeded PRNG
- `game/src/audio.js` — Procedural Web Audio API ambient & foley engine (100% offline)
- `game/src/main.js` — 2.5D terrain/lighting renderer, wolf AI, building system, HUD, and deterministic `?shot=` scenes
- `vendor/makefun-game.ts` — Official Make.fun kit library (unmodified)
- `main.ts` — Official Make.fun hand-in script (`MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `shots.json` — Deterministic screenshot scene manifest

## Controls
- **WASD / Arrows**: Move
- **E**: Gather / Stoke Campfire / Ignite Rescue Beacon
- **Q**: Eat Berries
- **Space / Click**: Spear Strike
- **1–5 / B**: Build (Campfire, Wall, Shelter, Spike Trap, Rescue Beacon)
- **R**: Rotate Wall · **F**: Repair · **X**: Demolish · **Esc**: Pause · **M**: Mute
