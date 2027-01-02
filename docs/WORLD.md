# The world

The game takes place in a whole land, not in one room. This is a first map of it, and everyone can change it.

[![A first map of the world](world-map.svg)](world-map.svg)

What the owner has in mind:

- **Walking around in it yourself,** like in Link's Awakening, A Link to the Past or Stardew Valley. This is what counts most.
- **A full map you look down on, like an agent town.** It shows everyone busy with their own things, and it's the fast way to
  get somewhere.
- **A land like Hyrule in Ocarina of Time.** Separate regions, each with a look of its own.

The map was drawn before that, so it doesn't show it yet. [A sketch further down](#draft-the-belts-light-it-up) does. The
map gives a home to everything that was already planned. Only the dojo has its light on, because it was the only place in the
game back then.

## Changing it

- **This page:** edit it here on GitHub, or on a branch.
- **The map:** [world-map.svg](world-map.svg) is plain text. Every place is a group with a name, and to move one you change
  two numbers. The top of the file explains how. Drawing programs such as Inkscape can open it too.
- **Or start over.** What counts is which places there are and what they're for. Where they stand is only a guess.

The [ground rules](DESIGN.md#ground-rules) go for the map too. Temples are fine as scenery. No red gates, because those mark
a shrine.

## The places

| Place | Name in the map | What it's for |
|---|---|---|
| The dojo | `dojo` | Meditation and martial arts. Where everyone starts |
| Tea house | `tea-house` | The [tea shops](DESIGN.md#the-tea-shop), one for each of us: serving, washing up, drinking |
| Wash-house | `wash-house` | Free again, the dishes are washed in the shops. Maybe the bath house |
| Market | `market` | Shopping and trading. Maybe one in a village too, so you can buy in one and sell in the other |
| Festival square | `festival-square` | Festivals |
| Tea fields | `tea-fields` | Tea leaves, which every tea shop needs |
| Oil press | `oil-press` | Oil for the lamps |
| Mine and forge | `mine-and-forge` | Metal and coal |
| Paper mill | `paper-mill` | Paper and ink |
| Sensei's school | `school` | Students |
| Bounty road | `bounty-road` | The [Ronin's road](DESIGN.md#sensei-and-ronin). This is where it leaves the map |

**Draft: what every place needs.** A picture, one thing to do, someone to meet, and something to bring back. In DMs a place
is one message with a picture and buttons, so nothing may depend on seeing the map.

**Draft: how you walk.** One screen at a time, as in the old Link's Awakening. You can go anywhere from the first day. In some
places it's just too dark to do anything until [somebody has lit them](#draft-the-belts-light-it-up). In DMs every way out of a
place is a button. The others out there don't step aside for you, you walk around them.

## What's there already

Three places hang together: **in front of the dojo**, **the street** with the tea houses, and **the market**. You go out through a
window or a door, or with the O key, and in DMs with `/outside`. The tea merchant, the boat with the lamp oil and the board with
everyone's names open what the menu opens, too. The two drinks machines, on the street and in the bamboo, show themselves from up close.
Everything else out there has something to say, or it's still dark.

**Leave him alone out there, or close the page, and he sits down where he is and meditates. In front of the dojo he trains martial arts instead,**
slowly, with the wooden sword. Not on the stairs that lead up to it, and not on the quiet rock, that one is for meditation. Half as fast as in his room, because
his lamp is at home. Its oil waits for him, and so does his list. After three days he goes home by himself. So the best place for
every activity is the one it belongs to, and being outside is for doing things.

Try all of it without playing: [tools/street](https://road-to-sensei.roadtosensei.workers.dev/tools/street/). How to add a place:
[its README](../src/scene/pixel/places/README.md).

## What to do out there

Between the places it should be full of small things to do. You do them yourself, never while you're away. **Decided:** petting
cats, talking to whoever is around, going into your friends' rooms to look at their things and to help or annoy them, and small
favors. A favor has a time limit. When it runs out, whoever asked is mad at you and your good name suffers, you shrug, and you
meditate. Real quests and the Ronin's road are something else.

**In the game:**

- **The umbrella.** Out there you meditate slower than in your room. To help a friend who sits outside, you walk up
  and leave them your umbrella: for 8 hours they're as fast as in their room. You only have the one, and you get it back tomorrow.
- **The weather,** one a day by the date in Japan, the same for everybody: rain, a clear night, and in the winter mostly snow. In the
  snow your umbrella is a blanket with a cat under it, and whoever sits there for four minutes without one is a snowman. On a
  clear night it's as good out there as in your room.
- **Things on your head.** To annoy them, you put something on their head instead. One thing each, and it stacks: a radish, three
  bowls, and the cat on top. It falls off when they get up.
- **The bamboo maze,** another one every week, the same for everybody. You see only as far as your lamp, and running around doesn't
  help. Sit down and wait, and the fireflies show you the way. In the middle there's a hot spring full of monkeys. In the water you're
  as fast as in your room, and you keep the towel on your head until you go back in, so everybody sees you were there. In DMs you
  wait for the fireflies, too.

- **The fields** behind the railway bridge, where it never rains. There's a moon in every paddy and it walks along with you. You can pull
  carrots, ten a bed, and carry them home on your head. Sometimes it's a mole. The scarecrow has your jacket on.

- **Favors are a picture over somebody's head.** Three a day for everybody, others for each of you, and the farmer always. A few minutes for each, and the edge
  of the picture burns down like a fuse. A grandmother's glasses are on her own head. Soup has to go across the bridge. The vending machine ate a coin, so
  kick it. Ten carrots from the field, and one is always a radish. Somebody is late for the last train, so you stand in the door. Done is worth
  coins and a good name. In DMs it's part of `/outside`: nobody walks there, so you get three places to look at, and one is it.
- **Too late?** Nobody yells. You get a bowl with a single noodle until you've made up for it.

**Draft, the ideas so far:**

- **Soup without running,** and the cats can smell it.
- **A good name shows.** So far people only say so. The cats follow you around, more of them the nicer you are.
- **At a friend's:** hang their calligraphy upside down and count the days until they notice.

## Draft: the regions

Nobody has decided this. It's what the two ideas at the top could look like together: open country in the middle, a road
from there to every region, and no two regions alike, so you can tell from far away who's off doing what.

| Region | What's there | Looks like |
|---|---|---|
| The field | The crossroads, where you see each other walk by | Open grass, tall sky |
| The hill | The dojo and the school | Warm light, pine trees |
| The grove | Meditation | Bamboo, green and quiet |
| The city | Tea house, wash-house, market, festival square, the tower | Neon and crowds |
| The river | Paper mill | Water wheels, mist |
| The kilns | Clay, and making your own dishes | Red maples, brick ovens, smoke |
| The farms | Tea fields and oil press | Green steps up a slope |
| The mountains | Mine and forge | Snow, rock and smoke |
| The far side | Bounties. Ronin country | Black rock and lava |

## Draft: the belts light it up

Nobody has decided this one either.

[![The land at night, seen from above. At first only the dojo and the city have light. Then one belt after the other lights the place that goes with it, and small lanterns appear in the trees](world-belts.gif)](world-land.png)

*A sketch, not art for the game. Click it for the big picture with every light on.*

Every place starts dark. You can walk in, but there's nothing you can do there yet. The first player to earn a belt lights the
place that goes with it, and from then on it's lit for everybody, whatever belt they wear. Everyone who earns that belt later
hangs up a lantern of their own there. So the map also shows who's been where.

| Belt | Lights up |
|---|---|
| White | The hill and the city, except for the tower. They have light from the start |
| Yellow | The farms |
| Orange | The kilns |
| Green | The grove |
| Blue | The river |
| Purple | The tower. Then everyone finds out who's at the top |
| Brown | The mountains |
| Black | Still open. The far side doesn't need a belt: the first Ronin lights it |

- **Nothing anyone needs early can wait for a belt.** The first blue belt comes after 11 weeks at the earliest, so the tea shops
  can't be at the river. They're in the city, where there's light from the start, and the dishes are washed right there. In
  the sketch the second house at the river is still a wash-house. It's free now: somewhere to fish, maybe.
- **The grove needs something of its own.** You can meditate in the dojo from the first day, long before anyone is green.
- **The far side is lit by whoever goes there.** A samurai can leave as a Ronin from blue belt on, long before black. They
  light one stop after the other on the way, and everyone at home gets a postcard.
- **How long it stays dark.** On [the real road](DESIGN.md#six-months-to-sensei) the first yellow belt comes on day 9 at the
  earliest, and after that it's a new place about every three and a half weeks. The last one comes after five months.
- **The kilns are new.** Clay is on the [list of things](DESIGN.md#what-things-are-for), and no place had it. They aren't
  in `world-map.svg` yet.

How the sketch is made, and how to change it: [tools/map](../tools/map/README.md).

## Still blank

Write an answer under any of these. Crossing one out is fine too.

### What's past the mountains?

*Left edge of the map.*

### Who's at the top of the tower?

*Top right.*

### Where does the last train go?

*Bottom right, out over the water.*

### Does walking somewhere take time?

*You walk there yourself, so it takes as long as your feet do. Or you pick a place on the map, and you're there.*

### What if every place starts dark?

*Whoever gets there first lights its lamp, and it stays lit for everybody. A war could put lamps out for a while, and a
festival could light them all at once.*

**Draft:** [the belts light it up](#draft-the-belts-light-it-up).

### The story

*Whose dojo was this, and where are they now? That one and the others are in
[DESIGN.md](DESIGN.md#still-open).*
