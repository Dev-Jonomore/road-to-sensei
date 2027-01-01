// src/scene/City.jsx: what's outside the round window. Purely decorative.
import { memo } from "react";
import { viewBox } from "./canvas.js";

// Repeatable "random" numbers, so the skyline is the same on every visit.
function createRng(seed) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

const GROUND = 410;
const LIGHTS = ["#ffd9a0", "#ffc47a", "#9fe3e6", "#f7a8c4"];

function tower([x, width, height], seed, density) {
  const random = createRng(seed);
  const windows = [];
  for (let wy = GROUND - height + 10; wy < GROUND - 12; wy += 11) {
    for (let wx = x + 6; wx < x + width - 7; wx += 9) {
      if (random() < density) windows.push({ wx, wy, fill: LIGHTS[Math.floor(random() * LIGHTS.length)], dim: random() });
    }
  }
  return { x, width, height, windows };
}

const FAR = [[215, 46, 150], [268, 34, 205], [308, 52, 165], [366, 40, 230], [412, 58, 180], [476, 36, 240], [518, 64, 170]];
const NEAR = [[212, 62, 205], [280, 44, 120], [330, 60, 95], [396, 52, 82], [452, 46, 125], [504, 34, 230], [542, 50, 150]]
  .map((shape, i) => tower(shape, 97 + i * 131, 0.44));

function Sign({ x, y, text, color, size = 19, vertical = true }) {
  const letters = [...text];
  const width = vertical ? size + 10 : letters.length * size + 12;
  const height = vertical ? letters.length * (size + 3) + 10 : size + 10;
  return (
    <g className="sign" style={{ color }}>
      <rect x={x} y={y} width={width} height={height} rx="3" fill="#0a0c1a" stroke="currentColor" strokeWidth="1.6" />
      {letters.map((letter, i) => (
        <text
          key={i}
          x={vertical ? x + width / 2 : x + 6 + size * (i + 0.5)}
          y={vertical ? y + 5 + size * 0.86 + i * (size + 3) : y + 5 + size * 0.86}
          fontSize={size}
          textAnchor="middle"
          fill="currentColor"
        >
          {letter}
        </text>
      ))}
    </g>
  );
}

export const City = memo(function City() {
  return (
    <svg className="layer" viewBox={viewBox} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1230" />
          <stop offset="0.5" stopColor="#232355" />
          <stop offset="0.8" stopColor="#5b2f6b" />
          <stop offset="1" stopColor="#a8486f" />
        </linearGradient>
        <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff7fa5" stopOpacity="0" />
          <stop offset="1" stopColor="#ff7fa5" stopOpacity="0.34" />
        </linearGradient>
        <radialGradient id="moonlight">
          <stop offset="0" stopColor="#ffe9c9" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffe9c9" stopOpacity="0" />
        </radialGradient>
        <filter id="neon" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="5" result="glow" />
          <feMerge><feMergeNode in="glow" /><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      <rect x="200" y="30" width="400" height="400" fill="url(#sky)" />
      <circle cx="446" cy="112" r="62" fill="url(#moonlight)" />
      <circle cx="446" cy="112" r="21" fill="#ffeed3" />

      <g fill="#2a2a5e">
        {FAR.map(([x, width, height]) => <rect key={x} x={x} y={GROUND - height} width={width} height={height} />)}
        <rect x="384" y="158" width="3" height="24" />
        <rect x="493" y="140" width="3" height="32" />
      </g>
      <circle className="beacon" cx="494.5" cy="139" r="2.4" fill="#ff5a5a" />
      <rect x="200" y="240" width="400" height="170" fill="url(#haze)" />

      {NEAR.map(({ x, width, height, windows }) => (
        <g key={x}>
          <rect x={x} y={GROUND - height} width={width} height={height} fill="#12142f" />
          {windows.map(({ wx, wy, fill, dim }) => (
            <rect key={`${wx}-${wy}`} x={wx} y={wy} width="4" height="5.5" fill={fill} opacity={0.35 + dim * 0.55} />
          ))}
        </g>
      ))}

      <g filter="url(#neon)">
        <Sign x={250} y={214} text="茶屋" color="#ff7d9c" />
        <Sign x={508} y={196} text="音楽" color="#6fe7ea" />
        <Sign x={462} y={282} text="湯" color="#ffc46b" size={22} />
        <Sign x={268} y={310} text="ラーメン" color="#ffb37a" size={13} vertical={false} />
      </g>

      <rect x="200" y="352" width="400" height="5" fill="#0a0b1c" />
      <g className="train">
        <rect x="0" y="336" width="150" height="15" rx="4" fill="#1b1e42" />
        {Array.from({ length: 12 }, (_, i) => <rect key={i} x={7 + i * 12} y="340" width="8" height="6" rx="1" fill="#ffe2ad" />)}
      </g>
      <rect x="200" y="357" width="400" height="60" fill="#0c0d20" />
    </svg>
  );
});
