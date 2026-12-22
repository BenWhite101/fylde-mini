import { describe, expect, it } from "vitest";
import { db, resetDb } from "../src/db";
import { computeTotals, isPriceLockActive, lastSinglePenDispatch } from "../src/lib/pricing";
import type { Order } from "../src/types";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2027-01-20T10:00:00Z");

describe("isPriceLockActive", () => {
  it("is off when there was no previous single pen", () => {
    expect(isPriceLockActive(null, now)).toBe(false);
  });
  it("is on 24 days after dispatch", () => {
    expect(isPriceLockActive(new Date(now.getTime() - 24 * DAY), now)).toBe(true);
  });
  it("is off 25 days and 1 hour after dispatch", () => {
    const dispatched = new Date(now.getTime() - 25 * DAY - 60 * 60 * 1000);
    expect(isPriceLockActive(dispatched, now)).toBe(false);
  });
  // additional tests to check the edge cases around the 25d limit
  it("is on 1ms before the 25 days are up", () => {
    const dispatched = new Date(now.getTime() - 25 * DAY + 1);
    expect(isPriceLockActive(dispatched, now)).toBe(true);
  });
  it("is off at exactly 25 days", () => {
    const dispatched = new Date(now.getTime() - 25 * DAY);
    expect(isPriceLockActive(dispatched, now)).toBe(false);
  });
});

describe("computeTotals", () => {
  resetDb();

  it("adds delivery to a zero-VAT order", () => {
    const t = computeTotals(
      [{ productId: 1, quantity: 1, unitPrice: "109.00" }],
      db.products,
      "4.99",
    );
    expect(t).toEqual({
      subtotal: "109.00",
      vat: "0.00",
      delivery: "4.99",
      total: "113.99",
    });
  });

  it("works out the VAT included in a 20% item", () => {
    const t = computeTotals(
      [{ productId: 3, quantity: 1, unitPrice: "12.00" }],
      db.products,
      "4.99",
    );
    expect(t.vat).toBe("2.00");
    expect(t.total).toBe("16.99");
  });
});

// Builds a single-pen order so each test only sets what it cares about
const penOrder = (id: number, dispatchedAt: Date | null): Order => ({
  id,
  userId: "u_alice",
  status: dispatchedAt ? "dispatched" : "paid",
  lines: [{ productId: 1, quantity: 1, unitPrice: "149.00" }],
  subtotal: "149.00",
  vat: "0.00",
  delivery: "4.99",
  total: "153.99",
  createdAt: new Date("2027-01-01T10:00:00Z"),
  dispatchedAt,
  paymentId: `pay_${id}`,
});

describe("lastSinglePenDispatch", () => {
  it("uses the most recent dispatch, not the first one found", () => {
    const january = new Date("2027-01-05T10:00:00Z");
    const march = new Date("2027-03-05T10:00:00Z");
    const orders = [penOrder(1, january), penOrder(2, march), penOrder(3, null)];
    expect(lastSinglePenDispatch(orders, db.products)).toEqual(march);
  });
});