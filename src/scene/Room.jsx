// src/scene/Room.jsx: the dojo around the window.
import { ACTIVITIES } from "../../shared/rules.js";
import { viewBox } from "./canvas.js";
import { Figure } from "./figures.jsx";

const WINDOW = { x: 400, y: 226, r: 176 };
const WALL = `M-200 0H1000V470H-200Z M${WINDOW.x - WINDOW.r} ${WINDOW.y}a${WINDOW.r} ${WINDOW.r} 0 1 0 ${WINDOW.r * 2} 0a${WINDOW.r} ${WINDOW.r} 0 1 0 -${WINDOW.r * 2} 0Z`;

/** @param done share of the current stick that has burned */
export function Room({ activityId, done }) {
  return (
    <svg className="layer" viewBox={viewBox} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#17121c" /><stop offset="1" stopColor="#2a2029" />
        </linearGradient>
        <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b3a2c" /><stop offset="1" stopColor="#1f1f1a" />
        </linearGradient>
        <linearGradient id="rim" gradientUnits="userSpaceOnUse" x1="290" y1="0" x2="510" y2="0">
          <stop offset="0" stopColor="#6fe7ea" /><stop offset="0.5" stopColor="#8e86d8" /><stop offset="1" stopColor="#ff8fb0" />
        </linearGradient>
        <radialGradient id="reflection">
          <stop offset="0" stopColor="#f48bb0" stopOpacity="0.42" /><stop offset="1" stopColor="#6a6fd0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lamplight">
          <stop offset="0" stopColor="#ffb566" stopOpacity="0.55" /><stop offset="1" stopColor="#ff9a4d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lantern" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd9a1" /><stop offset="0.6" stopColor="#ffb763" /><stop offset="1" stopColor="#e88d3e" />
        </linearGradient>
      </defs>

      <path d={WALL} fill="url(#wall)" fillRule="evenodd" />
      <g fill="none" stroke="#2c1d19">
        <path d={`M${WINDOW.x - 104} 84V368M${WINDOW.x + 104} 84V368M238 150H562`} strokeWidth="5" />
        <circle cx={WINDOW.x} cy={WINDOW.y} r={WINDOW.r + 6} strokeWidth="17" />
        <circle cx={WINDOW.x} cy={WINDOW.y} r={WINDOW.r - 2} stroke="#7b5440" strokeWidth="2" />
      </g>

      <rect x="-200" width="1200" height="24" fill="#2c1d19" /><rect x="-200" y="24" width="1200" height="3" fill="#54382c" />
      <rect x="62" width="26" height="470" fill="#2c1d19" /><rect x="712" width="26" height="470" fill="#2c1d19" />

      <g className="hanging">
        <path d="M150 74v-18" stroke="#7b5440" strokeWidth="2" />
        <rect x="118" y="74" width="64" height="7" rx="3" fill="#54382c" />
        <rect x="123" y="81" width="54" height="196" fill="#5a4450" />
        <rect x="129" y="98" width="42" height="156" fill="#e6d8bd" />
        <rect x="116" y="277" width="68" height="8" rx="4" fill="#54382c" />
        {[...ACTIVITIES[activityId].kanji].map((letter, i) => (
          <text key={i} x="150" y={148 + i * 58} fontSize="40" textAnchor="middle" fill="#2a211c">{letter}</text>
        ))}
      </g>

      <rect x="-200" y="470" width="1200" height="170" fill="url(#floor)" />
      <rect x="-200" y="462" width="1200" height="9" fill="#2c1d19" />
      <path d="M262 470 190 640M538 470l72 170M-14 470l-216 170M814 470l216 170" stroke="#17170f" strokeWidth="9" />
      <path d="M-200 548h1200" stroke="#17170f" strokeWidth="5" opacity="0.7" />
      <ellipse cx="400" cy="548" rx="250" ry="62" fill="url(#reflection)" />

      <g className="lamp">
        <ellipse className="lamp-glow" cx="662" cy="500" rx="190" ry="150" fill="url(#lamplight)" />
        <rect x="636" y="440" width="52" height="92" rx="3" fill="url(#lantern)" />
        <path d="M632 438h60M632 534h60M636 438v98M688 438v98M662 440v92M636 470h52M636 502h52" stroke="#3a261d" strokeWidth="3.500" />
      </g>

      <Figure activityId={activityId} done={done} />
    </svg>
  );
}
