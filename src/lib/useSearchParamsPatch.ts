import { useCallback, useLayoutEffect, useRef } from "react";
import { useSearchParams } from "react-router";

type Patch = Record<string, string | null>;

/**
 * Lee los parámetros de la URL y los actualiza de a partes (`null` borra la clave).
 *
 * El `setSearchParams((prev) => …)` de React Router toma `prev` del último render: dos
 * cambios antes de que React vuelva a renderizar (elegir servicio y día con dos clics
 * rápidos) partían de la misma URL y el segundo pisaba al primero. Acá cada cambio parte del
 * resultado del anterior, guardado en una ref.
 */
export function useSearchParamsPatch() {
  const [params, setParams] = useSearchParams();
  const latest = useRef(params);
  // Lo que venga de afuera (atrás/adelante, un link) también pasa a ser la última versión.
  useLayoutEffect(() => {
    latest.current = params;
  }, [params]);

  const patch = useCallback(
    (changes: Patch) => {
      const next = new URLSearchParams(latest.current);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      latest.current = next;
      setParams(next, { replace: true });
    },
    [setParams],
  );

  return [params, patch] as const;
}
