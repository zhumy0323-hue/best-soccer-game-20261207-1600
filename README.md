# Golden Hour Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/zhumy0323-hue/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/zhumy0323-hue/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Five-a-side street soccer at sunset. **Ember Foxes** (you, orange) vs **Harbor
Gulls** (teal) on a striped pitch under a low sun, with a crowd that jumps
out of its seats when the ball crosses the line. Two real minutes on the
clock, first to the final whistle wins.

## How to play

Open `game/index.html` from any static server — no build step, no network,
no libraries:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

| Key | Action |
| --- | --- |
| WASD / Arrows | Move the controlled player (white ring + arrow) |
| Shift | Sprint (drains stamina, shown under your player) |
| X / Space | Pass to the teammate furthest upfield |
| Z / K | Shoot — shots rise off the ground |
| J | Tackle the ball carrier |
| Tab / C | Switch to another teammate |
| M | Mute · R | Restart |

Teammates make supporting runs, opponents press the carrier, both
goalkeepers shuffle the line and rush loose balls, and the match ends with
a full-time panel and a restart. All sounds (kick, whistle, crowd cheer)
are synthesized live with WebAudio — there are no audio files.

## Layout

- `game/index.html` + `game/style.css` — the page
- `game/src/config.js` — pitch, teams, tuning
- `game/src/physics.js` — ball and player movement, passes, shots
- `game/src/ai.js` — teammates, pressing opponents, goalkeepers
- `game/src/audio.js` — synthesized sounds, no audio files
- `game/src/match.js` — phases, clock, score, stamina, input
- `game/src/render.js` — pitch, crowd, players, scoreboard, banners
- `game/src/main.js` — boot + fixed-step loop
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes
  `dossier.json` (`MAKEFUN_OUTPUT_DIR=out node main.ts` locally)

An original game: its name, teams, art and sounds were made for this
bounty and copy nothing commercial.
