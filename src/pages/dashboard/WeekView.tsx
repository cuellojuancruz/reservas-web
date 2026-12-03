import { clsx } from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import type { Booking, OwnedBusiness } from "../../api/client";
import { keys, useAgenda } from "../../api/queries";
import { Button, ErrorBox } from "../../components/ui";
import {
  addDays,
  formatWeekRange,
  localMinutes,
  startOfWeek,
  todayKey,
  weekDays,
  zonedTimeToUtc,
} from "../../lib/calendar";
import { dayParts, formatTime, localDateKey } from "../../lib/format";
import { useNow } from "../../lib/useNow";
import { isActive, isAwaitingPayment } from "../../lib/deposit";
import { BookingDialog } from "./BookingDialog";

/** Alto de una hora en la grilla, en px. */
const HOUR_PX = 64;

/**
 * Agenda semanal tipo Google Calendar, hecha a mano con CSS Grid.
 *
 * - Columnas = días (lunes a domingo), filas = horas.
 * - Cada turno se posiciona en absoluto según su hora de inicio y duración,
 *   calculadas en la zona horaria del negocio.
 * - Las franjas de atención se pintan de blanco; fuera de horario queda gris.
 */
export function WeekView({ business }: { business: OwnedBusiness }) {
  const tz = business.timezone;
  const now = useNow();
  const today = todayKey(tz, new Date(now));
  const [monday, setMonday] = useState(() => startOfWeek(todayKey(tz)));
  const [showCancelled, setShowCancelled] = useState(false);
  const [selected, setSelected] = useState<Booking | null>(null);

  const days = weekDays(monday);
  const from = zonedTimeToUtc(monday, 0, tz).toISOString();
  const to = zonedTimeToUtc(addDays(monday, 7), 0, tz).toISOString();
  const agenda = useAgenda(business.id, from, to);
  const listKey = [...keys.agenda(business.id), from, to] as const;

  const bookings = useMemo(
    () => (agenda.data ?? []).filter((b) => showCancelled || isActive(b, now)),
    [agenda.data, showCancelled, now],
  );

  // Rango de horas visible: el horario de atención, ampliado si hay turnos fuera de él.
  const [startHour, endHour] = useMemo(() => {
    const starts = business.rules.map((r) => r.startMinute);
    const ends = business.rules.map((r) => r.endMinute);
    for (const b of bookings) {
      starts.push(localMinutes(b.startsAt, tz));
      ends.push(localMinutes(b.startsAt, tz) + (Date.parse(b.endsAt) - Date.parse(b.startsAt)) / 60_000);
    }
    if (starts.length === 0) return [8, 20];
    return [Math.floor(Math.min(...starts) / 60), Math.ceil(Math.max(...ends) / 60)];
  }, [business.rules, bookings, tz]);

  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const gridHeight = hours.length * HOUR_PX;
  const toPx = (minutes: number) => ((minutes - startHour * 60) / 60) * HOUR_PX;

  const byDay = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookings) {
      const key = localDateKey(new Date(b.startsAt), tz);
      map.set(key, [...(map.get(key) ?? []), b]);
    }
    return map;
  }, [bookings, tz]);

  const weekTotal = bookings.filter((b) => isActive(b, now)).length;
  const nowMinutes = localMinutes(new Date(now).toISOString(), tz);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => setMonday(startOfWeek(today))}
            disabled={monday === startOfWeek(today)}
          >
            Hoy
          </Button>
          <div className="flex">
            <button
              type="button"
              onClick={() => setMonday((m) => addDays(m, -7))}
              className="rounded-l-lg p-2 ring-1 ring-slate-300 hover:bg-slate-50"
              aria-label="Semana anterior"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setMonday((m) => addDays(m, 7))}
              className="-ml-px rounded-r-lg p-2 ring-1 ring-slate-300 hover:bg-slate-50"
              aria-label="Semana siguiente"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
          <h2 className="font-semibold" aria-live="polite">
            {formatWeekRange(monday)}
          </h2>
        </div>
        <div className="flex items-center gap-4 text-sm text-slate-600">
          <span>
            {weekTotal} {weekTotal === 1 ? "turno" : "turnos"}
          </span>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showCancelled}
              onChange={(e) => setShowCancelled(e.target.checked)}
              className="size-4 accent-brand-600"
            />
            Mostrar cancelados
          </label>
        </div>
      </div>

      {agenda.isError && <ErrorBox error={agenda.error} onRetry={() => agenda.refetch()} />}

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        <div
          className="grid min-w-[760px]"
          style={{ gridTemplateColumns: "56px repeat(7, minmax(0, 1fr))" }}
          aria-busy={agenda.isPending}
        >
          {/* Encabezado */}
          <div className="sticky top-0 border-b border-slate-200" />
          {days.map((d) => {
            const p = dayParts(d);
            const isToday = d === today;
            return (
              <div key={d} className="border-b border-l border-slate-200 py-2 text-center">
                <p className={clsx("text-xs uppercase", isToday ? "text-brand-600" : "text-slate-500")}>{p.weekday}</p>
                <p
                  className={clsx(
                    "mx-auto flex size-8 items-center justify-center rounded-full text-lg font-semibold",
                    isToday && "bg-brand-600 text-white",
                  )}
                >
                  {p.day}
                </p>
              </div>
            );
          })}

          {/* Columna de horas */}
          <div className="relative" style={{ height: gridHeight }} aria-hidden>
            {hours.map((h) => (
              <span
                key={h}
                className="absolute right-2 -translate-y-1/2 text-xs text-slate-400 tabular-nums"
                style={{ top: toPx(h * 60) }}
              >
                {h > startHour && `${String(h).padStart(2, "0")}:00`}
              </span>
            ))}
          </div>

          {/* Días */}
          {days.map((d) => {
            const weekday = new Date(`${d}T12:00:00Z`).getUTCDay();
            const rules = business.rules.filter((r) => r.weekday === weekday);
            const dayBookings = byDay.get(d) ?? [];
            return (
              <div
                key={d}
                role="group"
                aria-label={`${dayParts(d).long}: ${dayBookings.length} turnos`}
                className="relative border-l border-slate-200"
                style={{
                  height: gridHeight,
                  // Fuera de horario: rayado gris. Las franjas de atención se pintan encima en blanco.
                  backgroundImage:
                    "repeating-linear-gradient(135deg, rgb(241 245 249) 0 6px, rgb(248 250 252) 6px 12px)",
                }}
              >
                {/* Franjas de atención */}
                {rules.map((r) => (
                  <div
                    key={r.startMinute}
                    aria-hidden
                    className="absolute inset-x-0 bg-white"
                    style={{ top: toPx(r.startMinute), height: toPx(r.endMinute) - toPx(r.startMinute) }}
                  />
                ))}

                {/* Líneas de cada hora, por encima de las franjas */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR_PX - 1}px, rgb(226 232 240) ${HOUR_PX - 1}px ${HOUR_PX}px)`,
                  }}
                />

                {/* Línea de "ahora" */}
                {d === today && nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60 && (
                  <div
                    aria-hidden
                    className="absolute inset-x-0 z-20 border-t-2 border-red-500"
                    style={{ top: toPx(nowMinutes) }}
                  >
                    <span className="absolute -top-1.5 -left-1.5 size-3 rounded-full bg-red-500" />
                  </div>
                )}

                {/* Turnos */}
                {dayBookings.map((b) => {
                  const start = localMinutes(b.startsAt, tz);
                  const duration = (Date.parse(b.endsAt) - Date.parse(b.startsAt)) / 60_000;
                  const height = (duration / 60) * HOUR_PX;
                  const cancelled = !isActive(b, now);
                  const awaitingPayment = isAwaitingPayment(b, now);
                  const past = Date.parse(b.endsAt) < now;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelected(b)}
                      aria-label={`${formatTime(b.startsAt, tz)} ${b.customer?.name ?? "Cliente"}, ${b.service?.name ?? ""}${cancelled ? ", cancelado" : awaitingPayment ? ", seña pendiente" : ""}`}
                      className={clsx(
                        "absolute inset-x-1 z-10 overflow-hidden rounded-md border-l-4 px-1.5 py-0.5 text-left text-xs shadow-sm transition hover:z-30 hover:shadow-md",
                        cancelled
                          ? "border-slate-300 bg-slate-100 text-slate-400 line-through"
                          : awaitingPayment
                            ? "border-dashed border-amber-500 bg-amber-50 text-amber-900"
                            : past
                              ? "border-brand-300 bg-brand-50 text-slate-500"
                              : "border-brand-600 bg-brand-100 text-brand-900",
                      )}
                      style={{ top: toPx(start) + 1, height: Math.max(height - 2, 18) }}
                    >
                      <span className="block truncate leading-4">
                        <span className="font-semibold tabular-nums">{formatTime(b.startsAt, tz)}</span>{" "}
                        <span className="font-medium">{b.customer?.name}</span>
                      </span>
                      {height >= 44 && <span className="block truncate leading-4 opacity-80">{b.service?.name}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <BookingDialog booking={selected} timeZone={tz} listKey={listKey} onClose={() => setSelected(null)} />
    </div>
  );
}
