import { Clock, Mail, Scissors, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { Booking } from "../../api/client";
import { useCancelBooking } from "../../api/queries";
import { Badge, Button } from "../../components/ui";
import { formatLongDate, formatPrice, formatTime } from "../../lib/format";
import { useNow } from "../../lib/useNow";

/**
 * Detalle de un turno. Usa <dialog> nativo con showModal(): el navegador se
 * encarga de atrapar el foco, cerrar con Escape y volver el foco al disparador.
 */
export function BookingDialog({
  booking,
  timeZone,
  listKey,
  onClose,
}: {
  booking: Booking | null;
  timeZone: string;
  listKey: readonly unknown[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useCancelBooking(listKey);
  const now = useNow();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (booking && !dialog.open) dialog.showModal();
    if (!booking && dialog.open) dialog.close();
  }, [booking]);

  const b = booking;
  const cancellable = b && b.status === "CONFIRMED" && Date.parse(b.startsAt) > now;

  const onCancel = () => {
    if (!b || !window.confirm(`¿Cancelar el turno de ${b.customer?.name ?? "este cliente"}?`)) return;
    cancel.mutate(b.id, {
      onSuccess: () => {
        toast.success("Turno cancelado");
        onClose();
      },
      onError: (err) => toast.error(err.message),
    });
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // Click en el fondo (el propio <dialog>, fuera de la tarjeta) cierra.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="booking-dialog-title"
      className="m-auto w-full max-w-sm rounded-xl p-0 shadow-xl backdrop:bg-slate-900/40"
    >
      {b && (
        <div className="space-y-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="booking-dialog-title" className="text-lg font-semibold">
                {b.customer?.name ?? "Cliente"}
              </h2>
              <p className="text-sm text-slate-500 first-letter:uppercase">{formatLongDate(b.startsAt, timeZone)}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              aria-label="Cerrar"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex items-center gap-3">
              <dt>
                <Clock className="size-4 text-slate-400" aria-label="Horario" />
              </dt>
              <dd className="tabular-nums">
                {formatTime(b.startsAt, timeZone)} – {formatTime(b.endsAt, timeZone)}
              </dd>
            </div>
            {b.service && (
              <div className="flex items-center gap-3">
                <dt>
                  <Scissors className="size-4 text-slate-400" aria-label="Servicio" />
                </dt>
                <dd>
                  {b.service.name} · {formatPrice(b.service.priceCents)}
                </dd>
              </div>
            )}
            {b.customer && (
              <div className="flex items-center gap-3">
                <dt>
                  <Mail className="size-4 text-slate-400" aria-label="Email" />
                </dt>
                <dd>
                  <a href={`mailto:${b.customer.email}`} className="text-brand-600 hover:underline">
                    {b.customer.email}
                  </a>
                </dd>
              </div>
            )}
          </dl>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            {b.status === "CANCELLED" ? (
              <Badge tone="red">Cancelado</Badge>
            ) : cancellable ? (
              <Badge tone="green">Confirmado</Badge>
            ) : (
              <Badge>Finalizado</Badge>
            )}
            {cancellable && (
              <Button variant="danger" loading={cancel.isPending} onClick={onCancel}>
                Cancelar turno
              </Button>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
