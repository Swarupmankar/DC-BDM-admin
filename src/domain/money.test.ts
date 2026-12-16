import { describe, expect, it } from "vitest";
import { addDays, dayLabel, fmtUsd, generatePassword, lastDayOf, passwordProblem, periodLabel, periodOf, periodsOf, runDayOf, weekday } from "./money";

describe("password rule (§3.5)", () => {
  it("accepts 8+ with upper, lower, number and special", () => {
    expect(passwordProblem("Rohan-pass1!")).toBeNull();
  });
  it("names what's missing", () => {
    expect(passwordProblem("abc")).toBe("Add 8 characters, an upper-case letter, a number, a special character.");
    expect(passwordProblem("Abcdefg1")).toBe("Add a special character.");
  });
  it("generated passwords always pass", () => {
    for (let i = 0; i < 200; i++) expect(passwordProblem(generatePassword())).toBeNull();
  });
});

describe("money display", () => {
  it("takes the API's decimal strings", () => {
    expect(fmtUsd("10000.5")).toBe("$10,000.50");
    expect(fmtUsd("-160", { sign: true })).toBe("−$160.00");
  });
});

describe("settlement periods", () => {
  it("knows the weekday and month ends", () => {
    expect(weekday("2026-12-14")).toBe(1); // Monday
    expect(weekday("2026-12-20")).toBe(7); // Sunday
    expect(lastDayOf("2027-02")).toBe("2027-02-28");
    expect(lastDayOf("2028-02")).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("a monthly period is the whole month, settled on the 1st", () => {
    const p = periodOf("MONTH", "2026-12-16");
    expect(p).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(runDayOf(p)).toBe("2027-01-01");
    expect(periodLabel(p)).toBe("December 2026");
  });
  it("a weekly period is Monday to Sunday, settled on the Monday after", () => {
    const p = periodOf("WEEK", "2026-12-16");
    expect(p).toEqual({ start: "2026-12-14", end: "2026-12-20" });
    expect(runDayOf(p)).toBe("2026-12-21");
    expect(dayLabel(runDayOf(p))).toBe("Mon 21 Dec");
    expect(periodLabel(p)).toBe("14–20 Dec 2026");
  });
  it("a week crossing a month is split at the month end", () => {
    expect(periodOf("WEEK", "2026-12-30")).toEqual({ start: "2026-12-28", end: "2026-12-31" });
    expect(periodOf("WEEK", "2027-01-02")).toEqual({ start: "2027-01-01", end: "2027-01-03" });
    expect(runDayOf(periodOf("WEEK", "2026-12-30"))).toBe("2027-01-01");
    expect(periodLabel({ start: "2027-01-31", end: "2027-01-31" })).toBe("31 Jan 2027");
  });
  it("a month's weekly periods cover every day once", () => {
    const ps = periodsOf("WEEK", "2027-01");
    expect(ps.map((p) => `${p.start}..${p.end}`)).toEqual([
      "2027-01-01..2027-01-03",
      "2027-01-04..2027-01-10",
      "2027-01-11..2027-01-17",
      "2027-01-18..2027-01-24",
      "2027-01-25..2027-01-31",
    ]);
    expect(periodsOf("MONTH", "2027-01")).toEqual([{ start: "2027-01-01", end: "2027-01-31" }]);
  });
});
