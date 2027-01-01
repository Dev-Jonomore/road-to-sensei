// src/components/Plates.jsx: everyone in the dojo, as the wooden name plates a real dojo hangs on
// its wall in order of rank.
import { useState } from "react";
import { duration } from "../../shared/format.js";
import { BLOW_OUT, nextDayAt, safeUntil, shieldOf } from "../../shared/rules.js";
import { Dialog } from "./Dialog.jsx";

function standing(player, shield, now) {
  switch (shield) {
    case null: return `${duration(player.lamp.burnsUntil - now)} left`;
    case "LAMP_TOO_FULL": return `Safe for ${duration(safeUntil(player.lamp) - now)}`;
    case "TARGET_ALREADY_HIT": return "Already hit today";
    default: return player.asleep ? "Asleep" : "Training in the dark";
  }
}

export function Plates({ me, players, blowOutsLeft, now, busy, onBlowOut }) {
  const [target, setTarget] = useState(null);
  const everyone = [...players, { ...me, isMe: true }].sort((a, b) => b.level - a.level);
  return (
    <section aria-labelledby="plates-title">
      <h2 id="plates-title">In the dojo</h2>
      <ul className="plates">
        {everyone.map((player) => {
          const shield = player.isMe ? "ME" : shieldOf(player, now); // rechecked here as time passes
          return (
            <li key={player.id} className="plate" data-lit={Boolean(player.lamp && player.lamp.burnsUntil > now)}>
              <b>{player.name}</b>
              <span>{player.rank}, level {player.level}</span>
              <span className="plate-state">{player.isMe ? "You" : standing(player, shield, now)}</span>
              {shield === null && blowOutsLeft > 0 && (
                <button type="button" disabled={busy} onClick={() => setTarget(player)}>Blow out</button>
              )}
            </li>
          );
        })}
      </ul>
      {players.length === 0 && <p className="hint">Nobody else is here yet. Get your friends to run /play.</p>}
      {blowOutsLeft === 0 && (
        <p className="hint">You can blow out another lamp in {duration(nextDayAt(now) - now)}.</p>
      )}
      {target && (
        <BlowOutForm
          target={target} now={now} onClose={() => setTarget(null)}
          onConfirm={(message) => { setTarget(null); onBlowOut(target.id, message); }}
        />
      )}
    </section>
  );
}

function BlowOutForm({ target, now, onClose, onConfirm }) {
  const [message, setMessage] = useState("");
  return (
    <Dialog title={`Blow out ${target.name}'s lamp?`} onClose={onClose}>
      <p>
        They lose the {duration(Math.max(0, target.lamp.burnsUntil - now))} of oil left in it. Nothing they&apos;ve
        earned is touched.
      </p>
      <form onSubmit={(event) => { event.preventDefault(); onConfirm(message); }}>
        <label htmlFor="note-text">Leave a note (optional)</label>
        <input
          id="note-text" value={message} maxLength={BLOW_OUT.MESSAGE_MAX_LENGTH} autoComplete="off"
          onChange={(event) => setMessage(event.target.value)}
        />
        <div className="choices">
          <button type="submit" className="primary">Blow it out</button>
          <button type="button" className="quiet" onClick={onClose}>Leave it</button>
        </div>
      </form>
    </Dialog>
  );
}
