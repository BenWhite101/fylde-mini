import type { Money, Order, OrderLine, Product } from "../types";

/** A single pen keeps the lower price if it's reordered within this many days. */
export const PRICE_LOCK_DAYS = 25;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * When the customer's most recent single-pen order was dispatched, or null if
 * they have never had one dispatched.
 */
export function lastSinglePenDispatch(
  orders: Order[],
  products: Product[],
): Date | null {
  const singlePenIds = new Set(
    products.filter((p) => p.singlePen).map((p) => p.id),
  );
  let latest: Date | null = null; // Check every order and keep the latest dispatch. find() would stop at the first
  for (const order of orders) {
    if (!order.dispatchedAt) continue; // not dispatched yet
    if (!order.lines.some((l) => singlePenIds.has(l.productId))) continue; // no pen in this order
    if (!latest || order.dispatchedAt > latest) latest = order.dispatchedAt;
  }
  return latest;
}

/**
 * Price-lock rule: the lock lasts exactly 25 days (25 x 24 hours) from the
 * moment the last single pen was dispatched. Ordering at any point before
 * that moment gets the lock price; at or after it, the standard price.
 */
export function isPriceLockActive(
  lastDispatch: Date | null,
  now: Date,
): boolean {
  if (!lastDispatch) return false;
  const daysSince = Math.floor(
    (now.getTime() - lastDispatch.getTime()) / DAY_MS,
  );
  return daysSince < PRICE_LOCK_DAYS; // Use < not <= // floor() turns 25d 1h into 25, so <= kept the lock on for almost 26 days
}

/** The price a customer pays for one unit of `product` right now. */
export function unitPriceFor(product: Product, lockActive: boolean): Money {
  if (product.singlePen && lockActive && product.lockPrice) {
    return product.lockPrice;
  }
  return product.standardPrice;
}

export type Totals = {
  subtotal: Money;
  vat: Money;
  delivery: Money;
  total: Money;
};

/**
 * Order totals. All prices INCLUDE VAT (UK retail), so `vat` is the VAT
 * contained in the subtotal, for the invoice - it is not added on top.
 * total = subtotal + delivery. Every value is a string with 2 decimals.
 */
export function computeTotals(
  lines: OrderLine[],
  products: Product[],
  delivery: Money,
): Totals {
  let subtotal = 0;
  let vat = 0;
  for (const line of lines) {
    const product = products.find((p) => p.id === line.productId);
    if (!product) throw new Error(`Unknown product ${line.productId}`);
    const lineTotal = Number(line.unitPrice) * line.quantity;
    subtotal += lineTotal;
    vat += (lineTotal * product.vatRate) / (100 + product.vatRate); // Prices already include VAT, so extract it from total
  }

  const total = subtotal + Number(delivery); // I've set delivery to a number as it was previously a string

  return {
    subtotal: subtotal.toFixed(2),
    vat: vat.toFixed(2),
    delivery,
    total: total.toFixed(2), // .toFixed(2) I've added here to render the price properly at 2 decimal places
  };
}
