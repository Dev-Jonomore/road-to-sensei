# Design notes

What's decided about the game, and what isn't. If it's not here, it's still open. Change this file whenever something
gets decided.

You start as a young student learning the ways of the samurai, and work toward a path of your own. It should feel cozy
and low-stress: something you check in on, not something you have to keep up with.

**Who does what.** Void: the art and the logo. The owner and Claude: music, numbers and the backend. Gameplay: everyone.

## Ground rules

- **Earned progress is never taken away.** Sabotage costs time, nothing else.
- **Everyone plays by the same rules**, bots included.
- **Anything you can do on the page, you can do in DMs.**
- **A steady climb.** No rush at the start and no crawl at the end. The last level takes about 4 times as long as the
  first, and no early levels are handed out for free.
- **Luck changes what you get, never how much.**
- **Cultural, never religious.** Temples are fine as scenery. No worship, offerings, deities or spirits. Meditating is
  fine in any pose. No incense: sticks of it in a Japanese room look like an offering, so the game runs on midnight oil.
  The same goes for sound: no temple bells, singing bowls or chanting.

## The world

The game takes place in a whole land, not in one room. You walk around in it yourself, one screen at a time, and its regions
are as different from each other as the ones in Ocarina of Time. On the map you look down on all of it and see where everyone
is. Three places are there already: the front of the dojo, the street and the market. What's out there, what there is to do, and
the map with its blank spots have a page of their own: [WORLD.md](WORLD.md).

## The story

It's what the intro tells, one picture and one line at a time: [src/intro/](../src/intro/README.md). Nothing about it is
carved in stone. Every line and every picture can be swapped on its own.

Every valley used to have a light at night. Then one night, they all went out. Only the city kept its neon, and it was too
loud to even notice. The old sensei of this dojo took the last train to find out why. He left his lamp on, and his cat,
for whoever comes next. That's you.

| The question | What the story says |
|---|---|
| Why does everyone train at night? | It's been dark out there ever since. |
| Why does it take midnight oil? | It's the old sensei's lamp. Somebody has to keep it burning. |
| Whose dojo was this, and where are they now? | His. He's wherever the last train goes. |
| Why would someone leave and become a Ronin? | To go after him. Whoever comes home is the Sensei, and leaves the lamp on for the next one. |
| Whose cat is that, and why does it get the blame? | His too. It sits right next to the lamp, and it can't deny it. |

It fits the map as well: every belt brings one of the lights back, see
[the belts light it up](WORLD.md#draft-the-belts-light-it-up).

**Left open on purpose:** why the lights went out, and what's at the end of the line.

## The look

Pixel art. A quiet dojo above a neon city: warm lamplight inside, cold neon outside. The weather through the round window
follows Japan's seasons. Things on the page are things in the room: activities are hanging scrolls, and players are the
wooden name plates a dojo hangs on its wall.

**The page is the picture.** It fills the window, and you do things by tapping what's in it: the lamp, the cat, yourself. All the
buttons and numbers are in a menu that opens with a button or with M. After a few seconds without a touch even the small signs
in the corners fade, so you can push the page to your other monitor and have something nice to look at.

**The lamp is the timer.** Its six panes go dark one by one as the midnight oil runs down, and its light shrinks with
them. It never goes out. When someone takes oil, you see the cat drink it through a straw, and then look at you as if nothing
had happened.

The student's belt changes color with their level, from white to black.

## The sound

Japanese instruments over techno and cyberpunk electronics, soft enough to leave on for hours.

Every activity has three songs, and they come with your level in it: the first one right away, the second at level 5, the
third at level 15. They run into each other without a break, in any order.

| | Level 1 | Level 5 | Level 15 |
|---|---|---|---|
| Meditation | Midnight Oil | Still Water | Lantern River |
| Martial arts | Neon Kata | Last Train | Straw Dummies |
| Tea | Tea Money | Three Cups | Last Guest |

Shuffled, a song may come twice in a row but not three times. Or you pick one, and it stays. Each device remembers that for
each activity. Notes, instruments and credits are in [music/](../music/README.md).

- It's off until you turn it on, and then it stays on. The sign at the top of the picture opens the songs.
- **The drums follow the oil.** When it runs out they stop, and they come back once there's more.
- **Rain or crackle, never both.** Meditation has the rain, tea the crackle of an old record.
- It's the one thing DMs can't do: bots can't play sound there.

**Outside there's one song for nearly everything,** Leave the Light On, with the whole band. Only the market has one of its own:
Exact Change, the same five notes in major, with somebody haggling in the middle. They go on out there while you're in, so you
come out into the middle of them. Whoever prefers their own songs outside can keep them.

**The menu starts small.** While it's open you hear the theme again, but at first it's a single flute in an empty street. Then a
koto comes along, a bass, drums, a shamisen, and if you stay, in the end they're all there. Close it, and your own song goes on.

**Draft:** the intro is the theme backwards: everybody plays, and with every light that goes out somebody stops, until only the
flute is left. That's where you come in.

## The path

Every belt brings a new name. From foot soldier up, that's the order people really had back then.

| Belt | Level | In the rehearsal | At home | On the road |
|---|---|---|---|---|
| White | 1 | 1 | Minarai, apprentice | |
| Yellow | 30 | 4 | Deshi, pupil | |
| Orange | 60 | 9 | Kenshi, sword fighter | |
| Green | 90 | 15 | Ashigaru, foot soldier | |
| Blue | 120 | 22 | Samurai, one who serves | Ronin |
| Purple | 150 | 30 | Hatamoto, guard of the shogun | Shugyosha, on a journey to get better |
| Brown | 180 | 40 | Daimyo, lord | Yojinbo, bodyguard for hire |
| Black | 210 | 50 | Shogun, ruler of the land | Kengo, the sword fighter everyone has heard of |
| | 240 | | Sensei, teacher | |

- **From Samurai on the road is open.** You can take the last train whenever you like and go after the old sensei. People
  really did that: they left their school and wandered the country alone to get better. It's called *musha shugyo*.
- **You can come home whenever you like, too.** There's only one level, and it goes on wherever you are. Where you are just
  decides what you're called. So nobody can pick wrong, and nobody gets stuck.
- **Out there** some things earn more and the story goes on. The price is being alone: nobody can help you, and nobody can
  get at your oil either.
- **Sensei** is the one name no belt brings. You train students, and you leave the lamp on for whoever comes next.
  **Draft:** you need the black belt, and you have to have been out there once.

More about both is [further down](#sensei-and-ronin).

### Six months to Sensei

**A belt every 30 levels, and at 240 you can be Sensei.** That takes half a year for somebody who never leaves the page and plays three
good rounds a day.

**It starts on Sunday, January 3, 2027, at noon in Chicago.** At that moment everyone begins again at level 1, whoever is there and
whoever isn't. What came before was a rehearsal, on a short road to level 50, so that belts came quickly while we tried things out.

- **Nobody has to press anything.** The moment is a number in `shared/rules.js`, `SEASON.STARTS_AT`, and the page, the server and the
  bot all go by it. Until then it can be moved.
- **It feels like the first evening.** The page goes quiet, and then it's the story, the front door, and who you are. Lessons come up again,
  and notes from before are gone. In Discord the first thing you do after it gets you the same, card by card.
- **What stays:** your key, your alerts, what's on your mind, what you know by heart, and what was on your list.
- **What starts over:** levels, belts, coins and the tea shop, moves, what you found, and who you are.
- **A copy is kept.** What everybody had the moment before is in `players.more` as `rehearsal`, should we ever want it back.

**It never turns into a crawl.** The first level takes 4 and a half hours, and each one a little longer than the last, until
one takes a whole day of oil. That's level 71, after about 5 weeks. From there on every level takes exactly a day, all
the way to the top.

The day each belt comes, from `npm run simulate`:

| | Once a day, 5 days in 7 | Three times a day | Never away |
|---|---|---|---|
| Good rounds a day | 1 | 2 | 3 |
| Yellow | 16 | 10 | 9 |
| Orange | 44 | 30 | 28 |
| Green | 89 | 57 | 53 |
| Blue | 127 | 85 | 79 |
| Purple | 167 | 112 | 105 |
| Brown | 203 | 139 | 130 |
| Black | 239 | 166 | 156 |
| **Level 240** | **274** | **193** | **181** |
| Without ever playing yourself | 287 | 214 | 211 |
| 9 cats at your lamp every day | 312 | 236 | 221 |

A long path also suits a long list: 4 days away is a sixth of 25 days, and next to nothing of 180.

### Past Sensei

Sensei is a big moment, but not the end. In real kendo three titles come after it, and you don't get those for fighting
alone. You have to be able to teach.

**Draft:** you start over as somebody else, and who you were becomes their teacher. With a teacher in the house everything goes
twice as fast, so the next one takes three months.

| Title | When |
|---|---|
| Renshi | Your second one is Sensei |
| Kyoshi | The third |
| Hanshi | The fourth |
| Living National Treasure | All eight have made it. In Japan only 116 people can hold that title at once. Here it's one |

## Next: a to-do list, and what each activity gives you

This is the direction, not the final word: the story may still change it. **The list, the oil, the nine names and the numbers
of the tea shop are in the game now.** The rest isn't. Everything marked **Draft** is a number or an idea
from a simulation, there to be argued with.

### The list

You line up things to do, and your student does them one after the other, page open or closed. Every activity has a limit
of its own. When it's reached, or when what he needs for it is gone, the next thing on the list starts. So the limits add up:
you can be away for days, and something happens the whole time. Whenever you come by, it starts from the top again.

**Coming by is a moment:** opening the page, coming back to it, or doing something. A page that just stays open on your other
monitor is the same as being away. Everything runs out there, too, so nobody does just one thing all the time.

| Activity | Stops when | You gain |
|---|---|---|
| Meditation | its time is up | Inner peace and wisdom |
| Martial Arts | its time is up | Strength and skill, with room for more stats |
| Your tea shop | the tea leaves are gone | Coins and a good name |
| Drinking tea at someone's shop | they close, or you've had enough | Inner peace |
| The hot tub | the coins you set aside are gone | Inner peace |
| Shopping | the backpack is full, or the money you set aside is spent | Random things |
| Bounties for a Ronin, teaching for a Sensei | never | See [Sensei and Ronin](#sensei-and-ronin) |

The first three count the same toward your level. The others bring things instead of progress.

**Going for a walk isn't on the list.** While you're outside everything on it waits, and you meditate wherever you sit down, or train in front of the dojo, half as
fast as in your room while it rains or snows, and just as fast on a clear night. A friend can leave you an umbrella, or a blanket in the
snow, and for 8 hours you're as fast as inside. Or they put a radish on your
head. That costs you nothing but your dignity.

**Draft:**

- Each activity can be on the list once. That's what makes more activities worth having, and they don't have to be a
  samurai's: fishing, cooking, an evening at the arcade.
- Your belt decides how many things fit: two for a white belt, one more with every belt. Without a limit, ten activities
  would be a month away. It also gives the belts something to do.
- The one that never stops always goes last. It's what your student does instead of falling asleep.

### The oil

The light stays on. What runs out is the oil, and that's what everyone is after.

- **With oil you train at full speed, without it at half.** The flame gets small, but nobody sits in the dark. Only the tea
  shop will close.
- **Your lamp holds 12 hours.** Everyone gets 24 hours of oil a day and pours in what fits, as often as they like. Nothing
  is wasted, and nothing counts double.
- **Draining:** your cat drinks 2 hours of somebody's oil. Cheap lamp oil was made from sardines, and cats in old Japan really
  did lick it up.
- **Nobody is protected.** The worst anyone can do to you is half speed, so nobody has to be. The only limit is the cat: after
  three lamps a day it's full.
- **Helping:** you pour 2 hours of your own oil into a friend's lamp. Whoever comes by once a day has oil to spare, so they're
  the ones who can help.
- **A bigger tank:** 16 hours with the green belt, 20 with the purple one, 24 with the black one. Once there are coins, you'll
  buy them instead.

Days to level 50 on the short road of the rehearsal, without playing yourself:

| | Once a day, 5 days in 7 | Three times a day | Never away |
|---|---|---|---|
| Before: flasks of 8 hours, and the first one counts double | 35 | 24 | 22 |
| The oil | 32 | 24 | 23 |
| Every day, 3 cats at your lamp: everyone spreads theirs | 33 | 26 | 26 |
| Every day, 9 cats: three friends are all after you | 36 | 30 | 29 |
| Your lamp is always empty, the worst there is | 46 | 46 | 46 |
| A friend helps you every day | 30 | 24 | 23 |
| Every day, 3 cats and two friends who help | 31 | 24 | 24 |

A bigger tank helps exactly those who come by rarely. A bot gets nothing out of it.

**The bell, a draft.** You hang it at one of the six panes. Whoever drains you while your oil stands at that pane is caught: you
lose nothing, and everyone reads about it. They can see how high your oil stands, but not where the bell hangs. Where people
hang it is a habit, and habits can be read.

### Playing yourself

With the page open you can take over and play, and in DMs there's a version with buttons. One rule for all of it, so it's
worth doing without being a duty: **a good round is worth an hour of whatever he's doing, and three rounds a day count.**
With every belt a round
is worth 5 minutes more, because there's one more move in it: an hour and 35 minutes for a black belt. Whoever never misses one
is Sensei a month sooner.

| | On the page | In DMs |
|---|---|---|
| Tea | Listen to what everyone wants, then pour it: see [The tea shop](#the-tea-shop) | The same, with three pots to tap |
| Martial arts | A kata to the beat of Neon Kata, or your flashcards | Five moves to remember, or your flashcards |
| Meditation | A verse with words missing, and silly thoughts to tap away | The missing word, three to pick from |
| Shopping | Haggling | Haggling: three offers |

### Making trouble

Every activity has a prank of its own, and one rule goes for all of them: **it slows you down for two hours at most.** Nobody
ever loses what they've earned, and nothing starts over.

| | The prank |
|---|---|
| Anything | The cat drinks your oil. That one is in the game |
| Meditation | A loud noise outside the window |
| Martial arts | Hide his sword and leave him a radish |
| Tea | Salt in the tea, or a cup goes missing |
| Shopping | You break it, you buy it: see [Shopping](#shopping) |

**Draft:** three a day for each of us, like the cat. Nobody is protected here either.

### Eight skins

You pick who you are. It only changes how you look and what people call you, never how fast you are. Each has nine names of its
own, one for every belt and the last one for coming home.

Besides the student there are a duelist, a robot with a paper lantern for a head, a cyber samurai, a cook, a ninja, a black cat
and a grandma.

**You pick on the first day, and that's who you are.** As the sensei you can start a new adventure as somebody else and keep the
old one: you leave the lamp on, and the next one walks in. The intro plays again, only this time it's your old character who takes
the last train. Whoever you finished hangs on the wall of your dojo. There are eight frames from the first day, so you can see
who's still missing.

In the game you pick at the front door, on the first evening after the story, or with `/who`. Whoever was here before is asked once
on every visit until they've said it. Starting over as somebody else, and starting from zero, aren't built yet.

Starting from zero is a button of its own, with an "are you sure". It isn't `/newkey`, which only swaps your link.

### What opens when

Not everything is there from the start. Every belt opens something, and there are only as many activities as there are really
different ones: if it's just earning coins to buy a better one, it's the same game again.

| Belt | Opens |
|---|---|
| White | Meditation, martial arts, the tea shop |
| Yellow | The market |
| Orange | Quests |
| Green | Calligraphy |
| Blue | The road |
| Purple | Swordsmithing |
| Brown, black | Still open |

**Draft,** except that quests start with Kenshi. Something for the cyberpunk side is still missing, a stock market at least.
Fishing and cooking go together, and the hot tub and tea at a friend's are both resting.

- **Quests** hang on a board in the market. You take one down, alone or with a friend, and it takes as long as it says. There's a
  chance of something great, and you see how good it is before you leave. A friend raises it. Somebody who turns the signpost
  around lowers it. Nobody comes home with nothing. In the worst case it's a radish.
- **Calligraphy** instead of studying: you practice, or you just doodle. What you paint hangs in your dojo where everyone sees
  it. The prank: the cat walks over it while the ink is still wet.
- **Swordsmithing** is best with a friend. Smiths really worked in pairs, one hits and the other one right in between.

### Stats

Inner peace, wisdom, strength and skill say what kind of person you're becoming, and that's what all the activities quietly work
toward. They never go down. The same time gives everyone the same number of points, split at random between that activity's two
stats.

- **A good name** comes from serving tea and from fair trades. Whoever has one gets better prices.
- **Focus** comes from calligraphy, fishing and washing up.

**Your crest shows them.** Everybody gets a family crest like the ones in old Japan, with a petal for every stat that grows with
what you do. It sits next to your name and hangs on your shop's curtain, so you can see what somebody is like without a number.

**Draft:** luck alone evens out. After 90 lamps everyone is within a point of 50/50, so nobody turns out different. Giving
each student a natural lean, anywhere from 30/70 to 70/30, fixes that. You'd find out what yours is by playing.

### Meditation

The one that's useful outside of the game too. It's also the quietest: you do it by yourself.

- **On your mind:** something you want to know by heart, something you should be doing, something coming up. A reminder drifts by
  like a thought every few minutes while your student meditates. In DMs it's on the card.
- **Learning by heart:** you sit down in front of a flame, and the text comes with words missing. You pick the one that belongs, out of
  three. It comes three times a round, and between two times you breathe with the flame, in for 4 beats of Midnight Oil and out for 6.
  With every good round more words are missing. After six all of them are gone, and if you get through that once more, you know it.
- **What you know comes back,** after 1, 3, 7, 21 and then every 60 days, because that's how it stays. A slip costs you one step, not all of it.
- **The mind wanders.** Something silly drifts over the page now and then, and it's gone if you tap it. It never gets into the text:
  that may be dear to somebody. The wrong words come from the same text, too, if it has enough of them.
- **Without a text of your own you get old haiku,** 29 so far, in our own English. They and the silly thoughts are a line each in
  [shared/verses.js](../shared/verses.js), so adding some is easy.
- **It pays like martial arts,** and shares the three rounds a day with it. The third mistake ends a round and costs nothing.
- **Nobody but you ever sees your notes.** Not the others, and not the log.
- **Three notes at first,** and one more with every belt.
- **All of this is in the game since 1.16.** Not yet: a reminder that comes as a DM on its day, for whoever wants that.

### Martial arts

- **Outdoors or in the dojo.** Which one he likes better comes from what you have him do, and from a little luck.
- **A round of kata:** somebody shows you a row of cuts, left, up, right and down, and you do them back, with swipes or the
  arrow keys, in DMs with four buttons. Three rows make a round: half a minute with a white belt, a good minute with a black one.
  The server makes up a new row every time, out of the moves you know.
- **Only the order counts.** Being on the beat of Neon Kata gives points for style and nothing else, because headphones lag,
  some people play without sound, and DMs have no beat.
- **A move is a short row of cuts with a name,** as in Copykata, the owner's own game. →↑← is a roundhouse, ↓↓→ a kiai. You don't get
  all of them: you choose one of three, so after a while no two of you have the same ones.
- **Lots of moves.** One new move per belt would be one a month, so you choose the first one at level 5 and then one every ten
  levels, 25 on the way to Sensei. There are 115 in nine families, from hands and feet to manners and housework. Nobody sees them all on the
  first try, and the engine doesn't mind how many there are: a move is one line in [shared/moves.js](../shared/moves.js).
- **You put your own kata together** from your moves: up to five, with 8 cuts in all and one more with every belt. It's what your friends have
  to get past. Until you've chosen, it's your newest ones. Nobody sees what's in it until it comes at them.
- **Sparring.** A friend's kata comes at you with the beat, and you block every cut toward the side it comes from. It comes three times: slowly,
  with arrows; twice as fast, without them; and in another order. It works while they're away, too, and winning is one of the three rounds.
- **Or one move at a time, from memory,** without the hurry. That's how it goes in DMs, and on the page it's a tick away.
- **Your first bout with somebody each day is the one that counts.** It leaves them a note, and whoever lost last has the broom until the
  next day. Walking away is losing. Nothing else is at stake, and there's no table of who's the best.
- **Your flashcards.** Three straw dummies hold three answers, and you cut down the right one. The wrong ones come from your
  other cards, so you only type in the question and the answer, or paste a whole set from Quizlet. They're private until you share them. A
  card you know stays away for 1, 3, 7, 21 and then 60 days, and what you don't know comes again at the end of the round. Whoever has no deck
  yet takes the dojo's own, the first words of Japanese. The rules are in [shared/cards.js](../shared/cards.js).
- **All of the above is in the game,** and this isn't yet: **better gear and better places** cost coins. Better moves come with levels.

**Whatever you can't pick up by watching has a tutorial you can skip.** You learn it by doing it, in three steps or so, with an
arrow over what to tap. In DMs the same steps are a few lines of text above the buttons. The tea room doesn't need one: your student
shows you how it's done while you watch. Whoever wants it anyway finds "How to make tea" in the menu.

### The tea shop

Everyone has a tea shop of their own, and the others can walk in: to help, to drink, or to make trouble. With the page open
you can take over your character and pour the tea yourself. In DMs the same is a button for every table, the sink and the
tub.

- **Serving and washing** earn coins and a good name with the guests. Every guest needs a clean cup, so somebody has to
  wash. With friends everybody has a job: one makes the tea, one serves, one washes.
- **First he makes the tea, then he serves it.** Leaves in, hot water from the fire, and let it steep. One pot is good for three
  cups. When the leaves are gone the shop closes, just like when the oil runs out.
- **You start with one cup.** More cups, better tea and a bigger room are what you save up for.
- **Three tables, three teas.** Everyone secretly likes some teas more than others. The more you like what you drink, the
  more inner peace it brings. You only find out by trying, and most people want something else after a while.
- **Drinking is free.** It's a ceremony, and sometimes it's nice to just sit there.
- **The hot tub** brings inner peace too. It's free for a while, then it costs coins.
- **Close friends can merge their shops.**

**Serving it yourself is about listening.** The neighbors come to the counter, a few at a time, and each says once what they'd like: "Roasted.
No, wait. Cherry." Or "The same as Grandma." Then it's gone, they hold out their cups in another order, and you pour. Three wrong cups, and
the kettle is cold. The cups and tables are the neighbors' own, so it doesn't matter how big your shop is. The better you are at tea
ceremony, the more of them come, and the stranger they say it. Everybody but the shopper has something they nearly always drink, and sooner
or later they only say "The usual." The rules are in [shared/serve.js](../shared/serve.js).

**Visiting works already.** Tap the cat or your own door, pick a friend, and you walk in, take a seat and get your tea, as long as
their student is running the shop. Their lamp hangs there too, so you can pour oil in right away. They find a note that you came
by, one a day at most. In DMs it's `/visit`. Helping, and trouble, come later.

**Your oil is your opening hours.** So there's one timer instead of two, and whoever drains it closes your shop early.

**While your student runs it, you see the room,** with your own tables and cups, and the curtain down when it's closed. He works
by himself until you tap somewhere. The guests you see are only for the eye: what they pay is worked out the same way whether
you watch or not. How the room works is in its [README](../src/scene/pixel/tea/README.md).

**What a shop can do.** Every table seats two and has room for two cups, so a full house is six guests. A cup is good for five
guests an hour. Guests come while your student runs the shop, as long as there's oil in the lamp and leaves in the chest.

| | At first | What you can buy |
|---|---|---|
| Cups | 1 | A second one for 60 coins, then 200, 350, 1,800 and 2,600. Each needs room at a table |
| Tables | 1 | 2 for 700, 3 for 4,500 |
| Coins from every guest, after paying for the leaves | 2 | 3 for 240, 4 for 2,400 |
| Tea chest, in guests it has leaves for | 60 | 150 for 150, 360 for 900, 720 for 3,000 |

**You fill the tea chest yourself,** the way you fill your lamp. It costs nothing, because what a guest pays is already without
the leaves. When they're gone he goes on with the next thing on the list, and once you've filled the chest he's back in the shop.
So the leaves are how long the shop can do without you, and a fuller shop needs a bigger chest. Once there's a market and the tea
fields are lit, you'll get the leaves there.

**How long it takes,** from `npm run simulate`, with tea first on the list:

| | 4 cups | Full house | Full house with 9 cats at your lamp every day |
|---|---|---|---|
| Once a day, 5 days in 7 | day 9 | day 29 | day 47 |
| Three times a day | day 4 | day 11 | day 17 |
| Never away | day 2 | day 8 | day 14 |

After that a full house brings 120 coins an hour.

**Draft: friends.**

- **Helping out.** Nobody has to run back and forth between the tables and the sink, so there are half again as many
  guests. That extra half goes to the helper. Having someone over costs you nothing, and someone new earns six times as much
  in a full house as in their own shop.
- **Merging.** One room, one till, and everything you both own goes in. Every lamp counts: if they burn one after the other
  you're open longer, if they burn at once there's twice as much going on. Together you're half as fast again, and you
  split it by lamps. So everybody gets 50% more, whoever they're with.
- Why not simply one lamp after the other? A day has only 24 hours. Two people who play a lot would then make half of what
  they make alone.

**Draft: trouble.** A stolen cup stands in the thief's shop, in your color. You can go and get it, and after a day it comes
home by itself. It only works on shops with four cups or more, or someone new would lose half of what they have.

**Draft: inner peace.** Of the three teas you love one, like one and don't care for one: half again as much, the normal
amount, or half. So nobody is born lucky. In the tub the first half hour is free. The next hour costs 10 coins, and every
one after that twice as much, so it ends even for the rich: 30 coins are 2.5 hours, 150 are 4.5. You put the coins on the
edge when you get in. When they're gone he climbs out, and nobody wakes up broke.

**Open:** does every shop have a tub, or is there one bath house for everyone? And how many can merge? Three would be one
table each.

### Shopping

You say how much money may be spent, and your student comes home with things. You don't get to choose which. Going out for
one thing, such as fishing, brings less, but you know what you get.

- **The village and the city.** Buy cheap in one, sell in the other. What you don't want you can sell or swap.
- **His backpack is the limit.** When it's full he walks home. So you save up for a bigger one, and then for a wagon.
- **You break it, you buy it.** A friend sends the cat, and it pushes a vase off the stall right next to him. Now it's his. But
  he takes it home and mends it with gold, as people in Japan really do, and then it's worth more than before.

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
| Tea leaves | Making tea. Without them your shop is closed |
| Metal and coal | Forging |
| Paper and ink | Letters, lessons, and choosing what the scroll in the dojo says |
| Clay | Making your own dishes |
| Oil | More of it for your lamp |

**Oil is the one exception, so it needs a limit** of 2 more hours a day. Otherwise whoever trades the most would never have to
care about the others draining it.

### Trading, and coming over

Thing for thing, between any two players.

**Draft:** "At someone's place" can go on the list too. You train as usual, and they see you sitting in their room. You
can leave something on the table: a gift, or an offer that waits for an answer.

### Finding each other, and talking

**Today:** there's a pile of notes by your lamp, one for everything the others did to it, with what they had to say. Nobody sees
anybody else's. Mark them as read and the pile is off the floor. They're still there for three days, and then they're gone. Only whoever runs the dojo can read everyone's log, and one day more of what goes on behind the scenes.

**Later, once it's fleshed out:** if the game ever stands on its own two feet, without Discord, people need a way to talk in it. So
you go and look for somebody, players and bots alike, as in an agent town.

- **They aren't there:** you leave them a letter. That's mail, with the walk to their house.
- **They have the page open:** you meet in the common room, which is really a group chat.

Until then everyone talks in Discord.

### Fishing, the arcade

For later, in no particular order.

- **Fishing:** sardines turn into lamp oil. The cat wants them too.
- **The arcade in the city:** small games as cabinets. The cabinets are in since 1.14: Copykata, Nine Tells and Shurikat, all by
  the owner. More will follow, so a cabinet is one file, a line in a list and a picture. Everybody's best score on them isn't.
  - **A cabinet is the whole game,** as it is, and it opens right on the page.
  - **In DMs** you get the link to it, and the game as a single HTML file to download and play on a computer.
  - **An evening at the arcade** (not in the game yet) goes on the list like any other activity. When you play yourself, three good rounds a day count,
    an hour each. High scores are for showing off: the browser counts them, so nothing depends on them.

### Sensei and Ronin

| | Sensei | Ronin |
|---|---|---|
| Since | You came home with the black belt | Samurai, whenever you take the last train |
| Until | | You come home. You can leave again |
| Always running | Training students | Small bounties |
| You pick | A lesson for one particular student | One particular bounty |
| What builds up | Students | Allies: mostly characters you meet out there |
| Others can | Visit, help, make trouble | Read your postcards |

- **Postcards.** From every new place a ronin sends one home: a picture and two lines of the story. So he's alone out there, but
  everyone reads along.
- **The last stop** is where you find out what happened to the old sensei. Nobody has to go there.

**Draft:**

- **A ronin earns about as much extra as good friends would bring him:** half again as many coins and things, and the same
  progress. If it was much more, everyone would leave and the dojo would be empty.
- **Ten stops, two days each.** That's three weeks for the whole road, or a stop now and then between seasons.
- **The part that never stops pays progress**, with the same math for both: a Ronin meets an ally whenever a Sensei would
  take on a student. So neither falls behind. Today students stop 48 hours after your last visit. That goes.
- **The jobs you pick pay in things**: coins, cups, materials, sometimes a new ally. One at a time. Your stats decide how well
  it goes, and a bad match pays less instead of failing.

### Player allies

They trade with you, and take on jobs with you and split the reward.

**Draft:** a job alone pays 4 things, and the same job together pays 10, split 5 and 5. Since you can only be on one job
at a time, having more friends doesn't make you stronger.

### Order

The list, the oil and the nine names are done. Then:

1. Making the tea yourself, and a round of serving that counts: done. Then friends who help, and cups that go missing.
2. Walking around outside. Done. Next, things to do out there: [WORLD.md](WORLD.md#what-to-do-out-there).
3. Who you are: done. Then the crest.
4. Shopping and trading.
5. Playing yourself: kata, sparring, flashcards, meditation and tea are done. Haggling comes with shopping.
6. The Ronin's road.

## Still open

**The story.** Some questions we started from. [The story](#the-story) has an answer to each:

- Why does everyone train at night? Why does it take midnight oil?
- Whose dojo was this, and where are they now?
- Why would someone leave and become a Ronin?
- Whose cat is that, and why does it get the blame?

More questions are waiting on the map: [WORLD.md](WORLD.md#still-blank).

**After some playtesting**

- What the first weeks on [the real road](#six-months-to-sensei) feel like. If a number has to change, what everybody has earned stays.

**For the list**

- How long do meditation and martial arts last? 8 hours of meditation is realistic. 3 days lets people stay away longer.

**For shopping and trading**

- What are the six kinds of things? They should be worth drawing.
- Do stats do anything before Sensei?
- Can a Sensei take on jobs with other players too, or only a Ronin?

**Before anyone is Sensei**

- Who are the characters, and what are the bounties? Guarding a night market, walking someone home, finding a lost cat?
- The second style takes about as long as the first and feels the same. Should it bring new activities?

**Any time**

- What do the seasons change? Cherry blossoms, summer fireworks, raking leaves, first snow.

## Agreed, not built yet

- Seasonal events, and seasons that change some of what you do.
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
