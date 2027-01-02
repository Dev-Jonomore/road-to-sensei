// src/components/Decks.jsx: your decks of flashcards, what the others share, and the dojo's own. They aren't part of the player's state,
// so they're asked for when somebody stands in front of the dummies.
import { useEffect, useState } from "react";
import { CARDS, deckRefusal, readCards } from "../../shared/cards.js";
import { deckText } from "../../shared/format.js";

const NEW = { id: null, name: "", text: "" };

/** @param onTake hears { id, isTurned } of the one to train with */
export function Decks({ dojo, isBusy, onTake }) {
  const [shelf, setShelf] = useState(null); // { decks, fits } from the server
  const [problem, setProblem] = useState(null);
  const [writes, setWrites] = useState(null); // { id, name, text } while you're writing on one
  const [drops, setDrops] = useState(null); // the id of the one that asks whether you mean it
  const [isSending, setSending] = useState(false);

  useEffect(() => {
    let isOver = false;
    dojo.getDecks().then((answer) => {
      if (isOver) return;
      if (answer.refusal) setProblem(answer.refusal);
      else setShelf(answer);
    });
    return () => { isOver = true; };
  }, [dojo]);

  /** @returns the answer, or null if it was a no */
  async function send(question) {
    setSending(true);
    const answer = await question;
    setSending(false);
    setProblem(answer.refusal ?? null);
    if (answer.decks) setShelf(answer);
    return answer.refusal ? null : answer;
  }
  async function change(id) {
    const deck = await send(dojo.getDeckText(id));
    if (deck) setWrites(deck);
  }

  const mine = shelf?.decks.filter(({ isMine }) => isMine).length;
  const isStill = isBusy || isSending;
  return (
    <section className="decks" aria-label="Your decks">
      {writes ? (
        <Write
          deck={writes} isBusy={isStill} onClose={() => { setWrites(null); setProblem(null); }}
          onSave={async (deck) => { if (await send(dojo.saveDeck(deck))) setWrites(null); }}
        />
      ) : shelf && (
        <>
          {shelf.decks.map(({ id, name, isMine, isShared, owner, ...how }) => (
            <details key={id} name="deck">
              <summary><b>{name}</b><small>{[!isMine && `From ${owner?.name ?? "the dojo"}`, deckText(how), isMine && isShared && "shared"].filter(Boolean).join(", ")}</small></summary>
              {drops === id ? (
                <span>
                  <small>With everything anybody has learned of it?</small>
                  <button type="button" className="primary" disabled={isStill} onClick={async () => { await send(dojo.dropDeck(id)); setDrops(null); }}>Throw it away</button>
                  <button type="button" className="quiet" onClick={() => setDrops(null)}>Keep it</button>
                </span>
              ) : (
                <span>
                  <button type="button" className="primary" disabled={isStill} onClick={() => onTake({ id, isTurned: false })}>Start a round</button>
                  <button type="button" className="quiet" disabled={isStill} onClick={() => onTake({ id, isTurned: true })}>The other way round</button>
                  {isMine && <button type="button" className="plain" disabled={isStill} onClick={() => change(id)}>Change it</button>}
                  {isMine && <button type="button" className="plain" disabled={isStill} onClick={() => send(dojo.shareDeck(id, !isShared))}>{isShared ? "Stop sharing" : "Share it"}</button>}
                  {isMine && <button type="button" className="plain" onClick={() => setDrops(id)}>Throw away</button>}
                </span>
              )}
            </details>
          ))}
          <span>
            {mine < shelf.fits && <button type="button" className={mine > 0 ? "quiet" : "primary"} onClick={() => setWrites(NEW)}>New deck</button>}
            <small>{`${mine} of ${shelf.fits} places on your shelf taken. Nobody sees your cards until you share them.`}</small>
          </span>
        </>
      )}
      {!shelf && !problem && <p className="hint">One moment, they&apos;re on the top shelf.</p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </section>
  );
}

function Write({ deck, isBusy, onSave, onClose }) {
  const [name, setName] = useState(deck.name);
  const [text, setText] = useState(deck.text);
  const { cards, skipped } = readCards(text);
  const isReady = deckRefusal({ name: name.trim(), cards }) === null;
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSave({ id: deck.id, name, text }); }}>
      <label>What is it about?<input type="text" value={name} maxLength={CARDS.NAME} required autoFocus onChange={(event) => setName(event.target.value)} /></label>
      <label>
        The cards, one on every line: the question, a tab or a dash, the answer
        <textarea value={text} maxLength={CARDS.TEXT} rows={8} required spellCheck={false} placeholder={"mitochondria - the powerhouse of the cell\nribosome - makes proteins"} onChange={(event) => setText(event.target.value)} />
      </label>
      <small role="status">
        {text.trim() === "" ? "Out of Quizlet: the three dots of your set, Export, Copy text, and paste it here."
          : `${cards.length} ${cards.length === 1 ? "card" : "cards"}${skipped > 0 ? `, and ${skipped} ${skipped === 1 ? "line isn't" : "lines aren't"} one` : ""}.${isReady || !name.trim() ? "" : " Three dummies need three different answers."}`}
      </small>
      <span>
        <button type="submit" className="primary" disabled={isBusy || !isReady}>Put it on the shelf</button>
        <button type="button" className="quiet" onClick={onClose}>Never mind</button>
      </span>
    </form>
  );
}
