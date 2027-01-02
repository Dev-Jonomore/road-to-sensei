// src/components/Plates.jsx: everyone in the dojo, as the wooden name plates a real dojo hangs on
// its wall in order of rank.
import { useState } from "react";
import { atStart, duration, oilText } from "../../shared/format.js";
import { FRIENDS, MINUTE, oilLeft } from "../../shared/rules.js";
import { Dialog } from "./Dialog.jsx";

/** @param summary the player's own, from rules.describe() */
export function Plates({ me, summary, players, now, ...deeds }) {
  const everyone = [...players, { ...me, isMe: true }].sort((a, b) => b.level - a.level);
  const { drainsLeft, nextDayAt } = summary;
  return (
    <section aria-labelledby="plates-title">
      <h2 id="plates-title">In the dojo</h2>
      <ul className="plates">
        {everyone.map((player) => <Plate key={player.id} player={player} summary={summary} now={now} {...deeds} />)}
      </ul>
      {players.length === 0
        ? <p className="hint">Nobody else is here yet. Get your friends to run /play.</p>
        : <p className="hint">{drainsLeft > 0 ? `Your cat has room for ${drainsLeft} more today.` : `Your cat is full for another ${duration(nextDayAt - now)}.`}</p>}
    </section>
  );
}

/** One of them, and what you can do with their lamp and their tea shop. @param player with isMe if it's yours */
export function Plate({ player, summary, now, busy, onPour, onDrain, onVisit }) {
  const [deed, setDeed] = useState(null); // "pour" or "drain" while the note for it is open
  const { drainsLeft, oil } = summary;
  const left = player.isMe ? oil.leftMs : oilLeft(player, now); // worked out here, so it runs down as time passes
  const canPour = !player.isMe && oil.todayMs >= MINUTE && player.holdsMs - left >= MINUTE;
  const canDrain = !player.isMe && drainsLeft > 0 && left > 0;
  return (
    <li className="plate" data-lit={left > 0}>
      <b>{player.name}</b>
      <span>{atStart(player.rank)}, level {player.level}</span>
      <span className="plate-state">{player.isMe ? "You" : `${left > 0 ? oilText(left) : "No oil"}${player.outside ? ", outside" : player.asleep ? ", asleep" : ""}`}</span>
      {!player.isMe && (
        <span className="plate-deeds">
          {player.shop && <button type="button" className="visit" onClick={() => onVisit(player.id)}>Visit the tea shop</button>}
          {canPour && <button type="button" disabled={busy} onClick={() => setDeed("pour")}>Pour</button>}
          {canDrain && <button type="button" disabled={busy} onClick={() => setDeed("drain")}>Drain</button>}
        </span>
      )}
      {deed && (
        <DeedForm
          kind={deed} player={player} now={now} todayMs={oil.todayMs} onClose={() => setDeed(null)}
          onConfirm={(message) => { setDeed(null); (deed === "pour" ? onPour : onDrain)(player.id, message); }}
        />
      )}
    </li>
  );
}

function DeedForm({ kind, player, now, todayMs, onClose, onConfirm }) {
  const [message, setMessage] = useState("");
  const left = oilLeft(player, now);
  const isPour = kind === "pour";
  return (
    <Dialog title={isPour ? `Pour oil into ${player.name}'s lamp?` : `Send the cat to ${player.name}'s lamp?`} onClose={onClose}>
      <p>
        {isPour
          ? `They get ${oilText(Math.min(FRIENDS.POUR_MS, player.holdsMs - left, todayMs))} from you. You have ${oilText(todayMs)} left to pour today.`
          : `It drinks ${duration(Math.min(FRIENDS.DRAIN_MS, left))} of the ${oilText(left)} they have left. Nothing they've earned is touched.`}
      </p>
      <form onSubmit={(event) => { event.preventDefault(); onConfirm(message); }}>
        <label htmlFor="note-text">Leave a note (optional)</label>
        <input
          id="note-text" value={message} maxLength={FRIENDS.MESSAGE_MAX_LENGTH} autoComplete="off"
          onChange={(event) => setMessage(event.target.value)}
        />
        <div className="choices">
          <button type="submit" className="primary">{isPour ? "Pour it in" : "Send the cat"}</button>
          <button type="button" className="quiet" onClick={onClose}>Leave it</button>
        </div>
      </form>
    </Dialog>
  );
}
