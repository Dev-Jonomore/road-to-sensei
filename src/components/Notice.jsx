import { useEffect } from "react";
import { clockTime } from "../time.js";
import { LampNews } from "./Notes.jsx";

const SHOW_MS = 9000;

/** A short message at the bottom of the page. News about the lamp stays until it's dismissed. */
export function Notice({ notice, onClose }) {
  const stays = Boolean(notice.news);
  useEffect(() => {
    if (stays) return undefined;
    const timer = setTimeout(onClose, SHOW_MS);
    return () => clearTimeout(timer);
  }, [notice, stays, onClose]);
  return (
    <div className="notice" role="status">
      {notice.news ? <LampNews news={notice.news} /> : (
        <p>{notice.text}{notice.retryAt && ` Try again at ${clockTime(notice.retryAt)}.`}</p>
      )}
      <button type="button" className="quiet" onClick={onClose}>OK</button>
    </div>
  );
}
