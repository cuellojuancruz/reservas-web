import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, CheckCircle2, CircleAlert, Loader2, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import type { Booking } from "../api/client";
import { keys, useBooking, useCancelBooking, useMyBookings } from "../api/queries";
import { Badge, Button, EmptyState, ErrorBox, Skeleton } from "../components/ui";
import { cancelDepositNotice, depositBadge, displayStatus, isActive, minutesToPay } from "../lib/deposit";
import { formatLongDate, formatPrice, formatTime } from "../lib/format";
import { useNow } from "../lib/useNow";

export function MyBookingsPage() {
  const bookings = useMyBookings();
  const cancel = useCancelBooking();
  // Cada 15 s: alcanza para que la cuenta regresiva de la seña no quede atrasada.
  const now = useNow(15_000);

  const onCancel = (b: Booking) => {
    const notice = cancelDepositNotice(b, Date.now(), "customer");
    if (!window.confirm(["¿Cancelar este turno?", notice].filter(Boolean).join("\n\n"))) return;
    cancel.mutate(b.id, {
      onSuccess: () => toast.success("Turno cancelado"),
      onError: (err) => toast.error(err.message),
    });
  };

  const upcoming = (bookings.data ?? [])
    .filter((b) => isActive(b, now) && new Date(b.startsAt).getTime() > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const history = (bookings.data ?? []).filter((b) => !upcoming.includes(b));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold tracking-tight">Mis reservas</h1>

      <PaymentReturn />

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
                  <BookingItem key={b.id} booking={b} now={now} onCancel={() => onCancel(b)} />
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
                  <BookingItem key={b.id} booking={b} now={now} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function BookingItem({ booking: b, now, onCancel }: { booking: Booking; now: number; onCancel?: () => void }) {
  const tz = b.business?.timezone ?? "America/Argentina/Buenos_Aires";
  const status = displayStatus(b, now);
  const crossed = status === "CANCELLED" || status === "EXPIRED";
  const deposit = depositBadge(b, now);
  const toPay = minutesToPay(b, now);

  return (
    <li
      className={
        toPay !== null
          ? "space-y-3 rounded-xl bg-white p-4 shadow-sm ring-2 ring-amber-300"
          : "space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 text-center">
            <p className="text-xl font-semibold tabular-nums">{formatTime(b.startsAt, tz)}</p>
          </div>
          <div>
            <p className={crossed ? "font-medium text-slate-400 line-through" : "font-medium"}>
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
        <div className="flex flex-wrap items-center gap-2">
          {deposit && <Badge tone={deposit.tone}>{deposit.text}</Badge>}
          {status === "CANCELLED" ? (
            <Badge tone="red">Cancelado</Badge>
          ) : status === "EXPIRED" ? (
            <Badge tone="red">Vencido</Badge>
          ) : (
            !onCancel && <Badge>Finalizado</Badge>
          )}
          {onCancel && (
            <Button variant="danger" onClick={onCancel}>
              Cancelar
            </Button>
          )}
        </div>
      </div>

      {toPay !== null && b.deposit?.checkoutUrl && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 py-2">
          <p className="text-sm text-amber-900">
            Pagá la seña de <strong>{formatPrice(b.deposit.amountCents)}</strong> para confirmar. El horario se libera
            en {toPay} min.
          </p>
          <a
            href={b.deposit.checkoutUrl}
            className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Pagar seña
          </a>
        </div>
      )}
    </li>
  );
}

/**
 * Aviso al volver del checkout (?reserva=…&pago=ok|pendiente|error). La URL de retorno no
 * prueba nada: el estado real se consulta a la API, que lo conoce por el webhook.
 */
function PaymentReturn() {
  const [params, setParams] = useSearchParams();
  const id = params.get("reserva");
  const result = params.get("pago");
  const booking = useBooking(id);
  const qc = useQueryClient();
  const status = booking.data?.status;

  // Cuando la seña se acredita (o la reserva vence), la lista de abajo se actualiza.
  useEffect(() => {
    if (status) qc.invalidateQueries({ queryKey: keys.myBookings });
  }, [status, qc]);

  if (!id || !result) return null;

  const dismiss = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("reserva");
        next.delete("pago");
        return next;
      },
      { replace: true },
    );

  const b = booking.data;
  let content: ReactNode;
  let tone: "green" | "amber" | "red" = "amber";

  if (!b) {
    if (!booking.isError) return null;
    content = "No pudimos consultar el estado del pago. Revisá tus reservas más abajo.";
  } else if (b.status === "CONFIRMED") {
    tone = "green";
    content = "¡Seña pagada! Tu turno quedó confirmado.";
  } else if (b.status === "PENDING_PAYMENT" && result === "error") {
    tone = "red";
    content = (
      <>
        El pago no se completó. Podés intentarlo de nuevo antes de que se libere el horario.
        {b.deposit?.checkoutUrl && (
          <a href={b.deposit.checkoutUrl} className="ml-2 font-semibold underline">
            Reintentar pago
          </a>
        )}
      </>
    );
  } else if (b.status === "PENDING_PAYMENT") {
    content = (
      <span className="inline-flex items-center gap-2">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {result === "pendiente"
          ? "Tu pago está en proceso de acreditación. Lo vas a ver confirmado acá."
          : "Estamos confirmando tu pago…"}
      </span>
    );
  } else if (b.deposit?.status === "REFUNDED") {
    tone = "red";
    content = "El pago llegó cuando el horario ya se había liberado y alguien más lo reservó. Te devolvimos la seña.";
  } else {
    tone = "red";
    content = "La reserva venció sin que se pagara la seña.";
  }

  const tones = {
    green: "bg-emerald-50 text-emerald-900 ring-emerald-200",
    amber: "bg-amber-50 text-amber-900 ring-amber-200",
    red: "bg-red-50 text-red-900 ring-red-200",
  };
  const Icon = tone === "green" ? CheckCircle2 : CircleAlert;

  return (
    <div role="status" className={`flex items-start gap-3 rounded-xl p-4 text-sm ring-1 ${tones[tone]}`}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex-1">{content}</div>
      <button type="button" onClick={dismiss} aria-label="Cerrar aviso" className="rounded p-0.5 hover:bg-black/5">
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
