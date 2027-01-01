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
