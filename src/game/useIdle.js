import { useEffect, useState } from "react";

const SIGNS_OF_LIFE = ["pointermove", "pointerdown", "keydown", "wheel", "focusin"];

/** True once nobody has touched anything for this long. */
export function useIdle(afterMs) {
  const [isIdle, setIdle] = useState(false);
  useEffect(() => {
    let timer;
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), afterMs);
    };
    SIGNS_OF_LIFE.forEach((name) => window.addEventListener(name, wake, { passive: true }));
    wake();
    return () => {
      clearTimeout(timer);
      SIGNS_OF_LIFE.forEach((name) => window.removeEventListener(name, wake));
    };
  }, [afterMs]);
  return isIdle;
}
