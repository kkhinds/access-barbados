// The booking form's rules that need no browser. The admin's
// lib/validation/booking.ts checks the same hours: keep the two in step.
import { CONTACT } from "./contact.ts";
import { fareLine } from "./fare.ts";

// HH:MM compares correctly as text.
export const OPENS = "07:00";
export const CLOSES = "19:00";

const HOURS = "Choose a time from 7am to 7pm.";
const closed = (t: string) => t !== "" && (t < OPENS || t > CLOSES);

/** A message for each of the three fields that fails. Blanks pass. */
export function hoursErrors(date: string, time: string, returnTime: string) {
  const e: { pickupDate?: string; pickupTime?: string; returnTime?: string } = {};
  // The day comes from the text itself, read as UTC, so no time zone can shift it.
  if (date && new Date(`${date}T00:00:00Z`).getUTCDay() === 6)
    e.pickupDate = "We're closed on Saturdays. Choose another day.";
  if (closed(time)) e.pickupTime = HOURS;
  if (closed(returnTime)) e.returnTime = HOURS;
  else if (time && returnTime && returnTime <= time) e.returnTime = "Choose a time after your pickup time.";
  return e;
}

/** "2026-11-17" -> "Tue, 17 Nov". toUTCString reads the same in every browser. */
export const niceDate = (d: string) =>
  d && new Date(`${d}T00:00:00Z`).toUTCString().slice(0, 11).replace(", 0", ", ");

/** "15:30" -> "3:30 pm" */
export function niceTime(t: string) {
  if (!t) return "";
  const h = Number(t.slice(0, 2));
  return `${h % 12 || 12}${t.slice(2, 5)} ${h < 12 ? "am" : "pm"}`;
}

export type Ride = {
  from: string;
  to: string;
  date: string;
  time: string;
  isReturn: boolean;
  returnTime: string;
  /** One way, in BBD; null when there was no quote. */
  fare: number | null;
};

/** The WhatsApp text a customer sends to family. It never carries their name or number. */
export const shareText = (r: Ride) =>
  [
    "Access Barbados ride requested",
    `From: ${r.from}`,
    `To: ${r.to}`,
    [niceDate(r.date), niceTime(r.time)].filter(Boolean).join(", "),
    r.isReturn && r.returnTime && `Return pickup: ${niceTime(r.returnTime)}`,
    r.fare != null && `Estimated fare: ${fareLine(r.fare, r.isReturn)}`,
    "Pay first by CIBC transfer, no cash.",
    `Access Barbados ${CONTACT.phoneDisplay}`,
  ]
    .filter(Boolean)
    .join("\n");
