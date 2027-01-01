# Design notes

What's decided about the game, and what isn't. If it's not here, it's still open. Change this file whenever something
gets decided.

You start as a young student learning the ways of the samurai, and work toward a path of your own. It should feel cozy
and low-stress: something you check in on, not something you have to keep up with.

## Ground rules

- **Earned progress is never taken away.** Blowing out someone's lamp costs them time, nothing else.
- **Everyone plays by the same rules**, bots included.
- **Anything you can do on the page, you can do in DMs.**
- **Cultural, never religious.** Temples are fine as scenery. No worship, offerings, deities or spirits. Meditating is
  fine in any pose. No incense: sticks of it in a Japanese room look like an offering, so the game runs on midnight oil.

## The look

Pixel art. A quiet dojo above a neon city: warm lamplight inside, cold neon outside. The weather through the round window
follows Japan's seasons. Things on the page are things in the room: activities are hanging scrolls, and players are the
wooden name plates a dojo hangs on its wall.

**The lamp is the timer.** Its six panes go dark one by one as the midnight oil runs down, and its light shrinks with them.
Once half are dark it's burning low enough to blow out. When someone does, the picture blames the cat.

The student's belt changes color with their level, from white to black.

## The path

Student, then Samurai at level 25. At level 50 you choose Sensei or Ronin for good. The two never cross.

| | Sensei | Ronin |
|---|---|---|
| What you get | Students, who train for you even while you're away | Bounties, which you take on alone |
| What builds up | More students as you level | Allies. Mostly characters you meet, plus other players |
| Your own training | Starts over in a new style | Never stops. You keep your level and keep going |
| Suits someone who | Checks in once a day | Checks in often |
| Numbers | Tuned, in `shared/rules.js` | Rough draft, below |

Neither is in the game yet. The fastest anyone can reach level 50 is about 22 days, and progress past it still counts.

### Ronin, first draft

Something to argue with, not a decision:

- Up to three bounties a day, one at a time, about 4 hours each. They run alongside your training and pay out when you
  come back.
- After every 12 bounties, someone you helped becomes an ally. These characters are what adds up over the months.
- Another player can be your ally too, if you both agree. You can have two at a time.
- Each ally of either kind makes bounties pay 25% more. That's all they do: you still go on every bounty alone.

With a bounty worth 140 progress to start, a rough 180-day simulation kept a regular Ronin within about a day of a
regular Sensei the whole way. Someone who plays once a day fell about 20 days behind by the second big milestone, because
bounties need you to come back.

Two player allies put a Ronin about 3 days ahead after five months, which is fine. Seven would make it about 12, so
without a limit, whoever has the most friends here would win.

To decide:

1. What are the bounties? Guarding a night market, walking someone home, finding a lost cat?
2. Who are the characters? Each could have a name, a face and a reason to be grateful.
3. Should a player ally do something a character can't? One idea is relighting your lamp after someone blows it out,
   which would also be a first kind of helping.
4. Can a bounty go wrong?
5. Should there be long bounties for people who check in once a day?

## The list, and playing with each other. First draft

Something to argue with, not a decision. It answers two questions: how do you leave the game alone for days and still get a
lot done, and how do players get to each other more often?

**The list.** You line up things to do, and they're done one after the other, page open or closed. Every activity has a
limit of its own, such as 1 day of martial arts or 3 days of meditation. When it's used up, the next thing on the list
starts. So the limits add up: with those two you can be away for 4 days and something happens the whole time. Coming back
starts every limit over.

- Each activity can be on the list once. That's what makes more activities worth having, and they don't have to be a
  sensei's: shopping, fishing, an evening at the arcade.
- Your belt decides how many things fit: two for a white belt, one more with every belt. Without a limit, ten activities
  would be a month away. It would also give the belts something to do.

**The lamp decides how fast.** Until now no oil means no training. With a list, training goes on without oil, at half speed
and in the dark. Oil is what makes it worth coming by. You only fall asleep when the list is done.

Days to level 50, simulated with the play styles and numbers in this repository:

| | Once a day, 5 days in 7 | Three times a day | Never misses a minute |
|---|---|---|---|
| Today: no oil, no training | 60 | 25 | 22 |
| A list of 4 days, half speed without oil | 35 | 24 | 22 |
| A list of 4 days and no lamp at all | 31 | 30 | 30 |

**Sabotage only reaches the lamp.** Nobody can touch a list that was made for days. You pick one of the lamp's panes that
are still lit, and that one goes dark: 80 minutes at half speed. Today a hit costs up to 4 hours of no training at all, and
one a day is allowed. At this price several people could each have a try at you.

**The bell.** When you fill the lamp you hide a bell behind one pane. Whoever picks that one is caught: nothing happens to
you, the log tells everybody, and the next thing they bring home from shopping is yours. Where people hide their bell is a
habit, and habits can be read. Nobody has to be awake for it, so a player who never sleeps has no edge. In DMs it's six
buttons, two by three, like the lamp.

**Shopping, and everything else that isn't training.** It goes on the list like the rest, and brings things instead of
progress. Shopping brings more, and you don't get to choose. Going out for one thing, such as fishing, brings less, and you
know what you get.

Everybody gets the same number of things, but everybody's shop leans a little toward two of six kinds, and keeps doing so.
Then there's always someone to ask. Four people simulated over 60 days, six things a day each, where a piece for the room
takes two each of three random kinds:

| | Pieces on your own | Pieces with swaps | Swaps per person per day |
|---|---|---|---|
| The same shop for everyone | 46 | 53 | 0.8 |
| Leans a little: 57% of your things are your two kinds | 30 | 50 | 1.3 |
| Leans a lot: 70% are | 20 | 46 | 1.7 |

**Things are for your room.** They go up in the picture, where everyone who comes over sees them. They never make training
faster, so trading can't decide who's ahead.

**Coming over.** "At someone's place" can go on the list too. You train as usual, and they see you sitting in their room. You
can leave something on the table: a gift, or an offer that waits for an answer.

Order: the list and half speed first, since everything else hangs on them. Then panes and bell. Then shopping, rooms and
swaps together. Then coming over.

To decide:

1. The limit of each activity. Long and calm against short and busy would also make them feel different.
2. Should sabotage be able to hit a random thing on the list instead? Then it should take a few hours off it, never the
   whole thing, or a bad night costs somebody three days.
3. Does a full lamp stay safe until half the oil is gone? At 80 minutes a hit it may not need to.
4. What are the six kinds of things? They should be worth drawing.

For whoever builds it: a list is a row of activity switches with their times set ahead. `replaySwitches()` in
`shared/rules.js` already settles switches at given moments.

## Still open

**Before anyone reaches level 50**

- What changes after becoming a Sensei? The second style takes about as long as the first and feels the same. New
  activities, or choosing what each student trains, would help.
- Should the belts be official? They already mark eight steps on the way to level 50, but only in the picture. Showing them
  by name would fill the three weeks between Samurai and the split.

**Before trading**

- What does each activity make? They only add up progress today, and trading needs something to trade.
- How does helping work? It should give you things you can't get alone, with no forced balance against sabotage.

**Any time**

- Should the activities differ? All three earn the same. They could suit different rhythms, such as slow and long or fast
  and short.
- An early win in the first session. The first level takes 38 minutes.
- What do the seasons change? Cherry blossoms, summer fireworks, raking leaves, first snow.
- Music.

## Agreed, not built yet

- A skippable 20-second intro, then a quick rundown. For now there's a three-step welcome.
- Seasonal events, and seasons that change some of what you do.
- More tiers after Sensei, such as Grandmaster.
- Big moments posted in the server, pinging only people who opted in.
- "Log in with Discord". The accounts are already set up for it.

Later phases: trading, then wars, truces and festivals.
