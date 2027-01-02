// tools/art/main.jsx: the art desk. Shows every scene in every state, and updates as you save a file.
// Open it with `npm run art`. It's only for working on the art: the build leaves it out.
import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ACTIVITIES, HOUR, LAMP } from "../../shared/rules.js";
import { SKINS } from "../../shared/skins.js";
import { VIEW, viewBox } from "../../src/scene/canvas.js";
import { BELTS } from "../../src/scene/pixel/belts.js";
import { PixelScene } from "../../src/scene/PixelScene.jsx";
import { Scene } from "../../src/scene/Scene.jsx";
import "@fontsource/zen-maru-gothic/latin-400.css";
import "@fontsource/zen-maru-gothic/latin-700.css";
import "../../src/lettering.js";
import "../../src/styles.css";
import "./art.css";

const SEASONS = ["winter", "spring", "summer", "autumn"];
const SCREENS = [
  { name: "Phone", width: 390, height: 400, zoom: 1 },
  { name: "Computer", width: 864, height: 820, zoom: 0.62 },
  { name: "Wide screen", width: 1424, height: 1000, zoom: 0.5 },
];

function ArtDesk() {
  const [activityId, setActivityId] = useState(Object.keys(ACTIVITIES)[0]);
  const [season, setSeason] = useState("winter");
  const [left, setLeft] = useState(60); // percent of the oil that's left
  const [until, setUntil] = useState(0); // a drop in this means somebody's cat was there
  const [belt, setBelt] = useState("white");
  const [skin, setSkin] = useState("student");
  const [asleep, setAsleep] = useState(false);
  const [drawn, setDrawn] = useState(false); // the earlier scene, drawn as SVG; guides and Save as SVG are for that one
  const [guides, setGuides] = useState(false);
  const first = useRef(null);

  const View = drawn ? Scene : PixelScene;
  const scene = {
    season,
    belt,
    skin,
    asleep,
    oil: { share: left / 100, until },
  };

  return (
    <main className="desk">
      <h1>Art desk</h1>
      <p>Save a file in <code>src/scene/</code> and it changes here straight away.</p>

      <form className="controls">
        <Choice label="Activity" value={activityId} onChange={setActivityId} options={Object.keys(ACTIVITIES)} />
        <Choice label="Season" value={season} onChange={setSeason} options={SEASONS} />
        <label>
          {left > 0 ? `Lamp: ${((left / 100) * (LAMP.TANKS[0].holdsMs / HOUR)).toFixed(1)}h of oil left` : "Lamp: no oil left"}
          <input type="range" min="0" max="100" value={left} onChange={(event) => setLeft(Number(event.target.value))} />
        </label>
        <button type="button" className="quiet" disabled={drawn} onClick={() => { setLeft(Math.max(0, left - 17)); setUntil(until - HOUR); }}>Send the cat</button>
        <Choice label="Belt" value={belt} onChange={setBelt} options={Object.keys(BELTS)} />
        <Choice label="Skin" value={skin} onChange={setSkin} options={Object.keys(SKINS)} />
        <label className="check">
          <input type="checkbox" checked={asleep} onChange={(event) => setAsleep(event.target.checked)} />
          Asleep
        </label>
        <label className="check">
          <input type="checkbox" checked={drawn} onChange={(event) => setDrawn(event.target.checked)} />
          Drawn version
        </label>
        <label className="check">
          <input type="checkbox" checked={guides} onChange={(event) => setGuides(event.target.checked)} />
          Show guides
        </label>
        <button type="button" className="primary" disabled={!drawn} onClick={() => saveAsSvg(first.current, activityId)}>Save as SVG</button>
      </form>

      <div className="screens">
        {SCREENS.map(({ name, width, height, zoom }, i) => (
          <figure key={name}>
            <div ref={i === 0 ? first : undefined} className="frame" style={{ width, height, zoom }}>
              <View activityId={activityId} {...scene} />
              {drawn && guides && <Guides />}
            </div>
            <figcaption>{name}, {width} × {height}</figcaption>
          </figure>
        ))}
      </div>

      <h2>Every activity</h2>
      <div className="screens">
        {Object.entries(ACTIVITIES).map(([id, { name }]) => (
          <figure key={id}>
            <div className="frame" style={{ width: 390, height: 300 }}><View activityId={id} {...scene} /></div>
            <figcaption>{name}</figcaption>
          </figure>
        ))}
      </div>

      <h2>Everybody</h2>
      <div className="screens">
        {Object.entries(SKINS).map(([id, { name }]) => (
          <figure key={id}>
            <div className="frame" style={{ width: 390, height: 300 }}><PixelScene activityId={activityId} {...scene} skin={id} /></div>
            <figcaption>{name}</figcaption>
          </figure>
        ))}
      </div>

      <h2>Pictures</h2>
      <div className="screens">
        {Object.entries(ACTIVITIES).filter(([, { art }]) => art).map(([id, { name, art }]) => (
          <figure key={id}><img src={art} alt="" width="390" /><figcaption>{name} in Discord: public{art}</figcaption></figure>
        ))}
        <figure><img src="/icon.svg" alt="" width="120" /><figcaption>App icon: public/icon.svg</figcaption></figure>
      </div>
    </main>
  );
}

function Choice({ label, value, onChange, options }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option} value={option}>{ACTIVITIES[option]?.name ?? option}</option>)}
      </select>
    </label>
  );
}

/** The measurements that matter when drawing. */
function Guides() {
  return (
    <svg className="layer guides" viewBox={viewBox} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g id="guides" fill="none" stroke="#3dff9e" strokeWidth="2" strokeDasharray="8 6">
        <path d={`M90 ${VIEW.y}V${VIEW.height}M710 ${VIEW.y}V${VIEW.height}`} />
        <path d={`M${VIEW.x} 470H${VIEW.x + VIEW.width}`} />
        <ellipse cx="400" cy="545" rx="130" ry="16" />
      </g>
      <g fill="#3dff9e" fontSize="15">
        <text x="98" y="48">Phones see between these lines</text>
        <text x="98" y="488">Floor starts here</text>
        <text x="330" y="580">Figures stand here</text>
      </g>
    </svg>
  );
}

/** Saves the scene as one file that Figma, Illustrator and Inkscape can open and edit. */
function saveAsSvg(frame, activityId) {
  const layers = [...frame.querySelectorAll("svg.layer")].map((svg, i) =>
    `<g id="${["city", "room-and-figure", "guides"][i]}">${svg.innerHTML}</g>`);
  const file = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${VIEW.width}" height="${VIEW.height}">
<style>.sign text{font-family:DotGothic16}.hanging text{font-family:"Yuji Boku"}</style>
${layers.join("\n").replaceAll("var(--accent)", ACTIVITIES[activityId].color)}
</svg>`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([file], { type: "image/svg+xml" }));
  link.download = `${activityId}.svg`;
  link.click();
  URL.revokeObjectURL(link.href);
}

createRoot(document.getElementById("root")).render(<ArtDesk />);
