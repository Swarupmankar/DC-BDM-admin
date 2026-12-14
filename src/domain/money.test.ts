import { describe, expect, it } from "vitest";
import { fmtUsd, generatePassword, passwordProblem } from "./money";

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
