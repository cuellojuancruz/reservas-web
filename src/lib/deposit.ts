import type { Booking } from "../api/client";

/** Debe coincidir con FREE_CANCELLATION_HOURS de la API. */
export const FREE_CANCELLATION_HOURS = 24;

export type BookingStatus = Booking["status"];

/**
 * Estado a mostrar. La API ya informa EXPIRED cuando la retención venció, pero la pantalla
 * puede quedar abierta: con `now` actualizado, una reserva pendiente pasa a vencida sola.
 */
export function displayStatus(b: Booking, now: number): BookingStatus {
  if (b.status === "PENDING_PAYMENT" && b.deposit?.expiresAt && Date.parse(b.deposit.expiresAt) <= now) {
    return "EXPIRED";
  }
  return b.status;
}

/** Ocupa el horario: confirmada, o pendiente de pago con la retención vigente. */
export function isActive(b: Booking, now: number): boolean {
  const s = displayStatus(b, now);
  return s === "CONFIRMED" || s === "PENDING_PAYMENT";
}

export function isAwaitingPayment(b: Booking, now: number): boolean {
  return displayStatus(b, now) === "PENDING_PAYMENT";
}

/** Minutos que quedan para pagar la seña (redondeado hacia arriba), o null. */
export function minutesToPay(b: Booking, now: number): number | null {
  if (!isAwaitingPayment(b, now) || !b.deposit?.expiresAt) return null;
  return Math.max(1, Math.ceil((Date.parse(b.deposit.expiresAt) - now) / 60_000));
}

type Tone = "slate" | "green" | "red" | "amber";

/** Etiqueta del estado de la seña, o null si el servicio no la pide. */
export function depositBadge(b: Booking, now: number): { text: string; tone: Tone } | null {
  if (!b.deposit) return null;
  const status = displayStatus(b, now);
  switch (b.deposit.status) {
    case "PAID":
      return { text: "Seña pagada", tone: "green" };
    case "REFUNDED":
      return { text: "Seña devuelta", tone: "slate" };
    case "RETAINED":
      return { text: "Seña retenida", tone: "slate" };
    case "PENDING":
      return status === "EXPIRED" ? null : { text: "Seña pendiente", tone: "amber" };
    case "UNPAID":
      return null;
  }
}

/**
 * Qué pasa con la seña si se cancela ahora. La política la aplica la API; esto solo sirve
 * para avisarle a la persona antes de confirmar.
 */
export function cancelDepositNotice(b: Booking, now: number, by: "customer" | "business"): string | null {
  if (b.deposit?.status !== "PAID") return null;
  if (by === "business") return "Se le devolverá la seña al cliente.";
  const hoursBefore = (Date.parse(b.startsAt) - now) / 3_600_000;
  return hoursBefore >= FREE_CANCELLATION_HOURS
    ? "Se te devolverá la seña."
    : `Faltan menos de ${FREE_CANCELLATION_HOURS} h: la seña no se devuelve.`;
}
