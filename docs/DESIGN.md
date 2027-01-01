# Design notes

What's decided about the game, and what isn't. If it's not here, it's still open. Change this file whenever something
gets decided.

You start as a young student learning the ways of the samurai, and work toward a path of your own. It should feel cozy
and low-stress: something you check in on, not something you have to keep up with.

**Who does what.** Void: the art and the logo. The owner and Claude: music, numbers and the backend. Gameplay: everyone.

## Ground rules

- **Earned progress is never taken away.** Blowing out someone's lamp costs them time, nothing else.
- **Everyone plays by the same rules**, bots included.
- **Anything you can do on the page, you can do in DMs.**
- **A steady climb.** No rush at the start and no crawl at the end. The last level takes about 4 times as long as the
  first, and no early levels are handed out for free.
- **Luck changes what you get, never how much.**
- **Cultural, never religious.** Temples are fine as scenery. No worship, offerings, deities or spirits. Meditating is
  fine in any pose. No incense: sticks of it in a Japanese room look like an offering, so the game runs on midnight oil.
  The same goes for sound: no temple bells, singing bowls or chanting.

## The world

The game takes place in a whole land, not in one room. You look down on it like an agent town and see everyone walking
around, and its regions are as different from each other as the ones in Ocarina of Time. Today there's only the dojo. The
map, its places and its blank spots have a page of their own: [WORLD.md](WORLD.md).

## Draft: the story

Nobody has decided this. It's what the intro tells, one picture and one line at a time: [intro/](intro/README.md).

Every valley used to have a light at night. Then one night, they all went out. Only the city kept its neon, and it was too
loud to even notice. The old sensei of this dojo took the last train to find out why. He left his lamp on, and his cat,
for whoever comes next. That's you.

| The question | What the story says |
|---|---|
| Why does everyone train at night? | It's been dark out there ever since. |
| Why does it take midnight oil? | It's the old sensei's lamp. Somebody has to keep it burning. |
| Whose dojo was this, and where are they now? | His. He's wherever the last train goes. |
| Why would someone leave and become a Ronin? | To go after him. A Sensei stays, and teaches in his place. |
| Whose cat is that, and why does it get the blame? | His too. It sits right next to the lamp, and it can't deny it. |

It fits the map as well: every belt brings one of the lights back, see
[the belts light it up](WORLD.md#draft-the-belts-light-it-up).

**Left open on purpose:** why the lights went out, and what's at the end of the line.

## The look

Pixel art. A quiet dojo above a neon city: warm lamplight inside, cold neon outside. The weather through the round window
follows Japan's seasons. Things on the page are things in the room: activities are hanging scrolls, and players are the
wooden name plates a dojo hangs on its wall.

**The lamp is the timer.** Its six panes go dark one by one as the midnight oil runs down, and its light shrinks with
them. Once half are dark it's burning low enough to blow out. When someone does, the picture blames the cat.

The student's belt changes color with their level, from white to black.

## The sound

Japanese instruments over techno and cyberpunk electronics, soft enough to leave on for hours.

There are three loops so far, one for each activity: **Midnight Oil** for meditation, **Neon Kata** for martial arts and
**Tea Money** for tea. All three share one tune of five notes. Notes, instruments and credits are in
[music/](../music/README.md).

- It's off until you turn it on, and then it stays on. The button is in the corner of the picture.
- **The drums follow the lamp.** When it goes out they stop, and they come back with the light.
- **Rain or crackle, never both.** Midnight Oil has the rain, Tea Money the crackle of an old record.
- It's the one thing DMs can't do: bots can't play sound there.

**Draft:** once there's a world to walk around in, a loop for each region instead of each activity.

## The path

Student, then Samurai at level 25. At level 50 you choose Sensei or Ronin for good. The two never cross.

| | Sensei | Ronin |
|---|---|---|
| Always running | Training students | Small bounties |
| You pick | A lesson for one particular student | One particular bounty |
| What builds up | Students | Allies: mostly characters, plus other players |
| Your own training | Starts over in a new style | Never stops. You keep your level and keep going |

**For 1.0: 200 levels, maybe more.** More levels, not slower ones. At today's pace, someone who checks in three times a
day needs about 100 days for 200. The first level still takes 3 hours, they still gain about 2 a day later on, and a new
belt comes every two weeks. A long path also suits a long list: 4 days away is a sixth of 25 days, and next to nothing
of 100.

Until then level 50 is the top, and the path isn't in the game yet. The fastest anyone can get there is about 22 days, and
progress past it still counts.

## Next: a to-do list, and what each activity gives you

This is the direction, not the final word: the story may still change it. **The list and half speed in the dark are in the
game now**, with a day of tea until there are dishes to run out of. The rest isn't. Everything
marked **Draft** is a number or an idea from a simulation, there to be argued with.

### The list

You line up things to do, and your student does them one after the other, page open or closed. Every activity has a limit
of its own. When it's reached, the next thing on the list starts. So the limits add up: you can be away for days, and
something happens the whole time. Coming back starts every limit over.

| Activity | Stops when | You gain |
|---|---|---|
| Meditation | its time is up | Inner peace and wisdom |
| Martial Arts | its time is up | Strength and skill, with room for more stats |
| Tea Ceremony | the clean dishes run out | Coins, and dirty dishes |
| Washing up | every dish is clean | A few more coins |
| Shopping | the money you set aside is spent | Random things |
| Bounties for a Ronin, teaching for a Sensei | never | See "After level 50" |

The first three count the same toward your level. Washing up and shopping bring things instead of progress.

**Draft:**

- Each activity can be on the list once. That's what makes more activities worth having, and they don't have to be a
  samurai's: fishing, cooking, an evening at the arcade.
- Your belt decides how many things fit: two for a white belt, one more with every belt. Without a limit, ten activities
  would be a month away. It also gives the belts something to do.
- The one that never stops always goes last. It's what your student does instead of falling asleep.

### The lamp decides how fast

Before the list, no oil meant no training. Now training goes on in the dark at half speed, and oil is what makes
coming by worth it. Tea keeps its pace in the dark, but guests pay half. If it only slowed down, blowing out the lamp
would cost a tea drinker nothing: the same dishes, the same coins, just later.

**Draft:** days to level 50, simulated with the play styles and numbers in this repository.

| | Once a day, 5 days in 7 | Three times a day | Never misses a minute |
|---|---|---|---|
| Before the list: no oil, no training | 60 | 25 | 22 |
| A list of 4 days, half speed in the dark | 36 | 24 | 22 |
| The same, with one pane blown out every day | 37 | 25 | 23 |
| The same, with three panes | 40 | 27 | 26 |
| A list of 4 days and no lamp at all | 31 | 30 | 30 |

Without the lamp everybody needs the same 30 days, so there would be no reason to ever come by.

### Blowing out a pane

**Draft:** sabotage only reaches the lamp, never the list. You pick one of the panes that are still lit, and that one goes
dark: 80 minutes at half speed. Today a hit costs up to 4 hours of no training at all, and only one a day is allowed. At
this price several people can each have a try at you.

**The bell.** When you fill the lamp you hide a bell behind one pane. Whoever picks that one is caught: nothing happens to
you, the log tells everybody, and the next thing they bring home from shopping is yours. Where people hide their bell is a
habit, and habits can be read. Nobody has to be awake for it, so a player who never sleeps has no edge. In DMs it's six
buttons, two by three, like the lamp.

### Stats

Inner peace, wisdom, strength and skill say what kind of person you're becoming. They never go down. The same time gives
everyone the same number of points, split at random between that activity's two stats.

**Draft:** luck alone evens out. After 90 lamps everyone is within a point of 50/50, so nobody turns out different. Giving
each student a natural lean, anywhere from 30/70 to 70/30, fixes that. You'd find out what yours is by playing.

### Tea, dishes and coins

Tea is how you earn a living, and your dishes are the limit. Guests pay, and leave a dirty dish. When every dish is dirty
nobody else comes, until washing up comes around on your list.

**Draft:** a guest every 20 minutes, 2 coins each, and 1 more per dish washed. Washing takes 5 minutes a dish. You start
with 12 dishes, which is 4 hours of guests. The shop sells more, so you can be away for longer.

### Shopping

You say how much money may be spent, and your student comes home with things. You don't get to choose which. Going out for
one thing, such as fishing, brings less, but you know what you get.

**Draft:** everybody gets the same number of things for their money, but everybody's shop leans a little toward two of six
kinds, and always the same two. Then there's always someone to ask. Four people simulated over 60 days, six things a day
each, where a piece for the room takes two each of three random kinds:

| | Pieces on your own | Pieces with swaps | Swaps per person per day |
|---|---|---|---|
| The same shop for everyone | 46 | 53 | 0.8 |
| Leans a little: 57% of your things are your two kinds | 30 | 50 | 1.3 |
| Leans a lot: 70% are | 20 | 46 | 1.7 |

A lean that changes every week doesn't work. It evens out, and swapping is then worth only 16%.

### What things are for

They're for your room, for trading, and for activities that come later. They go up in the picture, where everyone who
comes over sees them. They never make training faster, so trading can't decide who's ahead.

| Thing | Could be for |
|---|---|
| Tea leaves | Better tea, so guests pay more |
| Metal and coal | Forging |
| Paper and ink | Letters, lessons, and choosing what the scroll in the dojo says |
| Clay | Making your own dishes |
| Oil | A spare flask for your lamp |

**Oil is the one exception, so it needs a limit** of one bought flask a day. Otherwise whoever is online most could keep
topping up and train almost twice as long as they can now.

### Trading, and coming over

Thing for thing, between any two players.

**Draft:** "At someone's place" can go on the list too. You train as usual, and they see you sitting in their room. You
can leave something on the table: a gift, or an offer that waits for an answer.

### After level 50

Both paths get something that never stops, plus particular jobs you pick for more.

**Draft:**

- **The part that never stops pays progress**, with the same math for both: a Ronin meets an ally whenever a Sensei would
  take on a student. So neither path falls behind. Today students stop 48 hours after your last visit. That goes.
- **The jobs you pick pay in things**: coins, dishes, materials, sometimes a new ally. One at a time. Your stats decide
  how well it goes, and a bad match pays less instead of failing.

### Player allies

They trade with you, and take on jobs with you and split the reward.

**Draft:** a job alone pays 4 things, and the same job together pays 10, split 5 and 5. Since you can only be on one job
at a time, having more friends doesn't make you stronger.

### Order

The list and half speed first, since everything else hangs on them. Then panes and the bell. Then shopping, rooms and
swaps together. Then coming over.

For whoever builds it: a list is a row of activity switches with their times set ahead. `replaySwitches()` in
`shared/rules.js` already settles switches at given moments.

## Still open

**The story.** Some questions to start from. [The draft](#draft-the-story) has an answer to each:

- Why does everyone train at night? Why does it take midnight oil?
- Whose dojo was this, and where are they now?
- Why would someone leave and become a Ronin?
- Whose cat is that, and why does it get the blame?

More questions are waiting on the map: [WORLD.md](WORLD.md#still-blank).

**After some playtesting**

- Once the design is final, the database gets reset. Everyone should know that before they start playing.

**For the list**

- How long do meditation and martial arts last? 8 hours of meditation is realistic. 3 days lets people stay away longer.
- Does a full lamp stay safe until half the oil is gone? At 80 minutes a hit it may not need to.
- Should sabotage be able to hit a random thing on the list instead? Then it should take a few hours off it, never the
  whole thing, or a bad night costs somebody three days.

**For shopping and trading**

- What are the six kinds of things? They should be worth drawing.
- Do stats do anything before level 50?
- Can a Sensei take on jobs with other players too, or only a Ronin?

**Before anyone reaches level 50**

- Does the split stay at level 50? That's about a month in, so most of the 200 levels would be played as a Sensei or a
  Ronin. At level 200 it would take about four months to get to the part with bounties and students.
- Who are the characters, and what are the bounties? Guarding a night market, walking someone home, finding a lost cat?
- The second style takes about as long as the first and feels the same. Should it bring new activities?

**Any time**

- What do the seasons change? Cherry blossoms, summer fireworks, raking leaves, first snow.

## Agreed, not built yet

- A skippable 20-second intro, then a quick rundown. For now there's a three-step welcome. **Draft:** [seven pictures](intro/README.md).
- Seasonal events, and seasons that change some of what you do.
- More tiers after Sensei, such as Grandmaster.
- Big moments posted in the server, pinging only people who opted in.
- "Log in with Discord". The accounts are already set up for it.

## Phases 2 and 3: what they have to do

These come from the owner. How they play is above, or still open.

**In both:** everything between players happens on the server, in one database transaction, by the server's clock. It
works the same on the page, in DMs and for bots over the API. What happened while you were away is in the recap.

**Phase 2, trading:** make an offer, accept it, decline it, or take it back.

**Phase 3, social events:**

- **Wars** start between players, for example after sabotage. They cost time or speed for a while, never anything you earned.
- **Truces** end a war when both sides agree, with a button in DMs or on the page.
- **Festivals** are for the whole server or a group, and give everyone who joins in a bonus for a while.
