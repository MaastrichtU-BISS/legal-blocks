import { describe, expect, it } from "vitest";
import { describeSearch, keptQuery, queryForNow, today } from "../app/runtime/bindings/searchQuery";

const made = { dataset: "RS", params: { keywords: ["privacy"], dateStart: "1900-01-01", dateEnd: "2026-12-08" } };

describe("a kept case-law search", () => {
  it("is kept open-ended when it ended on the day it was made", () => {
    expect(keptQuery(made, "2026-12-08")).toEqual({ dataset: "RS", params: { keywords: ["privacy"], dateStart: "1900-01-01" } });
  });

  it("keeps an end date somebody chose", () => {
    expect(keptQuery(made, "2026-12-09")).toBe(made);
  });

  it("runs again up to the day it runs", () => {
    const kept = keptQuery(made, "2026-12-08");
    expect(queryForNow(kept, "2027-01-15")).toMatchObject({ params: { dateEnd: "2027-01-15" } });
    expect(queryForNow(made, "2027-01-15")).toBe(made);
  });

  it("is named after what it looks for", () => {
    expect(describeSearch(made)).toBe("privacy · Rechtspraak");
    expect(describeSearch({ dataset: "ECHR", params: { eclis: "ECLI:A, ECLI:B" } })).toBe("ECLI:A, ECLI:B · ECHR");
    expect(describeSearch({ params: { keywords: ["a", "b", "c", "d", "e"] } })).toBe("a, b, c +2");
    expect(describeSearch({ dataset: "RS", params: {} })).toBe("everything · Rechtspraak");
  });

  it("writes today as the query builder does", () => {
    expect(today(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});
