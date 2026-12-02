import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "./schema";

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:3000";

/** Error de la API con el formato `{ error: { code, message } }`. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// --- token ---------------------------------------------------------------
// Se guarda en localStorage para sobrevivir recargas. La API usa Bearer tokens
// (no cookies), así que no hay CSRF; el riesgo a mitigar es XSS, y React escapa
// todo el contenido por defecto.

const TOKEN_KEY = "reservas.token";
const listeners = new Set<() => void>();

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set(token: string | null) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

const authMiddleware: Middleware = {
  onRequest({ request }) {
    const token = tokenStore.get();
    if (token) request.headers.set("Authorization", `Bearer ${token}`);
    return request;
  },
  onResponse({ response }) {
    // Token vencido o inválido: se cierra la sesión.
    if (response.status === 401 && tokenStore.get()) tokenStore.set(null);
    return response;
  },
};

export const api = createClient<paths>({
  baseUrl: API_URL,
  // Se resuelve `fetch` en cada llamada (no al importar el módulo) para que los
  // interceptores de los tests (MSW) y cualquier polyfill posterior funcionen.
  fetch: (request) => globalThis.fetch(request),
});
api.use(authMiddleware);

/**
 * Convierte el resultado de openapi-fetch en "data o excepción", que es lo
 * que esperan TanStack Query y los try/catch de los formularios.
 */
export async function unwrap<T>(promise: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  let result: Awaited<typeof promise>;
  try {
    result = await promise;
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "No se pudo conectar con el servidor. Revisá tu conexión.");
  }
  const { data, error, response } = result;
  if (response.ok) return data as T;

  const body = error as { error?: { code?: string; message?: string } } | undefined;
  throw new ApiError(
    response.status,
    body?.error?.code ?? "UNKNOWN",
    body?.error?.message ?? `Error ${response.status}`,
  );
}

// Tipos de dominio derivados del contrato OpenAPI: si la API cambia, `pnpm gen:api`
// regenera schema.d.ts y el compilador marca todo lo que haya que ajustar.
type Json<T> = T extends { content: { "application/json": infer B } } ? B : never;

export type Business = Json<paths["/businesses/{slug}"]["get"]["responses"]["200"]>;
export type BusinessSummary = Json<paths["/businesses"]["get"]["responses"]["200"]>["businesses"][number];
export type Service = Business["services"][number];
export type Rule = Business["rules"][number];
export type Booking = Json<paths["/me/bookings"]["get"]["responses"]["200"]>["bookings"][number];
export type User = Json<paths["/auth/me"]["get"]["responses"]["200"]>;
export type OwnedBusiness = Json<paths["/me/businesses"]["get"]["responses"]["200"]>["businesses"][number];
