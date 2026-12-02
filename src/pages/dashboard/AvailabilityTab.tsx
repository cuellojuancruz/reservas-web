import { clsx } from "clsx";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { OwnedBusiness } from "../../api/client";
import { useSaveAvailability } from "../../api/queries";
import { Button, Card } from "../../components/ui";
import { WEEKDAYS } from "../../lib/format";
import { fromRules, toRules, validateWeek, type WeekSchedule } from "../../lib/schedule";

// Lunes primero, como se piensa una semana laboral.
const ORDER = [1, 2, 3, 4, 5, 6, 0];

export function AvailabilityTab({ business }: { business: OwnedBusiness }) {
  const initial = useMemo(() => fromRules(business.rules), [business.rules]);
  const [week, setWeek] = useState<WeekSchedule>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const save = useSaveAvailability(business.id);

  const errors = validateWeek(week);
  const hasErrors = errors.some(Boolean);
  const dirty = JSON.stringify(week) !== JSON.stringify(initial);

  const setDay = (day: number, fn: (ranges: WeekSchedule[number]) => WeekSchedule[number]) =>
    setWeek((w) => w.map((ranges, i) => (i === day ? fn(ranges) : ranges)));

  const copyMondayToWeekdays = () =>
    setWeek((w) => w.map((ranges, i) => (i >= 2 && i <= 5 ? w[1]!.map((r) => ({ ...r })) : ranges)));

  const onSave = async () => {
    setShowErrors(true);
    if (hasErrors) {
      toast.error("Revisá los horarios marcados en rojo");
      return;
    }
    try {
      await save.mutateAsync(toRules(week));
      toast.success("Horarios guardados");
      setShowErrors(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudieron guardar los horarios");
    }
  };

  return (
    <Card className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Definí en qué franjas atendés cada día. Los turnos se ofrecen cada 15 minutos dentro de cada franja.
        </p>
        <Button variant="secondary" onClick={copyMondayToWeekdays}>
          <Copy className="size-4" aria-hidden /> Copiar lunes a días hábiles
        </Button>
      </div>

      <ul className="divide-y divide-slate-100">
        {ORDER.map((day) => {
          const ranges = week[day]!;
          const error = showErrors ? errors[day] : null;
          const open = ranges.length > 0;
          return (
            <li key={day} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start">
              <div className="flex w-40 items-center gap-3 pt-1.5">
                <input
                  type="checkbox"
                  id={`day-${day}`}
                  checked={open}
                  onChange={(e) => setDay(day, () => (e.target.checked ? [{ start: "09:00", end: "18:00" }] : []))}
                  className="size-4 rounded accent-brand-600"
                />
                <label htmlFor={`day-${day}`} className={clsx("font-medium", !open && "text-slate-400")}>
                  {WEEKDAYS[day]}
                </label>
              </div>

              <div className="flex-1 space-y-2">
                {!open && <p className="pt-1.5 text-sm text-slate-400">Cerrado</p>}
                {ranges.map((r, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="time"
                      step={900}
                      aria-label={`${WEEKDAYS[day]}, franja ${i + 1}, apertura`}
                      value={r.start}
                      onChange={(e) =>
                        setDay(day, (rs) => rs.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))
                      }
                      className="rounded-lg border-0 px-2 py-1.5 text-sm tabular-nums ring-1 ring-slate-300"
                    />
                    <span className="text-slate-400">a</span>
                    <input
                      type="time"
                      step={900}
                      aria-label={`${WEEKDAYS[day]}, franja ${i + 1}, cierre`}
                      value={r.end}
                      onChange={(e) =>
                        setDay(day, (rs) => rs.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))
                      }
                      className="rounded-lg border-0 px-2 py-1.5 text-sm tabular-nums ring-1 ring-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => setDay(day, (rs) => rs.filter((_, j) => j !== i))}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                      aria-label={`Quitar franja ${i + 1} del ${WEEKDAYS[day]}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                ))}
                {open && (
                  <button
                    type="button"
                    onClick={() => setDay(day, (rs) => [...rs, { start: rs.at(-1)?.end ?? "09:00", end: "20:00" }])}
                    className="flex items-center gap-1 text-sm text-brand-600 hover:underline"
                  >
                    <Plus className="size-4" aria-hidden /> Agregar franja
                  </button>
                )}
                {error && (
                  <p role="alert" className="text-sm text-red-600">
                    {error}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
        {dirty && <span className="text-sm text-amber-600">Hay cambios sin guardar</span>}
        <Button variant="secondary" disabled={!dirty} onClick={() => setWeek(initial)}>
          Descartar
        </Button>
        <Button disabled={!dirty} loading={save.isPending} onClick={onSave}>
          Guardar horarios
        </Button>
      </div>
    </Card>
  );
}
