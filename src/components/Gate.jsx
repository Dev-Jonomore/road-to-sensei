// src/components/Gate.jsx: what you see without a working key.
import { useState } from "react";
import { DEFAULT_ACTIVITY, seasonAt } from "../../shared/rules.js";
import { keyFrom } from "../game/storage.js";
import { PixelScene } from "../scene/PixelScene.jsx";

/** @param reason why the last key stopped working, if there was one */
export function Gate({ reason, onKey }) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const [season] = useState(() => seasonAt(Date.now()));

  function submit(event) {
    event.preventDefault();
    const key = keyFrom(text);
    if (key) onKey(key);
    else setProblem("That doesn't look like a dojo link. Copy the whole link from the bot's DM.");
  }

  return (
    <main className="gate">
      <PixelScene activityId={DEFAULT_ACTIVITY} season={season} asleep />
      <div className="note-body">
        <img className="brand" src="/logo.png" alt="Road to Sensei" width="211" height="97" />
        <h1>The door is closed</h1>
        <p>{reason ?? "Everyone here has their own link. Run /play in Discord, then open the one the bot sends you."}</p>
        <form onSubmit={submit}>
          <label htmlFor="link">Or paste your link here</label>
          <input
            id="link" value={text} autoComplete="off" autoCapitalize="none" spellCheck="false"
            aria-describedby="link-problem" onChange={(event) => { setText(event.target.value); setProblem(""); }}
          />
          <p id="link-problem" className="problem" role="alert">{problem}</p>
          <button type="submit" className="primary">Open the door</button>
        </form>
      </div>
    </main>
  );
}
