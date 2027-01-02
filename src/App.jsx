import { useEffect, useState } from "react";
import { duration, hours } from "../shared/format.js";
import { SHOP, describe, seasonAt } from "../shared/rules.js";
import { Gate } from "./components/Gate.jsx";
import { Intro } from "./components/Intro.jsx";
import { List } from "./components/List.jsx";
import { Music } from "./components/Music.jsx";
import { Credits, Recap, Welcome } from "./components/Notes.jsx";
import { Notice } from "./components/Notice.jsx";
import { EveryonesLog, Pile } from "./components/Pile.jsx";
import { Plates } from "./components/Plates.jsx";
import { Scrolls } from "./components/Scrolls.jsx";
import { Shop } from "./components/Shop.jsx";
import { Lamp, Standing } from "./components/Status.jsx";
import { readIntro, readKey, storeIntro, storeKey, takeKeyFromUrl } from "./game/storage.js";
import { useDojo } from "./game/useDojo.js";
import { useMusic } from "./game/useMusic.js";
import { PixelScene } from "./scene/PixelScene.jsx";
import { TeaScene } from "./scene/TeaScene.jsx";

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
  const [everyones, setEveryones] = useState(false);
  const [sawIntro, setSawIntro] = useState(readIntro);
  const [replaying, setReplaying] = useState(false);
  const [busy, setBusy] = useState(false);

  const summary = view.state && describe(view.state, view.now);
  const music = useMusic(summary?.activityId, summary?.oil.leftMs > 0);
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

  return (
    <main className="dojo">
      {summary.activityId === SHOP.ACTIVITY && !summary.asleep ? (
        <TeaScene oil={summary.oil} shop={summary.shop} belt={summary.belt}><Music music={music} /></TeaScene>
      ) : (
        <PixelScene
          activityId={summary.activityId} oil={summary.oil} season={seasonAt(view.now)}
          asleep={summary.asleep} belt={summary.belt}
        >
          <Music music={music} />
        </PixelScene>
      )}
      <div className="panel">
        <Standing name={view.player.name} summary={summary} />
        <Lamp summary={summary} now={view.now} busy={busy} onFill={() => whileBusy(dojo.fillLamp())} />
        <Pile notes={view.notes} now={view.now} onOlder={dojo.readOlderNotes} />
        <Scrolls summary={summary} onChoose={(id) => dojo.switchActivity(id)} />
        <List summary={summary} now={view.now} onChange={(list) => dojo.setList(list)} onWake={dojo.wakeUp} />
        <Shop summary={summary} busy={busy} onFill={() => whileBusy(dojo.fillChest())} onBuy={(what, step) => whileBusy(dojo.buy(what, step))} />
        <Plates
          me={{ id: view.player.id, name: view.player.name, level: summary.level, rank: summary.rank.name }}
          summary={summary} players={view.players} now={view.now} busy={busy}
          onPour={(targetId, message) => whileBusy(dojo.pourFor(targetId, message))}
          onDrain={(targetId, message) => whileBusy(dojo.drain(targetId, message))}
        />
        <Connection view={view} onRetry={dojo.retry} />
        <p className="extras">
          <button type="button" onClick={() => setReplaying(true)}>Watch the story</button>
          <button type="button" onClick={() => setCredits(true)}>Music credits</button>
          {view.player.isOwner && <button type="button" onClick={() => { dojo.openEveryones(); setEveryones(true); }}>Everyone&apos;s log</button>}
        </p>
      </div>

      {view.recap && (
        <Recap recap={view.recap} summary={summary} onClose={dojo.dismissRecap} onFillChest={() => whileBusy(dojo.fillChest())} />
      )}
      {((view.newcomer && !sawIntro) || replaying) && (
        <Intro
          music={music} ask={!replaying}
          onClose={() => { storeIntro(); setSawIntro(true); setReplaying(false); }}
        />
      )}
      {view.newcomer && sawIntro && !replaying && <Welcome name={view.player.name} onClose={dojo.dismissWelcome} />}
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
