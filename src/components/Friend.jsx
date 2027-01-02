// src/components/Friend.jsx: a friend you've walked up to outside, and what you can do for them, or to them.
import { duration, hours } from "../../shared/format.js";
import { FRIENDS, OUTSIDE, isDry, isInSpring, refusalsOutside } from "../../shared/rules.js";
import { wordsAt } from "../../shared/weather.js";
import { ON_HEADS } from "../../shared/world.js";
import { HEADS, ON_HEADS as PICTURES } from "../scene/pixel/outside/people.js";
import { Plate } from "./Plates.jsx";

/**
 * @param me my id
 * @param summary mine, from rules.describe()
 * @param onUmbrella leaves them my umbrella. onHead hears what to put on their head
 * @param deeds what Plate needs for everything that isn't about being outside
 */
export function Friend({ friend, me, summary, now, busy, onUmbrella, onHead, ...deeds }) {
  const { umbrella, head } = refusalsOutside(friend, summary, me, now);
  const words = wordsAt(now);
  const mine = friend.outside?.head?.find(({ by }) => by === me);
  return (
    <section className="friend" aria-labelledby="friend-title">
      <h2 id="friend-title">{friend.name}</h2>
      {friend.outside && (
        <>
          <p className="detail">
            {isInSpring(friend.outside) ? "Sits in the hot spring with the monkeys, as fast as in a room." : isDry(friend, now)
              ? `${friend.outside.umbrella.by ? `Sits ${words.friends}` : words.alone} for another ${hours(friend.outside.umbrella.until - now)}, as fast as in a room.`
              : `Sits ${words.there}, only ${OUTSIDE.SPEED === 0.5 ? "half" : `${OUTSIDE.SPEED} times`} as fast as in a room.`}
          </p>
          {umbrella === null && (
            <button type="button" className="primary" disabled={busy} onClick={onUmbrella}>
              Leave your {words.gift}<small>As fast as in a room for {duration(FRIENDS.UMBRELLA_MS)}. You have it back tomorrow</small>
            </button>
          )}
          {umbrella === "UMBRELLA_IS_OUT" && <p className="hint">Your {words.gift} is out. You have it back in {duration(summary.nextDayAt - now)}.</p>}
          {head === null ? (
            <div role="group" aria-label={`Put something on ${friend.name}'s head`}>
              <p className="detail">Or put something on their head:</p>
              <div className="on-heads">
                {Object.entries(ON_HEADS).map(([what, name]) => (
                  <button key={what} type="button" className="quiet" aria-label={name} title={name} disabled={busy} onClick={() => onHead(what)}><HeadThing what={what} /></button>
                ))}
              </div>
            </div>
          ) : <p className="hint">{head === "ALREADY_ON_HEAD" ? `You've put ${ON_HEADS[mine.what] ?? "something"} on their head. The next thing has to come from somebody else.` : "One more thing on that head, and all of it falls down."}</p>}
        </>
      )}
      <ul className="plates"><Plate player={friend} summary={summary} now={now} busy={busy} {...deeds} /></ul>
    </section>
  );
}

const ZOOM = 3, SHEET = [91, 9]; // the size of heads.png
function HeadThing({ what }) {
  const { cut: [x, y, wide, tall] } = PICTURES[what];
  const [width, height, left, top] = [wide, tall, -x, -y].map((cells) => `${cells * ZOOM}px`);
  return <i style={{ width, height, backgroundImage: `url("${HEADS}")`, backgroundPosition: `${left} ${top}`, backgroundSize: SHEET.map((cells) => `${cells * ZOOM}px`).join(" ") }} />;
}
