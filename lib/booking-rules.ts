// The booking form's rules that need no browser. The admin's
// lib/validation/booking.ts checks the same things: keep the two in step.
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
    r.isReturn && r.returnTime && `Return, back at ${niceTime(r.returnTime)}`,
    r.fare != null && `Estimated fare: ${fareLine(r.fare, r.isReturn)}`,
    "Pay first by CIBC transfer, no cash.",
    `Access Barbados ${CONTACT.phoneDisplay}`,
  ]
    .filter(Boolean)
    .join("\n");

/** All four are needed. */
export const CONFIRMS = [
  { name: "canTransfer", label: "The rider can get into a car seat with the caregiver's help." },
  {
    name: "aidFolds",
    label: "Any wheelchair, walker or scooter folds and fits in a car trunk.",
    hint: "Bringing none? Tick this too.",
  },
  { name: "caregiverRides", label: "A caregiver rides along for the whole trip." },
  { name: "payFirst", label: "I'll pay the fare first by CIBC transfer. No cash." },
] as const;

type Place = { name: string; lat: number | null; lng: number | null };

/** What the form sends, less the Turnstile token. No fare: the server works it out. */
export function bookingBody(form: FormData, pickup: Place, dropoff: Place, isReturn: boolean) {
  const get = (k: string) => (form.get(k)?.toString() ?? "").trim();
  return {
    company: get("company"),
    name: get("name"),
    phone: get("phone"),
    email: get("email"),
    pickupDate: get("pickupDate"),
    pickupTime: get("pickupTime"),
    isReturn,
    returnTime: isReturn ? get("returnTime") : "",
    pickupLocation: pickup.name.trim(),
    pickupLocationLat: pickup.lat,
    pickupLocationLng: pickup.lng,
    dropoffLocation: dropoff.name.trim(),
    dropoffLocationLat: dropoff.lat,
    dropoffLocationLng: dropoff.lng,
    serviceType: get("serviceType"),
    passengers: get("passengers"),
    mobility: form.getAll("mobility").map(String),
    notes: get("notes"),
    canTransfer: form.has("canTransfer"),
    aidFolds: form.has("aidFolds"),
    caregiverRides: form.has("caregiverRides"),
    payFirst: form.has("payFirst"),
  };
}

export type Body = ReturnType<typeof bookingBody>;

export const PEOPLE = "Enter a number from 2 to 20.";
// The admin's own pattern (zod's), so nothing passes here and is refused there.
const EMAIL =
  /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;

/** A message for every field that fails, by field name. */
export function bookingErrors(b: Body) {
  const e: Partial<Record<keyof Body, string>> = hoursErrors(b.pickupDate, b.pickupTime, b.returnTime);
  if (!b.pickupLocation.trim()) e.pickupLocation = "Enter where we collect you.";
  if (!b.dropoffLocation.trim()) e.dropoffLocation = "Enter where you are going.";
  if (!b.name) e.name = "Enter your full name.";
  if (b.phone.length < 4) e.phone = "Enter a number we can call.";
  for (const { name } of CONFIRMS) if (!b[name]) e[name] = "Tick this to book.";
  const people = Number(b.passengers);
  if (b.passengers === "1") e.passengers = "A caregiver rides too. Enter 2 or more.";
  else if (b.passengers && !(Number.isInteger(people) && people >= 2 && people <= 20)) e.passengers = PEOPLE;
  if (b.email && !EMAIL.test(b.email)) e.email = "Enter an email like name@example.com, or leave it blank.";
  return e;
}
