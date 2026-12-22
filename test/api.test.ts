import { beforeEach, describe, expect, it } from "vitest";
import { WEBHOOK_SECRET, app } from "../src/app";
import { db, resetDb } from "../src/db";

beforeEach(() => resetDb());

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

const placeOrder = (userId: string) =>
  post("/orders", { lines: [{ productId: 1, quantity: 1 }] }, { "x-user-id": userId });

// Pretends to be the payment provider telling us an order was paid
const pay = (orderId: number, paymentId: string) =>
  post("/webhooks/payment", { orderId, paymentId, status: "paid" }, { "x-webhook-secret": WEBHOOK_SECRET });
const aliceCredit = () => db.users.find((u) => u.id === "u_alice")?.credit;

describe("API", () => {
  it("lists products", async () => {
    const res = await app.request("/products");
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: unknown[] };
    expect(json.data.length).toBe(4);
  });

  it("refuses to place an order without a user", async () => {
    const res = await post("/orders", { lines: [{ productId: 1, quantity: 1 }] });
    expect(res.status).toBe(401);
  });

  it("places an order at the standard price for a first-time customer", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { total: string; status: string } };
    expect(json.data.status).toBe("pending");
    expect(json.data.total).toBe("153.99");
  });

  it("rejects an unknown product", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 999, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });

  it("only lets customers view their own orders", async () => { // don't reveal whether the order exists or not, just that it is not theirs
    await placeOrder("u_alice");
    const own = await app.request("/orders/1", { headers: { "x-user-id": "u_alice" } });
    const other = await app.request("/orders/1", { headers: { "x-user-id": "u_bob" } });
    expect(own.status).toBe(200);
    expect(other.status).toBe(404);
  });

  /** 
   *  3 below - Payment webhook - repeats and referral credit.
   * The webhook didn't check whether an order had already been processed, or whether it was the customer's first, 
   * so referrers could be credited more than once and dispatched orders could go back to paid
   */
  it("credits the referrer once when the webhook is repeated", async () => {
    await placeOrder("u_bob");
    await pay(1, "pay_1");
    expect((await pay(1, "pay_1")).status).toBe(200);
    expect(aliceCredit()).toBe("5.00");
  });
  it("does not credit the referrer for a second order", async () => {
    await placeOrder("u_bob");
    await placeOrder("u_bob");
    await pay(1, "pay_1");
    await pay(2, "pay_2");
    expect(aliceCredit()).toBe("5.00");
  });
  it("does not move a dispatched order back to paid", async () => {
    await placeOrder("u_bob");
    await pay(1, "pay_1");
    db.orders[0]!.status = "dispatched";
    await pay(1, "pay_1");
    expect(db.orders[0]!.status).toBe("dispatched");
  });

  // QTY tests
  it.each([0, -1, 1.5])("rejects a quantity of %s", async (quantity) => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });
});
