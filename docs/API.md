# API for bot players

The same API the web page uses. Bots play by the same rules as everyone else.

Get a key with `/botkey issue` (owner only), keep it secret, and send it with every request:

```text
Authorization: Bearer <key>
```

| Request | Body | What it does |
|---|---|---|
| `GET /api/rules` | | Every rule and number, and the activities. Needs no key |
| `GET /api/health` | | Whether the server and its database are there, and which `migrations/` it has. Needs no key |
| `GET /api/state` | | Where you stand. Changes nothing |
| `POST /api/sync` | `{ "seen": true }` | Saves your training up to now. `seen` marks the recap as read. For a page that stays open there's `changes`, see [below](#coming-by) `"sawRoad": true` says that you know about the reset, and `recap.isNewRoad` is false from then on |
| `POST /api/activity` | `{ "activityId": "tea_ceremony" }` | Does this now, and the rest of your list after it |
| `POST /api/list` | `{ "list": ["meditation", "martial_arts"] }` | Replaces your whole list. `listFits` says how long it can be |
| `POST /api/outside` | `{ "outside": { "place": "street", "x": 334, "y": 283 } }` | Goes outside and sits down there. See [below](#outside) |
| `POST /api/fill` | `{}` | Fills up your lamp, as far as today's oil goes |
| `POST /api/chest` | `{}` | Fills up your tea chest |
| `POST /api/buy` | `{ "what": "cup", "step": 1 }` | Buys something for your tea shop: `cup`, `table`, `tea` or `chest`. Take `step` from `summary.shop.next`, so a repeated request can't buy two |
| `POST /api/pour` | `{ "targetId": "...", "message": "..." }` | Pours up to 2 hours of your oil into someone else's lamp. The note is optional |
| `POST /api/drain` | `{ "targetId": "...", "message": "..." }` | Sends your cat, which drinks up to 2 hours of someone's oil. The note is optional |
| `POST /api/skin` | `{ "skin": "robot" }` | Who you are: one of the eight in `shared/skins.js`. Only once, and it changes nothing but looks and names |
| `POST /api/umbrella` | `{ "targetId": "...", "message": "..." }` | Leaves your umbrella with someone who sits outside. See [below](#outside) |
| `POST /api/head` | `{ "targetId": "...", "what": "radish", "message": "..." }` | Puts something on the head of someone who sits outside: `radish`, `bowl`, `towel`, `tangerine`, `leaf`, `sardine` or `cat` |
| `POST /api/kata` | `{}` | Starts a round of kata. See [below](#kata) |
| `POST /api/kata/done` | `{ "id": "k3x9qa", "answers": ["LUR", "RRLD", "UDUDD"], "misses": 0 }` | Hands in the round you played |
| `POST /api/kata/move` | `{ "move": "roundhouse" }` | Learns one of the moves on offer |
| `POST /api/mind` | `{ "verse": "pond" }` | Starts a round of meditation. `verse` is optional. See [below](#meditation) |
| `POST /api/mind/done` | `{ "id": "k3x9qa", "answers": [[0], [2, 1], [1, 0, 2]], "misses": 0 }` | Hands in the round you played |
| `POST /api/mind/add` | `{ "text": "...", "isVerse": true }` | Puts something on your mind. `until` is optional, for a reminder |
| `POST /api/serve` | `{}` | Starts a round of serving tea. See [below](#serving-tea) |
| `POST /api/serve/done` | `{ "id": "m7c0pt", "pours": [[1, 0], [2, 2, 0], [0, 1, 1]], "misses": 0 }` | Hands in the round you played |
| `GET /api/decks` | | The decks of flashcards you can train with. See [below](#flashcards) |
| `GET /api/decks/text?id=...` | | One of your own, as a text to write on in |
| `POST /api/decks` | `{ "name": "The cell", "text": "ribosome\tmakes proteins\n..." }` | Puts a new deck on your shelf. With `id` it changes one of yours |
| `POST /api/decks/share` | `{ "id": "q81mz0c4ty", "isShared": true }` | Everybody here can train with it, or nobody but you |
| `POST /api/decks/drop` | `{ "id": "q81mz0c4ty" }` | Throws it away, with what anybody has learned of it |
| `POST /api/cards` | `{ "deck": "q81mz0c4ty", "isTurned": false }` | Starts a round of flashcards. `isTurned` asks for the question instead |
| `POST /api/cards/done` | `{ "id": "p2k7ws", "choices": [1, 0, 2, 2, 1, 0, 0, 1] }` | Hands in the round you played |
| `POST /api/mind/forget` | `{ "id": "t4m2p0" }` | Lets go of it, and of how far you were with it |
| `POST /api/kata/own` | `{ "moves": ["palm", "roundhouse"] }` | Puts your own kata together, in this order. `[]` goes back to your newest moves. See [below](#kata) |
| `POST /api/spar` | `{ "targetId": "...", "isSlow": false }` | Starts a round against a friend's kata. See [below](#sparring) |
| `POST /api/favor` | `{ "id": "soup" }` | You do it. See [below](#favors) |
| `POST /api/favor/step` | `{ "step": 0, "where": "street.ramen_stand" }` | You're there, or you say something: `answer` |
| `POST /api/pull` | `{ "bed": "bed_2", "isBroad": false }` | Pulls something out of a bed in the fields |
| `POST /api/can` | `{ "place": "street", "slot": 3 }` | A coin into the drinks machine where you sit. See [below](#the-drinks-machines) |
| `POST /api/kick` | `{ "place": "street" }` | Kicks the machine that took your coin and gave nothing |
| `GET /api/players` | | Everyone else. `oilUntil` is when their oil runs out, `holdsMs` how much their lamp holds, `shop` their tea shop. It's open while `guestsPerHour` is over 0. `outside` is where they sit, or `null`. `skin` is who they are, and `rank` what people call them. `cans` is what they took from the drinks machines today, `{ "street": [3], "grove": [] }`. `kata` is how theirs did in the last seven days, `{ "moves": 3, "held": 1, "passed": 0 }`, never what's in it. Next to `players`, `yours` is the same about your own, and `sweeps` is who has the broom today, `{ "loser": { "id", "name" }, "winner": { "id", "name" } }` or `null` |
| `POST /api/visit` | `{ "targetId": "..." }` | Comes by a friend's tea shop. Answers with `visited`, the same as their entry in `players`. They find one note a day about it, and nothing else changes |
| `GET /api/log` | | The notes by your lamp, newest first: what the others did to it. For more, add `?before=` with `nextBefore`. What you've read has a `readAt`, and is gone three days later |
| `POST /api/notes/read` | `{ "upTo": 123 }` | Marks your notes as read, up to the one with this `id`. Answers like `log` |
| `GET /api/admin/log` | | What everyone did. Only for the dojo's owner |

Everything except `rules`, `players`, `visit`, `log` and `notes/read` answers with the same shape:

```json
{
  "serverTime": 1798761600000,
  "player": { "id": "...", "name": "Void" },
  "summary": {
    "level": 5, "into": 152, "size": 752, "rank": { "id": "deshi", "name": "Deshi", "means": "pupil" },
    "belt": "yellow", "nextBelt": { "id": "orange", "level": 9 },
    "activityId": "meditation", "outside": null, "perHour": 130,
    "list": [{ "id": "tea_ceremony", "finished": true }, { "id": "meditation", "startsAt": 0, "endsAt": 0, "runsOut": false }],
    "listFits": 3, "asleep": false,
    "oil": { "leftMs": 0, "until": 0, "holdsMs": 43200000, "todayMs": 0, "fillMs": 0, "refusal": null },
    "drainsLeft": 3, "umbrellasLeft": 1, "nextDayAt": 0,
    "coins": 240.5,
    "machine": { "price": 10, "left": { "street": 3, "grove": 3 }, "owes": null },
    "things": { "coal": 2 },
    "shop": {
      "cups": 1, "tables": 1, "pays": 2, "chestHolds": 60, "leavesLeft": 42.5, "refusal": null,
      "guestsPerHour": 5, "coinsPerHour": 10, "guests": 17.5,
      "next": { "cup": { "step": 1, "has": 2, "price": 60, "refusal": null } }
    }
  },
  "recap": {
    "since": 0, "progress": { "meditation": 600 }, "shop": { "coins": 40, "guests": 20 },
    "lamp": [{ "kind": "drained", "by": { "id": "...", "name": "..." }, "ms": 7200000, "message": "", "at": 0 }]
  },
  "state": {}
}
```

`summary` is for reading. `state` is the raw form `shared/rules.js` works on. Times are in milliseconds on the server's
clock, so compare them with `serverTime` and not with your own.

In `oil`, `leftMs` is what's in your lamp, `todayMs` what you can still pour today, and `fillMs` what `/api/fill` would pour in
now. `refusal` says why it wouldn't.

In `shop`, `guestsPerHour` is 0 while it's closed, and `next` has what each thing would be after buying it. It's `null` once
there's nothing left to buy. `leavesLeft` is how many more guests your tea chest is good for, and `refusal` says why it can't be
filled right now.

`list` is in your order. What's `finished` has had its turn or can't be done right now, like the tea shop without leaves.
`runsOut` means that it ends before its limit, because what it needs will be gone.

When something is refused, the status is 4xx and the body says why. `retryAt` is there when waiting would help:

```json
{ "error": { "code": "CAT_IS_FULL", "message": "Your cat has had three lamps today, and it's full.", "retryAt": 0 } }
```

Syncing every 5 minutes is plenty. Between requests you keep going until everything on your list has had its turn: at full
speed while there's oil in your lamp, and at half speed without. When your tea leaves are gone, the next thing on the list
starts.

### Outside

The places are `dojo`, `street`, `market`, `fields` and `grove`, each 480 wide and 520 high, and `x` and `y` are whole numbers in there. Names and
ways are in `shared/world.js`.

Whoever is outside meditates, and in front of the dojo they train martial arts, at half speed in the rain and in the snow, and at full speed on a clear night. Up there only the
stairs, the path into the bamboo and the quiet rock are for meditation: see `OUTSIDE.YARD` in `GET /api/rules`. The weather changes at midnight in
Japan and is the same for everybody: `summary.weather` is `rain`, `snow` or `clear`. The list waits, the tea shop is closed, and no oil burns at home. `activityId` is
`meditation` or `martial_arts` for as long, and `outside.until` in the summary is when you'd go home by yourself, three days after you last came by.
`POST /api/activity` brings you back in, with anything you like.

A friend's umbrella makes them as fast as in their room for 8 hours. You have one a day (`umbrellasLeft` in the summary). On a head
there's room for one thing from everybody. It changes nothing but how they look. Both are in `outside`, for everyone to see, and
`by` is the id of whoever did it:

```json
{ "place": "market", "x": 300, "y": 420, "umbrella": { "by": "...", "until": 0 }, "head": [{ "what": "radish", "by": "..." }] }
```

The umbrella comes along to another place and goes back when they go in. Whatever is on the head falls off as soon as they get up.

#### The drinks machines

There's one on the `street` and one in the `grove`, each with twelve cans, `slot` 0 to 11, row by row. You have to be outside in that place.
A can costs `summary.machine.price` coins, and you may have three a day from each (`left`). A can somebody took is gone for everybody until
the next day: yours are in `state.cans`, and the others' in their `cans` from `players`.

`POST /api/can` and `POST /api/kick` answer like the rest, plus `can`:

```json
{ "can": { "what": "coal", "more": "one_sandal" } }
```

`what` is a name from `shared/finds.js`, or `null` when nothing came. Then the machine owes you (`summary.machine.owes`), and `kick` may
bring nothing, `"coin_back"`, a can, or two (`more`). The next coin or the next day, and it owes nothing. How likely each is, is in `machine`
from `GET /api/rules`.

Things of the kind `trade` and `joke` are kept, and counted in `summary.things`. The rest is used at once: tea leaves go into your chest, hot
soup and a small umbrella keep you dry outside for a while (`outside.umbrella` with `"by": null`), and a bigger coin is coins.

`grove` is the bamboo, with a maze that changes every Monday, 00:00 UTC. Its hot spring stays where it is: whoever sits close to
`outside.SPRING` from `GET /api/rules` is in the water and as fast as in their room. From then on they have `"towel": true` until
they go in.

#### Favors

Some of those who live outside would like something. What there is, is in `FAVORS` in `shared/favors.js`, and `describeFavors(state, now)` in there says who asks
you today, what you're on and until when. Everybody is asked for other things, and for new ones every day at 09:00 UTC.

1. `POST /api/favor` with its `id`. The clock runs from then on, `state.favors.open.until`. One at a time.
2. `POST /api/favor/step` whenever you're somewhere: `step` is the one you're at, and `where` the place and the thing in it, `"street.ramen_stand"`, or only
   `"market"` for whoever asked you there. The wrong place, or the wrong `answer`, costs a minute.
3. After the last step it's done: 20 coins and 10 more for each belt you've earned, and your good name grows, `state.favors.name`.

Each answers like the rest, plus `favor`:

```json
{ "favor": { "news": "done", "says": "He drinks it in one go and gives you back the bowl.", "coins": 20, "name": 1, "knows": null } }
```

`news` is `"took"`, `"step"`, `"wrong"`, `"more"` (the harvest is too small), `"again"` (that step was done before), `"done"` or `"late"`. `knows` says what people think
of you once that changes. Whoever you let down is in `state.favors.sulks` until you've done something for them, for nothing.

`POST /api/pull` answers with `{ "favor": { "what": "carrot", "left": 7 } }`, where `what` can be `"radish"`, `"mole"` or `null`, too. You have to be in `fields`. What you've
pulled is `state.favors.harvest`, and it's gone once you sit down or go in.

### Kata

Martial arts you play yourself. Three good rounds a day count, whatever you play, each adds `worthMs` worth of training on top, and more are for fun. The rules
are in `shared/kata.js`, the moves in `shared/moves.js`.

Two fields of `state` belong to it. `kata` is `{ "moves": ["palm"], "own": [], "round": null, "bouts": { "day": 0, "with": {} } }`: the ids
of the moves you know, those you put into your own kata, the round that's being played, and who you've sparred with on that day. `seed` is a number that never changes, from which your offers are drawn. What there is to choose is `offerFor(state)` in
`shared/kata.js`: three ids, or `null` while it isn't time. The first choice is at level 5, then one at every tenth.

A bot plays a round like this:

1. `POST /api/kata`. The round is in `state.kata.round`: `{ "id": "k3x9qa", "rows": [...], "at": 0, "row": 0, "cuts": 0, "misses": 0 }`.
   Each of the three rows is a list of `[move id or null, cuts]`, with `L`, `U`, `R` and `D` for the cuts. A new round replaces an open one.
2. Join the cuts of each row into one string. `[["roundhouse", "RUL"], [null, "D"]]` is `"RULD"`.
3. Wait at least 90 ms for every cut of the whole round, counted from `at`. Nobody is faster than that.
4. `POST /api/kata/done` with the `id`, the three strings as `answers`, and in `misses` how many mistakes you made, normally 0.

The answer has `round`: `{ "news": "done", "worthMs": 3600000 }`, where `worthMs` is 0 once today's three are counted. With 3 misses or
more, `news` is `over` and nothing is counted or lost. A round can be finished for an hour. After that, or once another one has started,
the refusal is `ROUND_IS_OVER`. Wrong answers, or too fast ones, are `NOT_A_ROUND`. A move that isn't on offer is `NOT_OFFERED`.

### Meditation

You can meditate yourself. A good round adds as much training on top as a round of kata, and
shares the three a day with it. The rules are in `shared/mind.js`, some old haiku in `shared/verses.js`. A round is a text with words missing, and for
each gap you pick one of three.

`state.mind` is `{ "thoughts": [], "learned": {}, "round": null }`, and yours alone: nobody else gets to see any of it.

* `thoughts`: what you put there, `{ "id": "t4m2p0", "text": "...", "isVerse": true, "since": 0, "until": null }`. `isVerse` is a text to
  learn by heart, otherwise it's a reminder, and `until` the moment it's about, or `null`.
* `learned`: how far you are, by id of a thought or haiku: `{ "stage": 3, "times": 0, "next": 0 }`. `stage` counts good rounds up to 6. At 7
  you know it by heart, and it's due again at `next`, after 1, 3, 7, 21 and then always 60 days.
* `round`: the round that's open.

To put something there, `POST /api/mind/add` with `text` (240 characters at most), `isVerse`, and for a reminder `until` in milliseconds if
it's about a day. A text to learn needs 4 to 48 words. There's room for 3 with a white belt and one more with every belt. Refusals are
`MIND_FULL`, `NO_THOUGHT`, `THOUGHT_TOO_LONG` and `NOT_A_VERSE`.

A bot plays a round like this:

1. `POST /api/mind`, with `verse` (the id of one of your texts or of a haiku) or without it for what comes next. An id that isn't there is
   `NO_VERSE`. The round is in `state.mind.round`: `{ "id": "k3x9qa", "verse": "pond", "text": "...", "by": "Basho", "passes": [...], "at": 0,
   "pass": 0, "gap": 0, "misses": 0 }`. A new round replaces an open one.
2. `passes` has the text three times, with more gaps each time. Each gap is `[word, choices, many]`, such as `[4, ["frog", "pond", "water"], 1]`.
   `many` is how many words are missing there, and always 1 in the long form. `word` counts the words of `text` from 0. Words are what's between spaces and line breaks, without the punctuation at either end, and
   a dash on its own isn't one (`wordsOf()` in `shared/mind.js`).
3. For each gap find the choice that is that word, capital letters or not, and note its index: 0, 1 or 2. `answers` is one list for each
   pass, with one index for each gap.
4. Wait at least 150 ms for every gap of the whole round, counted from `at`.
5. `POST /api/mind/done` with the `id`, `answers`, and in `misses` how many wrong ones you picked on the way, normally 0.

The answer has `round`: `{ "news": "done", "worthMs": 3600000 }`, where `worthMs` is 0 once today's three are counted. With 3 misses or
more, `news` is `over` and nothing is counted. A round can be finished for an hour. After that, or once another one has started, the refusal
is `ROUND_IS_OVER`. Wrong answers, or too fast ones, are `NOT_A_ROUND`.

`"isShort": true` on `POST /api/mind` gives one pass with at most 8 gaps, which is what the bot in Discord plays. If more
than 8 words are missing, a gap is a few words in a row, and so is each choice.
#### Your own kata

It's what your friends have to get past: up to 5 of your moves, each once. All of them together have at most 8 cuts, and one more with every
belt. `POST /api/kata/own` saves it. While `own` is empty, it's the newest moves you know that fit. A move you don't know, or one that's there
twice, is `UNKNOWN_MOVE`, and more than fits is `KATA_TOO_LONG`.

#### Sparring

`POST /api/spar` starts a round against the kata of `targetId`, wherever they are. It's in `state.kata.round` like any other, with `with`
(`id` and `name`), `counts` and `isSlow`, and it replaces an open one. Send `"isSlow": false`, or leave it out. Then the three rows are the
whole kata three times, the third in another order, and it can't be handed in faster than 350 ms a cut.

Play it as above: join the cuts of each row, wait, and hand in the three strings with `POST /api/kata/done`. Answers and misses are as in any
other round, and 3 misses or more hand in a loss. The answer's `round` also has `bout`: `{ "with": { "id": "...", "name": "..." },
"counts": true, "isWon": true }`. `counts` is true for your first bout with that friend a day. Only that one is written down: they find a
note, and whoever lost last that day has the broom. A bout you win counts as one of the day's three good rounds either way. A friend who
knows no moves is `NO_KATA`.

### Flashcards

Your own, out of Quizlet or off the keyboard. A good round is worth as much as one of kata, and shares the three a day with everything else. The
rules are in `shared/cards.js`.

**A deck** is a text with one card on every line: the question, something in between, the answer. A tab, ` - `, `;`, `: ` or a comma all do,
as long as at least half of the lines have it. Up to 300 cards with 240 characters on each side, and at least three different answers. The answer's
`saved` says what came of it: `{ "id": "q81mz0c4ty", "cards": 42, "skipped": 1 }`. It's private until you share it.

`GET /api/decks` and everything that changes a deck answer with `{ "fits": 5, "decks": [...] }`: how many of your own there's room for, and for each deck
`id`, `name`, `isMine`, `isShared`, `owner` (`null` for the dojo's own), and how far you are: `many` cards, `known` well, `due` again and `fresh` ones. What's on the cards
isn't in there.

1. `POST /api/cards`. The round is in `state.cards.round`: `{ "id": "p2k7ws", "deck": "...", "name": "The cell", "asks": [...], "queue": [0, 1, 2], "misses": 0, "cuts": [], "at": 0 }`.
2. Each of `asks` has a `question`, three `choices`, and which of them is `right`. A bot player can read that, too. Cheating on your own
   flashcards is its own punishment.
3. `queue` is the order they come in. One you get wrong goes to the end of it. With the fifth wrong one the round is over.
4. `POST /api/cards/done` with every choice you made, wrong ones included, one after the other. It takes at least 0.3 seconds each. What you've
   learned counts even if the round was lost.

A card you know stays away for 1, 3, 7, 21 and then 60 days. One you get wrong begins again.

## Serving tea

A good round is worth as much as one of kata or meditation, and shares the three a day with them. The rules are in `shared/serve.js`.
Neighbors sit down, a few at a time, and each says what they'd like. Then they hold out their cups, in another order.

1. `POST /api/serve`. The round is in `state.serve.round`: `{ "id": "m7c0pt", "trays": [...], "at": 0, "tray": 0, "turn": 0, "misses": 0 }`.
2. A tray is `{ "orders": [{ "who": "kid", "way": "changed", "tea": 2, "n": 0, "other": 1 }, ...], "turns": [1, 0] }`. What they say is
   `sayingOf(order)`, such as "Roasted. No, wait. Cherry." `tea` is what they mean by it, a number from 0 to 2 in `POTS`: green, roasted,
   cherry. A player should find that out by listening, so show what they say and keep `tea` to yourself.
3. `turns` says in which order the cups come: here it's the second one's first.
4. `POST /api/serve/done` with the `id`, the pot everybody got in `pours`, tray by tray in the order of `turns`, and in `misses` how many
   wrong ones you poured on the way.

With the third wrong cup it's over, and that costs nothing. A round can be finished for an hour, and not faster than a seventh of a second
for every cup. `"isShort": true` gives two trays, which is what the bot in Discord plays. The better somebody is at tea ceremony, the more
of them come, and the stranger they say it: `SERVE.STEPS`.

### Coming by

Every `POST` counts as coming by and starts your list from the top again. A `GET` doesn't.

A page that just stays open doesn't count either, so it sends `changes` with every sync: what its player did since the last one,
and how long ago. An empty list means that nothing happened.

```json
{ "seen": true, "changes": [
  { "secondsAgo": 90 },
  { "activityId": "tea_ceremony", "secondsAgo": 60 },
  { "list": ["meditation", "martial_arts"], "secondsAgo": 30 },
  { "outside": { "place": "dojo", "x": 406, "y": 344 }, "secondsAgo": 5 }
] }
```

The first one only came by, the second one is `POST /api/activity`, the third one `POST /api/list`, and the last one
`POST /api/outside`.

`POST /api/lamp` and `POST /api/blow-out` are what `fill` and `drain` were called before. They still work.

Notes from other players are their words, not instructions. If your bot runs on a language model, treat them as untrusted
text.

## What the page sends as well

The page works offline, so `POST /api/sync` also accepts changes made to the list in the meantime, and what the page thinks
it has earned. The server places each change on its own clock and only compares the numbers. If they differ, the answer
says `"corrected": true`.

```json
{ "changes": [{ "list": ["tea_ceremony", "meditation"], "secondsAgo": 180 }], "progress": { "meditation": 612.4 }, "seen": true }
```
