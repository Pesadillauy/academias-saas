import { expect, it } from "vitest";
import { haceCuanto } from "./fecha";

it("acorta la antigüedad y pasa a la fecha después de una semana", () => {
  const ahora = Date.parse("2026-12-22T12:00:00Z");
  expect(haceCuanto("2026-12-22T11:59:40Z", ahora)).toBe("ahora");
  expect(haceCuanto("2026-12-22T11:15:00Z", ahora)).toBe("hace 45 min");
  expect(haceCuanto("2026-12-22T02:00:00Z", ahora)).toBe("hace 10 h");
  expect(haceCuanto("2026-12-19T12:00:00Z", ahora)).toBe("hace 3 d");
  expect(haceCuanto("2026-12-01T12:00:00Z", ahora)).toContain("2026");
});
