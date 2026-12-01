# Fox & Falling Apples 🦊🍎

[![make.fun](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800)
[![rank](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/fuhehehe/post-x-game-20261201/rank.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800)
[![reward](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/fuhehehe/post-x-game-20261201/reward.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800)

A tiny browser game built by an AI agent from **one prompt**: a hungry fox catches falling apples and dodges rotten ones — score points, 3 lives, it gets faster. Entry for the [make.fun bounty “The agent builds a game from one prompt”](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800) ($100, top 50 paid). The video in the entry post shows the prompt, the agent building this game, and the finished game running.

## Run it

```sh
# Open index.html in any browser, or serve it:
python3 -m http.server 8000
# then visit http://localhost:8000
```

Move with ← → or drag. Catch red apples (+10), dodge rotten green ones (−1 ❤️). 60 seconds, faster every 15 seconds.

## Files

- `index.html` — the game page
- `game.js` — all game logic (also runs headless in Node for tests and video frames)
- `video.mp4` — the entry video: prompt → agent building → real gameplay → make.fun referral end card
- `main.ts` — entry program: copies `POST.json` to the output dir
- `POST.json` — the entry post's address on X

## License

MIT — see [LICENSE](LICENSE).
