import { useCallback, useEffect, useState } from "react";
import { describeCards } from "../shared/cards.js";
import { amount, duration, friendsShopText, headText, hours, oilText, outThere, outsideText, shopSize } from "../shared/format.js";
import { KATA, describeKata } from "../shared/kata.js";
import { MIND, describeMind, thoughtAt } from "../shared/mind.js";
import { SERVE, describeServing } from "../shared/serve.js";
import { SHOP, describe, oilLeft, seasonAt, weatherAt, workBehind } from "../shared/rules.js";
import { skinOf, titleOf } from "../shared/skins.js";
import { VERSION, shortVersion } from "../shared/versions.js";
import { GROWS, weekOf } from "../shared/world.js";
import { Arrival } from "./components/Arrival.jsx";
import { Card } from "./components/Card.jsx";
import { Drift } from "./components/Drift.jsx";
import { Found } from "./components/Found.jsx";
import { Friend } from "./components/Friend.jsx";
import { Gate } from "./components/Gate.jsx";
import { Hud, toggleFullScreen } from "./components/Hud.jsx";
import { Intro } from "./components/Intro.jsx";
import { Lesson } from "./components/Lesson.jsx";
import { List } from "./components/List.jsx";
import { Menu } from "./components/Menu.jsx";
import { Mind } from "./components/Mind.jsx";
import { MusicSign, SongOutside, Songs } from "./components/Music.jsx";
import { Credits, News, Recap, Welcome } from "./components/Notes.jsx";
import { Notice } from "./components/Notice.jsx";
import { EveryonesLog, Pile } from "./components/Pile.jsx";
import { Plates } from "./components/Plates.jsx";
import { Scrolls } from "./components/Scrolls.jsx";
import { Shop } from "./components/Shop.jsx";
import { Lamp, Standing } from "./components/Status.jsx";
import { askBed, leftInBeds } from "./game/beds.js";
import { offer, wantedOutside } from "./game/farmer.js";
import { serverMachine } from "./game/machine.js";
import { LIT, closedShops, outOf, seenOutside, withOneMore, withoutHarvest, wornOutside } from "./game/outside.js";
import { readIntro, readKey, storeIntro, storeKey, takeKeyFromUrl } from "./game/storage.js";
import { useDojo } from "./game/useDojo.js";
import { useHotkeys } from "./game/useHotkeys.js";
import { useIdle } from "./game/useIdle.js";
import { useMusic } from "./game/useMusic.js";
import { ArcadeScene } from "./scene/ArcadeScene.jsx";
import { CardsScene } from "./scene/CardsScene.jsx";
import { KataScene } from "./scene/KataScene.jsx";
import { MachineScene } from "./scene/MachineScene.jsx";
import { OutsideScene } from "./scene/OutsideScene.jsx";
import { PixelScene } from "./scene/PixelScene.jsx";
import { TeaScene } from "./scene/TeaScene.jsx";
import { ServeScene } from "./scene/ServeScene.jsx";
import { VerseScene } from "./scene/VerseScene.jsx";
import { prefersStillness } from "./scene/canvas.js";

const QUIET_AFTER_MS = 6000; // without a touch, until only the picture is left
const SITS_AFTER_MS = 20000; // and until he sits down and meditates, or trains in front of the dojo, if you left him outside

export function App() {
  const [key, setKey] = useState(readKey);

  // Opening a new link while the page is already open only changes the part after #.
  useEffect(() => {
    const onHashChange = () => {
      takeKeyFromUrl();
      setKey(readKey());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  function enter(newKey) {
    storeKey(newKey);
    setKey(newKey);
  }
  return key ? <Dojo key={key} playerKey={key} onKey={enter} /> : <Gate onKey={enter} />;
}

function Dojo({ playerKey, onKey }) {
  const { view, dojo } = useDojo(playerKey);
  const [credits, setCredits] = useState(false);
  const [news, setNews] = useState(false);
  const [everyones, setEveryones] = useState(false);
  const [sawIntro, setSawIntro] = useState(readIntro);
  const [replaying, setReplaying] = useState(false);
  const [who, setWho] = useState("asked"); // "asked" at the door, until he has said so. "enters" while he walks in, "later" for not now
  const [busy, setBusy] = useState(false);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [lessonStep, setLessonStep] = useState(null); // how many steps of the tutorial are done, while you're in one
  const [hostId, setHostId] = useState(null); // whose tea shop you're in, if it isn't yours
  const [door, setDoor] = useState(null); // { place, spot } you're just going out of
  const [card, setCard] = useState(null); // { name, anchor, place, whom } of the small panel that's open
  const [machine, setMachine] = useState(null); // { where, cans } of the drinks machine you're in front of, see game/machine.js
  const [isTraining, setTraining] = useState(false); // on the mat, in KataScene
  const [sits, setSits] = useState(null); // { verse } while you meditate yourself, in VerseScene. verse: what you chose, or null
  const [isAtTheDummies, setAtTheDummies] = useState(false); // with your flashcards, in CardsScene
  const [isServing, setServing] = useState(false); // behind the counter, in ServeScene
  const [isAtTheArcade, setAtTheArcade] = useState(false); // in front of the cabinets, in ArcadeScene
  const [isPlayingAGame, setPlayingAGame] = useState(false); // one of them
  const [finds, setFinds] = useState([]); // what came out of it, the last three, and what you pulled in the fields. You carry it on your head as you walk on
  const closeCard = useCallback(() => setCard(null), []);
  const isIdle = useIdle(QUIET_AFTER_MS);
  const isLeft = useIdle(SITS_AFTER_MS);
  function goHome() {
    setHostId(null);
    setDoor(null);
    setFinds(withoutHarvest);
    dojo.goHome();
  }
  function goOutside(from) {
    setHostId(null);
    setDoor(from);
  }
  const [cameAs, setCameAs] = useState(null);
  if (view.newcomer !== cameAs) {
    setCameAs(view.newcomer);
    if (view.newcomer === "again") { // everybody has started over, so the evening begins at the front door
      setSawIntro(false);
      setWho("asked");
      setHostId(null);
      setDoor(null);
      setCard(null);
      setMenuOpen(false);
      setLessonStep(null);
      setMachine(null);
      setFinds([]);
      setNews(false);
      setCredits(false);
      setEveryones(false);
    }
  }
  const isPlaying = isTraining || isAtTheDummies || sits !== null || isServing || isAtTheArcade; // a round that's still going on may end first
  const summary = view.state && describe(view.state, view.now);
  const skin = summary && skinOf(summary);
  const isAtTheDoor = Boolean(summary) && (who === "enters" || (who === "asked" && !summary.skin && !view.turning && view.online !== null && !view.recap && !replaying && (!view.newcomer || sawIntro)));
  const friend = view.players.find(({ id }) => id === hostId);
  const friendsOil = friend && oilLeft(friend, view.now);
  const room = summary?.activityId === SHOP.ACTIVITY && !summary.asleep ? "tea room" : "dojo";
  const outside = door ?? summary?.outside;
  const isOutside = Boolean(outside) && !friend;
  const music = useMusic(summary, friend && { hasOil: friendsOil > 0 }, isOutside ? outside.place : null, isMenuOpen, isTraining || isAtTheDummies ? KATA.ACTIVITY : sits ? MIND.ACTIVITY : isServing ? SERVE.ACTIVITY : undefined, isPlayingAGame);
  const toggleOutside = () => (outside ? goHome() : goOutside(outOf(room)));
  useHotkeys({
    KeyM: () => setMenuOpen(!isMenuOpen),
    KeyF: toggleFullScreen,
    KeyO: () => { if (summary && !friend) toggleOutside(); },
    Escape: () => (card ? closeCard() : isMenuOpen ? setMenuOpen(false) : goHome()),
  });
  const timeLeft = summary?.oil.leftMs > 0 ? hours(summary.oil.leftMs) : null;
  useEffect(() => { document.title = timeLeft ? `${timeLeft} · Road to Sensei` : "Road to Sensei"; }, [timeLeft]);

  if (view.locked) return <Gate reason={view.locked} onKey={onKey} />;
  if (!summary) {
    return (
      <main className="waiting">
        {view.online === false ? (
          <><p>The dojo can&apos;t be reached right now.</p><button type="button" className="primary" onClick={dojo.retry}>Try again</button></>
        ) : <p>Opening the door...</p>}
      </main>
    );
  }

  /** One server action at a time, so a double tap can't send the cat twice. */
  async function whileBusy(action) {
    setBusy(true);
    try {
      await action;
    } finally {
      setBusy(false);
    }
  }

  const { oil, shop } = summary;
  const notes = view.notes?.entries.filter((note) => !note.readAt).length ?? 0; // the read ones are off the floor
  const place = friend ? friend.id : outside ? "outside" : room;
  const songsFor = friend ? SHOP.ACTIVITY : summary.activityId;
  if (card && card.place !== place) setCard(null); // what it belongs to is in the other room
  const open = (name) => ({ currentTarget: anchor }) => setCard(card?.anchor === anchor ? null : { name, anchor, place });
  const spots = {
    scroll: { label: "What to do next", onTap: open("training") },
    you: { label: `${view.player.name}. What to do next`, onTap: open("training") },
    cat: { label: "Your cat. Your friends' lamps", onTap: open("friends") },
    lamp: { label: `Your lamp, ${oil.leftMs > 0 ? oilText(oil.leftMs) : "no oil left"}`, onTap: open("lamp") },
    notes: notes > 0 && { label: "Notes by your lamp", onTap: open("notes") },
    window: { label: "Go outside", onTap: () => goOutside(outOf("dojo")) },
  };
  const canLearn = place === "tea room" && shop.guestsPerHour > 0 && !prefersStillness(); // it needs guests, and things that move
  const isLesson = canLearn && lessonStep !== null;
  const spotsAtFriends = friend && {
    lamp: { label: `${friend.name}'s lamp, ${friendsOil > 0 ? oilText(friendsOil) : "no oil left"}`, onTap: open("friends") },
    door: { label: "Out to the street", onTap: () => goOutside({ place: "street", spot: "neighbour_door" }) },
  };
  function visit(id) {
    closeCard();
    setMenuOpen(false);
    setHostId(id);
    dojo.visit(id);
  }
  const spotsInShop = {
    shelf: { label: `Your tea shop, ${amount(summary.coins)} coins`, onTap: open("shop") },
    chest: {
      label: shop.refusal ? "The tea chest is full" : `Fill the tea chest. Leaves for ${amount(shop.leavesLeft)} guests left`,
      onTap: () => { if (!shop.refusal && !busy) whileBusy(dojo.fillChest()); },
    },
    lamp: spots.lamp,
    door: { label: "Out to the street", onTap: () => goOutside(outOf("tea room")) },
  };
  const kata = describeKata(view.state, view.now);
  function train() {
    closeCard();
    setMenuOpen(false);
    setTraining(true);
  }
  const mind = describeMind(view.state, view.now);
  function sitDown(verse = null) {
    closeCard();
    setMenuOpen(false);
    setSits({ verse });
  }
  function toTheDummies() {
    closeCard();
    setMenuOpen(false);
    setAtTheDummies(true);
  }
  function serveTea() {
    closeCard();
    setMenuOpen(false);
    setServing(true);
  }
  const isMeditating = !friend && (outside ? isLeft && !outThere(outside).isTraining : room === "dojo" && summary.activityId === MIND.ACTIVITY && !summary.asleep);
  const drift = isMeditating && !isPlaying && !machine && <Drift thought={thoughtAt(mind, view.now)} now={view.now} />;
  const deeds = {
    busy, onVisit: visit,
    onPour: (targetId, message) => whileBusy(dojo.pourFor(targetId, message)),
    onDrain: (targetId, message) => whileBusy(dojo.drain(targetId, message)),
  };
  const met = card?.name === "friend" ? view.players.find(({ id }) => id === card.whom) : null; // whoever you walked up to outside
  const weather = weatherAt(view.now);
  const worn = wornOutside(summary, view.now);
  const parts = {
    you: <Standing name={view.player.name} summary={summary} now={view.now} />,
    lamp: <Lamp summary={summary} now={view.now} busy={busy} onFill={() => whileBusy(dojo.fillLamp())} />,
    notes: <Pile notes={view.notes} now={view.now} busy={busy} onOlder={dojo.readOlderNotes} onRead={() => whileBusy(dojo.markNotesRead())} />,
    training: <Scrolls summary={summary} onChoose={(id) => dojo.switchActivity(id)} kata={kata} onKata={train} onMind={() => sitDown()} onServe={serveTea} onCards={toTheDummies} />,
    mind: <Mind mind={mind} now={view.now} dojo={dojo} onSit={sitDown} />,
    list: <List summary={summary} now={view.now} onChange={(list) => dojo.setList(list)} onWake={dojo.wakeUp} />,
    found: Object.values(summary.things).some((n) => n > 0) && <Found things={summary.things} />,
    shop: <Shop summary={summary} busy={busy} onFill={() => whileBusy(dojo.fillChest())} onBuy={(what, step) => whileBusy(dojo.buy(what, step))} onServe={serveTea} />,
    music: isOutside ? <SongOutside place={outside.place} music={music} activityId={songsFor} /> : <Songs music={music} activityId={songsFor} summary={summary} />,
    friends: (
      <Plates
        me={{ id: view.player.id, name: view.player.name, level: summary.level, rank: titleOf(summary).name }}
        summary={summary} players={view.players} now={view.now} {...deeds}
      />
    ),
    friend: met && (
      <Friend
        friend={met} me={view.player.id} summary={summary} now={view.now} {...deeds}
        onUmbrella={() => whileBusy(dojo.lendUmbrella(met.id))} onHead={(what) => { closeCard(); whileBusy(dojo.putOnHead(met.id, what)); }} // so you see it land
      />
    ),
  };
  const cards = { // what each small panel is called, and what's in it
    you: ["You", parts.you, parts.training, parts.mind, parts.list], lamp: ["Your lamp", parts.lamp, parts.notes], notes: ["Notes by your lamp", parts.notes],
    training: ["What to do next", parts.training, parts.mind, parts.list], shop: ["Your tea shop", parts.shop], friends: ["Your friends' lamps", parts.friends],
    music: ["Music", parts.music], friend: [met?.name, parts.friend],
  };
  const hud = (
    <Hud
      name={view.player.name} summary={summary} online={view.online} isMenuOpen={isMenuOpen} onMenu={() => { closeCard(); setMenuOpen(!isMenuOpen); }}
      onYou={open("you")} onLamp={open("lamp")} onShop={open("shop")}
      visiting={friend && { name: friend.name, text: friendsShopText(friend, friendsOil > 0), size: `${shopSize(friend.shop)}, ${amount(friend.shop.guests)} served so far` }} onLeave={goHome}
      isOutside={Boolean(outside)} onOutside={friend ? null : toggleOutside}
      lesson={isLesson && !isMenuOpen && <Lesson id={SHOP.ACTIVITY} done={lessonStep} onClose={() => setLessonStep(null)} />}
    >
      <MusicSign music={music} activityId={songsFor} isOutside={isOutside} summary={summary} isOpen={card?.name === "music"} onOpen={open("music")} />
    </Hud>
  );

  return (
    <main className="dojo" data-menu={isMenuOpen} data-quiet={isIdle && !card && !isMenuOpen} data-card={card !== null}>
      <h1 className="unseen">Road to Sensei</h1>
      {friend ? (
        <TeaScene key={friend.id} host={friend} oil={{ share: friendsOil / friend.holdsMs }} shop={friend.shop} belt={summary.belt} skin={skin} spots={spotsAtFriends} weather={weather}>{hud}</TeaScene>
      ) : outside ? (
        <OutsideScene
          from={outside} belt={summary.belt} skin={skin} friends={seenOutside(view.players, view.now)} worn={{ ...worn, carries: [...worn.carries, ...finds] }} week={weekOf(view.now)} closed={closedShops(shop, view.players, view.now)} weather={weather} now={view.now}
          isTraining={outThere(summary.outside).isTraining} quiet={`${headText(summary.outside?.head) && `On your head: ${headText(summary.outside.head)}. `}${outsideText(summary, view.now)}`}
          lit={LIT} beds={leftInBeds()} locals={wantedOutside()} onPull={askBed} onFall={() => setFinds(withoutHarvest)}
          onPulled={(what) => setFinds((before) => (GROWS[what] ? withOneMore(before, GROWS[what]) : [...before]))}
          onOffer={() => { const answer = offer(finds); if (answer.takes) setFinds(withoutHarvest); return answer; }}
          isLeft={isLeft && !card && !isMenuOpen && !machine && !isPlaying}
          onPlace={(at) => { dojo.goOutside(at); setDoor(null); }}
          onInside={(behind) => { setDoor(null); setFinds([]); dojo.switchActivity(workBehind(behind, view.state)); }}
          onCard={(name, anchor, whom) => setCard({ name, anchor, place: "outside", whom })} onStart={closeCard} onFail={goHome}
          onCloseUp={(name, where) => {
            if (name === "kata") train();
            else if (name === "cards") toTheDummies();
            else if (name === "arcade") {
              closeCard();
              setAtTheArcade(true);
            } else {
              closeCard();
              setMachine({ where, cans: serverMachine(where, dojo) });
            }
          }}
        >
          {hud}
          {machine && (
            <MachineScene
              machine={machine.cans} isRich={machine.where === "grove"} weather={weather}
              price={summary.machine.price} coins={summary.coins} left={summary.machine.left[machine.where]}
              onFound={(what) => setFinds((before) => withOneMore(before, what))} onClose={() => setMachine(null)}
            />
          )}
        </OutsideScene>
      ) : place === "tea room" ? (
        <TeaScene key="mine" onLesson={isLesson ? setLessonStep : undefined} oil={oil} shop={shop} belt={summary.belt} skin={skin} spots={spotsInShop} weather={weather}>{hud}</TeaScene>
      ) : (
        <PixelScene
          activityId={summary.activityId} oil={oil} season={seasonAt(view.now)} asleep={summary.asleep} belt={summary.belt} skin={skin}
          notes={notes} spots={spots}
        >
          {hud}
        </PixelScene>
      )}
      {isTraining && (
        <KataScene
          kata={kata} dojo={dojo} others={{ players: view.players, sweeps: view.sweeps, myId: view.player.id }} skin={skin} belt={summary.belt} beatOf={music.beatOf} hasSound={music.view.status === "playing"} weather={weather} onClose={() => setTraining(false)}
          onCards={() => { setTraining(false); toTheDummies(); }}
        />
      )}
      {isAtTheDummies && (
        <CardsScene
          cards={describeCards(view.state, view.now)} dojo={dojo} skin={skin} belt={summary.belt} weather={weather} hasSound={music.view.status === "playing"}
          onKata={() => { setAtTheDummies(false); train(); }} onClose={() => setAtTheDummies(false)}
        />
      )}
      {drift}
      {sits && (
        <VerseScene
          mind={mind} state={view.state} now={view.now} verse={sits.verse} dojo={dojo} beatOf={music.beatOf} hasSound={music.view.status === "playing"}
          onClose={() => setSits(null)}
        />
      )}
      {isServing && <ServeScene serving={describeServing(view.state, view.now)} dojo={dojo} hasSound={music.view.status === "playing"} onClose={() => setServing(false)} />}
      {isAtTheArcade && <ArcadeScene onPlaying={setPlayingAGame} onClose={() => setAtTheArcade(false)} />}
      {card && <Card isBelow={card.name === "music"} key={card.name} anchor={card.anchor} label={cards[card.name][0]} onClose={closeCard}>{cards[card.name].slice(1)}</Card>}
      {isMenuOpen && (
        <Menu onClose={() => setMenuOpen(false)}>
          {[parts.you, parts.lamp, parts.notes, parts.training, parts.mind, parts.list, parts.shop, parts.found, parts.friends, parts.music]}
          <Connection view={view} onRetry={dojo.retry} />
          <p className="extras">
            <button type="button" onClick={() => setNews(true)}>New in {shortVersion(VERSION)}</button>
            <button type="button" onClick={() => setReplaying(true)}>Watch the story</button>
            {!summary.skin && <button type="button" onClick={() => setWho("asked")}>Who are you?</button>}
            <button type="button" onClick={() => setCredits(true)}>Music credits</button>
            {canLearn && <button type="button" onClick={() => { setLessonStep(0); setMenuOpen(false); }}>How to make tea</button>}
            {view.player.isOwner && <button type="button" onClick={() => { dojo.openEveryones(); setEveryones(true); }}>Everyone&apos;s log</button>}
          </p>
          <p className="hint keys"><kbd>M</kbd> opens and closes this menu, <kbd>F</kbd> fills the screen. <kbd>O</kbd> goes outside. There and in the tea room you walk with the arrow keys, and <kbd>E</kbd> does it.</p>
        </Menu>
      )}

      {view.recap && (
        <Recap recap={view.recap} summary={summary} onClose={dojo.dismissRecap} onFillChest={() => whileBusy(dojo.fillChest())} />
      )}
      {((view.newcomer && !sawIntro && !isPlaying) || replaying) && (
        <Intro
          music={music} ask={!replaying}
          onClose={() => { storeIntro(); setSawIntro(true); setReplaying(false); }}
        />
      )}
      {isAtTheDoor && (
        <Arrival
          summary={summary} problem={view.notice?.text} onClose={() => setWho("later")}
          onPick={async (id) => { setWho("enters"); const isSaved = Boolean(await dojo.arriveAs(id)); if (!isSaved) setWho("asked"); return isSaved; }}
        />
      )}
      {view.newcomer && sawIntro && !replaying && !isAtTheDoor && (
        <Welcome name={view.player.name} level={summary.level} oil={oil} isAgain={view.newcomer === "again"} onClose={dojo.dismissWelcome} />
      )}
      {news && <News onClose={() => setNews(false)} />}
      {credits && <Credits onClose={() => setCredits(false)} />}
      {everyones && <EveryonesLog log={view.everyones} now={view.now} onOlder={dojo.readOlderEveryones} onClose={() => setEveryones(false)} />}
      {view.notice && <Notice notice={view.notice} onClose={dojo.dismissNotice} />}
    </main>
  );
}

function Connection({ view, onRetry }) {
  if (view.online === false) {
    return (
      <footer className="connection" data-online="false">
        <p>Offline. You keep training here, and the dojo catches up when you&apos;re back. Filling your lamp and your tea chest, and buying things, have to wait.</p>
        <button type="button" className="quiet" onClick={onRetry}>Try now</button>
      </footer>
    );
  }
  return (
    <footer className="connection">
      <p>{view.syncedAt ? `Saved to the dojo ${duration(Math.max(0, view.now - view.syncedAt))} ago.` : "Connecting..."}</p>
    </footer>
  );
}
