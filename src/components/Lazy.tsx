import { Suspense, type ReactNode } from "react";
import { Spinner } from "./ui";

/** Muestra un spinner mientras se descarga el código de una ruta lazy. */
export function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Spinner />}>{children}</Suspense>;
}
