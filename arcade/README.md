# The cabinets

Every game in the arcade is one HTML file in this folder, with everything it needs inside it. A new cabinet is three things:

1. **The game:** `arcade/<id>.html`. The id is short, in lower case, with dashes.
2. **A line in the list:** an entry in `CABINETS` in `shared/arcade.js`, under that id, with its `name`, what it `says` and its `link`.
3. **A picture:** `src/arcade/<id>.png`, a screenshot of the game at its best, 480 x 300 with at most 64 colors.

A newer version of a game replaces its file. Nothing else changes.

`scripts/arcade.js` makes `public/arcade/` from these files before every build. Our pages don't run inline scripts, so it moves each
script, style, font and icon into a file of its own. What a game may do there is set for `/arcade/*` in `public/_headers`: nothing
from other addresses, and no `eval`. Try a new game on the page, on a phone too, and watch the browser's console for anything refused.

The games run on the dojo's own address, so they can reach what the dojo keeps in the browser, a player's key included. Only put
games in here that you trust like the rest of the code. A game keeps its scores in `localStorage`, under names that don't start with `sensei.`.

The card in Discord has room for eight cabinets.
