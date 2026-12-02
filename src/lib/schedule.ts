import type { Rule } from "../api/client";
import { hhmmToMinutes, minutesToHHMM } from "./format";

export interface Range {
  start: string; // "HH:MM"
  end: string;
}

/** Horario semanal: índice 0 = domingo … 6 = sábado. */
export type WeekSchedule = Range[][];

export function fromRules(rules: Rule[]): WeekSchedule {
  const week: WeekSchedule = Array.from({ length: 7 }, () => []);
  for (const r of [...rules].sort((a, b) => a.startMinute - b.startMinute)) {
    week[r.weekday]?.push({ start: minutesToHHMM(r.startMinute), end: minutesToHHMM(r.endMinute) });
  }
  return week;
}

export function toRules(week: WeekSchedule): Rule[] {
  return week.flatMap((ranges, weekday) =>
    ranges.map((r) => ({ weekday, startMinute: hhmmToMinutes(r.start), endMinute: hhmmToMinutes(r.end) })),
  );
}

/**
 * Valida un día: cada franja tiene que terminar después de empezar y no puede
 * pisarse con otra. Es la misma regla que aplica la API, chequeada antes de
 * enviar para dar feedback inmediato.
 */
export function validateDay(ranges: Range[]): string | null {
  for (const r of ranges) {
    if (!r.start || !r.end) return "Completá las horas";
    if (hhmmToMinutes(r.end) <= hhmmToMinutes(r.start))
      return "La hora de cierre tiene que ser posterior a la de apertura";
  }
  const sorted = [...ranges].sort((a, b) => hhmmToMinutes(a.start) - hhmmToMinutes(b.start));
  for (let i = 1; i < sorted.length; i++) {
    if (hhmmToMinutes(sorted[i]!.start) < hhmmToMinutes(sorted[i - 1]!.end)) return "Hay franjas que se superponen";
  }
  return null;
}

export function validateWeek(week: WeekSchedule): (string | null)[] {
  return week.map(validateDay);
}
