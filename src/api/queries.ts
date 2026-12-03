import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Booking, type OwnedBusiness, type Rule } from "./client";

/** Claves centralizadas: invalidar siempre apunta a lo mismo que se cacheó. */
export const keys = {
  me: ["me"] as const,
  businesses: ["businesses"] as const,
  business: (slug: string) => ["business", slug] as const,
  availability: (serviceId: string, date: string) => ["availability", serviceId, date] as const,
  availabilityAll: ["availability"] as const,
  myBookings: ["my-bookings"] as const,
  booking: (id: string) => ["booking", id] as const,
  myBusinesses: ["my-businesses"] as const,
  agenda: (businessId: string) => ["agenda", businessId] as const,
};

// --- público ---------------------------------------------------------------

export function useBusinesses() {
  return useQuery({
    queryKey: keys.businesses,
    queryFn: () => unwrap(api.GET("/businesses")),
    select: (d) => d.businesses,
  });
}

export function useBusiness(slug: string) {
  return useQuery({
    queryKey: keys.business(slug),
    queryFn: () => unwrap(api.GET("/businesses/{slug}", { params: { path: { slug } } })),
  });
}

export function useAvailability(serviceId: string | undefined, date: string | undefined) {
  return useQuery({
    queryKey: keys.availability(serviceId ?? "", date ?? ""),
    queryFn: () =>
      unwrap(
        api.GET("/services/{serviceId}/availability", {
          params: { path: { serviceId: serviceId! }, query: { date: date! } },
        }),
      ),
    enabled: Boolean(serviceId && date),
    select: (d) => d.slots,
    // Los turnos se ocupan en tiempo real: se refrescan al volver a la pestaña y cada 30 s.
    staleTime: 10_000,
    refetchInterval: 30_000,
  });
}

// --- cliente ---------------------------------------------------------------

export function useCreateBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { serviceId: string; startsAt: string; idempotencyKey: string }) =>
      unwrap(
        api.POST("/bookings", {
          body: { serviceId: vars.serviceId, startsAt: vars.startsAt },
          params: { header: { "idempotency-key": vars.idempotencyKey } },
        }),
      ),
    onSettled: () => {
      // Éxito o 409: en ambos casos la disponibilidad cambió.
      qc.invalidateQueries({ queryKey: keys.availabilityAll });
      qc.invalidateQueries({ queryKey: keys.myBookings });
    },
  });
}

export function useMyBookings(enabled = true) {
  return useQuery({
    queryKey: keys.myBookings,
    queryFn: () => unwrap(api.GET("/me/bookings")),
    select: (d) => d.bookings,
    enabled,
  });
}

/**
 * Una reserva puntual. Al volver del checkout la seña puede tardar unos segundos en
 * acreditarse (llega por webhook): mientras siga pendiente se consulta cada 3 s.
 */
export function useBooking(id: string | null) {
  return useQuery({
    queryKey: keys.booking(id ?? ""),
    queryFn: () => unwrap(api.GET("/bookings/{id}", { params: { path: { id: id! } } })),
    enabled: Boolean(id),
    refetchInterval: (q) => (q.state.data?.status === "PENDING_PAYMENT" ? 3_000 : false),
  });
}

/**
 * Cancelación con actualización optimista: la reserva se marca como cancelada
 * al instante y, si la API falla, se vuelve al estado anterior.
 */
export function useCancelBooking(listKey: readonly unknown[] = keys.myBookings) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST("/bookings/{id}/cancel", { params: { path: { id } } })),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: listKey });
      const previous = qc.getQueryData<{ bookings: Booking[] }>(listKey);
      qc.setQueryData<{ bookings: Booking[] }>(listKey, (old) =>
        old
          ? {
              bookings: old.bookings.map((b) =>
                b.id === id ? { ...b, status: "CANCELLED", cancelledAt: new Date().toISOString() } : b,
              ),
            }
          : old,
      );
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(listKey, ctx.previous);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: listKey });
      // La misma reserva puede estar cacheada en otra vista (lista / semana).
      qc.invalidateQueries({ queryKey: ["agenda"] });
      qc.invalidateQueries({ queryKey: keys.availabilityAll });
    },
  });
}

// --- dueño -----------------------------------------------------------------

export function useMyBusinesses(enabled = true) {
  return useQuery({
    queryKey: keys.myBusinesses,
    queryFn: () => unwrap(api.GET("/me/businesses")),
    select: (d) => d.businesses,
    enabled,
  });
}

export function useCreateBusiness() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; slug: string; timezone: string }) => unwrap(api.POST("/businesses", { body })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.myBusinesses });
      qc.invalidateQueries({ queryKey: keys.businesses });
    },
  });
}

export function useCreateService(businessId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; durationMin: number; priceCents: number; depositCents?: number | null }) =>
      unwrap(api.POST("/businesses/{id}/services", { params: { path: { id: businessId } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.myBusinesses }),
  });
}

export function useUpdateService(businessId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      serviceId,
      ...body
    }: {
      serviceId: string;
      name?: string;
      durationMin?: number;
      priceCents?: number;
      depositCents?: number | null;
      active?: boolean;
    }) =>
      unwrap(
        api.PATCH("/businesses/{id}/services/{serviceId}", {
          params: { path: { id: businessId, serviceId } },
          body,
        }),
      ),
    onMutate: async ({ serviceId, ...patch }) => {
      await qc.cancelQueries({ queryKey: keys.myBusinesses });
      const previous = qc.getQueryData<{ businesses: OwnedBusiness[] }>(keys.myBusinesses);
      qc.setQueryData<{ businesses: OwnedBusiness[] }>(keys.myBusinesses, (old) =>
        old
          ? {
              businesses: old.businesses.map((b) => ({
                ...b,
                services: b.services.map((s) => (s.id === serviceId ? { ...s, ...patch } : s)),
              })),
            }
          : old,
      );
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(keys.myBusinesses, ctx.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.myBusinesses }),
  });
}

export function useSaveAvailability(businessId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rules: Rule[]) =>
      unwrap(api.PUT("/businesses/{id}/availability", { params: { path: { id: businessId } }, body: { rules } })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.myBusinesses });
      qc.invalidateQueries({ queryKey: keys.availabilityAll });
    },
  });
}

export function useAgenda(businessId: string, from: string, to: string) {
  return useQuery({
    queryKey: [...keys.agenda(businessId), from, to],
    queryFn: () =>
      unwrap(
        api.GET("/businesses/{id}/bookings", {
          params: { path: { id: businessId }, query: { from, to } },
        }),
      ),
    select: (d) => d.bookings,
    refetchInterval: 30_000,
  });
}
