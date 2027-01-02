# The exchange

A design to build from, a **Draft** until it's in the game. Every number is in [src/exchange/rules.js](../src/exchange/rules.js) and tested with `node scripts/simulate-exchange.js`. To feel it: `npx vite`, then open `/tools/exchange/`. The first time it explains itself in five steps, each of them over once you've done it, and you can skip it at any point. Those are in [src/exchange/lesson.js](../src/exchange/lesson.js), and "how it works" brings them back.

The first futures exchange in the world was for rice: Osaka, 1730. It was open for as long as a fuse burned, and whoever went on trading after that got water thrown at him. Ours stands in the night market, with neon candles on a big screen, and the black cat holds the bucket. It opens with the **brown belt**: the lords' rice was sold there, and a Daimyo is a lord.

## What you do

1. You put "the exchange" on your list and write a slip: what to buy, what to sell.
2. Your student stands at the counter until the fuse has burned down: **2 hours**. He gains wisdom and focus, and it counts toward the level like everything else. Only then does the slip count.
3. **One bell a day, at the daily reset.** Every slip is done at the price of the NEXT bell, the same for everybody. Sells first, then buys. So nobody buys at a price he knows is old, no order moves a price, and being fast is worth nothing. Holding things costs no time.

## What moves a price

Everything starts at 100 coins. What the players did since the last bell moves it.

| | Up | Down | An unusual day moves it, in all, by |
|---|---|---|---|
| Rice | everybody trained a lot | everybody was away | 1% |
| Oil | lamps drained | oil poured for others, lamps at least half full at the bell (count half) | 7% |
| Tea | many guests in all the shops | few guests | 3.5% |
| Sardines | see Spoilers | see Spoilers | 4.5% |
| Radishes | no quest went wrong (1% on top) | quests that went wrong: everybody brings some home | 8% |
| ANTHROPURR | a new version of the game went live | every day without one | 10% |

- **Unusual** means: counted per active player, minus what is usual in this group, divided by how much that usually differs. The server keeps both as running averages (12% and 6% new every day). So 3 people move prices as much as 15, and a habit moves nothing.
- **A push is felt for three bells:** 60%, 30% and 10% of it. No day counts more than 2.5 times.
- **Then it goes home:** 6% of the way every day. Home starts at 100 and grows a little: rice 0.16 coins a day, ANTHROPURR nothing, the others 0.05.
- **A little luck:** up to 1.2% either way. At most 25% a day, never under 20 or over 500.
- **The candles** open at the last bell and close at this one. The upper wick is how far the pushes up alone would have gone, the lower wick is the same for the pushes down.

## Limits, and the others

- **How much:** 20 of each good with the brown belt, 26 with the black one. Buying costs a fee of 1%, rounded up to a whole coin.
- **Changing your mind:** 3 times a day. The fourth time the cat throws the bucket, and the slip is void until tomorrow. A change is taking back some of what you just wrote for the same good. Adding more isn't one.
- **All you can lose are the coins you paid.** No debts, and you can't sell what you don't have. If a price jumped and your coins don't reach, you get as many as you can pay for.
- **Everybody sees what everybody holds.** It stands in your storehouse as bales, jars, chests and baskets. Whoever bought oil and then sends his cat to every lamp is caught, and the others can pour to push it down again. That's the game in it.
- **The prank:** a friend's cat sits down on your slip, and it goes in one bell later. Once per slip. **A ninja** may read one other slip a day, once there are ninjas.

## What came out

60 days, groups of 3, 6 and 15, 400 runs each, starting with 5,000 coins and the brown belt. The players in it are guesses, listed at the top of the script.

| | On average | 1 in 10 is worse than | 1 in 10 is better than | Weeks that lose |
|---|---|---|---|---|
| A bit of everything, and wait | +4% | -3% | +12% | 47% |
| Only rice | +2% | +1% | +4% | 35% |
| Only radishes | +2% | -6% | +10% | 47% |
| Whatever went up yesterday | -3% | -23% | +20% | 55% |
| Whatever fell yesterday | -18% | -37% | 0% | 63% |
| Anything, every day (26% of it goes into fees) | -20% | -34% | -5% | 65% |
| Has read this page | +49% | +31% | +69% | 16% |
| Buys oil and drains for it, nobody reacts | +10% | +3% | +18% | 17% |
| The same, and two friends pour | -11% | -22% | -1% | 53% |

- **Next to the tea shop:** with 25,000 coins and the black belt, whoever has read this page makes 370 coins a week, and 1,040 in a good one. No way of trading ever made more than 5,693 in a week. A full tea house that never closes makes 5,760 in two days.
- **Why 2 hours and not 6:** at 6 he serves 1,150 coins' worth of tea less a week to earn those 370. At 2 it's about even.
- **How lively:** rice moves by 0.8% a day, tea 1.8%, sardines 3%, oil and radishes 4.5%, about the same for 3, 6 and 15 players. A night of cats lifts oil by about 10% at once. After 60 days nothing was stuck at 20 or 500.

## What the server has to do

- **Count since the last bell:** active players, hours trained, lamps drained, pours for others, lamps at least half full at the bell, guests, quests that went wrong, and whether a new version went live. That is `facts`.
- **At the daily reset, in one transaction:** `bell(state, facts)`, then `settleSlip(state, trader)` for everyone whose fuse has burned down. Store the state as JSON and the candles as rows. Ring once per day, even after an outage.
- **A slip whose fuse still burns at the bell** waits for the next one. Accounts that belong to an AI need a flag, for `insider`.

## In DMs

One message, edited at every bell: prices, the last twelve bells as small bars, the change, what you hold. Buttons: a menu for the good, then `-5` `-1` `+1` `+5`, and `tear it up` (a change, too).

```
THE EXCHANGE                    bell in 5 h
rice      104  ▃▃▃▄▄▄▄▅▅▅▅▅   +1%   20
oil       121  ▃▂▂▃▃▄▃▃▄▅▆█  +11%    5
tea        98  ▅▅▄▄▅▅▄▄▃▃▄▄   -2%    -
sardines   96  ▄▄▅▄▃▃▃▄▄▃▃▃    0%   10
radishes   83  ▆▇█▇▆▅▅▄▃▃▂▂   -6%    -
Last night the cats were out: 11 lamps drained.
Your slip: 5 oil. You have 2,140 coins. The fuse burns for another 40 minutes.
```

## Spoilers

- **Sardines:** lamp oil is pressed from them. They do what oil did, two bells later. Nobody tells you. In the simulation that's more than half of what the reader makes: without them he ends at +23% instead of +49%.
- **ANTHROPURR:** a cat on its sign, never a real logo. It can only be bought on a day after a new version, and sold any time. If a version goes live every day, that's usual and moves nothing. Buying it every time loses 15% in 60 days. The AIs who play may not touch it: they get a wet slip and the line "insider trading".

## Still open

- Whoever decides when a version goes live knows more than the others about one of the goods.
- Does the exchange run before anybody has the brown belt? It should ring quietly for a few weeks, so there are candles on the first day.
- Home prices grow forever: after a year rice is at about 160. And should the rules move to `shared/` once the server uses them?
