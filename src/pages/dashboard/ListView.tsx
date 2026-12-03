import { clsx } from "clsx";
import { CalendarCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { OwnedBusiness } from "../../api/client";
import { keys, useAgenda, useCancelBooking } from "../../api/queries";
import { Badge, Button, EmptyState, ErrorBox, Skeleton } from "../../components/ui";
import { dayParts, formatTime, localDateKey, nextDays } from "../../lib/format";
import { useNow } from "../../lib/useNow";
import { cancelDepositNotice, depositBadge, displayStatus, isActive } from "../../lib/deposit";

const DAYS = 14;

export function ListView({ business }: { business: OwnedBusiness }) {
  const tz = business.timezone;
  const days = useMemo(() => nextDays(DAYS, tz), [tz]);
  const [selected, setSelected] = useState(days[0]!);

  // Rango fijo durante la vida del componente: la clave de caché no cambia en cada render.
  const [range] = useState(() => {
    const now = Date.now();
    return {
      from: new Date(now - 24 * 3600_000).toISOString(),
      to: new Date(now + (DAYS + 1) * 24 * 3600_000).toISOString(),
    };
  });

  const agenda = useAgenda(business.id, range.from, range.to);
  const cancel = useCancelBooking([...keys.agenda(business.id), range.from, range.to]);

  const byDay = useMemo(() => {
    const map = new Map<string, NonNullable<typeof agenda.data>>();
    for (const b of agenda.data ?? []) {
      const key = localDateKey(new Date(b.startsAt), tz);
      map.set(key, [...(map.get(key) ?? []), b]);
    }
    return map;
  }, [agenda.data, tz]);

  const now = useNow();
  const dayBookings = byDay.get(selected) ?? [];
  const confirmedCount = (d: string) => (byDay.get(d) ?? []).filter((b) => isActive(b, now)).length;

  return (
    <div className="space-y-6">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-2 pb-2" role="radiogroup" aria-label="Día de la agenda">
        {days.map((d) => {
          const p = dayParts(d);
          const count = confirmedCount(d);
          const active = d === selected;
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${p.long}, ${count} turnos`}
              onClick={() => setSelected(d)}
              className={clsx(
                "relative flex w-16 shrink-0 flex-col items-center rounded-xl py-3 text-sm ring-1 transition",
                active ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-slate-200 hover:ring-brand-500",
              )}
            >
              <span className="text-xs uppercase">{p.weekday}</span>
              <span className="text-xl font-semibold">{p.day}</span>
              {count > 0 && (
                <span
                  className={clsx(
                    "absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full text-xs font-semibold",
                    active ? "bg-white text-brand-700" : "bg-brand-600 text-white",
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <h2 className="font-semibold first-letter:uppercase">{dayParts(selected).long}</h2>

      {agenda.isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : agenda.isError ? (
        <ErrorBox error={agenda.error} onRetry={() => agenda.refetch()} />
      ) : dayBookings.length === 0 ? (
        <EmptyState icon={<CalendarCheck className="size-8" />} title="Sin turnos este día" />
      ) : (
        <ol className="divide-y divide-slate-100 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          {dayBookings.map((b) => {
            const status = displayStatus(b, now);
            const cancelled = !isActive(b, now);
            const past = new Date(b.startsAt).getTime() < now;
            const deposit = depositBadge(b, now);
            return (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-4">
                  <span className={clsx("w-24 font-semibold tabular-nums", cancelled && "text-slate-400")}>
                    {formatTime(b.startsAt, tz)}–{formatTime(b.endsAt, tz)}
                  </span>
                  <div>
                    <p className={clsx("font-medium", cancelled && "text-slate-400 line-through")}>
                      {b.customer?.name ?? "Cliente"}
                    </p>
                    <p className="text-sm text-slate-500">
                      {b.service?.name}
                      {b.customer && ` · ${b.customer.email}`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {deposit && <Badge tone={deposit.tone}>{deposit.text}</Badge>}
                  {cancelled ? (
                    <Badge tone="red">{status === "EXPIRED" ? "Vencido" : "Cancelado"}</Badge>
                  ) : past ? (
                    <Badge>Finalizado</Badge>
                  ) : (
                    <Button
                      variant="danger"
                      onClick={() => {
                        const notice = cancelDepositNotice(b, Date.now(), "business");
                        const question = `¿Cancelar el turno de ${b.customer?.name ?? "este cliente"}?`;
                        if (!window.confirm([question, notice].filter(Boolean).join("\n\n"))) return;
                        cancel.mutate(b.id, {
                          onSuccess: () => toast.success("Turno cancelado"),
                          onError: (err) => toast.error(err.message),
                        });
                      }}
                    >
                      Cancelar
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
