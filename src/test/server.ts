import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const API = "http://localhost:3000";

export const business = {
  id: "b1",
  name: "Barbería Test",
  slug: "barberia-test",
  timezone: "America/Argentina/Buenos_Aires",
  services: [
    { id: "s1", name: "Corte", durationMin: 30, priceCents: 1_200_000, depositCents: null, active: true },
    { id: "s2", name: "Corte + barba", durationMin: 45, priceCents: 1_800_000, depositCents: null, active: true },
  ],
  // Abierto todos los días para que el test no dependa de qué día se corre.
  rules: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMinute: 540, endMinute: 780 })),
};

/** 10:00 y 10:30 en Buenos Aires (UTC-3). */
export const SLOTS = ["2030-01-07T13:00:00.000Z", "2030-01-07T13:30:00.000Z"];

export const customer = { id: "u1", email: "cliente@test.com", name: "Cliente Test", role: "CUSTOMER" as const };

export const server = setupServer(
  http.get(`${API}/businesses/:slug`, () => HttpResponse.json(business)),
  http.get(`${API}/services/:id/availability`, ({ request }) =>
    HttpResponse.json({ date: new URL(request.url).searchParams.get("date"), slots: SLOTS }),
  ),
  http.get(`${API}/auth/me`, ({ request }) =>
    request.headers.get("authorization")
      ? HttpResponse.json(customer)
      : HttpResponse.json({ error: { code: "UNAUTHORIZED", message: "Token ausente" } }, { status: 401 }),
  ),
  http.get(`${API}/me/bookings`, () => HttpResponse.json({ bookings: [] })),
);
