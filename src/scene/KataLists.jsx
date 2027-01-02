// src/scene/KataLists.jsx: what lies over the dojo between two rounds: a new move to choose, all of yours with the kata you make of
// them, and the friends you can spar with.
import { useState } from "react";
import { kataRecord, sweepsText } from "../../shared/format.js";
import { CUTS, FAMILIES, MOVES, SPAR, arrowsOf, cutsInAll } from "../../shared/kata.js";

function Sheet({ title, onBack, children, buttons }) {
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      {children}
      <footer>
        {buttons}
        <button type="button" className="quiet" onClick={onBack}>Back</button>
      </footer>
    </section>
  );
}

const Arrows = ({ cuts }) => <kbd aria-label={[...cuts].map((one) => CUTS[one].name).join(", ")}>{arrowsOf(cuts)}</kbd>;

/** @param props of the button, such as onClick */
function Move({ id, ...props }) {
  const { name, cuts, family, says } = MOVES[id];
  return (
    <li>
      <button type="button" {...props}><b>{name}</b><Arrows cuts={cuts} /><span>{says}</span><i>{FAMILIES[family].name}</i></button>
    </li>
  );
}

/** @param onChoose hears the id */
export function NewMoves({ offer, isBusy, onChoose, onBack }) {
  return (
    <Sheet title="Choose a new move" onBack={onBack}>
      <ul>{offer.map((id) => <Move key={id} id={id} disabled={isBusy} onClick={() => onChoose(id)} />)}</ul>
    </Sheet>
  );
}

/**
 * Everything you know. Tapped, it's in your own kata, or out of it again.
 * @param kata from describeKata() @param onSave hears the ids, none for the newest ones. Answers with a refusal, if there is one
 */
export function MyMoves({ kata: { moves, own, isOwnChosen, holds }, isBusy, onSave, onBack }) {
  const [draft, setDraft] = useState(own);
  const [refusal, setRefusal] = useState("");
  const used = cutsInAll(draft);
  const isChanged = draft.join() !== own.join();
  const fits = (id) => draft.length < SPAR.MOVES && used + MOVES[id].cuts.length <= holds;
  const turn = (id) => setDraft(draft.includes(id) ? draft.filter((one) => one !== id) : [...draft, id]);
  async function save(ids) {
    const answer = await onSave(ids);
    setRefusal(answer.refusal ?? "");
    if (answer.own) setDraft(answer.own);
  }
  return (
    <Sheet
      title={`Your moves, ${moves.length} so far`} onBack={onBack}
      buttons={<>
        {isChanged && <button type="button" className="primary" disabled={isBusy || draft.length === 0} onClick={() => save(draft)}>Keep this kata</button>}
        {!isChanged && isOwnChosen && <button type="button" className="quiet" disabled={isBusy} onClick={() => save([])}>Use my newest again</button>}
      </>}
    >
      <header>
        <p role="status">
          <b>Your kata: {draft.length > 0 ? draft.map((id) => MOVES[id].name).join(", ") : "nothing yet"}</b>
          <span>
            {refusal || `${used} of ${holds} cuts, up to ${SPAR.MOVES} moves. ${!isOwnChosen && !isChanged ? "These are just your newest. " : ""}Friends have to get past it. Tap a move to put it in or take it out.`}
          </span>
        </p>
      </header>
      <ul>
        {moves.toReversed().map((id) => (
          <Move
            key={id} id={id} aria-pressed={draft.includes(id)} data-place={draft.includes(id) ? draft.indexOf(id) + 1 : undefined}
            disabled={!draft.includes(id) && !fits(id)} onClick={() => turn(id)}
          />
        ))}
      </ul>
    </Sheet>
  );
}

/** @param bouts { friend's id: whether you got past their kata today } @param onSpar hears the friend */
export function Friends({ players, bouts, sweeps, myId, isSlow, isBusy, onSlow, onSpar, onBack }) {
  const todayWith = ({ id }) => (!Object.hasOwn(bouts, id) ? "" : bouts[id] ? "You got past it today." : "It held against you today.");
  const ready = players.filter(({ kata }) => kata?.moves > 0);
  const others = players.filter(({ kata }) => !kata?.moves);
  return (
    <Sheet title="Spar with a friend" onBack={onBack}>
      <header>
        <p>
          <span>
            Their kata comes at you three times, and you block it. They don't have to be here. Your first bout with them today leaves a note, and
            the loser gets the broom. Winning counts as a round.
          </span>
          {sweeps && <b>{sweepsText(sweeps, myId)}</b>}
        </p>
        <label><input type="checkbox" checked={isSlow} onChange={({ target }) => onSlow(target.checked)} /> One move at a time, from memory</label>
      </header>
      <ul>
        {ready.map((friend) => (
          <li key={friend.id}>
            <button type="button" disabled={isBusy} onClick={() => onSpar(friend)}>
              <b>{friend.name}</b><span>{friend.kata.moves} {friend.kata.moves === 1 ? "move" : "moves"}. {kataRecord(friend.kata)}.</span>
              {todayWith(friend) && <i>{todayWith(friend)}</i>}
            </button>
          </li>
        ))}
        {others.map(({ id, name }) => <li key={id}><b>{name}</b><span>No kata yet. It comes with their first move.</span></li>)}
      </ul>
      {players.length === 0 && <p className="nobody">Nobody else is here yet. Get your friends to run /play.</p>}
    </Sheet>
  );
}
