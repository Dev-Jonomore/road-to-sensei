import { duration, logSentence } from "../../shared/format.js";

/** What everyone has been up to, newest first. */
export function Log({ log, now, onOlder }) {
  return (
    <section aria-labelledby="log-title">
      <h2 id="log-title">Dojo log</h2>
      <ol className="log">
        {log?.entries.map((entry) => (
          <li key={entry.id}>
            <time dateTime={new Date(entry.at).toISOString()}>{duration(Math.max(0, now - entry.at))} ago</time>
            <p>{logSentence(entry)}</p>
            {entry.message && <q>{entry.message}</q>}
          </li>
        ))}
      </ol>
      {log?.nextBefore && <button type="button" className="quiet" onClick={onOlder}>Show older</button>}
    </section>
  );
}
