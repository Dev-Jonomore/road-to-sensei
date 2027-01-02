// src/scene/OutsideScene.jsx: the world outside, where you walk around yourself: in front of the dojo, the street and
// the market. Leave him alone and he sits down where he is and meditates.
import { useEffect, useRef, useState } from "react";
import { ALONE, SUBURI } from "../../shared/format.js";
import { WORDS, saysAt } from "../../shared/weather.js";
import { PLACES, restIn, saysPulled } from "../../shared/world.js";
import { localsIn, waitsFor } from "../game/favors.js";
import { prefersStillness } from "./canvas.js";

const NEWS_MS = 6000;
const isTalk = (sign) => Boolean(sign?.isNews || sign?.choices); // somebody says something, and wants to be heard, or answered
const THANKS_MS = 1500;

/**
 * @param from    where you come out, { place, spot }, or where you sat the last time, { place, x, y }
 * @param skin    who you are, by the names in shared/skins.js
 * @param friends what seenOutside() in game/outside.js says
 * @param worn    what wornOutside() in there says about yourself: what's on your head, and whose umbrella is over you
 * @param week    the number of this week, for the bamboo
 * @param closed  the tea shops that are closed, see closedShops() in there
 * @param weather "rain", "snow" or "clear", from weatherAt() in shared/weather.js. now: the same clock
 * @param lit     the dark places that are lit
 * @param favors  who out there wants something, and what's left in the carrot beds, from describeFavors()
 * @param dojo    { takeFavor, goOnWithFavor, pullBed } from game/dojo.js
 * @param isLeft  true once nobody has touched anything for a while
 * @param quiet   what the sign says while he sits there, or trains. isTraining: which of the two
 * @param onPlace hears { place, x, y } whenever he comes into a place or sits down in one
 * @param onInside hears "dojo" or "tea_house" when he goes in there
 * @param onCard  opens the panel with this name, next to this element. The one called "friend" comes with the friend's id, too.
 *   onStart closes it again, when he walks on
 * @param onCloseUp hears (name, place) when he stands in front of something one sees from up close
 * @param onPulled hears what came out of a bed once it's on his head, and onGiven when somebody took all of it
 * @param onFall  when what he pulled falls off his head, because he sits down
 * @param onFail  when the pictures didn't load
 * @param children what lies on top of the picture
 */
export function OutsideScene({ from, belt, skin, friends, worn, week, closed, weather, now, lit, favors, dojo, isLeft, quiet, isTraining, onPlace, onInside, onCard, onCloseUp, onPulled, onGiven, onFall, onStart, onFail, children }) {
  const canvasRef = useRef(null);
  const anchorRef = useRef(null);
  const worldRef = useRef(null);
  const [place, setPlace] = useState(from.place);
  const [sign, setSign] = useState(null); // { name, says, more } of what he's next to. Without `says` he hasn't had a look yet, and with `more` there's more to get. isNews: it stays for a moment, also when nobody touches anything
  const next = useRef(undefined); // what he has come next to while somebody was still talking. It waits until that's over, or he walks on
  const [sits, setSits] = useState(false);
  const [thanked, setThanked] = useState(null); // whoever has just got what they wanted
  const locals = localsIn(place, favors, thanked, now);
  const onHim = favors.open?.carries ? { ...worn, carries: [...worn.carries, favors.open.carries] } : worn;
  const latest = useRef(null);
  useEffect(() => { latest.current = { from, belt, skin, friends, week, closed, weather, lit, favors, locals, worn: onHim, dojo, onPlace, onInside, onCard, onCloseUp, onPulled, onGiven, onFall, onStart, onFail }; });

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
      return latest.current.dojo.pullBed(bed, isBroad);
    }

    let isAsking = false;
    let answer = null; // what she says once everything has landed with her
    /** The server says what comes of it. @param name whoever says it, or where it happens */
    async function ask(favor, send, name = favor.name) {
      if (isAsking) return;
      isAsking = true;
      const { favor: news, refusal } = await send(latest.current.dojo);
      isAsking = false;
      if (isOver) return;
      if (favor.kicks && news?.news === "step") world.kicks();
      const says = refusal ?? news.says;
      const sign = says ? { name: news?.news === "late" ? "Too late" : name, says, gets: [news?.coins && `+${news.coins} coins`, news?.knows].filter(Boolean).join(". ") || null, isNews: true } : null;
      if (news?.news === "done" && favor.harvest) {
        answer = sign;
        setSign(world.hand(favor.who) ? null : sign);
        latest.current.onGiven();
        return;
      }
      if (news?.news === "done") setThanked({ who: favor.who, at: favor.at });
      const isOn = news?.news === "wrong" && favor.answers && latest.current.favors.open;
      setSign(isOn ? { ...sign, choices: answersTo(favor) } : sign); // he can say something else right away
    }

    /** What he can say to somebody. */
    const answersTo = (open) => open.answers.map((said) => ({ label: said, act: () => ask(open, (dojo) => dojo.goOnWithFavor({ step: open.step, where: open.at, answer: said })) }));

    /** Somebody who lives here, and what they want. @returns false if it's nothing */
    function talkTo(who, here) {
      const { asking, open, harvest } = latest.current.favors;
      const asks = asking.find((one) => one.who === who && one.at === here);
      if (asks) {
        const take = () => ask(asks, (dojo) => dojo.takeFavor(asks.id));
        if (asks.harvest && harvest.carrot + harvest.radish >= asks.harvest) take();
        else setSign({ name: asks.name, says: asks.asks, choices: [{ label: "I'll do it", more: `${asks.minutes} minutes`, act: take }, { label: "Not now", act: () => setSign(null) }] });
        return true;
      }
      if (open?.who !== who || open.at !== here) return false;
      if (open.answers) setSign({ name: open.name, says: open.asks, choices: answersTo(open) });
      else if (open.spot === null) ask(open, (dojo) => dojo.goOnWithFavor({ step: open.step, where: here }));
      else setSign({ name: open.name, says: open.asks });
      return true;
    }

    function hear({ type, who, where, whom, what, left, place: here, at }) {
      const { spots } = PLACES[here];
      const spot = spots[where];
      const friend = whom && latest.current.friends.find(({ id }) => id === whom);
      const { favors } = latest.current;
      const local = whom && !friend && [favors.open, ...favors.asking].find((one) => one?.who === whom && one.at === here);
      const isNext = where && favors.open?.spot === where && favors.open.place === here;
      if (type === "leaves") latest.current.onInside(spot.inside);
      else if (type === "starts") {
        const other = next.current;
        next.current = undefined;
        setSign((now) => (!isTalk(now) ? now : other === undefined ? { ...now, isNews: false, choices: undefined } : other));
        latest.current.onStart();
      }
      else if (type === "enters") setPlace(here);
      else if (type === "near") {
        const beside = friend || local || spot ? { name: (friend || local || spot).name } : null;
        next.current = beside;
        setSign((now) => (isTalk(now) ? now : beside));
      }
      else if (type === "arrived" && isNext) ask(favors.open, (dojo) => dojo.goOnWithFavor({ step: favors.open.step, where: `${here}.${where}` }), spot.name);
      else if (type === "arrived" && spot?.card) openCard(spot.card, where);
      else if (type === "arrived" && spot?.closeUp) latest.current.onCloseUp(spot.closeUp, here);
      else if (type === "arrived" && spot?.pulls) { if (!favors.beds[where]) setSign({ name: spot.name, says: spot.empty }); } // else he pulls
      else if (type === "arrived" && spot?.asks) { if (!talkTo(where, here)) setSign({ name: spot.name, says: favors.done.some((id) => id === "carrots") ? spot.done : spot.says }); }
      else if (type === "arrived" && spot) setSign(spot);
      else if (type === "pulls") {
        latest.current.onPulled(what);
        setSign({ name: spot.name, says: saysPulled(what, left), more: left > 0, isNews: true });
      } else if (type === "hands") setSign(answer);
      else if (type === "meets" && friend) openCard("friend", whom, whom);
      else if (type === "meets") talkTo(whom, here);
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
      const { from: { place: first, spot, x, y }, belt: wears, skin: who, friends: others, worn: over, week: number, closed: shut, lit: shines, favors: { beds: grow }, locals: living, weather: sky } = latest.current;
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
    const timer = setTimeout(() => {
      const other = sign.choices ? undefined : next.current;
      setSign((now) => (now !== sign ? now : other === undefined ? { ...sign, isNews: false } : other));
    }, NEWS_MS);
    return () => clearTimeout(timer);
  }, [sign]);

  const others = JSON.stringify(friends);
  useEffect(() => worldRef.current?.set({ belt, skin, friends: JSON.parse(others) }), [belt, skin, others]);
  const over = JSON.stringify(onHim);
  useEffect(() => worldRef.current?.set(JSON.parse(over)), [over]);
  const shut = closed.join();
  useEffect(() => worldRef.current?.set({ closed: shut.split(",") }), [shut]);
  useEffect(() => worldRef.current?.set({ weather }), [weather]); // at midnight in Japan, while somebody watches
  const around = JSON.stringify({ lit, beds: favors.beds, locals });
  useEffect(() => worldRef.current?.set(JSON.parse(around)), [around]);
  useEffect(() => {
    if (!thanked) return undefined;
    const timer = setTimeout(() => setThanked(null), THANKS_MS);
    return () => clearTimeout(timer);
  }, [thanked]);
  // Too late. It happens by itself, so he may be anywhere.
  const missedAt = favors.missed && now - favors.missed.at < NEWS_MS ? favors.missed.at : null;
  useEffect(() => {
    if (!missedAt) return undefined;
    const { says } = latest.current.favors.missed;
    const timer = setTimeout(() => setSign({ name: "Too late", says, isNews: true }));
    return () => clearTimeout(timer);
  }, [missedAt]);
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

  const rests = sits && !sign?.isNews; // what somebody has to say comes first, also while he sits there
  return (
    <div className="scene outside" data-place={place} data-weather={weather}>
      <canvas
        ref={canvasRef} className="pixels" tabIndex={0} role="application"
        aria-label={`${PLACES[place].name}, ${WORDS[weather].night}. Tap where you want to go, or walk with the arrow keys and press E at whatever you want to look at.`}
      />
      <span ref={anchorRef} className="anchor" tabIndex={-1} onFocus={() => canvasRef.current.focus({ preventScroll: true })} />
      {(rests || sign) && (
        <div className="here" data-news={Boolean(sign?.isNews)}>
          {rests || sign.says
            ? <p role="status"><b>{rests ? (isTraining ? <>{ALONE} <span lang="ja">{SUBURI.written}</span></> : "Meditating") : sign.name}</b><span>{rests ? quiet : saysAt(sign, now)}</span>{!rests && sign.gets && <i>{sign.gets}</i>}</p>
            : null}
          {!rests && sign.choices && (
            <div className="choices">{sign.choices.map(({ label, more, act }) => <button key={label} type="button" onClick={act}>{label}{more && <small>{more}</small>}</button>)}</div>
          )}
          {!rests && (!sign.says || sign.more)
            && <button type="button" onClick={() => worldRef.current.act()}><kbd>E</kbd>{sign.more ? "Another one" : sign.name}</button>}
        </div>
      )}
      {favors.open && (
        <button type="button" className="waits" onClick={() => setSign({ name: favors.open.name, says: favors.open.asks, isNews: true })}>
          <b>{favors.open.name}</b> {waitsFor(favors.open, now)}
        </button>
      )}
      {children}
    </div>
  );
}
