// src/components/Hud.jsx: what's written on the picture itself. It fades when nobody moves, so an open page is
// just a picture.
import { useEffect, useState } from "react";
import { amount, atStart, hours } from "../../shared/format.js";
import { titleOf } from "../../shared/skins.js";
import leaf from "../scene/pixel/tea/leaf.png";
import { Coins } from "./Coins.jsx";
import { Flask } from "./Status.jsx";

/**
 * @param children the sign for the music
 * @param lesson  the tutorial, while there is one
 * @param visiting whose tea shop this is, if it isn't yours: { name, text, size }. With the way home, onLeave
 * @param onOutside goes out, and back in while isOutside. Null where there's another way home
 * @param onLamp, onShop, onYou open the panel for it. They get the click, to know where
 */
export function Hud({ name, summary: s, online, isMenuOpen, onMenu, onLamp, onShop, onYou, visiting, onLeave, isOutside, onOutside, lesson, children }) {
  const title = atStart(titleOf(s).name);
  return (
    <div className="hud">
      <button type="button" className="sign-you" aria-label={`${name}, ${title}, level ${s.level}`} onClick={onYou}>
        <b>{name}</b>
        <span>{title}, level {s.level}</span>
        <progress value={s.isDone ? 1 : s.into / s.size} aria-hidden="true" />
      </button>
      {online === false && <p className="offline">Offline</p>}
      {visiting && (
        <div className="sign-visit">
          <p role="status"><b>{visiting.name}&apos;s tea shop</b><span>{visiting.text}</span><span>{visiting.size}</span></p>
          <button type="button" onClick={onLeave}>Go home</button>
        </div>
      )}
      <div className="tools">
        {children}
        {onOutside && (
          <button type="button" className="tool" aria-label={isOutside ? "Go home" : "Go outside"} aria-keyshortcuts="o" title={isOutside ? "Go home (O)" : "Go outside (O)"} onClick={onOutside}>
            <svg viewBox="0 0 9 9" width="18" height="18" shapeRendering="crispEdges" aria-hidden="true"><path d={isOutside ? "M4 0h1v1h1v1h1v1h1v1h1v1h-1v4h-3v-3h-1v3h-3v-4h-1v-1h1v-1h1v-1h1v-1h1z" : "M0 0h5v2h-1v-1h-3v7h3v-1h1v2h-5zM3 4h3v-2h1v1h1v1h1v1h-1v1h-1v1h-1v-2h-3z"} /></svg>
          </button>
        )}
        <FullScreen />
        <button type="button" className="tool menu-button" aria-label="Menu" aria-expanded={isMenuOpen} aria-keyshortcuts="m" title="Menu (M)" onClick={onMenu}>
          <svg viewBox="0 0 9 9" width="18" height="18" shapeRendering="crispEdges" aria-hidden="true"><path d="M0 1h9v1h-9zM0 4h9v1h-9zM0 7h9v1h-9z" /></svg>
          <span>Menu</span>
        </button>
      </div>
      {lesson}
      <div className="stock">
        <button type="button" aria-label={`Your lamp: ${s.oil.leftMs > 0 ? `${hours(s.oil.leftMs)} of oil` : "no oil left"}`} data-low={s.oil.share < 0.2} onClick={onLamp}>
          <Flask share={s.oil.share} /><b>{s.oil.leftMs > 0 ? hours(s.oil.leftMs) : "No oil"}</b>
        </button>
        <button type="button" aria-label={`Your tea shop: leaves for ${amount(s.shop.leavesLeft)} guests, ${amount(s.coins)} coins`} data-low={s.shop.leavesLeft === 0} onClick={onShop}>
          <img src={leaf} width="24" height="24" alt="" /><b>{amount(s.shop.leavesLeft)}</b>
          <Coins amount={s.coins} />
        </button>
      </div>
    </div>
  );
}

/** Not every browser can do it, iPhones for example. Then there's no button. */
function FullScreen() {
  const [isFull, setFull] = useState(false);
  useEffect(() => {
    const look = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", look);
    return () => document.removeEventListener("fullscreenchange", look);
  }, []);
  if (!document.fullscreenEnabled) return null;
  return (
    <button type="button" className="tool" aria-pressed={isFull} aria-label="Full screen" aria-keyshortcuts="f" title="Full screen (F)" onClick={toggleFullScreen}>
      <svg viewBox="0 0 9 9" width="18" height="18" shapeRendering="crispEdges" aria-hidden="true"><path d={isFull ? "M2 0h1v3h-3v-1h2zM6 0h1v2h2v1h-3zM0 6h3v3h-1v-2h-2zM6 6h3v1h-2v2h-1z" : "M0 0h3v1h-2v2h-1zM6 0h3v3h-1v-2h-2zM0 6h1v2h2v1h-3zM8 6h1v3h-3v-1h2z"} /></svg>
    </button>
  );
}

export function toggleFullScreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {}); // the browser may say no, and then it stays as it is
}
