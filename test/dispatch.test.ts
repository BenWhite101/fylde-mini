import { describe, expect, it } from "vitest";
import { nextDispatchDate } from "../src/lib/dispatch";

const XMAS = [
  "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28",
  "2026-12-31", "2027-01-01", "2027-01-02",
];

describe("nextDispatchDate (Part 2)", () => {
  it("same day when approved on a weekday morning (winter, GMT)", () => {
    expect(nextDispatchDate(new Date("2027-01-11T09:00:00Z"))).toBe("2027-01-11");
  });
  it("next day when approved in the afternoon", () => {
    expect(nextDispatchDate(new Date("2027-01-11T12:30:00Z"))).toBe("2027-01-12");
  });
  it("Friday afternoon goes out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-15T13:00:00Z"))).toBe("2027-01-18");
  });
  it("weekend approvals go out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-16T09:00:00Z"))).toBe("2027-01-18");
  });
  it("skips closure dates", () => {
    expect(nextDispatchDate(new Date("2026-12-22T13:00:00Z"), XMAS)).toBe("2026-12-29");
  });
  // Add your own tests below (summer time, exactly 12:00, ...).
  it("same day at 11:59:59 UK time", () => {
    expect(nextDispatchDate(new Date("2027-01-11T11:59:59Z"))).toBe("2027-01-11");
  });
  it("next day at exactly 12:00 UK time", () => {
    expect(nextDispatchDate(new Date("2027-01-11T12:00:00Z"))).toBe("2027-01-12");
  });
  it("uses UK time in summer: 11:30 UTC is 12:30 BST, so next day", () => {
    expect(nextDispatchDate(new Date("2027-07-05T11:30:00Z"))).toBe("2027-07-06");
  });
  it("uses the UK date: 23:30 UTC on Monday is already Tuesday in summer", () => {
    expect(nextDispatchDate(new Date("2027-07-05T23:30:00Z"))).toBe("2027-07-06");
  });
  it("handles the clocks going back between Friday and Monday", () => {
    expect(nextDispatchDate(new Date("2027-10-29T11:30:00Z"))).toBe("2027-11-01"); // 12:30 BST
    expect(nextDispatchDate(new Date("2027-11-01T11:30:00Z"))).toBe("2027-11-01"); // 11:30 GMT
  });
  it("skips a weekend followed by a bank holiday Monday", () => {
    expect(nextDispatchDate(new Date("2027-05-28T13:00:00Z"), ["2027-05-31"])).toBe("2027-06-01");
  });
  it("does not dispatch on a closed day, even if approved that morning", () => {
    expect(nextDispatchDate(new Date("2027-05-31T08:00:00Z"), ["2027-05-31"])).toBe("2027-06-01");
  });
});
