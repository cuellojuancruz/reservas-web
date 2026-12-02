import { clsx } from "clsx";
import { CalendarRange, List } from "lucide-react";
import { useSearchParams } from "react-router";
import type { OwnedBusiness } from "../../api/client";
import { ListView } from "./ListView";
import { WeekView } from "./WeekView";

type View = "semana" | "lista";

const VIEWS = [
  { id: "semana", label: "Semana", icon: CalendarRange },
  { id: "lista", label: "Lista", icon: List },
] as const;

/** En pantallas chicas arranca en lista; en escritorio, en la grilla semanal. */
const defaultView = (): View =>
  typeof window !== "undefined" && window.matchMedia?.("(min-width: 768px)").matches ? "semana" : "lista";

export function AgendaTab({ business }: { business: OwnedBusiness }) {
  const [params, setParams] = useSearchParams();
  const param = params.get("vista");
  const view: View = param === "semana" || param === "lista" ? param : defaultView();

  return (
    <div className="space-y-6">
      <div role="radiogroup" aria-label="Vista de la agenda" className="inline-flex rounded-lg bg-slate-100 p-1">
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={view === id}
            onClick={() =>
              setParams(
                (prev) => {
                  const next = new URLSearchParams(prev);
                  next.set("vista", id);
                  return next;
                },
                { replace: true },
              )
            }
            className={clsx(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition",
              view === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {view === "semana" ? <WeekView business={business} /> : <ListView business={business} />}
    </div>
  );
}
