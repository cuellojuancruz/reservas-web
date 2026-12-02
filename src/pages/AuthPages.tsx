import { zodResolver } from "@hookform/resolvers/zod";
import { clsx } from "clsx";
import { Store, User as UserIcon } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import type { ReactNode } from "react";
import { z } from "zod";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/useAuth";
import { Button, Card, Field, Input } from "../components/ui";

/** Solo se aceptan destinos internos, para no habilitar redirecciones abiertas (?next=https://evil.com). */
function safeNext(next: string | null): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

const loginSchema = z.object({
  email: z.email("Ingresá un email válido"),
  password: z.string().min(1, "Ingresá tu contraseña"),
});

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));

  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;

  if (user) return <Navigate to={next ?? "/"} replace />;

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    try {
      const u = await login(email, password);
      navigate(next ?? (u.role === "CUSTOMER" ? "/" : "/panel"), { replace: true });
    } catch (err) {
      form.setError("root", {
        message:
          err instanceof ApiError && err.status === 429
            ? "Demasiados intentos. Esperá un minuto."
            : err instanceof Error
              ? err.message
              : "No se pudo iniciar sesión",
      });
    }
  });

  const fillDemo = (email: string) => {
    form.setValue("email", email);
    form.setValue("password", "password123");
  };

  return (
    <AuthShell title="Ingresá a tu cuenta">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" invalid={!!errors.email} {...form.register("email")} />
        </Field>
        <Field label="Contraseña" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            invalid={!!errors.password}
            {...form.register("password")}
          />
        </Field>
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Ingresar
        </Button>
      </form>

      <div className="mt-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
        <p className="mb-2 font-medium">¿Probando la demo? Usá una cuenta de ejemplo:</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="text-brand-700 underline" onClick={() => fillDemo("cliente@demo.com")}>
            Cliente
          </button>
          <button type="button" className="text-brand-700 underline" onClick={() => fillDemo("duenio@demo.com")}>
            Dueño de negocio
          </button>
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-slate-600">
        ¿No tenés cuenta?{" "}
        <Link
          to={`/registro${next ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="text-brand-600 hover:underline"
        >
          Registrate
        </Link>
      </p>
    </AuthShell>
  );
}

const registerSchema = z.object({
  name: z.string().trim().min(1, "Ingresá tu nombre").max(100),
  email: z.email("Ingresá un email válido"),
  password: z.string().min(8, "Mínimo 8 caracteres").max(128),
  role: z.enum(["CUSTOMER", "OWNER"]),
});

export function RegisterPage() {
  const { user, register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));

  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", role: "CUSTOMER" as const },
  });
  const { errors, isSubmitting } = form.formState;
  const role = useWatch({ control: form.control, name: "role" });

  if (user) return <Navigate to={next ?? "/"} replace />;

  const onSubmit = form.handleSubmit(async (data) => {
    try {
      const u = await registerUser(data);
      navigate(next ?? (u.role === "OWNER" ? "/panel" : "/"), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_TAKEN") {
        form.setError("email", { message: "Ya existe una cuenta con ese email" });
      } else {
        form.setError("root", { message: err instanceof Error ? err.message : "No se pudo crear la cuenta" });
      }
    }
  });

  return (
    <AuthShell title="Creá tu cuenta">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Quiero…</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "CUSTOMER", label: "Reservar turnos", icon: UserIcon },
                { value: "OWNER", label: "Recibir reservas", icon: Store },
              ] as const
            ).map(({ value, label, icon: Icon }) => (
              <label
                key={value}
                className={clsx(
                  "flex cursor-pointer flex-col items-center gap-1 rounded-lg p-3 text-sm ring-1 transition",
                  "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600",
                  role === value ? "bg-brand-50 text-brand-700 ring-brand-600" : "ring-slate-200 hover:ring-slate-300",
                )}
              >
                <input type="radio" value={value} className="sr-only" {...form.register("role")} />
                <Icon className="size-5" aria-hidden />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Nombre" htmlFor="name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" invalid={!!errors.name} {...form.register("name")} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" invalid={!!errors.email} {...form.register("email")} />
        </Field>
        <Field label="Contraseña" htmlFor="password" error={errors.password?.message} hint="Mínimo 8 caracteres">
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            invalid={!!errors.password}
            {...form.register("password")}
          />
        </Field>
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Crear cuenta
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        ¿Ya tenés cuenta?{" "}
        <Link
          to={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="text-brand-600 hover:underline"
        >
          Ingresá
        </Link>
      </p>
    </AuthShell>
  );
}

function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-sm pt-6">
      <h1 className="mb-6 text-center text-2xl font-bold tracking-tight">{title}</h1>
      <Card>{children}</Card>
    </div>
  );
}
