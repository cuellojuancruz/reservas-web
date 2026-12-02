/**
 * Utilidades de calendario con zonas horarias, sin librerías.
 *
 * Las fechas "de calendario" se manejan como strings YYYY-MM-DD (dateKey) y las
 * conversiones a instantes UTC se hacen con Intl, que conoce las reglas de
 * horario de verano de cada zona.
 */
import { localDateKey } from "./format";

const parse = (key: string) => key.split("-").map(Number) as [number, number, number];

/** Suma días a una fecha YYYY-MM-DD (aritmética a mediodía UTC: nunca cruza un cambio de fecha). */
export function addDays(key: string, days: number): string {
  const [y, m, d] = parse(key);
  return new Date(Date.UTC(y, m - 1, d + days, 12)).toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado. */
export function weekdayOf(key: string): number {
  return new Date(`${key}T12:00:00Z`).getUTCDay();
}

/** Lunes de la semana que contiene `key`. */
export function startOfWeek(key: string): string {
  return addDays(key, -((weekdayOf(key) + 6) % 7));
}

export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Diferencia (ms) entre la hora de pared de `tz` y UTC en un instante dado. */
function tzOffsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/**
 * Instante UTC de una hora de pared en una zona: "lunes 7/12 a las 09:00 en Buenos Aires".
 * Se corrige el offset dos veces para que los días con cambio de horario den bien.
 */
export function zonedTimeToUtc(key: string, minutes: number, timeZone: string): Date {
  const [y, m, d] = parse(key);
  const wall = Date.UTC(y, m - 1, d, 0, minutes);
  let utc = wall - tzOffsetMs(wall, timeZone);
  utc = wall - tzOffsetMs(utc, timeZone);
  return new Date(utc);
}

/** Minutos desde la medianoche local (en `tz`) de un instante. */
export function localMinutes(iso: string, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return get("hour") * 60 + get("minute");
}

export function todayKey(timeZone: string, now = new Date()): string {
  return localDateKey(now, timeZone);
}

/** "1 – 7 de diciembre de 2026" o "29 de diciembre – 4 de enero de 2027" */
export function formatWeekRange(monday: string): string {
  const sunday = addDays(monday, 6);
  const fmt = (key: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...opts }).format(new Date(`${key}T12:00:00Z`));
  const sameMonth = monday.slice(0, 7) === sunday.slice(0, 7);
  const start = sameMonth ? fmt(monday, { day: "numeric" }) : fmt(monday, { day: "numeric", month: "long" });
  return `${start} – ${fmt(sunday, { day: "numeric", month: "long", year: "numeric" })}`;
}
