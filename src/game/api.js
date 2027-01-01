// src/game/api.js: calls to the server. The key goes in a header, never in an address.

/** The server answered, and the answer was no. */
export class Refused extends Error {
  constructor(status, { code, message, ...details }) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** No usable answer: offline, timed out, or something in between is down. Worth trying again. */
export class Unreachable extends Error {}

const TIMEOUT_MS = 15_000;

/** @param keepalive lets the request finish after the page is closed */
export async function request(key, method, path, { body, keepalive = false } = {}) {
  let status, json;
  try {
    const response = await fetch(path, {
      method,
      keepalive,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = response.status;
    json = await response.json();
  } catch (error) {
    throw new Unreachable(error.message);
  }
  if (status >= 500 || (status >= 400 && !json.error)) throw new Unreachable(json.error?.message ?? `Status ${status}`);
  if (status >= 400) throw new Refused(status, json.error);
  return json;
}
