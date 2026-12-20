# EMBERPOST — only one of 24 strips is lit

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/sevencloud69-arch/emberpost-lit-strip-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/sevencloud69-arch/emberpost-lit-strip-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Entered in the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).

A dusk mail-plane flight game for the browser. Twenty-four island airstrips
scatter across a copper-lit archipelago, but the beacon keeper lights only
**one** of them at a time — and only the lit strip accepts your parcels.
Its lamp burns for 95 seconds, then the beacon jumps somewhere else and
your mail is rerouted mid-flight. Circle and wait, divert and chase, or
land dark to refuel and patch the hull while the clock runs toward night.

## The night's work

- **24 named island strips** — Kestrel Cove to Beacon's End — each on its
  own procedurally raised island with a flattened runway, town lights, and
  edge lamps that blaze amber when lit and sleep blue when dark.
- **12 dusk routes carrying 96 parcels**, from First Post (4 parcels,
  glass calm) to The Last Beacon (14 parcels, beacon storm).
- **6 mail planes** with real trade-offs: the forgiving Ember Moth, the
  cargo-swallowing Albatross Van, the ring-threading Dusk Swift, the
  experimental Comet Courier whose stall speed is a cliff edge.
- **8 weathers** — trade breeze, crosswind veer, squall line, north gale —
  with wind drift, gusts, fog and cloud that change how a landing feels.
- **Storm rings** worth +12 seconds, silk-landing bonuses, star ratings,
  score, fuel and hull decisions on every leg.
- **5 traffic mail planes** flying the dusk circuits with blinking nav
  lights and callsigns, plus a tower radio strip: clearances, lamp
  countdowns, and traffic warnings ("traffic 12 o'clock, POST 7…").
- **A fair final, made visible**: sequenced approach flashers run out from
  both thresholds of the lit strip and a 4-lamp PAPI judges your glidepath
  (white = high, red = low, two-and-two = on slope), over a wide carved
  approach corridor with a soft stall break and ground-effect cushion.

## Flying

| Control | Action |
|---|---|
| W/S or ↑/↓ (or mouse Y) | pitch — climb and descend |
| A/D or ←/→ (or mouse X) | bank into turns; rudder on the ground |
| SHIFT / CTRL (or wheel) | throttle up / down |
| F | flaps — slower stall, shorter landings |
| B | wheel brakes |
| C | chase view ⇄ cockpit view with lit gauges |
| P / ESC | pause |
| H | pilot's handbook |
| R / T | restart route / back to title |

Throttle and turn discipline matter: climb too steep and the wing stalls;
bank hard at low speed and the nose drops; land fast, sideways, or on a
dark hillside and the hull pays. Fuel burns fastest at full throttle, and
an empty tank turns any plane into a glider with a deadline.

The HUD keeps the whole sortie readable at a glance: compass tape with the
lit-strip bearing diamond, speed and altitude tapes, mission banner with
the beacon countdown, fuel/hull/throttle bars, wind readout, and a
minimap of all 24 strips with your dashed course to the light.

## Running it

No build step, no network, no libraries — plain canvas and WebAudio
synthesis (engine hum, wind rush, postal chimes).

```sh
node serve.ts            # serves game/ — open the printed address
```

Or serve the `game/` folder with any static HTTP server and open
`index.html`. Screenshots in `screenshots/` are real renders of the game
itself, staged through its own `?shot=` states.

## Layout

- `game/src/config.js` — catalogue: 6 planes, 24 strips, 12 routes, 8 weathers
- `game/src/terrain.js` — procedural archipelago, runway shelves, town lights
- `game/src/physics.js` — flight model: stall, wind, fuel, landing judgement
- `game/src/weather.js` — wind vectors, gusts, crosswind maths
- `game/src/missions.js` — rotating beacon, parcels, rings, timer, stars
- `game/src/render.js` — pseudo-3D dusk renderer, mail plane, cockpit,
  approach flashers, PAPI, traffic silhouettes
- `game/src/traffic.js` — 5 circuit traffic planes, tower callouts
- `game/src/hud.js` — tapes, banner, bars, minimap, warnings, tower strip
- `game/src/screens.js` — title/briefing, handbook, victory/defeat
- `game/src/audio.js`, `input.js`, `shots.js`, `main.js` — sound, controls,
  screenshot staging, game loop

MIT licensed. Original idea, art, names and sounds — any resemblance to a
real postal service is purely hopeful. Fly the mail before the beacon
moves, and mind the crosswind on final.
