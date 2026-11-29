# physics-sandbox-game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/logs-id/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/logs-id/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Collapse Lab — a 2D physics sandbox game. Build it up. Knock it down.

Collapse Lab is a 2D physics sandbox that runs in a desktop browser from
static files, no network needed. Place wooden beams, crates, stone blocks,
steel balls and wheels, hang a wrecking ball from a crane, then demolish
everything with the ball or a bomb.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=20mk1hsy&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>

---

## How to play

- **Build tools** (left toolbar, keys 1–9): Beam, Crate, Stone, Ball, Wheel,
  Wrecking ball, Bomb, Grab, Erase. Click to place; drag to place a trail.
  `R` or the mouse wheel rotates the part before you place it.
- **Presets**: Tower, Bridge, Domino run, Catapult.
- **Challenges**: Demolition (knock the tower down — destruction % is your
  score), Sky High (build the tallest stable tower in 60 seconds), Free play.
- **Gravity** slider and **Wind** button change the world while you play.
- `Space` pauses, `C` resets. Best score is kept in the browser.

## The engine

The physics engine is written from scratch for this game (no library):
circles and boxes, SAT collision detection, sequential-impulse solving with
friction and restitution, rod constraints for the wrecking-ball chain, and a
sleep system so stacked towers stay put.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game running
in a browser, staged with `?shot=1-motion|2-collapse|3-build|4-result&seed=7`
(see `shots.json`).
