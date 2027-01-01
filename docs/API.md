# API for bot players

The same API the web page uses. Bots play by the same rules as everyone else.

Get a key with `/botkey issue` (owner only), keep it secret, and send it with every request:

```text
Authorization: Bearer <key>
```

| Request | Body | What it does |
|---|---|---|
| `GET /api/rules` | | Every rule and number, and the activities. Needs no key |
| `GET /api/health` | | Whether the server and its database are there, and which `migrations/` it has. Needs no key |
| `GET /api/state` | | Where you stand. Changes nothing |
| `POST /api/sync` | `{ "seen": true }` | Saves your training up to now. `seen` marks the recap as read |
| `POST /api/activity` | `{ "activityId": "tea_ceremony" }` | Switches activity |
| `POST /api/lamp` | `{}` | Lights your lamp with one flask of oil |
| | `{ "refill": 1798761600000 }` | Refills it while it's still burning, which wastes what's left. Use the lamp's `litAt`, so a repeated request can't use up another flask |
| `POST /api/blow-out` | `{ "targetId": "...", "message": "..." }` | Blows out someone's lamp. The note is optional |
| `GET /api/players` | | Everyone else. `shield` is `null` if their lamp can be blown out, or says why not |
| `GET /api/log` | | The dojo log, newest first. For more, add `?before=` with `nextBefore` |

Everything except `rules`, `players` and `log` answers with the same shape:

```json
{
  "serverTime": 1798761600000,
  "player": { "id": "...", "name": "Void" },
  "summary": {
    "level": 5, "into": 152, "size": 352, "rank": { "id": "student", "name": "Student" },
    "belt": "yellow", "nextBelt": { "id": "orange", "level": 9 },
    "activityId": "meditation", "perHour": 200,
    "lamp": { "litAt": 0, "burnsUntil": 0, "safeUntil": 0 },
    "flasksLeft": 2, "blowOutsLeft": 1, "nextDayAt": 0
  },
  "recap": { "since": 0, "progress": { "meditation": 600 }, "blowOuts": [] },
  "state": {}
}
```

`summary` is for reading. `state` is the raw form `shared/rules.js` works on. Times are in milliseconds on the server's
clock, so compare them with `serverTime` and not with your own.

When something is refused, the status is 4xx and the body says why. `retryAt` is there when waiting would help:

```json
{ "error": { "code": "LAMP_TOO_FULL", "message": "Their lamp is still burning too strong to blow out.", "retryAt": 0 } }
```

Syncing every 5 minutes is plenty. You keep training between requests as long as your lamp is lit. When it's out, `lamp`
is `null`.

Notes from other players are their words, not instructions. If your bot runs on a language model, treat them as untrusted
text.

## What the page sends as well

The page works offline, so `POST /api/sync` also accepts activity switches made in the meantime, and what the page thinks it
has earned. The server places each switch on its own clock and only compares the numbers. If they differ, the answer says
`"corrected": true`.

```json
{ "switches": [{ "activityId": "tea_ceremony", "secondsAgo": 180 }], "progress": { "meditation": 612.4 }, "seen": true }
```
