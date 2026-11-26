# Aurora Valley — Ring Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/vivid-raven-88/best-flight-game-v2/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/vivid-raven-88/best-flight-game-v2/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A complete flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261126-0057): fly the little Kestrel K-2 down a dawn valley, thread all eight glowing rings, then bring her home to the strip. Pure static files, no network, keyboard and mouse.

## How to fly

- **Arrow Up / Down** — climb and descend
- **Arrow Left / Right** — bank and turn
- **W / S** or **Shift / Ctrl** — throttle up and down
- **Mouse** — steer; **mouse wheel** — throttle
- **P** — pause · **M** — mute · **Enter** — fly / fly again

Every ring is worth 100 points and a splash of fuel. Fly all eight rings to complete the mission (plus a time bonus), or land on the runway after four rings for a landing bonus. Watch the hills and the fuel gauge — the valley does not forgive a low pass, and an empty tank ends the flight. A big arrow always points at the next ring, with its distance.

## Run it locally

Serve `game/` with any static HTTP server and open `index.html` in desktop Chrome:

```sh
npx serve game
# or: python3 -m http.server --directory game 8080
```

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `buildDossier`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `game/index.html` — the page, HUD and screens
- `game/src/config.js` — tuning constants
- `game/src/random.js` — seeded randomness (the valley is the same every flight)
- `game/src/world.js` — terrain, river, lake, fields, trees, settlement, rings, clouds
- `game/src/plane.js` — flight model, rings, fuel, winning and crashing
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sound (WebAudio, no audio files)
- `game/src/render.js` — everything the eye sees
- `game/src/hud.js` — instruments and screens
- `game/src/main.js` — the game loop and wiring
- `screenshots/` — real renders of the game running in a browser

## License

MIT — see [LICENSE](LICENSE).
