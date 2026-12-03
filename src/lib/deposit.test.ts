import { describe, expect, it } from "vitest";
import type { Booking } from "../api/client";
import { cancelDepositNotice, depositBadge, displayStatus, isActive, minutesToPay } from "./deposit";

const NOW = Date.parse("2026-12-07T12:00:00Z");
const min = (m: number) => new Date(NOW + m * 60_000).toISOString();

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: "b1",
    businessId: "biz",
    serviceId: "svc",
    customerId: "c1",
    startsAt: min(3 * 24 * 60),
    endsAt: min(3 * 24 * 60 + 30),
    status: "CONFIRMED",
    createdAt: min(-10),
    cancelledAt: null,
    deposit: null,
    ...overrides,
  };
}

const pending = (expiresInMin: number) =>
  booking({
    status: "PENDING_PAYMENT",
    deposit: { amountCents: 300_000, status: "PENDING", expiresAt: min(expiresInMin), checkoutUrl: "https://pago" },
  });

describe("estado con seña", () => {
  it("una reserva pendiente con plazo vigente ocupa el horario", () => {
    const b = pending(10);
    expect(displayStatus(b, NOW)).toBe("PENDING_PAYMENT");
    expect(isActive(b, NOW)).toBe(true);
    expect(minutesToPay(b, NOW)).toBe(10);
    expect(depositBadge(b, NOW)).toEqual({ text: "Seña pendiente", tone: "amber" });
  });

  it("cuando vence el plazo pasa a vencida sin esperar a la API", () => {
    const b = pending(10);
    const later = NOW + 11 * 60_000;
    expect(displayStatus(b, later)).toBe("EXPIRED");
    expect(isActive(b, later)).toBe(false);
    expect(minutesToPay(b, later)).toBeNull();
    expect(depositBadge(b, later)).toBeNull();
  });

  it("los minutos restantes nunca muestran 0 mientras siga vigente", () => {
    expect(minutesToPay(pending(0.2), NOW)).toBe(1);
  });

  it("sin seña no hay etiqueta", () => {
    expect(depositBadge(booking(), NOW)).toBeNull();
  });
});

describe("aviso al cancelar", () => {
  const paid = (startsInHours: number) =>
    booking({
      startsAt: new Date(NOW + startsInHours * 3_600_000).toISOString(),
      deposit: { amountCents: 300_000, status: "PAID", expiresAt: null, checkoutUrl: null },
    });

  it("el cliente con 24 h o más la recupera", () => {
    expect(cancelDepositNotice(paid(24), NOW, "customer")).toBe("Se te devolverá la seña.");
  });

  it("el cliente con menos de 24 h la pierde", () => {
    expect(cancelDepositNotice(paid(23), NOW, "customer")).toMatch(/no se devuelve/);
  });

  it("si cancela el negocio se devuelve siempre", () => {
    expect(cancelDepositNotice(paid(1), NOW, "business")).toMatch(/devolverá/);
  });

  it("sin seña pagada no hay aviso", () => {
    expect(cancelDepositNotice(pending(10), NOW, "customer")).toBeNull();
  });
});
