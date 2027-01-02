# Working on Road to Sensei

To play it on your own computer, follow "Try it on your computer" in the [README](README.md). It doesn't need Discord.
If you only want to work on the art, `npm install` is the only step you need from there.

What the game is, what's decided and what's still open is in [docs/DESIGN.md](docs/DESIGN.md).

## Art

```bash
npm run art
```

That opens the art desk: every scene at phone, computer and wide sizes, with any season, belt and amount of oil left. It
changes as soon as you save a file.

| To change | Edit |
|---|---|
| The pixel scene in the game | `src/scene/pixel/`: the PNGs are the art, one pixel per pixel, and `stage.js` moves it |
| The earlier drawn scene, still in the art desk | the four rows below |
| The people training | `src/scene/figures.jsx`, one drawing per activity |
| The room | `src/scene/Room.jsx` |
| The city outside | `src/scene/City.jsx` |
| Snow, rain, petals and leaves | `src/scene/Weather.jsx` |
| Colors, fonts and layout | `src/styles.css`. The colors are listed at the top |
| Pictures on the Discord cards | They are the game's own drawing, one moment of it, so change that and run `node tools/cards/take.js`. Which moment and which piece is in `tools/cards/scenes.js`, see its [README](tools/cards/README.md) |
| The app icon | `public/icon.svg`, plus `icon-180.png` and `icon-512.png` |
| The tea room, which shows while somebody runs their shop | `src/scene/pixel/tea/`, see its [README](src/scene/pixel/tea/README.md). To try it with made-up numbers: `npx vite`, then open `/tools/tea/` |
| The map of the world, still a sketch | `docs/world-map.svg`, together with [docs/WORLD.md](docs/WORLD.md) |
| The sketch of the land and its lights | `docs/world-land.png` and `docs/world-belts.gif`, made in [tools/map](tools/map/README.md) |
| The world outside: the yard, the street and the market | The pictures are in `src/scene/pixel/places/`, see the [README](src/scene/pixel/places/README.md), and [`src/scene/pixel/outside/`](src/scene/pixel/outside/README.md) moves them. The words are in `shared/world.js`. To try it: `npx vite`, then open `/tools/street/` |
| The weather outside, one a day for everybody | `shared/weather.js`: which one it is, and what changes in the words with it. What it looks like is in `src/scene/pixel/outside/weather.js`, `snowed.js` and `blanket.js`, and where the snow lies comes from `tools/map/snow.py`. To try it: `/tools/street/?weather=snow` |
| The drinks machine up close | `src/scene/pixel/machine/`, see its [README](src/scene/pixel/machine/README.md). The words are in `shared/finds.js`. To try it: `npx vite`, then open `/tools/machine/` |
| A favor: who wants what, what they say, and what it takes. Also what comes out of a carrot bed | `shared/favors.js`. A new one is one entry in `FAVORS`, and the page and Discord can do it. What you think of a carrot is in `shared/world.js`, the picture in `src/scene/pixel/places/fields/` |
| The exchange, not in the game yet | `src/scene/pixel/exchange/` is the picture, `src/exchange/rules.js` the rules, see [docs/EXCHANGE.md](docs/EXCHANGE.md). To try it: `npx vite`, then open `/tools/exchange/` |
| Writing with a brush, not in the game yet | `src/brush/`, see its [README](src/brush/README.md). To try it: `npx vite`, then open `/tools/brush/` |
| The music | `music/`: open the MIDI in any music program, or read [music/README.md](music/README.md) |
| The intro | `src/intro/`, one picture per shot, see its [README](src/intro/README.md). The words are in `shared/story.js` |
| The neon sign | `public/logo.png`, one pixel per pixel. The bot's icon and banner are in `docs/brand/` |

**Rather use your own program?** For pixels, open the PNGs in `src/scene/pixel/`. For vector art, tick **Drawn version** in
the art desk and press **Save as SVG**. You get that whole scene as one file that Figma, Illustrator or Inkscape can edit. Turn on **Show guides** first to see the part phones show, where the floor starts and
where people stand. Send back an SVG or a PNG, and it gets wired in for you. You don't have to write code.

Moving parts need their own shape or layer, such as a sword arm or a ladle.

## Gameplay

Ideas go in [docs/DESIGN.md](docs/DESIGN.md), even rough ones.

Every rule, number and activity is in `shared/rules.js`, with a comment on what each does. After changing a number, run:

```bash
npm run simulate
```

It plays 90 days as three kinds of player and shows how fast each one gets places, how their tea shop grows, and what it
changes when friends drain their oil or help out:

- **Lazy** opens the game once a day, about 5 days in 7.
- **Normal** checks in morning, after work and before bed.
- **Nolife** is never away for more than two hours, day and night.

They're play styles for testing, not modes in the game.

## Sending changes

1. Make a branch, so nobody works over anybody else.
2. Run `npm run lint` and `npm test`. What they do, and how to run only some of them, is in [tests/README.md](tests/README.md). Only pictures? Then GitHub
   does it for you.
3. Open a pull request and say what it changes. Pictures help.

**Every release has a number.** Whoever merges into `main` waits until **Tests** is green, because every push there goes straight to the live game. They add it at the top of
[`shared/versions.js`](shared/versions.js), with what's new in a player's words, and puts the same number in `package.json`.
Something new to do or see is `1.8.0`, something mended is `1.7.1`. The page and `/news` show it by themselves.

This repository is public. Never commit `.dev.vars`, a bot token or anyone's personal link.
