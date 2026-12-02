/**
 * Formateo de fechas y precios.
 *
 * Regla clave: los horarios se muestran SIEMPRE en la zona horaria del negocio,
 * no en la del navegador. Un turno a las 10:00 en Buenos Aires tiene que decir
 * "10:00" aunque quien lo mire esté en Madrid.
 */

const LOCALE = "es-AR";

/** "10:30" */
export function formatTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
    new Date(iso),
  );
}

/** "lunes 7 de diciembre" */
export function formatLongDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, weekday: "long", day: "numeric", month: "long" }).format(
    new Date(iso),
  );
}

/** Fecha local YYYY-MM-DD de un instante en una zona horaria. */
export function localDateKey(date: Date, timeZone: string): string {
  // en-CA formatea como YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/**
 * Próximos `count` días (YYYY-MM-DD) empezando por hoy en la zona del negocio.
 * Se calcula a mediodía UTC para que sumar días nunca cruce un cambio de fecha.
 */
export function nextDays(count: number, timeZone: string, now = new Date()): string[] {
  const [y, m, d] = localDateKey(now, timeZone).split("-").map(Number) as [number, number, number];
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - 1, d + i, 12)).toISOString().slice(0, 10));
}

/** Partes de una fecha YYYY-MM-DD para mostrar en el selector de días. */
export function dayParts(dateKey: string) {
  const date = new Date(`${dateKey}T12:00:00Z`);
  const fmt = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", ...opts }).format(date);
  return {
    weekday: fmt({ weekday: "short" }).replace(".", ""),
    day: fmt({ day: "numeric" }),
    month: fmt({ month: "short" }).replace(".", ""),
    long: fmt({ weekday: "long", day: "numeric", month: "long" }),
  };
}

/** Los precios viajan en centavos para evitar errores de punto flotante. */
export function formatPrice(cents: number): string {
  return new Intl.NumberFormat(LOCALE, { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(
    cents / 100,
  );
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rest = min % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

// --- minutos <-> "HH:MM" para el editor de horarios ----------------------

export function minutesToHHMM(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export function hhmmToMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;

/** "Barbería Centro" -> "barberia-centro" */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
