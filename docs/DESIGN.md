# Design notes

What's decided about the game, and what isn't. If it's not here, it's still open. Change this file whenever something
gets decided.

You start as a young student learning the ways of the samurai, and work toward a path of your own. It should feel cozy
and low-stress: something you check in on, not something you have to keep up with.

## Ground rules

- **Earned progress is never taken away.** Blowing out someone's incense costs them time, nothing else.
- **Everyone plays by the same rules**, bots included.
- **Anything you can do on the page, you can do in DMs.**
- **Cultural, never religious.** Temples are fine as scenery. No worship, offerings, deities or spirits. Meditating is
  fine, cross-legged or kneeling, and incense is only a clock.

## The look

A quiet dojo above a neon city: warm lantern light inside, cold neon outside. The weather through the round window follows
Japan's seasons. Things on the page are things in the room. Activities are hanging scrolls, players are the wooden name
plates a dojo hangs on its wall, and the timer is a real stick of incense burning down.

## The path

Student, then Samurai at level 25. At level 50 you choose Sensei or Ronin for good. The two never cross.

| | Sensei | Ronin |
|---|---|---|
| What you get | Students, who train for you even while you're away | Bounties, which you take on alone |
| What builds up | More students as you level | Allies you gain along the way |
| Your own training | Starts over in a new style | Never stops. You keep your level and keep going |
| Suits someone who | Checks in once a day | Checks in often |
| Numbers | Tuned, in `shared/rules.js` | Rough draft, below |

Neither is in the game yet. The fastest anyone can reach level 50 is about 22 days, and progress past it still counts.

### Ronin, first draft

Something to argue with, not a decision:

- Up to three bounties a day, one at a time, about 4 hours each. They run alongside your training and pay out when you
  come back.
- After every 12 bounties, someone you helped becomes an ally. Each ally makes bounties pay 25% more.

With a bounty worth 140 progress to start, a rough 180-day simulation kept a regular Ronin within about a day of a
regular Sensei the whole way. Someone who plays once a day fell about 20 days behind by the second big milestone, because
bounties need you to come back.

To decide:

1. **Are allies characters you meet, or the other players?** This changes the most.
2. What are the bounties? Guarding a night market, walking someone home, finding a lost cat?
3. Can a bounty go wrong?
4. Should there be long bounties for people who check in once a day?

## Still open

**Before anyone reaches level 50**

- What changes after becoming a Sensei? The second style takes about as long as the first and feels the same. New
  activities, or choosing what each student trains, would help.
- Any ranks between Samurai and the split? It's about three weeks with nothing new.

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
