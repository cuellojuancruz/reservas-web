import { CalendarPlus } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import type { Booking } from "../api/client";
import { useCancelBooking, useMyBookings } from "../api/queries";
import { Badge, Button, EmptyState, ErrorBox, Skeleton } from "../components/ui";
import { formatLongDate, formatPrice, formatTime } from "../lib/format";
import { useNow } from "../lib/useNow";

export function MyBookingsPage() {
  const bookings = useMyBookings();
  const cancel = useCancelBooking();

  const onCancel = (b: Booking) => {
    if (!window.confirm("¿Cancelar este turno?")) return;
    cancel.mutate(b.id, {
      onSuccess: () => toast.success("Turno cancelado"),
      onError: (err) => toast.error(err.message),
    });
  };

  const now = useNow();
  const upcoming = (bookings.data ?? [])
    .filter((b) => b.status === "CONFIRMED" && new Date(b.startsAt).getTime() > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const history = (bookings.data ?? []).filter((b) => !upcoming.includes(b));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold tracking-tight">Mis reservas</h1>

      {bookings.isPending ? (
        <div className="space-y-3" aria-busy>
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : bookings.isError ? (
        <ErrorBox error={bookings.error} onRetry={() => bookings.refetch()} />
      ) : (
        <>
          <section aria-labelledby="proximas" className="space-y-3">
            <h2 id="proximas" className="font-semibold text-slate-700">
              Próximas
            </h2>
            {upcoming.length === 0 ? (
              <EmptyState icon={<CalendarPlus className="size-8" />} title="No tenés turnos próximos">
                <Link to="/" className="text-brand-600 hover:underline">
                  Reservá uno
                </Link>
              </EmptyState>
            ) : (
              <ul className="space-y-3">
                {upcoming.map((b) => (
                  <BookingItem key={b.id} booking={b} onCancel={() => onCancel(b)} />
                ))}
              </ul>
            )}
          </section>

          {history.length > 0 && (
            <section aria-labelledby="historial" className="space-y-3">
              <h2 id="historial" className="font-semibold text-slate-700">
                Historial
              </h2>
              <ul className="space-y-3">
                {history.map((b) => (
                  <BookingItem key={b.id} booking={b} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function BookingItem({ booking: b, onCancel }: { booking: Booking; onCancel?: () => void }) {
  const tz = b.business?.timezone ?? "America/Argentina/Buenos_Aires";
  const cancelled = b.status === "CANCELLED";

  return (
    <li className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="flex items-center gap-4">
        <div className="w-16 text-center">
          <p className="text-xl font-semibold tabular-nums">{formatTime(b.startsAt, tz)}</p>
        </div>
        <div>
          <p className={cancelled ? "font-medium text-slate-400 line-through" : "font-medium"}>
            {b.service?.name ?? "Servicio"}
            {b.business && (
              <>
                {" · "}
                <Link to={`/n/${b.business.slug}`} className="hover:underline">
                  {b.business.name}
                </Link>
              </>
            )}
          </p>
          <p className="text-sm text-slate-500 first-letter:uppercase">
            {formatLongDate(b.startsAt, tz)}
            {b.service && ` · ${formatPrice(b.service.priceCents)}`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {cancelled ? <Badge tone="red">Cancelado</Badge> : !onCancel && <Badge>Finalizado</Badge>}
        {onCancel && (
          <Button variant="danger" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </li>
  );
}
