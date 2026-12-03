import { zodResolver } from "@hookform/resolvers/zod";
import { clsx } from "clsx";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import type { OwnedBusiness, Service } from "../../api/client";
import { useCreateService, useUpdateService } from "../../api/queries";
import { Button, Card, EmptyState, Field, Input } from "../../components/ui";
import { formatDuration, formatPrice } from "../../lib/format";

const DURATIONS = [15, 30, 45, 60, 90, 120];

/** "" = sin seña. */
const depositField = z
  .string()
  .trim()
  .refine((v) => v === "" || Number(v) > 0, "Tiene que ser mayor a 0");

const schema = z
  .object({
    name: z.string().trim().min(1, "Ingresá un nombre").max(100),
    durationMin: z.coerce.number<string>().int().min(5),
    price: z.coerce.number<string>("Ingresá un precio").min(0, "No puede ser negativo"),
    deposit: depositField,
  })
  .refine((v) => v.deposit === "" || Number(v.deposit) <= v.price, {
    message: "No puede superar el precio",
    path: ["deposit"],
  });

// El usuario escribe pesos; la API trabaja en centavos.
const toCents = (pesos: number) => Math.round(pesos * 100);

export function ServicesTab({ business }: { business: OwnedBusiness }) {
  const create = useCreateService(business.id);
  const update = useUpdateService(business.id);

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", durationMin: "30", price: "", deposit: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ name, durationMin, price, deposit }) => {
    try {
      await create.mutateAsync({
        name,
        durationMin,
        priceCents: toCents(price),
        depositCents: deposit === "" ? null : toCents(Number(deposit)),
      });
      toast.success(`Servicio "${name}" agregado`);
      form.reset({ name: "", durationMin: String(durationMin), price: "", deposit: "" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo crear el servicio");
    }
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section aria-labelledby="lista-servicios" className="space-y-3">
        <h2 id="lista-servicios" className="sr-only">
          Servicios
        </h2>
        {business.services.length === 0 ? (
          <EmptyState title="Todavía no cargaste servicios">Agregá el primero con el formulario.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
            {business.services.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 p-4">
                <div className={clsx(!s.active && "opacity-50")}>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-sm text-slate-500">
                    {formatDuration(s.durationMin)} · {formatPrice(s.priceCents)}
                  </p>
                  <DepositEditor service={s} businessId={business.id} />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                  {s.active ? "Visible" : "Oculto"}
                  <input
                    type="checkbox"
                    role="switch"
                    checked={s.active}
                    onChange={(e) =>
                      update.mutate(
                        { serviceId: s.id, active: e.target.checked },
                        { onError: (err) => toast.error(err.message) },
                      )
                    }
                    className="peer sr-only"
                    aria-label={`Mostrar ${s.name} a los clientes`}
                  />
                  <span
                    aria-hidden
                    className={clsx(
                      "relative h-6 w-11 rounded-full transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600",
                      s.active ? "bg-brand-600" : "bg-slate-300",
                    )}
                  >
                    <span
                      className={clsx(
                        "absolute top-0.5 size-5 rounded-full bg-white shadow transition-all",
                        s.active ? "left-5.5" : "left-0.5",
                      )}
                    />
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500">
          Ocultar un servicio no borra las reservas que ya tiene: solo deja de ofrecerse.
        </p>
      </section>

      <Card>
        <h2 className="mb-4 font-semibold">Nuevo servicio</h2>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field label="Nombre" htmlFor="svc-name" error={errors.name?.message}>
            <Input id="svc-name" placeholder="Ej: Corte de pelo" invalid={!!errors.name} {...form.register("name")} />
          </Field>
          <Field label="Duración" htmlFor="svc-duration">
            <select
              id="svc-duration"
              className="block w-full rounded-lg border-0 px-3 py-2 text-sm ring-1 ring-slate-300"
              {...form.register("durationMin")}
            >
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {formatDuration(d)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Precio (ARS)" htmlFor="svc-price" error={errors.price?.message}>
            <Input
              id="svc-price"
              type="number"
              inputMode="decimal"
              min={0}
              step={100}
              placeholder="12000"
              invalid={!!errors.price}
              {...form.register("price")}
            />
          </Field>
          <Field label="Seña (opcional)" htmlFor="svc-deposit" error={errors.deposit?.message}>
            <Input
              id="svc-deposit"
              type="number"
              inputMode="decimal"
              min={0}
              step={100}
              placeholder="Sin seña"
              invalid={!!errors.deposit}
              aria-describedby="svc-deposit-help"
              {...form.register("deposit")}
            />
          </Field>
          <p id="svc-deposit-help" className="-mt-2 text-xs text-slate-500">
            Si la cargás, el cliente la paga con Mercado Pago al reservar y el turno se confirma cuando se acredita.
          </p>
          <Button type="submit" className="w-full" loading={isSubmitting}>
            <Plus className="size-4" aria-hidden /> Agregar
          </Button>
        </form>
      </Card>
    </div>
  );
}

/** Muestra la seña del servicio y permite cambiarla o quitarla en el lugar. */
function DepositEditor({ service, businessId }: { service: Service; businessId: string }) {
  const update = useUpdateService(businessId);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = (depositCents: number | null) =>
    update.mutate(
      { serviceId: service.id, depositCents },
      {
        onSuccess: () => {
          setEditing(false);
          toast.success(depositCents ? "Seña actualizada" : "Seña quitada");
        },
        onError: (err) => toast.error(err.message),
      },
    );

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setValue(service.depositCents != null ? String(service.depositCents / 100) : "");
          setError(null);
          setEditing(true);
        }}
        className="mt-1 text-xs text-brand-600 hover:underline"
      >
        {service.depositCents != null ? `Seña ${formatPrice(service.depositCents)} · cambiar` : "Pedir seña"}
      </button>
    );
  }

  return (
    <form
      className="mt-2 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const pesos = Number(value);
        if (!(pesos > 0)) return setError("Tiene que ser mayor a 0");
        if (toCents(pesos) > service.priceCents) return setError("No puede superar el precio");
        save(toCents(pesos));
      }}
    >
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        step={100}
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label={`Seña de ${service.name} en pesos`}
        invalid={!!error}
        className="w-28"
      />
      <Button type="submit" loading={update.isPending}>
        Guardar
      </Button>
      {service.depositCents != null && (
        <Button type="button" variant="ghost" onClick={() => save(null)}>
          Quitar
        </Button>
      )}
      <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
        Cancelar
      </Button>
      {error && <p className="w-full text-xs text-red-600">{error}</p>}
    </form>
  );
}
