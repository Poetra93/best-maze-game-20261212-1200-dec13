# best-maze-game-20261212-1200-dec13

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Poetra93/best-maze-game-20261212-1200-dec13/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Poetra93/best-maze-game-20261212-1200-dec13/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**The Brass Conservatory** — a clockwork greenhouse maze in six wings. Gather
every glowing sunseed to unlock the glass EXIT door before dawn, while moth
wardens hunt the hedges, thorn beds burn your seconds, and brass gear gates
swing shut on a rhythm. Your map fills gold as you explore, every wing is
timed and step-counted, and tools — lantern oil, route chalk, spring boots, a
dawn heart — change the route you dare to take. Seeded procedural mazes,
synthesised WebAudio sound, keyboard / mouse / touch, no network, no assets.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in (writes `game/`, `screenshots/` and `dossier.json` to `out/`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: Arrow keys / WASD to move, Shift to dash, click a cell to walk
there, touch-drag to steer, P pause, H help, M mute, R restart wing.
Screenshot scenes: `?shot=cover|play|deep|dawn&seed=20261213` (see
`shots.json`); `?seed=N` picks a different night's mazes.

Source layout: `game/src/maze.js` (generation + routes), `world.js` (rules),
`render.js` (drawing), `levels.js` (the six wings), `audio.js` (synth sound),
`input.js`, `shots.js` (deterministic screenshot scenes), `main.js` (loop).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
