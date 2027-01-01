# Putting Road to Sensei online

Everything here fits in the free plans. The page, the API and the bot all run on one Cloudflare Worker, so there's
nothing separate to host.

You need [Node](https://nodejs.org) 22 or newer, a [Cloudflare account](https://dash.cloudflare.com/sign-up), and a
Discord server you manage. Run every command from the project folder.

```bash
npm install
```

## 1. Create the Discord app

Open the [Developer Portal](https://discord.com/developers/applications) and choose **New Application**. Name it
**Road to Sensei**, since that's the name people see on the bot.

1. **General Information:** copy the **Application ID** and the **Public Key**.
2. **Installation:** under Installation Contexts, keep only **Guild Install**. Set Install Link to **None**.
3. **Bot:** choose **Reset Token** and copy the token. It's shown once. Turn **Public Bot** off, so only you can add it
   to servers.
4. **Bot > Privileged Gateway Intents:** leave all of them off. The bot is called over HTTP, so it needs none.

In Discord, turn on **User Settings > Advanced > Developer Mode**. Then right-click your server and choose **Copy Server
ID**, and right-click your own name and choose **Copy User ID**.

Add the bot to your server by opening this link, with your Application ID in place of `APPLICATION_ID`. It asks for no
permissions, because the bot only answers commands and sends DMs.

```text
https://discord.com/oauth2/authorize?client_id=APPLICATION_ID&scope=bot+applications.commands&permissions=0
```

## 2. Fill in `wrangler.toml`

Put the four IDs under `[vars]`. They can't be used to get into anything, but this repository is public. If you'd rather
not show your server and user ID to everyone, leave this file out of your commits once it's filled in.

```toml
DISCORD_APPLICATION_ID = "..." # Application ID
DISCORD_PUBLIC_KEY = "..."     # Public Key
DISCORD_GUILD_ID = "..."       # your server's ID. Only people in this server can join the game
OWNER_DISCORD_ID = "..."       # your own ID. Only you can make keys for bot players
```

## 3. Create the database

```bash
npx wrangler login
```
```bash
npx wrangler d1 create road-to-sensei
```

That prints a `database_id`. In `wrangler.toml`, put it in place of the zeros. Copy only the ID: the snippet it prints has
a different `binding`, and the game looks for `DB`.

```toml
[[d1_databases]]
binding = "DB"
database_name = "road-to-sensei"
database_id = "paste it here"
```

Then create the tables:

```bash
npm run db:remote
```

## 4. Set the secrets

```bash
npx wrangler secret put DISCORD_BOT_TOKEN
```

Paste the bot token. The first time, Wrangler asks whether to create a Worker called "road-to-sensei". Say yes.

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))" | npx wrangler secret put KEY_SECRET
```

That makes a random secret and stores it without showing it. Nobody needs to know it.

| Secret | What it's for | Live Worker | Your computer |
|---|---|---|---|
| `DISCORD_BOT_TOKEN` | Sending DMs, registering commands | `wrangler secret put` | `.dev.vars` |
| `KEY_SECRET` | Making everyone's personal links | `wrangler secret put` | `.dev.vars`, any value |

Neither is ever in the page. They exist only inside the running Worker, and every build stops if one turns up in the page
files. `.dev.vars` is ignored by git.

## 5. Deploy

```bash
npm run deploy
```

It brings the database up to date, then builds the page and puts everything online. The first time, Wrangler asks you to pick a
`workers.dev` name. It ends by printing your address, such as
`https://road-to-sensei.your-name.workers.dev`.

## 6. Connect Discord

1. In the Developer Portal, under **General Information**, set **Interactions Endpoint URL** to your address followed by
   `/discord/interactions`, then save. Discord tests it on the spot.

   ```text
   https://road-to-sensei.your-name.workers.dev/discord/interactions
   ```

2. Make a file for the secrets your own computer needs, and put the bot token in it:

   ```bash
   cp .dev.vars.example .dev.vars
   ```

3. Tell Discord about the commands:

   ```bash
   npm run register
   ```

Now run `/play` in your server. The bot DMs you your link.

## 7. Let a bot play

Bots can't use slash commands, so they play through the API. In your server, run `/botkey issue` and pick the bot. Only you
can see the reply, which has its key and its page link. Running it again replaces the key, and `/botkey revoke` turns it
off. What the bot can call is in [API.md](API.md).

## 8. Optional: let GitHub deploy for you

Cloudflare can deploy by itself whenever something lands on `main`, so nobody has to run `npm run deploy`.

1. Commit `wrangler.toml` with everything filled in. Cloudflare deploys what's in the repository, so the IDs have to be
   there.
2. In the [Cloudflare dashboard](https://dash.cloudflare.com), go to **Workers & Pages > road-to-sensei > Settings >
   Builds** and choose **Connect**. Pick this repository and the `main` branch.
3. Leave the build command empty and set the deploy command to `npm run deploy`, which also builds the page and brings the
   database up to date. Untick **Enable Preview builds**: a preview has no database and no secrets, so it wouldn't work.
4. Cloudflare makes an API token for these builds, and that one can't change databases yet. Under **My Profile > API
   Tokens**, edit it and add the permission **Account > D1 > Edit**.

If a push doesn't build, or the database step fails, the live game stays as it was.

## Later changes

If you did step 8, pushing to `main` is enough. Otherwise:

```bash
npm run deploy
```

Run `npm run register` as well after changing commands or the list of activities. New files in `migrations/` are applied by
the deploy itself, before the new version goes online. So they may only add things: for a minute, the old version is still
running on them.

## If something doesn't work

| What you see | What to check |
|---|---|
| The portal says the endpoint couldn't be verified | `DISCORD_PUBLIC_KEY` in `wrangler.toml`, then deploy again. Opening the endpoint in a browser should say "Discord posts here." |
| "Not set up yet: ..." | That setting is empty. Steps 2 and 4 |
| Deploying says required secrets have not been set | Step 4 |
| A build on Cloudflare stops at the database with an authentication error | The token's permission in step 8 |
| Commands don't show up | Restart Discord. Check that the bot was added with the link in step 1 |
| "The application did not respond" | Run `npx wrangler tail`, then try the command again to see the error |
| `/play` answers in the server instead of a DM | That person's DMs from the server are closed. The private reply has their link |
| A banner recommending `cf` | Ignore it. This project uses Wrangler and `wrangler.toml` |
