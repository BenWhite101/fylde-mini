const ukClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

const CUTOFF_HOUR = 12; // 12:00 noon UK time

const toDateString = (day: Date): string => day.toISOString().slice(0, 10); // YYYY-MM-DD

function isDispatchDay(day: Date, closures: string[]): boolean {
  const weekday = day.getUTCDay(); // 0 = Sunday, 6 = Saturday
  return weekday !== 0 && weekday !== 6 && !closures.includes(toDateString(day));
}

export function nextDispatchDate(
  approvedAt: Date,
  closures: string[] = [],
): string {
  const uk = Object.fromEntries(
    ukClock.formatToParts(approvedAt).map((part) => [part.type, part.value]),
  );

  // Midnight UTC is just a stand-in for the UK calendar date, so adding days is safe
  const day = new Date(`${uk.year}-${uk.month}-${uk.day}T00:00:00Z`);
  const nextDay = () => day.setUTCDate(day.getUTCDate() + 1);

  if (Number(uk.hour) >= CUTOFF_HOUR) nextDay();
  while (!isDispatchDay(day, closures)) nextDay();

  return toDateString(day);
}


/**  FOR REFERENCE / EXPLANATION
1. ukClock converts the approval time to the UK date and hour. Intl is built into JavaScript and knows when the clocks change, so no new package is needed.

2. day holds just the UK date. UTC never has clock changes, so adding a day always moves exactly one day.

3. if: at 12:00 or later, start from tomorrow.

4. while: keep moving on while its a weekend or closure. It has to be a loop because closures can follow weekends, as at Christmas.
*/


/** TASK
 * PART 2 - implement this.
 *
 * Return the UK calendar date ("YYYY-MM-DD") on which an order that our
 * prescriber approved at `approvedAt` will be dispatched by the pharmacy.
 *
 * Rules:
 *  - The pharmacy dispatches Monday to Friday only.
 *  - Orders approved BEFORE 12:00 (midday) UK time on a dispatch day go out
 *    the same day. At 12:00 or later, they go out on the next dispatch day.
 *  - `closures` lists extra closed dates ("YYYY-MM-DD", UK dates), e.g. bank
 *    holidays and Christmas. A closed date is never a dispatch day.
 *  - "UK time" means Europe/London, so remember GMT in winter and BST
 *    (GMT+1) in summer. The server itself runs in UTC.
 *
 * You may not add new npm dependencies for this part.
 */
