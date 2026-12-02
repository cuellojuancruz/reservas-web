import { describe, expect, it } from "vitest";
import { formatPrice, formatTime, hhmmToMinutes, minutesToHHMM, nextDays, slugify } from "./format";

describe("format", () => {
  it("muestra la hora en la zona del negocio, no en la del navegador", () => {
    const iso = "2030-01-07T13:00:00.000Z";
    expect(formatTime(iso, "America/Argentina/Buenos_Aires")).toBe("10:00");
    expect(formatTime(iso, "Europe/Madrid")).toBe("14:00");
  });

  it("calcula los próximos días según la fecha local del negocio", () => {
    // 02:00 UTC del 8 de enero = 23:00 del 7 de enero en Buenos Aires.
    const now = new Date("2030-01-08T02:00:00Z");
    expect(nextDays(3, "America/Argentina/Buenos_Aires", now)).toEqual(["2030-01-07", "2030-01-08", "2030-01-09"]);
    expect(nextDays(1, "Europe/Madrid", now)).toEqual(["2030-01-08"]);
  });

  it("cruza fin de mes y de año", () => {
    expect(nextDays(3, "UTC", new Date("2030-12-31T10:00:00Z"))).toEqual(["2030-12-31", "2031-01-01", "2031-01-02"]);
  });

  it("formatea precios en pesos a partir de centavos", () => {
    // Intl usa un espacio no separable entre el símbolo y el número.
    expect(formatPrice(1_250_000).replace(/\s/g, " ")).toBe("$ 12.500");
  });

  it("convierte entre minutos y HH:MM", () => {
    expect(minutesToHHMM(540)).toBe("09:00");
    expect(hhmmToMinutes("13:45")).toBe(825);
  });

  it("genera slugs sin tildes ni símbolos", () => {
    expect(slugify("  Peluquería Ñandú & Cía. ")).toBe("peluqueria-nandu-cia");
  });
});
