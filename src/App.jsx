import { useEffect, useState } from "react";
import { duration } from "../shared/format.js";
import { describe, seasonAt } from "../shared/rules.js";
import { Gate } from "./components/Gate.jsx";
import { Intro } from "./components/Intro.jsx";
import { List } from "./components/List.jsx";
import { Log } from "./components/Log.jsx";
import { Music } from "./components/Music.jsx";
import { ConfirmRefill, Credits, Recap, Welcome } from "./components/Notes.jsx";
import { Notice } from "./components/Notice.jsx";
import { Plates } from "./components/Plates.jsx";
import { Scrolls } from "./components/Scrolls.jsx";
import { Lamp, Standing } from "./components/Status.jsx";
import { readIntro, readKey, storeIntro, storeKey, takeKeyFromUrl } from "./game/storage.js";
import { useDojo } from "./game/useDojo.js";
import { useMusic } from "./game/useMusic.js";
import { PixelScene } from "./scene/PixelScene.jsx";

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
  const [welcomed, setWelcomed] = useState(false);
  const [refilling, setRefilling] = useState(false);
  const [credits, setCredits] = useState(false);
  const [sawIntro, setSawIntro] = useState(readIntro);
  const [replaying, setReplaying] = useState(false);
  const [busy, setBusy] = useState(false);

  const summary = view.state && describe(view.state, view.now);
  const music = useMusic(summary?.activityId, Boolean(summary?.lamp));
  const timeLeft = summary?.lamp ? duration(summary.lamp.burnsUntil - view.now) : null;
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

  /** One server action at a time, so a double tap can't use two flasks. */
  async function whileBusy(action) {
    setBusy(true);
    try {
      await action;
    } finally {
      setBusy(false);
    }
  }

  const isNew = view.player.isNew && !summary.lamp && view.online;
  return (
    <main className="dojo">
      <PixelScene
        activityId={summary.activityId} lamp={summary.lamp} season={seasonAt(view.now)} now={view.now}
        asleep={summary.asleep} belt={summary.belt}
      >
        <Music music={music} />
      </PixelScene>
      <div className="panel">
        <Standing name={view.player.name} summary={summary} />
        <Lamp
          summary={summary} now={view.now} busy={busy}
          onLight={() => (summary.lamp ? setRefilling(true) : whileBusy(dojo.lightLamp()))}
        />
        <Scrolls summary={summary} onChoose={(id) => dojo.switchActivity(id)} />
        <List summary={summary} now={view.now} onChange={(list) => dojo.setList(list)} />
        <Plates
          me={{ id: view.player.id, name: view.player.name, level: summary.level, rank: summary.rank.name, lamp: summary.lamp }}
          players={view.players} blowOutsLeft={summary.blowOutsLeft} now={view.now} busy={busy}
          onBlowOut={(targetId, message) => whileBusy(dojo.blowOut(targetId, message))}
        />
        <Log log={view.log} now={view.now} onOlder={dojo.loadOlderLog} />
        <Connection view={view} onRetry={dojo.retry} />
        <p className="extras">
          <button type="button" onClick={() => setReplaying(true)}>Watch the story</button>
          <button type="button" onClick={() => setCredits(true)}>Music credits</button>
        </p>
      </div>

      {view.recap && <Recap recap={view.recap} onClose={dojo.dismissRecap} />}
      {((isNew && !sawIntro && !view.recap) || replaying) && (
        <Intro
          music={music} ask={!replaying}
          onClose={() => { storeIntro(); setSawIntro(true); setReplaying(false); }}
        />
      )}
      {isNew && sawIntro && !welcomed && !view.recap && !replaying && <Welcome name={view.player.name} onClose={() => setWelcomed(true)} />}
      {refilling && summary.lamp && (
        <ConfirmRefill
          lamp={summary.lamp} flasksLeft={summary.flasksLeft} now={view.now} onClose={() => setRefilling(false)}
          onConfirm={() => { setRefilling(false); whileBusy(dojo.lightLamp(summary.lamp.litAt)); }}
        />
      )}
      {credits && <Credits onClose={() => setCredits(false)} />}
      {view.notice && <Notice notice={view.notice} onClose={dojo.dismissNotice} />}
    </main>
  );
}

function Connection({ view, onRetry }) {
  if (view.online === false) {
    return (
      <footer className="connection" data-online="false">
        <p>Offline. You keep training here, and the dojo catches up when you&apos;re back. Lighting your lamp has to wait.</p>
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
