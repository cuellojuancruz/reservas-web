import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { browser } from "../lib/browser";
import { API, SLOTS, business, server } from "../test/server";
import { renderRoutes } from "../test/render";
import { BusinessPage } from "./BusinessPage";

const routes = [
  { path: "/n/:slug", element: <BusinessPage /> },
  { path: "/mis-reservas", element: <h1>Mis reservas</h1> },
  { path: "/login", element: <h1>Login</h1> },
];

const login = () => localStorage.setItem("reservas.token", "fake-token");

describe("BusinessPage", () => {
  it("muestra servicios con precio y los horarios en hora del negocio", async () => {
    renderRoutes(routes, "/n/barberia-test");

    expect(await screen.findByRole("heading", { name: "Barbería Test" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Corte.*30 min.*\$\s12\.000/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Corte \+ barba.*45 min.*\$\s18\.000/ })).not.toBeChecked();

    const slots = within(await screen.findByRole("radiogroup", { name: "Horario" })).getAllByRole("radio");
    // 13:00Z y 13:30Z se muestran como 10:00 y 10:30 (Buenos Aires, UTC-3), sin importar la zona del navegador.
    expect(slots.map((s) => s.textContent)).toEqual(["10:00", "10:30"]);
  });

  it("elegir servicio y día seguidos conserva los dos en la URL", async () => {
    const { router } = renderRoutes(routes, "/n/barberia-test");
    const service = await screen.findByRole("radio", { name: /Corte \+ barba/ });
    const days = within(screen.getByRole("radiogroup", { name: "Día" })).getAllByRole("radio");

    // Dos clics antes de que React vuelva a renderizar (un solo act): el segundo no debe
    // pisar al primero. Pasaba en el navegador con clics rápidos.
    act(() => {
      service.click();
      days[2]!.click();
    });

    await waitFor(() => {
      const params = new URLSearchParams(router.state.location.search);
      expect(params.get("servicio")).toBe("s2");
      expect(params.get("fecha")).not.toBeNull();
    });
  });

  it("sin sesión, reservar manda al login conservando la selección", async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, "/n/barberia-test");

    await user.click(await screen.findByRole("radio", { name: "10:30" }));
    await user.click(screen.getByRole("button", { name: "Ingresá para reservar" }));

    expect(router.state.location.pathname).toBe("/login");
    const next = new URLSearchParams(router.state.location.search).get("next")!;
    expect(next).toContain("/n/barberia-test");
    expect(decodeURIComponent(next)).toContain(`hora=${SLOTS[1]}`);
  });

  it("reserva con Idempotency-Key y lleva a Mis reservas", async () => {
    login();
    let received: { body: unknown; key: string | null } | undefined;
    server.use(
      http.post(`${API}/bookings`, async ({ request }) => {
        received = { body: await request.json(), key: request.headers.get("idempotency-key") };
        return HttpResponse.json(
          {
            id: "bk1",
            businessId: "b1",
            serviceId: "s1",
            customerId: "u1",
            startsAt: SLOTS[0],
            endsAt: SLOTS[1],
            status: "CONFIRMED",
            createdAt: new Date().toISOString(),
            cancelledAt: null,
            deposit: null,
          },
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, "/n/barberia-test");

    await user.click(await screen.findByRole("radio", { name: "10:00" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar reserva" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/mis-reservas"));
    expect(received?.body).toEqual({ serviceId: "s1", startsAt: SLOTS[0] });
    expect(received?.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(await screen.findByText("¡Turno reservado!")).toBeInTheDocument();
  });

  it("si el horario se ocupó (409), avisa, lo deselecciona y vuelve a pedir la disponibilidad", async () => {
    login();
    let availabilityCalls = 0;
    server.use(
      http.get(`${API}/services/:id/availability`, () => {
        availabilityCalls++;
        // Después del 409 el turno de las 10:00 ya no está.
        return HttpResponse.json({ date: "x", slots: availabilityCalls === 1 ? SLOTS : [SLOTS[1]] });
      }),
      http.post(`${API}/bookings`, () =>
        HttpResponse.json({ error: { code: "SLOT_TAKEN", message: "Ese horario ya fue reservado" } }, { status: 409 }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, "/n/barberia-test");

    await user.click(await screen.findByRole("radio", { name: "10:00" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar reserva" }));

    expect(await screen.findByText("Alguien acaba de reservar ese horario")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("radio", { name: "10:00" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Confirmar reserva" })).toBeDisabled();
  });

  it("con seña, retiene el horario y lleva al checkout para pagarla", async () => {
    login();
    const checkoutUrl = "https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=123";
    server.use(
      http.get(`${API}/businesses/:slug`, () =>
        HttpResponse.json({
          ...business,
          services: [{ ...business.services[0], depositCents: 300_000 }],
        }),
      ),
      http.post(`${API}/bookings`, () =>
        HttpResponse.json(
          {
            id: "bk1",
            businessId: "b1",
            serviceId: "s1",
            customerId: "u1",
            startsAt: SLOTS[0],
            endsAt: SLOTS[1],
            status: "PENDING_PAYMENT",
            createdAt: new Date().toISOString(),
            cancelledAt: null,
            deposit: { amountCents: 300_000, status: "PENDING", expiresAt: new Date().toISOString(), checkoutUrl },
          },
          { status: 201 },
        ),
      ),
    );
    const redirect = vi.spyOn(browser, "redirect").mockImplementation(() => {});
    const user = userEvent.setup();
    renderRoutes(routes, "/n/barberia-test");

    expect(await screen.findByText("Seña a pagar ahora")).toBeInTheDocument();
    await user.click(await screen.findByRole("radio", { name: "10:00" }));
    await user.click(screen.getByRole("button", { name: "Reservar y pagar seña" }));

    await waitFor(() => expect(redirect).toHaveBeenCalledWith(checkoutUrl));
    redirect.mockRestore();
  });
});
