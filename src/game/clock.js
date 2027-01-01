// src/game/clock.js: this device's best guess at the server's time, for display only.
//
// performance.now() is used because changing the device's clock can't move it. It can pause while a
// device sleeps, so the page also syncs every time it comes back into view.
export function createClock() {
  let server = Date.now();
  let measuredAt = performance.now();
  const clock = {
    now: () => server + (performance.now() - measuredAt),
    /** Call with the server's time as soon as it arrives. */
    set(serverTime) {
      server = serverTime;
      measuredAt = performance.now();
    },
    /** Picks up from a save when there's no connection. Here the device's clock is all we have. */
    resume({ serverTime, deviceTime }) {
      clock.set(serverTime + Math.max(0, Date.now() - deviceTime));
    },
    save: () => ({ serverTime: clock.now(), deviceTime: Date.now() }),
  };
  return clock;
}
