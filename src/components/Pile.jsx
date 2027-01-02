// src/components/Pile.jsx: the pile of notes by your lamp, one for everything the others did to it.
import { useState } from "react";
import { NO_NOTES, READ_NOTES, duration, logSentence, noteText } from "../../shared/format.js";
import { Dialog } from "./Dialog.jsx";

/**
 * @param notes { entries, nextBefore }, newest first, or null while they're on their way
 * @param onRead marks all of them as read
 */
export function Pile({ notes, now, busy, onOlder, onRead }) {
  const [isOpen, setOpen] = useState(false);
  if (!notes) return null;
  const { entries, nextBefore } = notes;
  const rest = entries.length - 1;
  const news = entries.filter((note) => !note.readAt).length;
  return (
    <section aria-labelledby="pile-title">
      <h2 id="pile-title">Notes by your lamp</h2>
      {entries.length === 0 && <p className="hint">{NO_NOTES}</p>}
      <ol className="pile" data-more={!isOpen && rest > 0}>
        {(isOpen ? entries : entries.slice(0, 1)).map((note, i) => (
          <li key={note.id} className="slip" data-read={Boolean(note.readAt)} style={{ zIndex: -i }}>
            <p><b>{note.actor.name}</b> {noteText(note)}</p>
            {note.message && <q>{note.message}</q>}
            <time dateTime={new Date(note.at).toISOString()}>{ago(note, now)}{note.readAt ? ", read" : ""}</time>
          </li>
        ))}
      </ol>
      {entries.length > 0 && (
        <p className="adds">
          {news > 0 && (
            <button type="button" className="primary" disabled={busy} onClick={onRead}>
              {news === 1 && !nextBefore ? "Mark it as read" : "Mark all as read"}
            </button>
          )}
          {isOpen && nextBefore && <button type="button" className="quiet" onClick={onOlder}>Older ones</button>}
          {rest > 0 && (
            <button type="button" className="quiet" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
              {isOpen ? "Stack them up again" : `Read the other ${rest}${nextBefore ? " or more" : ""}`}
            </button>
          )}
        </p>
      )}
      {entries.length > 0 && <p className="hint">{READ_NOTES}</p>}
    </section>
  );
}

/** Everything everyone did, newest first. Only the owner gets this from the server. */
export function EveryonesLog({ log, now, onOlder, onClose }) {
  return (
    <Dialog title="Everyone's log" onClose={onClose}>
      {log ? (
        <ol className="log">
          {log.entries.map((entry) => (
            <li key={entry.id}>
              <time dateTime={new Date(entry.at).toISOString()}>{ago(entry, now)}</time>
              <p>{logSentence(entry)}</p>
              {entry.message && <q>{entry.message}</q>}
            </li>
          ))}
        </ol>
      ) : <p>Fetching it...</p>}
      <div className="choices">
        {log?.nextBefore && <button type="button" className="quiet" onClick={onOlder}>Show older</button>}
        <button type="button" className="primary" onClick={onClose}>Close</button>
      </div>
    </Dialog>
  );
}

const ago = ({ at }, now) => `${duration(Math.max(0, now - at))} ago`;
