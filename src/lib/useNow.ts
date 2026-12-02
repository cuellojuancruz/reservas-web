import { useEffect, useState } from "react";

/**
 * Hora actual que se actualiza sola. Leer `Date.now()` directo en el render
 * hace que el componente no sea puro; con esto, "próximos" y "finalizados"
 * se recalculan cuando pasa el tiempo aunque no cambie otra cosa.
 */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
