import { describe, expect, it } from "vitest";
import { addDays, formatWeekRange, localMinutes, startOfWeek, weekDays, zonedTimeToUtc } from "./calendar";

describe("calendar", () => {
  it("calcula el lunes de la semana, también desde un domingo", () => {
    expect(startOfWeek("2026-12-02")).toBe("2026-11-30"); // miércoles
    expect(startOfWeek("2026-12-06")).toBe("2026-11-30"); // domingo
    expect(startOfWeek("2026-11-30")).toBe("2026-11-30"); // lunes
  });

  it("arma la semana cruzando fin de año", () => {
    expect(weekDays("2026-12-28")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("convierte hora local del negocio a UTC", () => {
    // Buenos Aires: UTC-3 todo el año.
    expect(zonedTimeToUtc("2026-12-07", 9 * 60, "America/Argentina/Buenos_Aires").toISOString()).toBe(
      "2026-12-07T12:00:00.000Z",
    );
    // Madrid en invierno: UTC+1.
    expect(zonedTimeToUtc("2026-12-07", 0, "Europe/Madrid").toISOString()).toBe("2026-12-06T23:00:00.000Z");
  });

  it("respeta los cambios de horario (DST)", () => {
    // 8/3/2026 en Nueva York: a las 02:00 se pasa a 03:00 (EST -5 → EDT -4).
    expect(zonedTimeToUtc("2026-03-08", 0, "America/New_York").toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(zonedTimeToUtc("2026-03-08", 9 * 60, "America/New_York").toISOString()).toBe("2026-03-08T13:00:00.000Z");
  });

  it("obtiene los minutos locales de un instante", () => {
    expect(localMinutes("2026-12-07T13:30:00.000Z", "America/Argentina/Buenos_Aires")).toBe(10 * 60 + 30);
  });

  it("formatea el rango de la semana", () => {
    expect(formatWeekRange("2026-11-30")).toBe("30 de noviembre – 6 de diciembre de 2026");
    expect(formatWeekRange("2026-12-07")).toBe("7 – 13 de diciembre de 2026");
  });
});
