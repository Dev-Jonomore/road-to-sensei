/** 7:40 PM, in the reader's own time zone. */
export const clockTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
