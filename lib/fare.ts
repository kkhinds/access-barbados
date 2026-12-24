// Fare rule. The admin's lib/fare.ts has the same rule: keep the two in step.
// lib/fare.json is overwritten by scripts/sync-from-admin.mjs at build.
import fare from "./fare.json" with { type: "json" };
import board from "./fare-board.json" with { type: "json" };

export const FARE_BASE: number = fare.baseBbd;
export const FARE_RATE: number = fare.perKmBbd;

/** Metres to km, one decimal: 7449 -> 7.4. Under 50 m is 0. */
export const toKm = (metres: number) => Math.round(metres / 100) / 10;

/**
 * base + km x rate, rounded up to the next whole BBD. Integer maths on purpose:
 * tenths x cents is a whole number, so the ceil is the only rounding. In floating
 * point 4.4 * 12.5 is 55.00000000000001 and a plain ceil charges 56.
 * No fare for a zero distance, a rate that is missing or not above 0, or a base
 * that is missing or below 0.
 */
export function fareBbd(km: number, base: number, rate: number): number | null {
  if (!(km > 0) || !(rate > 0) || !(base >= 0) || !Number.isFinite(base + rate)) return null;
  return Math.ceil((Math.round(base * 100) * 10 + Math.round(km * 10) * Math.round(rate * 100)) / 1000);
}

type Point = { lat: number | null; lng: number | null };

/**
 * The fare board's own km when the trip is exactly one of its rows, else null.
 * A fresh route can differ by a tenth of a km, and a visitor who pressed "$80"
 * must not then see "$81".
 */
export function boardKm(pickup: Point, dropoff: Point): number | null {
  if (dropoff.lat !== board.to.lat || dropoff.lng !== board.to.lng) return null;
  return board.rows.find((r) => r.lat === pickup.lat && r.lng === pickup.lng)?.km ?? null;
}

/** The board's rows with their one-way fares, worked out here and never typed. */
export const boardRows = board.rows.map((r) => ({ ...r, fare: fareBbd(r.km, FARE_BASE, FARE_RATE)! }));

/**
 * The one-way fare for a trip with both places pinned. A board trip has its fare
 * with no route at all, so a slow or failed route (null metres) can't take it away.
 */
export function priceRide(
  pickup: Point,
  dropoff: Point,
  metres: number | null,
): { state: "ok"; fare: number } | { state: "same" } | { state: "failed" } {
  const km = boardKm(pickup, dropoff) ?? (metres == null ? null : toKm(metres));
  if (km === 0) return { state: "same" };
  const fare = km && fareBbd(km, FARE_BASE, FARE_RATE);
  return fare ? { state: "ok", fare } : { state: "failed" };
}

/**
 * The one place the site doubles: a return is exactly 2 x the rounded one-way
 * fare, never the fare of twice the distance. The admin's tripFare has the same rule.
 */
export const tripTotal = (oneWay: number, isReturn: boolean) => (isReturn ? oneWay * 2 : oneWay);

/** "$46 BBD", or "$92 BBD return". Distance and rate stay off customer screens. */
export const fareLine = (oneWay: number, isReturn: boolean) =>
  `$${tripTotal(oneWay, isReturn)} BBD${isReturn ? " return" : ""}`;

/** The island, with a little sea. Same box the admin checks before it quotes. */
export function inBarbados(lat: number | null, lng: number | null): boolean {
  return lat != null && lng != null && lat >= 13.02 && lat <= 13.36 && lng >= -59.68 && lng <= -59.4;
}

/** What the map should fit: the route when there is one, both pins when the
 *  route lookup failed, otherwise null (leave the view alone). */
export function fitPoints(
  route: [number, number][] | null,
  failed: boolean,
  pickup: Point,
  dropoff: Point,
): [number, number][] | null {
  if (route?.length) return route;
  if (failed && pickup.lat != null && pickup.lng != null && dropoff.lat != null && dropoff.lng != null)
    return [[pickup.lat, pickup.lng], [dropoff.lat, dropoff.lng]];
  return null;
}
