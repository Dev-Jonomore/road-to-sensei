# The tests

```bash
npm test
```

That builds the page and runs everything, about five minutes. Before the first time, get a browser for it:
`npx playwright install chromium`.

| | |
|---|---|
| `npm run test:rules` | Only the rules in `shared/`, without a server. Seconds, so run it after every change to a number |
| `npm test -- tea notes` | The suites with one of these words in their name |
| `npm test -- --no-build tea` | The same, when `dist/` is new enough: nothing in `src/`, `shared/` or `public/` has changed since |
| `npm test -- --part 2/4` | A quarter of them, which is how GitHub shares them out |

**What's in here**

| | |
|---|---|
| `rules/` | One file for each part of the rules. They only import `shared/` and `src/game/` |
| `suites/` | One file for each thing a player can do. They play it over the API, as commands and buttons of the bot, and in a browser |
| `run.js` | Starts them. Every suite has a server, a database and a pretend Discord of its own, so each can run alone and in any order |
| `lib.js` | `join()` makes a player, `api()` calls the server, `command()` and `press()` are Discord, `warp(5)` lets five hours pass, `sql()` looks into the database |
| `browser.js` | The browser, and axe for accessibility |
| `discord.js` | The pretend Discord. It writes down what the bot sends. Nothing ever reaches the real one |

**When one fails,** its last lines are right there. The rest is in `.tests/<suite>/`: `said.txt`, `server.log`, and `shots/` with its
screenshots. On GitHub the same files are at the bottom of the run, for a week.
One runner at a time in one folder: each makes its own key for the bot, and the other one's requests are then refused with 401. For two at once take
two worktrees, or `--jobs`.

To read a red run without an account: `https://api.github.com/repos/Dev-Jonomore/road-to-sensei/actions/runs?branch=NAME`, then the run's `/jobs`, and then
`https://api.github.com/repos/Dev-Jonomore/road-to-sensei/check-runs/JOB_ID/annotations`.

**"Only on the second try"** means that it failed while others were running, and passed alone. Kata and sparring are played to a beat, and a busy computer
misses it. Once is nothing. If it's the same one every time, it's a bug.

**Writing one**

- A file in `suites/` or `rules/` is found by itself. It fails when it throws. Print `ok` and what was checked, one line each.
- Ids come from `Date.now()`, as in the others, and names are short.
- It runs on any day: in every weather, and before and after the season begins. So ask the rules what to expect, and don't write down a number that
  depends on today.
- What it takes longer than a few seconds goes into `SUITES` in `run.js` with its seconds, so that it starts early.
