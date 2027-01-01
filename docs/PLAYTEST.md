# Phase 1 playtest

You need two people. One can be a second account or a bot player.

A flask of oil lasts 8 hours, so skip the waiting. This moves the whole live game 4 hours forward, **for everyone**:

```bash
npm run warp -- 4 --remote
```

## Getting in
- [ ] `/play` in the server: the bot DMs you a link, and the log says you joined
- [ ] The link opens your dojo on your phone **and** your computer, and the key disappears from the address bar
- [ ] `/play` again sends the same link
- [ ] `/newkey`: the old link stops working, the new one works, and nobody else is affected

## Training
- [ ] Nothing is earned until you light your lamp. Then the numbers start moving
- [ ] The first flask of the day trains twice as fast
- [ ] Switch between Meditation, Martial Arts and Tea Ceremony. Each keeps its own total
- [ ] Switch on your phone. Your computer shows it within 5 minutes
- [ ] Turn on airplane mode, switch activity, then reconnect. The switch counts from when you made it
- [ ] Close the page, warp 4 hours, open it. "While you were away..." shows the time and what you earned
- [ ] The lamp's panes go dark from the top as time passes
- [ ] A fourth flask in one day is refused

## Blowing out a lamp
- [ ] A lamp can't be blown out until half its panes are dark
- [ ] Warp 5 hours, then blow out the other person's lamp and leave a note
- [ ] Their training stops, and everything they had earned is still there
- [ ] Their recap says who did it, and shows the note
- [ ] You can't do it twice in a day, and nobody can hit the same person twice in a day

## Discord only
- [ ] In DMs with the bot, do all of it without the page: `/status`, `/train`, `/light`, `/log`, `/blowout`
- [ ] The buttons under `/status` work too
- [ ] `/alerts on:True`, then have someone blow out your lamp. You get one DM

## Bots
- [ ] `/botkey issue` makes a key that works. Someone who isn't the owner is refused
- [ ] The bot shows up in the dojo like anyone else

## Trying to cheat
- [ ] Set your device's clock a day ahead. The countdown stays right, and you gain nothing
- [ ] Edit `sensei.save` in the browser's local storage. The next sync puts the real numbers back

## Worth writing down
- How often did you want to check in? Did it feel cozy, or like a chore?
- Did being blown out feel funny or annoying?
- Did choosing an activity feel like a choice?
