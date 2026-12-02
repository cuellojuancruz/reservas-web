import { ArrowRight, Store } from "lucide-react";
import { Link } from "react-router";
import { useBusinesses } from "../api/queries";
import { EmptyState, ErrorBox, Skeleton } from "../components/ui";

export function HomePage() {
  const businesses = useBusinesses();

  return (
    <div className="space-y-10">
      <section className="space-y-3 pt-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Reservá tu turno en segundos</h1>
        <p className="max-w-2xl text-lg text-slate-600">
          Elegí el negocio, el servicio y el horario que te queda cómodo. Sin llamadas, sin esperas.
        </p>
      </section>

      <section aria-labelledby="negocios" className="space-y-4">
        <h2 id="negocios" className="text-lg font-semibold">
          Negocios
        </h2>

        {businesses.isPending ? (
          <ul className="grid gap-4 sm:grid-cols-2" aria-busy>
            {[0, 1].map((i) => (
              <li key={i}>
                <Skeleton className="h-24" />
              </li>
            ))}
          </ul>
        ) : businesses.isError ? (
          <ErrorBox error={businesses.error} onRetry={() => businesses.refetch()} />
        ) : businesses.data.length === 0 ? (
          <EmptyState icon={<Store className="size-8" />} title="Todavía no hay negocios">
            Creá una cuenta de negocio para publicar el tuyo.
          </EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {businesses.data.map((b) => (
              <li key={b.id}>
                <Link
                  to={`/n/${b.slug}`}
                  className="group flex items-center justify-between rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 transition hover:ring-brand-500"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex size-12 items-center justify-center rounded-lg bg-brand-50 text-lg font-semibold text-brand-700">
                      {b.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{b.name}</p>
                      <p className="text-sm text-slate-500">Ver turnos disponibles</p>
                    </div>
                  </div>
                  <ArrowRight
                    className="size-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand-600"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
