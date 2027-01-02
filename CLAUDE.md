@AGENTS.md

# Only for Claude Code

**Which model does what,** so that usage lasts:

| Work | Model |
|---|---|
| New rules, engines, anything with time, money or two players at once. Reviewing before a release. A red test nobody understands | The strong one |
| The DM half of something the page already does, docs, tests, wiring up finished art, renaming, moving | A cheaper one, with a written order: files, what's done, how to check it |
| Finding something in the code | Search yourself. No agent |

- One agent at a time unless the owner asks for more. Each one starts from nothing and pays for it.
- Run one suite, not all of them, until the end. GitHub runs all of them for free.
- Read parts of files. `shared/rules.js`, `worker/discord/render.js` and `src/styles.css` are long.
- A cloud session is gone when it ends: push a branch before you stop, also when it isn't finished.
- In a cloud session there's a browser already, and `tests/browser.js` finds it. Don't install one.
