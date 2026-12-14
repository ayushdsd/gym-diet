import { useEffect, useState } from "react";

/** True once `active` has stayed true for `delayMs` (used to explain a sleeping server). */
export function useSlowHint(active: boolean, delayMs = 5000): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), delayMs);
    return () => clearTimeout(t);
  }, [active, delayMs]);
  return slow;
}

export const WAKING_SERVER_TEXT =
  "Waking up the server. The first request after a while can take up to a minute.";
