// src/components/Lesson.jsx: how to play something yourself, one step at a time, while you're doing it. It can be
// skipped at any point.
const LESSONS = {
  tea_ceremony: {
    title: "How to make tea",
    steps: [
      "Tap the teapot. Your student puts in the leaves and gets hot water.",
      "Now tap the guest who's waiting. He brings the pot over and pours.",
      "Once the cup is empty, tap it, and then the sink. Every guest wants a clean one.",
    ],
    end: "That's all. Whenever you stop tapping, he goes on by himself, and your guests pay the same either way.",
  },
};

/** @param done how many steps are done */
export function Lesson({ id, done, onClose }) {
  const { title, steps, end } = LESSONS[id];
  const isOver = done >= steps.length;
  return (
    <section className="lesson" aria-label={title}>
      <p role="status"><b>{isOver ? "Well done" : `${title}, ${done + 1} of ${steps.length}`}</b><span>{isOver ? end : steps[done]}</span></p>
      <button type="button" className={isOver ? "primary" : "quiet"} onClick={onClose}>{isOver ? "Got it" : "Skip"}</button>
    </section>
  );
}
