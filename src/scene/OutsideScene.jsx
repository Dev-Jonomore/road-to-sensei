// src/scene/OutsideScene.jsx: the world outside, where you walk around yourself: in front of the dojo, the street and
// the market. Leave him alone and he sits down where he is and meditates.
import { useEffect, useRef, useState } from "react";
import { ALONE, SUBURI } from "../../shared/format.js";
import { WORDS, saysAt } from "../../shared/weather.js";
import { PLACES, restIn, saysPulled } from "../../shared/world.js";
import { prefersStillness } from "./canvas.js";

const NEWS_MS = 6000;

/**
 * @param from    where you come out, { place, spot }, or where you sat the last time, { place, x, y }
 * @param skin    who you are, by the names in shared/skins.js
 * @param friends what seenOutside() in game/outside.js says
 * @param worn    what wornOutside() in there says about yourself: what's on your head, and whose umbrella is over you
 * @param week    the number of this week, for the bamboo
 * @param closed  the tea shops that are closed, see closedShops() in there
 * @param weather "rain", "snow" or "clear", from weatherAt() in shared/weather.js. now: the same clock
 * @param lit     the dark places that are lit
 * @param beds    what's left in the carrot beds, { bed_1: 10 }
 * @param locals  what those who live out there want, { farmer: { wants, left } }
 * @param isLeft  true once nobody has touched anything for a while
 * @param quiet   what the sign says while he sits there, or trains. isTraining: which of the two
 * @param onPlace hears { place, x, y } whenever he comes into a place or sits down in one
 * @param onInside hears "dojo" or "tea_house" when he goes in there
 * @param onCard  opens the panel with this name, next to this element. The one called "friend" comes with the friend's id, too.
 *   onStart closes it again, when he walks on
 * @param onCloseUp hears (name, place) when he stands in front of something one sees from up close
 * @param onPull  (bed, isBroad) promises what comes out of a bed, { what }. onPulled hears it once it's on his head
 * @param onOffer hears who he stands in front of, and answers { says, takes }, see game/farmer.js
 * @param onFall  when what he pulled falls off his head, because he sits down
 * @param onFail  when the pictures didn't load
 * @param children what lies on top of the picture
 */
export function OutsideScene({ from, belt, skin, friends, worn, week, closed, weather, now, lit, beds, locals, isLeft, quiet, isTraining, onPlace, onInside, onCard, onCloseUp, onPull, onPulled, onOffer, onFall, onStart, onFail, children }) {
  const canvasRef = useRef(null);
  const anchorRef = useRef(null);
  const worldRef = useRef(null);
  const [place, setPlace] = useState(from.place);
  const [sign, setSign] = useState(null); // { name, says, more } of what he's next to. Without `says` he hasn't had a look yet, and with `more` there's more to get. isNews: it stays for a moment, also when nobody touches anything
  const [sits, setSits] = useState(false);
  const latest = useRef(null);
  useEffect(() => { latest.current = { from, belt, skin, friends, worn, week, closed, weather, lit, beds, locals, onPlace, onInside, onCard, onCloseUp, onPull, onPulled, onOffer, onFall, onStart, onFail }; });

  useEffect(() => {
    let isOver = false;
    let world = null;
    let isBack = false; // he sits where he sat the last time, so that's no news

    /** The panel hangs next to the thing itself, so there has to be something there. */
    function openCard(name, thing, whom) {
      const [left, top, width, height] = world.boxOf(thing);
      Object.assign(anchorRef.current.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
      latest.current.onCard(name, anchorRef.current, whom);
    }

    /** He has hold of it, so there's nothing to press until it is out. */
    function pull(bed, isBroad) {
      setSign(null);
      return latest.current.onPull(bed, isBroad);
    }

    let answer = null; // { name, says }, what she says once everything has landed with her
    function offer(name, where) {
      const { says, takes } = latest.current.onOffer(where);
      answer = { name, says, isNews: true };
      setSign(takes && world.hand(where) ? null : answer);
    }

    function hear({ type, who, where, whom, what, left, place: here, at }) {
      const { spots } = PLACES[here];
      const spot = spots[where];
      const friend = whom && latest.current.friends.find(({ id }) => id === whom);
      if (type === "leaves") latest.current.onInside(spot.inside);
      else if (type === "starts") latest.current.onStart();
      else if (type === "enters") setPlace(here);
      else if (type === "near") setSign(friend ? { name: friend.name } : spot ? { name: spot.name } : null);
      else if (type === "arrived" && spot?.card) openCard(spot.card, where);
      else if (type === "arrived" && spot?.closeUp) latest.current.onCloseUp(spot.closeUp, here);
      else if (type === "arrived" && spot?.pulls) { if (!latest.current.beds[where]) setSign({ name: spot.name, says: spot.empty }); } // else he pulls
      else if (type === "arrived" && spot?.gives) offer(spot.name, where);
      else if (type === "arrived" && spot) setSign(spot);
      else if (type === "pulls") {
        latest.current.onPulled(what);
        setSign({ name: spot.name, says: saysPulled(what, left), more: left > 0, isNews: true });
      } else if (type === "hands") setSign(answer);
      else if (type === "meets" && friend) openCard("friend", whom, whom);
      if (type === "enters") isBack = !where;
      if (type === "stands") isBack = false;
      // While he's on his feet the others see him where nobody is in anybody's way. Not in the door he just came out of.
      if (type === "enters" && where) latest.current.onPlace(restIn(here));
      if (type === "bathes" && who === "me") worldRef.current.sit(); // in the water there's nothing else to do
      if (type === "sits") latest.current.onFall();
      if (type === "sits" && !isBack) latest.current.onPlace({ place: here, x: at[0], y: at[1] });
      if (type === "sits" || type === "stands") setSits(type === "sits");
      return type === "leaves"; // it stays dark until the room is there
    }

    import("./pixel/outside/outside.js").then(({ createOutside }) => {
      if (isOver) return undefined;
      const { from: { place: first, spot, x, y }, belt: wears, skin: who, friends: others, worn: over, week: number, closed: shut, lit: shines, beds: grow, locals: living, weather: sky } = latest.current;
      world = createOutside(canvasRef.current, { place: first, from: spot ?? [x, y], belt: wears, skin: who, friends: others, ...over, week: number, closed: shut, lit: shines, beds: grow, locals: living, weather: sky, still: prefersStillness(), onPull: pull, onEvent: hear });
      worldRef.current = world;
      return world.ready;
    }).catch((error) => {
      console.warn("The world outside didn't load", error.message);
      if (!isOver) latest.current.onFail();
    });
    return () => {
      isOver = true;
      world?.stop();
      worldRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!sign?.isNews) return undefined;
    const timer = setTimeout(() => setSign((now) => (now === sign ? { ...sign, isNews: false } : now)), NEWS_MS);
    return () => clearTimeout(timer);
  }, [sign]);

  const others = JSON.stringify(friends);
  useEffect(() => worldRef.current?.set({ belt, skin, friends: JSON.parse(others) }), [belt, skin, others]);
  const over = JSON.stringify(worn);
  useEffect(() => worldRef.current?.set(JSON.parse(over)), [over]);
  const shut = closed.join();
  useEffect(() => worldRef.current?.set({ closed: shut.split(",") }), [shut]);
  useEffect(() => worldRef.current?.set({ weather }), [weather]); // at midnight in Japan, while somebody watches
  const around = JSON.stringify({ lit, beds, locals });
  useEffect(() => worldRef.current?.set(JSON.parse(around)), [around]);
  useEffect(() => {
    if (!isLeft) return undefined;
    const sit = () => { if (worldRef.current?.sit()) clearInterval(timer); }; // not while he's in a door, or has hold of a carrot
    const timer = setInterval(sit, 1000);
    sit();
    return () => clearInterval(timer);
  }, [isLeft]);
  useEffect(() => {
    const leave = () => { if (document.visibilityState === "hidden") worldRef.current?.sit(); };
    document.addEventListener("visibilitychange", leave, true); // before the dojo saves, so that it knows where he sits
    return () => document.removeEventListener("visibilitychange", leave, true);
  }, []);

  return (
    <div className="scene outside" data-place={place} data-weather={weather}>
      <canvas
        ref={canvasRef} className="pixels" tabIndex={0} role="application"
        aria-label={`${PLACES[place].name}, ${WORDS[weather].night}. Tap where you want to go, or walk with the arrow keys and press E at whatever you want to look at.`}
      />
      <span ref={anchorRef} className="anchor" tabIndex={-1} onFocus={() => canvasRef.current.focus({ preventScroll: true })} />
      {(sits || sign) && (
        <div className="here" data-news={Boolean(sign?.isNews)}>
          {sits || sign.says
            ? <p role="status"><b>{sits ? (isTraining ? <>{ALONE} <span lang="ja">{SUBURI.written}</span></> : "Meditating") : sign.name}</b><span>{sits ? quiet : saysAt(sign, now)}</span></p>
            : null}
          {!sits && (!sign.says || sign.more)
            && <button type="button" onClick={() => worldRef.current.act()}><kbd>E</kbd>{sign.more ? "Another one" : sign.name}</button>}
        </div>
      )}
      {children}
    </div>
  );
}
