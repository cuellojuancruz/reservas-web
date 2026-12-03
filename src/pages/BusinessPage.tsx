import { clsx } from "clsx";
import { CalendarX, Clock, Globe } from "lucide-react";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { ApiError, type Business, type Service } from "../api/client";
import { useAvailability, useBusiness, useCreateBooking } from "../api/queries";
import { useAuth } from "../auth/useAuth";
import { Button, Card, EmptyState, ErrorBox, Skeleton, Spinner } from "../components/ui";
import { browser } from "../lib/browser";
import { dayParts, formatDuration, formatPrice, formatTime, nextDays } from "../lib/format";

const DAYS_AHEAD = 14;

/**
 * Flujo de reserva: servicio → día → horario → confirmar.
 *
 * La selección vive en la URL (?servicio=…&fecha=…&hora=…): se puede compartir,
 * sobrevive a recargas y, si hay que iniciar sesión, al volver del login la
 * reserva sigue armada donde estaba.
 */
export function BusinessPage() {
  const { slug = "" } = useParams();
  const business = useBusiness(slug);

  if (business.isPending) return <Spinner />;
  if (business.isError) {
    if (business.error instanceof ApiError && business.error.status === 404) {
      return <EmptyState title="No encontramos este negocio" />;
    }
    return <ErrorBox error={business.error} onRetry={() => business.refetch()} />;
  }
  return <BookingFlow business={business.data} />;
}

function BookingFlow({ business }: { business: Business }) {
  const [params, setParams] = useSearchParams();
  const tz = business.timezone;

  const days = useMemo(() => nextDays(DAYS_AHEAD, tz), [tz]);
  const openWeekdays = useMemo(() => new Set(business.rules.map((r) => r.weekday)), [business.rules]);
  const isOpen = (dateKey: string) => openWeekdays.has(new Date(`${dateKey}T12:00:00Z`).getUTCDay());

  const service = business.services.find((s) => s.id === params.get("servicio")) ?? business.services[0];
  const date = params.get("fecha") ?? days.find(isOpen) ?? days[0]!;
  const slot = params.get("hora");

  const update = (patch: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === null) next.delete(k);
          else next.set(k, v);
        }
        return next;
      },
      { replace: true },
    );

  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">{business.name}</h1>
        {browserTz !== tz && (
          <p className="flex items-center gap-1.5 text-sm text-slate-500">
            <Globe className="size-4" aria-hidden />
            Horarios en hora local del negocio ({tz.split("/").pop()?.replace(/_/g, " ")})
          </p>
        )}
      </header>

      {business.services.length === 0 ? (
        <EmptyState title="Este negocio todavía no publicó servicios" />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-8">
            <ServicePicker
              services={business.services}
              selectedId={service?.id}
              onSelect={(id) => update({ servicio: id, hora: null })}
            />
            <DayPicker days={days} selected={date} isOpen={isOpen} onSelect={(d) => update({ fecha: d, hora: null })} />
            {service && (
              <SlotPicker
                serviceId={service.id}
                date={date}
                timeZone={tz}
                selected={slot}
                onSelect={(s) => update({ hora: s })}
              />
            )}
          </div>

          {service && (
            <Summary
              business={business}
              service={service}
              date={date}
              slot={slot}
              onSlotTaken={() => update({ hora: null })}
            />
          )}
        </div>
      )}
    </div>
  );
}

function ServicePicker({
  services,
  selectedId,
  onSelect,
}: {
  services: Service[];
  selectedId?: string;
  onSelect: (id: string) => void;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 text-lg font-semibold">1. Elegí el servicio</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {services.map((s) => (
          <label
            key={s.id}
            className={clsx(
              "flex cursor-pointer items-center justify-between rounded-xl bg-white p-4 ring-1 transition",
              "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600",
              s.id === selectedId ? "ring-2 ring-brand-600" : "ring-slate-200 hover:ring-slate-300",
            )}
          >
            <input
              type="radio"
              name="servicio"
              value={s.id}
              checked={s.id === selectedId}
              onChange={() => onSelect(s.id)}
              className="sr-only"
            />
            <span>
              <span className="block font-medium">{s.name}</span>
              <span className="flex items-center gap-1 text-sm text-slate-500">
                <Clock className="size-3.5" aria-hidden />
                {formatDuration(s.durationMin)}
              </span>
            </span>
            <span className="text-right">
              <span className="block font-semibold text-slate-900">{formatPrice(s.priceCents)}</span>
              {s.depositCents != null && (
                <span className="block text-xs text-slate-500">Seña {formatPrice(s.depositCents)}</span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function DayPicker({
  days,
  selected,
  isOpen,
  onSelect,
}: {
  days: string[];
  selected: string;
  isOpen: (d: string) => boolean;
  onSelect: (d: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-3 text-lg font-semibold">2. Elegí el día</legend>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2" role="radiogroup" aria-label="Día">
        {days.map((d) => {
          const p = dayParts(d);
          const open = isOpen(d);
          const active = d === selected;
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${p.long}${open ? "" : ", cerrado"}`}
              disabled={!open}
              onClick={() => onSelect(d)}
              className={clsx(
                "flex w-16 shrink-0 flex-col items-center rounded-xl py-3 text-sm ring-1 transition",
                active
                  ? "bg-brand-600 text-white ring-brand-600"
                  : open
                    ? "bg-white ring-slate-200 hover:ring-brand-500"
                    : "bg-slate-100 text-slate-400 ring-slate-100",
              )}
            >
              <span className="text-xs uppercase">{p.weekday}</span>
              <span className="text-xl font-semibold">{p.day}</span>
              <span className="text-xs">{p.month}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function SlotPicker({
  serviceId,
  date,
  timeZone,
  selected,
  onSelect,
}: {
  serviceId: string;
  date: string;
  timeZone: string;
  selected: string | null;
  onSelect: (slot: string) => void;
}) {
  const slots = useAvailability(serviceId, date);

  return (
    <fieldset>
      <legend className="mb-3 text-lg font-semibold">3. Elegí el horario</legend>
      {slots.isPending ? (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" aria-busy>
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : slots.isError ? (
        <ErrorBox error={slots.error} onRetry={() => slots.refetch()} />
      ) : slots.data.length === 0 ? (
        <EmptyState icon={<CalendarX className="size-8" />} title="No quedan turnos este día">
          Probá con otro día.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" role="radiogroup" aria-label="Horario">
          {slots.data.map((s) => {
            const active = s === selected;
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelect(s)}
                className={clsx(
                  "rounded-lg py-2 text-sm font-medium tabular-nums ring-1 transition",
                  active ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-slate-200 hover:ring-brand-500",
                )}
              >
                {formatTime(s, timeZone)}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

function Summary({
  business,
  service,
  date,
  slot,
  onSlotTaken,
}: {
  business: Business;
  service: Service;
  date: string;
  slot: string | null;
  onSlotTaken: () => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const createBooking = useCreateBooking();
  const deposit = service.depositCents;

  // Una Idempotency-Key por intento de reserva: si el usuario hace doble click o la
  // red reintenta, la API devuelve la misma reserva en vez de crear dos.
  const idempotencyKey = useRef(crypto.randomUUID());
  useEffect(() => {
    idempotencyKey.current = crypto.randomUUID();
  }, [service.id, slot]);

  const confirm = async () => {
    if (!slot) return;
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    try {
      const booking = await createBooking.mutateAsync({
        serviceId: service.id,
        startsAt: slot,
        idempotencyKey: idempotencyKey.current,
      });
      // Con seña, el horario queda retenido y se sigue en el checkout (Mercado Pago o el
      // simulado de la demo), que vuelve a /mis-reservas con el resultado.
      if (booking.deposit?.status === "PENDING" && booking.deposit.checkoutUrl) {
        toast.success("Horario retenido", { description: "Te llevamos a pagar la seña…" });
        browser.redirect(booking.deposit.checkoutUrl);
        return;
      }
      toast.success("¡Turno reservado!", {
        description: `${service.name} · ${dayParts(date).long} a las ${formatTime(slot, business.timezone)}`,
      });
      navigate("/mis-reservas");
    } catch (err) {
      if (err instanceof ApiError && err.code === "SLOT_TAKEN") {
        toast.error("Alguien acaba de reservar ese horario", {
          description: "Elegí otro, la lista ya está actualizada.",
        });
        onSlotTaken();
      } else {
        toast.error(err instanceof Error ? err.message : "No se pudo reservar");
      }
    }
  };

  return (
    <aside aria-label="Resumen de la reserva" className="lg:sticky lg:top-24 lg:self-start">
      <Card className="space-y-4">
        <h2 className="font-semibold">Tu reserva</h2>
        <dl className="space-y-2 text-sm">
          <Row label="Servicio" value={service.name} />
          <Row label="Día" value={<span className="inline-block first-letter:uppercase">{dayParts(date).long}</span>} />
          <Row
            label="Horario"
            value={slot ? formatTime(slot, business.timezone) : <span className="text-slate-400">Elegí uno</span>}
          />
          <Row label="Duración" value={formatDuration(service.durationMin)} />
          <div className="border-t border-slate-100 pt-2">
            <Row
              label="Total"
              value={<span className="text-base font-semibold">{formatPrice(service.priceCents)}</span>}
            />
            {deposit != null && <Row label="Seña a pagar ahora" value={formatPrice(deposit)} />}
          </div>
        </dl>
        {deposit != null && (
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            Para confirmar el turno se paga una seña. Al reservar, el horario queda retenido unos minutos mientras
            pagás. Si cancelás con al menos 24 h de anticipación, te la devolvemos.
          </p>
        )}
        <Button className="w-full" disabled={!slot} loading={createBooking.isPending} onClick={confirm}>
          {!user ? "Ingresá para reservar" : deposit != null ? "Reservar y pagar seña" : "Confirmar reserva"}
        </Button>
      </Card>
    </aside>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-medium text-slate-900">{value}</dd>
    </div>
  );
}
