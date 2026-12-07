// International package prices (USD). New prices start at midnight on 1 January 2027, Jakarta time (WIB, UTC+7).
// Before that the pricing page shows today's prices plus a notice about the change; from then on it shows the new ones.
export const PRICE_CHANGE_AT = new Date("2027-01-01T00:00:00+07:00");

const OLD = { safar: 1200, amanah: 3000 };
const NEW = { safar: 1900, amanah: 3600 };

export type IntlPackageKey = keyof typeof NEW;

export const formatUsd = (n: number) => `$${n.toLocaleString("en-US")}`;

export function internationalPrices(now: Date = new Date()) {
  const changed = now >= PRICE_CHANGE_AT;
  return {
    current: changed ? NEW : OLD,
    upcoming: changed ? null : NEW,
    // Whole days left until the change, counted in Jakarta time (1 on 31 December)
    daysLeft: changed ? 0 : Math.ceil((PRICE_CHANGE_AT.getTime() - now.getTime()) / 86_400_000),
  };
}
