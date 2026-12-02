import { clsx } from "clsx";
import { CalendarDays, Clock, ExternalLink, Scissors } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useMyBusinesses } from "../../api/queries";
import { ErrorBox, Spinner } from "../../components/ui";
import { AgendaTab } from "./AgendaTab";
import { AvailabilityTab } from "./AvailabilityTab";
import { CreateBusinessForm } from "./CreateBusinessForm";
import { ServicesTab } from "./ServicesTab";

const TABS = [
  { id: "agenda", label: "Agenda", icon: CalendarDays },
  { id: "servicios", label: "Servicios", icon: Scissors },
  { id: "horarios", label: "Horarios", icon: Clock },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function DashboardPage() {
  const businesses = useMyBusinesses();
  const [params, setParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (businesses.isPending) return <Spinner />;
  if (businesses.isError) return <ErrorBox error={businesses.error} onRetry={() => businesses.refetch()} />;
  if (businesses.data.length === 0) return <CreateBusinessForm />;

  const business = businesses.data.find((b) => b.id === selectedId) ?? businesses.data[0]!;
  const tab: TabId = TABS.some((t) => t.id === params.get("tab")) ? (params.get("tab") as TabId) : "agenda";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Panel del negocio</p>
          {businesses.data.length > 1 ? (
            <select
              aria-label="Negocio"
              value={business.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mt-1 rounded-lg border-0 bg-transparent text-2xl font-bold ring-1 ring-slate-200"
            >
              {businesses.data.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          ) : (
            <h1 className="text-2xl font-bold tracking-tight">{business.name}</h1>
          )}
        </div>
        <Link to={`/n/${business.slug}`} className="flex items-center gap-1.5 text-sm text-brand-600 hover:underline">
          Ver página pública <ExternalLink className="size-4" aria-hidden />
        </Link>
      </header>

      <div role="tablist" aria-label="Secciones" className="flex gap-1 border-b border-slate-200">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setParams({ tab: id }, { replace: true })}
            className={clsx(
              "-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition",
              tab === id ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-700",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "agenda" && <AgendaTab business={business} />}
        {tab === "servicios" && <ServicesTab business={business} />}
        {tab === "horarios" && <AvailabilityTab key={business.id} business={business} />}
      </div>
    </div>
  );
}
