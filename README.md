# Road to Sensei

![The neon sign of Road to Sensei at night](docs/brand/bot-banner.png)

A cozy, lofi idle game for a Discord server. Everyone trains in the same dojo, above a neon city. Line up what to do, fill
your lamp, and come back before the midnight oil runs out. Or before a friend's cat drinks it.

![The dojo on a computer](docs/screenshot.jpg)

You can play on a web page or entirely in DMs with the bot. Both do the same things.

**It's live, and in the middle of being built.** Which version, and what each one brought: [shared/versions.js](shared/versions.js).

## Try it on your computer

You need [Node](https://nodejs.org) 22 or newer. Discord isn't needed for this part.

```bash
git clone https://github.com/Dev-Jonomore/road-to-sensei.git
```
```bash
cd road-to-sensei
```
```bash
npm install
```
```bash
npm run db:local
```
```bash
npm run local-player -- Kaito
```
```bash
npm run dev
```

Open the link that `local-player` printed. Run it again with another name for someone to play against, and use
`npm run warp -- 4` to make 4 hours go by.

Working on it with an AI? [AGENTS.md](AGENTS.md) is for the AI.

To put it online and connect Discord, follow [docs/DEPLOY.md](docs/DEPLOY.md). Then test it with
[docs/PLAYTEST.md](docs/PLAYTEST.md).

## How it fits together

One Cloudflare Worker does everything: it serves the page, answers the API and receives Discord commands. A D1
database stores the game.

| Folder | What's in it |
|---|---|
| `shared/rules.js` | **Every rule, number and activity.** The Worker, bot, page and simulation all import this one file |
| `shared/format.js` | Wording the page and the bot share |
| `shared/arcade.js` | The cabinets in the arcade: name, words and link |
| `shared/story.js` | What the intro says, shot by shot. Its pictures are in `src/intro/` |
| `worker/` | The server: API, keys, database queries |
| `worker/discord/` | The bot: commands, buttons, messages |
| `src/` | The React page. `src/game/` is the game without React, `src/scene/` is the picture |
| `arcade/` | The games in the arcade, one HTML file each, see its [README](arcade/README.md). Their pictures are in `src/arcade/` |
| `migrations/` | The database tables. Flashcards make theirs, see `worker/decks.js` |
| `tests/` | The tests, and the pretend Discord they use, see [tests/README.md](tests/README.md). GitHub runs them on every push |
| `scripts/` | Registering commands, time warp, pacing simulation, secret check |
| `tools/art/` | The art desk, for working on the scene. Not part of the game |
| `tools/cards/` | Takes the pictures on the Discord cards again, after a place, a figure or a belt has changed: `node tools/cards/take.js`, see its [README](tools/cards/README.md) |
| `cards/` | Those pictures, one per person and scene. `scripts/cards.js` makes one per belt out of each before every build |
| `music/` | The music: the notes, the recorded instruments and the script that turns them into the MP3s in `src/music/` |

Three ideas hold it together:

- **The server's clock is the only real one.** The page trains by itself, offline too, but it only tells the server
  "I switched to tea 3 minutes ago". The server works out what was earned from its own times.
- **Anything that touches another player happens only on the server**, in one database transaction. If two friends are at
  the same lamp in the same moment, no oil appears or gets lost.
- **The page and the bot call the same functions** in `worker/game.js`, so they can't behave differently.

## Changing the game

| To change | Edit | Then |
|---|---|---|
| A number or rule | `shared/rules.js` | `npm run simulate` to check the pacing, `npm run deploy` |
| The activities | Add an entry to `ACTIVITIES` in `shared/rules.js` | `npm run deploy`, `npm run register` |
| The page or the bot's messages | `src/` or `worker/discord/` | `npm run deploy` |
| A command | `worker/discord/commands.js` | `npm run deploy`, `npm run register` |

Pages that are already open reload themselves within 5 minutes of a deploy.

## Joining in

- [docs/DESIGN.md](docs/DESIGN.md): what's decided, what's still open, and the ground rules for text and art
- [docs/WORLD.md](docs/WORLD.md): the map of the world. It's a sketch, and everyone can change it
- [docs/ART.md](docs/ART.md): what still wants to be painted, with the sizes
- [CONTRIBUTING.md](CONTRIBUTING.md): how to change the art or the gameplay, with or without writing code

## Not built yet

The real road to Sensei [starts on January 3, 2027](docs/DESIGN.md#six-months-to-sensei). What a Sensei or a Ronin does comes before anybody
gets there.
Trading, wars, truces and festivals are later phases.
