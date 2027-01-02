// src/exchange/lesson.js: how to trade, one step at a time, while you're doing it. It only watches what happens. Who shows
// it can be anybody: for now that's tools/exchange/.

/** Each step is over once this happens. `next` has a button of its own, because there's only something to read. */
const STEPS = [
  { until: "look", text: "Tap something you could buy. The screen shows its price, one candle a day: blue went up, pink went down." },
  { until: "buy", text: "Now write your slip: +5 puts five of it on there. You haven't paid yet." },
  { until: "bell", text: "Ring the bell. When the fuse has burned down, all slips count at the same new price." },
  { until: "next", text: "The news says why: it's always what people did that night. Drained lamps make oil expensive." },
  { until: "sell", text: "Waiting costs nothing. Once it's high enough for you, put -5 on the slip and ring again." },
];
const END = "You can only lose what you paid. But keep changing your mind, and the cat throws the bucket.";

/** @param onChange hears { title, text, step, isOver } whenever there's something new to say, and null once it's closed */
export function createLesson(onChange) {
  let done = 0;
  const tell = () => {
    const isOver = done === STEPS.length;
    onChange({
      step: done, isOver, hasNext: STEPS[done]?.until === "next",
      title: isOver ? "That's all" : `How to trade, ${done + 1} of ${STEPS.length}`, text: isOver ? END : STEPS[done].text,
    });
  };
  tell();
  return {
    /** @param what "look", "buy", "bell", "next" or "sell". Whoever does a later one already knows what comes before it */
    hear(what) {
      const at = STEPS.findIndex(({ until }) => until === what);
      if (at < done || (what === "bell" && done < 2)) return; // without anything on the slip the bell teaches nothing
      done = at + 1;
      tell();
    },
    close: () => onChange(null),
  };
}
