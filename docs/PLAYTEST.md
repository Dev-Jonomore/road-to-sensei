# Phase 1 playtest

You need two people. One can be a second account or a bot player.

A full lamp lasts 12 hours, so skip the waiting. This moves the whole live game 4 hours forward, **for everyone**:

```bash
npm run warp -- 4 --remote
```

## Getting in
- [ ] `/play` in the server: the bot DMs you a link
- [ ] The link opens your dojo on your phone **and** your computer, and the key disappears from the address bar
- [ ] `/play` again sends the same link
- [ ] `/newkey`: the old link stops working, the new one works, and nobody else is affected

## Training
- [ ] You train from the start, with a full lamp
- [ ] Warp 13 hours. The oil is gone, a small flame is left, and you go on at half speed. Filling the lamp speeds it up again
- [ ] Switch between Meditation, Martial Arts and Tea Ceremony. Each keeps its own total
- [ ] Switch on your phone. Your computer shows it within 5 minutes
- [ ] Put two things on your list and warp 80 hours. Both have earned, and the second one is going on
- [ ] Warp 100 more. Your student fell asleep when the list was done, and others could see that
- [ ] Turn on airplane mode, switch activity, then reconnect. The switch counts from when you made it
- [ ] Close the page, warp 4 hours, open it. "While you were away..." shows the time and what you earned
- [ ] The lamp's panes go dark from the top as time passes
- [ ] Filling up pours in exactly what's missing. What's left to pour today goes down by that much
- [ ] Every belt brings a new name, and your friends see it on your name plate

## The tea shop
- [ ] Put the tea shop first on your list and warp 4 hours. 20 guests have left 40 coins
- [ ] Warp 13 hours more. The oil is gone, and no more guests came after that
- [ ] Fill the lamp, warp 12 hours, fill it again. After 60 guests the leaves are gone, and the next thing on your list is going on
- [ ] Fill the tea chest. Your student is back in the shop
- [ ] Leave the page open and don't touch it. The leaves run out just the same
- [ ] Buy a second cup. Twice as many guests come from then on
- [ ] What's too expensive can't be bought, on the page and with the buttons under `/shop`

## Outside
- [ ] Out of the window or with the O key, down the steps to the street, and over to the market
- [ ] Let go of everything. After 20 seconds you sit down right there and meditate, half as fast as in your room
- [ ] Close the page while you walk. When you open it again you're sitting where you were
- [ ] Your friends see you there, and the oil in your lamp at home is as high as before
- [ ] Walk into your tea house. The shop is open. Walk out again, and it's closed
- [ ] `/outside` in DMs: the same places, as pictures with buttons
- [ ] Walk up to a friend who sits there and leave your umbrella. For 8 hours they're as fast as in their room
- [ ] Put something on their head, and let somebody else put something on top. It all falls off when they get up
- [ ] The same with `/umbrella` and `/head`. In the server everybody sees it
- [ ] Into the bamboo, beside the dojo. Get lost, sit down for a while, and follow the fireflies. Get in with the monkeys: you're as
      fast as in your room, and the towel stays on your head until you go back in
- [ ] The same in DMs: **Into the bamboo**, a few minutes of nothing, then **Follow the fireflies**
- [ ] The door of a tea shop slides open when you walk up to it, and its curtain is gone when it's closed

## Who are you?
- [ ] After the story somebody stands in the open door. Go through all eight, with the arrows, the keys and by swiping
- [ ] **That's me:** they come in, and from then on sit on your cushion, walk around outside, and have names of their own
- [ ] It can't be changed afterwards, and your friends see it
- [ ] The same in DMs, after the story or with `/who`

## Versions
- [ ] The menu says what's new, and so does `/news`

## Friends' lamps
- [ ] Drain the other person's lamp and leave a note. They have 2 hours less, and everything they had earned is still there
- [ ] Their recap says who did it, blames the cat, and shows the note
- [ ] With their page open, they see the cat drink
- [ ] After three drains your cat is full until tomorrow
- [ ] Pour some of your oil into their lamp. They have up to 2 hours more, and you have that much less to pour today

- [ ] Mark your notes as read. The pile in your room is gone, and next to your lamp they're still there. Warp 73 hours, and they aren't
- [ ] A new note lies there on its own, and it's the only unread one

## Discord only
- [ ] In DMs with the bot, do all of it without the page: `/status`, `/train`, `/list`, `/shop`, `/outside`, `/visit`, `/fill`, `/pour`, `/drain`, `/umbrella`, `/head`, `/notes`
- [ ] The buttons under `/status` work too
- [ ] `/alerts on:True`, then have someone drain your lamp. You get one DM

## Bots
- [ ] `/botkey issue` makes a key that works. Someone who isn't the owner is refused
- [ ] The bot shows up in the dojo like anyone else

## Trying to cheat
- [ ] Set your device's clock a day ahead. The countdown stays right, and you gain nothing
- [ ] Edit `sensei.save` in the browser's local storage. The next sync puts the real numbers back

## Worth writing down
- How often did you want to check in? Did it feel cozy, or like a chore?
- Did being drained feel funny or annoying? Did anyone help anyone?
- Did choosing an activity feel like a choice?
