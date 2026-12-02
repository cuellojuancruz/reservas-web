import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import type { OwnedBusiness } from "../../api/client";
import { addDays, startOfWeek, todayKey, zonedTimeToUtc } from "../../lib/calendar";
import { dayParts } from "../../lib/format";
import { renderRoutes } from "../../test/render";
import { API, server } from "../../test/server";
import { WeekView } from "./WeekView";

const TZ = "America/Argentina/Buenos_Aires";

const business: OwnedBusiness = {
  id: "b1",
  name: "Barbería Test",
  slug: "barberia-test",
  timezone: TZ,
  services: [],
  rules: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMinute: 540, endMinute: 1140 })),
};

// Se usa la semana que viene para que el turno siempre esté en el futuro (cancelable).
const nextMonday = addDays(startOfWeek(todayKey(TZ)), 7);
const nextWednesday = addDays(nextMonday, 2);

const booking = {
  id: "bk1",
  businessId: "b1",
  serviceId: "s1",
  customerId: "u1",
  startsAt: zonedTimeToUtc(nextWednesday, 10 * 60, TZ).toISOString(),
  endsAt: zonedTimeToUtc(nextWednesday, 10 * 60 + 45, TZ).toISOString(),
  status: "CONFIRMED" as const,
  createdAt: new Date().toISOString(),
  cancelledAt: null,
  service: { name: "Corte + barba", durationMin: 45, priceCents: 1_800_000 },
  customer: { name: "Ana Pérez", email: "ana@test.com" },
};

function mockAgenda() {
  const requestedFrom: string[] = [];
  server.use(
    http.get(`${API}/businesses/:id/bookings`, ({ request }) => {
      const from = new URL(request.url).searchParams.get("from")!;
      requestedFrom.push(from);
      // Solo la semana que viene tiene turnos.
      const isNextWeek = from === zonedTimeToUtc(nextMonday, 0, TZ).toISOString();
      return HttpResponse.json({ bookings: isNextWeek ? [booking] : [] });
    }),
  );
  return requestedFrom;
}

const renderWeek = () => renderRoutes([{ path: "/", element: <WeekView business={business} /> }], "/");

describe("WeekView", () => {
  it("pide cada semana por su rango y ubica el turno en su día", async () => {
    const requestedFrom = mockAgenda();
    const user = userEvent.setup();
    renderWeek();

    expect(await screen.findByText("0 turnos")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Semana siguiente" }));

    const wednesday = await screen.findByRole("group", { name: `${dayParts(nextWednesday).long}: 1 turnos` });
    expect(within(wednesday).getByRole("button", { name: /10:00 Ana Pérez, Corte \+ barba/ })).toBeInTheDocument();
    expect(screen.getByText("1 turno")).toBeInTheDocument();

    // El rango pedido arranca el lunes a las 00:00 hora del negocio (03:00 UTC en Buenos Aires).
    expect(requestedFrom.at(-1)).toBe(`${nextMonday}T03:00:00.000Z`);
  });

  it("abre el detalle del turno y permite cancelarlo", async () => {
    mockAgenda();
    let cancelledId: string | undefined;
    server.use(
      http.post(`${API}/bookings/:id/cancel`, ({ params }) => {
        cancelledId = params.id as string;
        return HttpResponse.json({ ...booking, status: "CANCELLED", cancelledAt: new Date().toISOString() });
      }),
    );
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    renderWeek();

    await user.click(await screen.findByRole("button", { name: "Semana siguiente" }));
    await user.click(await screen.findByRole("button", { name: /10:00 Ana Pérez/ }));

    const dialog = screen.getByRole("dialog", { name: "Ana Pérez" });
    expect(within(dialog).getByText("10:00 – 10:45")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "ana@test.com" })).toHaveAttribute("href", "mailto:ana@test.com");

    await user.click(within(dialog).getByRole("button", { name: "Cancelar turno" }));

    await waitFor(() => expect(cancelledId).toBe("bk1"));
    expect(await screen.findByText("Turno cancelado")).toBeInTheDocument();
  });
});
