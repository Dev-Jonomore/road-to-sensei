// src/scene/figures.jsx: who's training, as a silhouette in front of the window. Each activity can
// have its own; any without one uses the kneeling figure, so a new activity works before it has art.

const INK = "#0e0b14";
const FOLD = "#272033";

const oval = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0-${rx * 2} 0Z`;

/** Joins shapes into one dark figure with a single neon edge from the window light. */
function Lit({ shapes, children }) {
  return (
    <>
      <g fill="none" stroke="url(#rim)" strokeWidth="5" strokeLinejoin="round">
        {shapes.map((d) => <path key={d} d={d} />)}
      </g>
      <g fill={INK}>{shapes.map((d) => <path key={d} d={d} />)}</g>
      {children}
    </>
  );
}

const Fold = ({ d }) => <path d={d} fill="none" stroke={FOLD} strokeWidth="3" strokeLinecap="round" />;
const Sash = ({ d, width = 4 }) => (
  <path d={d} fill="none" stroke="var(--accent)" strokeWidth={width} strokeLinecap="round" opacity="0.8" />
);

/** A student kneeling the way people sit in a dojo, sword laid down beside them. */
function Kneeling() {
  return (
    <g>
      <path d="M262 546 500 556" stroke="url(#rim)" strokeWidth="9" strokeLinecap="round" />
      <path d="M262 546 500 556" stroke="#3a2a3c" strokeWidth="6" strokeLinecap="round" />
      <path d="M262 546 312 548" stroke="#8d6a52" strokeWidth="6" strokeLinecap="round" />
      <path d="M314 541l-1 14" stroke="#c9a06c" strokeWidth="4" strokeLinecap="round" />
      <g className="breathing">
        <Lit
          shapes={[
            oval(408, 320, 17, 21), "M394 306C384 298 372 300 366 309C361 318 364 334 358 345C368 343 376 334 377 322C378 315 384 312 392 316Z",
            "M398 336h15v20h-15Z",
            "M396 348C374 353 360 367 354 392C347 424 346 456 349 484H448C447 456 448 426 444 394C440 368 430 353 415 348Z",
            "M350 470C334 482 328 502 333 516C336 525 344 528 356 529C396 532 450 532 486 528C500 526 505 514 498 503C486 486 464 478 440 472Z",
            "M404 366C418 358 434 364 439 378C446 402 452 424 462 442C468 447 476 450 480 457C484 466 478 474 468 474C456 474 446 468 440 460C424 438 410 412 403 388Z",
          ]}
        >
          <Fold d="M392 366c-6 26-9 52-8 78" />
          <Fold d="M350 514c38 6 96 7 142 2" />
          <Sash d="M350 462c26 7 58 8 84 4" width={5} />
        </Lit>
      </g>
    </g>
  );
}

function Swordsman() {
  return (
    <g>
      <g className="swing">
        <path d="M446 335 474 318" stroke="#5a4450" strokeWidth="7" strokeLinecap="round" />
        <path d="M474 318C520 292 566 268 612 236" fill="none" stroke="url(#rim)" strokeWidth="6" strokeLinecap="round" />
        <path d="M474 318C520 292 566 268 612 236" fill="none" stroke="#dcecf2" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M469 313l9 12" stroke="#c9a06c" strokeWidth="4" strokeLinecap="round" />
        <Lit shapes={["M386 292C404 285 424 292 432 304L464 317C472 321 474 331 469 337C464 342 457 343 450 340L412 328L380 336Z"]} />
      </g>
      <Lit
        shapes={[
          oval(394, 251, 16, 20), oval(375, 225, 8, 6.5), "M378 228l10 10 6-6-10-9Z",
          "M386 266h15v20h-15Z",
          "M374 280C356 286 347 298 346 317C345 343 351 367 357 392H427C435 367 441 341 439 319C438 300 428 287 413 281Z",
          "M355 384C347 430 328 486 309 536C306 544 310 549 317 549C338 551 356 550 373 548L392 468L420 548C440 551 460 551 480 548C487 547 490 542 487 535C466 488 443 436 429 384Z",
        ]}
      >
        <Fold d="M380 290c8 30 12 62 12 94" />
        <Fold d="M368 404c-4 36-15 82-31 132m60-132c0 20-2 38-6 58m28-58c8 38 24 82 43 132" />
        <Sash d="M357 391c22 5 48 5 70 0" width={7} />
      </Lit>
    </g>
  );
}

const JARS = [462, 503, 544, 585];

/** @param done share of the lamp's oil that has burned. Jars fill as it burns. */
function TeaMaker({ done }) {
  const filled = Math.floor(done * (JARS.length + 0.999));
  return (
    <g>
      <g className="breathing">
        <Lit
          shapes={[
            oval(352, 342, 17, 21), oval(333, 316, 8, 6.5), "M336 319l9 9 6-6-9-8Z",
            "M343 358h15v18h-15Z",
            "M340 370C320 376 308 392 304 416C299 446 299 470 302 494H400C397 462 397 430 389 404C384 385 374 375 361 370Z",
            "M302 484C286 493 281 511 285 523C287 531 294 534 304 535C344 538 392 538 430 534C443 532 447 521 440 510C429 495 410 489 394 484Z",
            "M352 394C366 387 381 394 388 406L434 419C442 422 446 430 443 437C440 444 433 446 427 445L372 435Z",
          ]}
        >
          <Fold d="M346 390c2 20 6 36 13 50" />
          <Fold d="M298 520c34 6 82 7 126 3" />
          <Sash d="M305 474c26 7 62 8 91 4" width={5} />
        </Lit>
      </g>
      <g className="ladle">
        <path d="M433 433 492 416" stroke="#b98f62" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M484 411h17v9c0 5-4 8-8.5 8s-8.5-3-8.5-8Z" fill="#8a6743" />
      </g>
      {JARS.map((x, i) => <Jar key={x} x={x} full={i < filled} />)}
    </g>
  );
}

function Jar({ x, full }) {
  return (
    <g transform={`translate(${x} 494)`}>
      <path d="M6 8c-5 5-7 12-7 20 0 13 7 22 19 22s19-9 19-22c0-8-2-15-7-20Z" fill="#3a3550" stroke="#6a6288" strokeWidth="1.5" />
      <path d="M3 25c5 3 25 3 30 0" stroke="#57506f" strokeWidth="1.5" fill="none" />
      {full ? (
        <>
          <ellipse cx="18" cy="7" rx="14" ry="4" fill="#c39a6b" />
          <circle cx="18" cy="3" r="2.5" fill="#e0bc90" />
        </>
      ) : <ellipse cx="18" cy="8" rx="12.5" ry="3.5" fill="#0c0a12" stroke="#6a6288" />}
    </g>
  );
}

const FIGURES = { meditation: Kneeling, martial_arts: Swordsman, tea_ceremony: TeaMaker };

/** @param done share of the lamp's oil that has burned */
export function Figure({ activityId, done }) {
  const Chosen = FIGURES[activityId] ?? Kneeling;
  return <Chosen done={done} />;
}
