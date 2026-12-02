import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ApiError } from "../../api/client";
import { useCreateBusiness } from "../../api/queries";
import { Button, Card, Field, Input } from "../../components/ui";
import { slugify } from "../../lib/format";

const TIMEZONES = [
  "America/Argentina/Buenos_Aires",
  "America/Montevideo",
  "America/Santiago",
  "America/Bogota",
  "America/Mexico_City",
  "Europe/Madrid",
];

const schema = z.object({
  name: z.string().trim().min(1, "Ingresá el nombre").max(100),
  slug: z
    .string()
    .min(1, "Ingresá una dirección")
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Solo minúsculas, números y guiones"),
  timezone: z.string(),
});

export function CreateBusinessForm() {
  const create = useCreateBusiness();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", slug: "", timezone: TIMEZONES[0]! },
  });
  const { errors, isSubmitting, dirtyFields } = form.formState;
  const slug = useWatch({ control: form.control, name: "slug" });

  const onSubmit = form.handleSubmit(async (data) => {
    try {
      await create.mutateAsync(data);
      toast.success("¡Negocio creado! Ahora cargá tus servicios y horarios.");
    } catch (err) {
      if (err instanceof ApiError && err.code === "SLUG_TAKEN") {
        form.setError("slug", { message: "Esa dirección ya está en uso" });
      } else {
        toast.error(err instanceof Error ? err.message : "No se pudo crear el negocio");
      }
    }
  });

  return (
    <div className="mx-auto max-w-md space-y-6 pt-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">Publicá tu negocio</h1>
        <p className="mt-1 text-slate-600">En un minuto vas a estar recibiendo reservas.</p>
      </div>
      <Card>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field label="Nombre del negocio" htmlFor="name" error={errors.name?.message}>
            <Input
              id="name"
              invalid={!!errors.name}
              {...form.register("name", {
                // La dirección se completa sola mientras el usuario no la toque.
                onChange: (e) => {
                  if (!dirtyFields.slug) form.setValue("slug", slugify(e.target.value));
                },
              })}
            />
          </Field>
          <Field
            label="Dirección de tu página"
            htmlFor="slug"
            error={errors.slug?.message}
            hint={`Tus clientes van a reservar en /n/${slug || "tu-negocio"}`}
          >
            <Input id="slug" invalid={!!errors.slug} {...form.register("slug")} />
          </Field>
          <Field label="Zona horaria" htmlFor="timezone">
            <select
              id="timezone"
              className="block w-full rounded-lg border-0 px-3 py-2 text-sm ring-1 ring-slate-300"
              {...form.register("timezone")}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Crear negocio
          </Button>
        </form>
      </Card>
    </div>
  );
}
