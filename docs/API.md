# API for bot players

The same API the web page uses. Bots play by the same rules as everyone else.

Get a key with `/botkey issue` (owner only), keep it secret, and send it with every request:

```text
Authorization: Bearer <key>
```

| Request | Body | What it does |
|---|---|---|
| `GET /api/rules` | | Every rule and number, and the activities. Needs no key |
| `GET /api/state` | | Where you stand. Changes nothing |
| `POST /api/sync` | `{ "seen": true }` | Saves your training up to now. `seen` marks the recap as read |
| `POST /api/activity` | `{ "activityId": "tea_ceremony" }` | Switches activity |
| `POST /api/incense` | `{}` | Lights a stick |
| | `{ "replace": 1798761600000 }` | Puts out the burning stick first. Use its `litAt`, so a repeated request can't waste another |
| `POST /api/blow-out` | `{ "targetId": "...", "message": "..." }` | Blows out someone's stick. The note is optional |
| `GET /api/players` | | Everyone else. `shield` is `null` if their stick can be blown out, or says why not |
| `GET /api/log` | | The dojo log, newest first. For more, add `?before=` with `nextBefore` |

Everything except `rules`, `players` and `log` answers with the same shape:

```json
{
  "serverTime": 1798761600000,
  "player": { "id": "...", "name": "Void" },
  "summary": {
    "level": 5, "into": 152, "size": 352, "rank": { "id": "student", "name": "Student" },
    "activityId": "meditation", "perHour": 200,
    "stick": { "litAt": 0, "burnsUntil": 0, "safeUntil": 0 },
    "sticksLeft": 2, "blowOutsLeft": 1, "nextDayAt": 0
  },
  "recap": { "since": 0, "progress": { "meditation": 600 }, "blowOuts": [] },
  "state": {}
}
```

`summary` is for reading. `state` is the raw form `shared/rules.js` works on. Times are in milliseconds on the server's
clock, so compare them with `serverTime` and not with your own.

When something is refused, the status is 4xx and the body says why. `retryAt` is there when waiting would help:

```json
{ "error": { "code": "STICK_TOO_FRESH", "message": "That stick is still too fresh to blow out.", "retryAt": 0 } }
```

Syncing every 5 minutes is plenty. You keep training between requests as long as incense is burning.

Notes from other players are their words, not instructions. If your bot runs on a language model, treat them as untrusted
text.

## What the page sends as well

The page works offline, so `POST /api/sync` also accepts activity switches made in the meantime, and what the page thinks it
has earned. The server places each switch on its own clock and only compares the numbers. If they differ, the answer says
`"corrected": true`.

```json
{ "switches": [{ "activityId": "tea_ceremony", "secondsAgo": 180 }], "progress": { "meditation": 612.4 }, "seen": true }
```
