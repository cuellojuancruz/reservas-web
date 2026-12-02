import { describe, expect, it } from "vitest";
import { fromRules, toRules, validateDay } from "./schedule";

describe("schedule", () => {
  it("ida y vuelta entre reglas de la API y el horario del editor", () => {
    const rules = [
      { weekday: 1, startMinute: 900, endMinute: 1140 },
      { weekday: 1, startMinute: 540, endMinute: 780 },
      { weekday: 6, startMinute: 540, endMinute: 780 },
    ];
    const week = fromRules(rules);
    expect(week[1]).toEqual([
      { start: "09:00", end: "13:00" },
      { start: "15:00", end: "19:00" },
    ]);
    expect(week[0]).toEqual([]);
    expect(toRules(week)).toEqual([
      { weekday: 1, startMinute: 540, endMinute: 780 },
      { weekday: 1, startMinute: 900, endMinute: 1140 },
      { weekday: 6, startMinute: 540, endMinute: 780 },
    ]);
  });

  it("acepta franjas pegadas y rechaza superpuestas o invertidas", () => {
    expect(
      validateDay([
        { start: "09:00", end: "13:00" },
        { start: "13:00", end: "18:00" },
      ]),
    ).toBeNull();
    expect(
      validateDay([
        { start: "15:00", end: "19:00" },
        { start: "09:00", end: "15:30" },
      ]),
    ).toBe("Hay franjas que se superponen");
    expect(validateDay([{ start: "18:00", end: "09:00" }])).toMatch(/posterior/);
    expect(validateDay([{ start: "", end: "09:00" }])).toBe("Completá las horas");
  });
});
