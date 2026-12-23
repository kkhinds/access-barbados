"use client";

import { useEffect, useRef, useState } from "react";
import { CONTACT, waMessage } from "@/lib/contact";
import { CLOSES, OPENS, hoursErrors, niceDate, niceTime, shareText, type Ride } from "@/lib/booking-rules";
import { fareLine } from "@/lib/fare";
import servicesData from "@/lib/services.json";
import TurnstileWidget from "./TurnstileWidget";
import { FieldError } from "./LocationAutocomplete";
import FareQuote from "./FareQuote";
import { Fare, NO_FARE, useRideQuote } from "./RideQuote";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

// Labels come from lib/services.json, which the CI sync script overwrites from
// the admin's /api/public/sync endpoint before each build.
const serviceOptions = (servicesData as Array<{ label: string }>).map((s) => s.label);

const CONFIRMS = [
  { name: "canTransfer", label: "The rider can get into a car seat with the caregiver's help." },
  {
    name: "aidFolds",
    label: "Any wheelchair, walker or scooter folds and fits in a car trunk.",
    hint: "Bringing none? Tick this too.",
  },
  { name: "caregiverRides", label: "A caregiver rides along for the whole trip." },
  { name: "payFirst", label: "I'll pay the fare first by CIBC transfer. No cash." },
] as const;

const MOBILITY = ["Wheelchair user", "Walker", "Cane", "Oxygen tank", "Extra boarding time"];

// Every field that can show an error, by id, in page order: the first one takes the focus.
const FIELDS = [
  "pickupLocation",
  "dropoffLocation",
  "name",
  "phone",
  "pickupDate",
  "pickupTime",
  "returnTime",
  ...CONFIRMS.map((c) => c.name),
  "passengers",
] as const;
type Field = (typeof FIELDS)[number];
type Errors = Partial<Record<Field, string>>;

const tally = (e: Errors) => FIELDS.filter((f) => e[f]).length;
const toFix = (n: number) =>
  n === 1 ? "One thing to fix. It is marked above." : `${n} things to fix. They are marked above.`;

export default function BookingForm() {
  const [sending, setSending] = useState(false);
  const [found, setFound] = useState<Errors>({});
  const [foundCount, setFoundCount] = useState(0);
  const [problem, setProblem] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const fold = useRef<HTMLDetailsElement>(null);
  const { pickup, dropoff, quote, isReturn, setIsReturn, clearPins, ticket, setTicket } = useRideQuote();

  // The places and the trip type are set outside this form (the card, the map, the
  // fare board), so their messages go by the current values.
  const errors: Errors = {
    ...found,
    pickupLocation: pickup.name.trim() ? undefined : found.pickupLocation,
    dropoffLocation: dropoff.name.trim() ? undefined : found.dropoffLocation,
    returnTime: isReturn ? found.returnTime : undefined,
  };
  const left = tally(errors);

  function clearError(e: React.FormEvent<HTMLFormElement>) {
    const { name } = e.target as HTMLInputElement;
    // A return time can be wrong only because of the pickup time.
    setFound((f) => ({ ...f, [name]: undefined, ...(name === "pickupTime" && { returnTime: undefined }) }));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProblem("");

    const form = e.currentTarget;
    const formData = new FormData(form);
    const get = (k: string) => (formData.get(k)?.toString() ?? "").trim();

    const name = get("name");
    const phone = get("phone");
    const pickupDate = get("pickupDate");
    const pickupTime = get("pickupTime");
    const returnTime = isReturn ? get("returnTime") : "";
    const passengers = get("passengers");

    function succeed() {
      setTicket({
        from: pickup.name.trim(),
        to: dropoff.name.trim(),
        date: pickupDate,
        time: pickupTime,
        isReturn,
        returnTime,
        fare: quote?.state === "ok" ? quote.fare : null,
      });
      setFound({});
      setTurnstileToken("");
      form.reset();
      clearPins();
      setIsReturn(false);
    }

    // Bot honeypot: silently succeed without doing anything.
    if (get("company")) return succeed();

    const bad: Errors = hoursErrors(pickupDate, pickupTime, returnTime);
    if (!pickup.name.trim()) bad.pickupLocation = "Enter where we collect you.";
    if (!dropoff.name.trim()) bad.dropoffLocation = "Enter where you are going.";
    if (!name) bad.name = "Enter your full name.";
    if (!phone) bad.phone = "Enter a number we can call.";
    for (const c of CONFIRMS) if (!formData.has(c.name)) bad[c.name] = "Tick this to book.";
    if (passengers && Number(passengers) < 2) bad.passengers = "A caregiver rides too. Enter 2 or more.";
    setFound(bad);
    setFoundCount(tally(bad));

    const first = FIELDS.find((f) => bad[f]);
    if (first) {
      if (first === "passengers") fold.current!.open = true;
      document.getElementById(first)?.focus();
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setProblem("Complete the check above, then press Request my ride again.");
      return;
    }

    const mobility = formData.getAll("mobility").map((v) => v.toString());
    const endpoint = process.env.NEXT_PUBLIC_BOOKING_ENDPOINT;

    // Preferred path: POST to the admin API when configured (real persistence).
    if (endpoint) {
      setSending(true);
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            company: get("company"),
            name,
            phone,
            email: get("email"),
            pickupDate,
            pickupTime,
            isReturn,
            returnTime,
            pickupLocation: pickup.name,
            pickupLocationLat: pickup.lat,
            pickupLocationLng: pickup.lng,
            dropoffLocation: dropoff.name,
            dropoffLocationLat: dropoff.lat,
            dropoffLocationLng: dropoff.lng,
            serviceType: get("serviceType"),
            passengers,
            mobility,
            notes: get("notes"),
            // The checks above let nothing through unless all four are ticked.
            canTransfer: true,
            aidFolds: true,
            caregiverRides: true,
            payFirst: true,
            turnstileToken,
          }),
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? "Your request didn't go through. Please try again or call us.");
        }
        succeed();
      } catch (err) {
        setProblem(err instanceof Error ? err.message : "Something went wrong. Please call us.");
      } finally {
        setSending(false);
      }
      return;
    }

    // Fallback path: no backend configured yet — open the visitor's email client.
    const lines = [
      `Name: ${name}`,
      `Phone: ${phone}`,
      get("email") && `Email: ${get("email")}`,
      pickupDate && `Pickup date: ${pickupDate}`,
      pickupTime && `Pickup time: ${pickupTime}`,
      isReturn && "Trip: Return",
      returnTime && `Return pickup time: ${returnTime}`,
      `Pickup: ${pickup.name}`,
      `Drop-off: ${dropoff.name}`,
      quote?.state === "ok" && `Estimated fare: ${fareLine(quote.fare, isReturn)}`,
      get("serviceType") && `Service: ${get("serviceType")}`,
      passengers && `Passengers: ${passengers}`,
      mobility.length > 0 && `Mobility needs: ${mobility.join(", ")}`,
      get("notes") && `Notes: ${get("notes")}`,
      "Confirmed: can transfer, aid folds, caregiver rides, pays first by CIBC",
    ].filter(Boolean);

    const subject = `Ride request from ${name}`;
    const body = lines.join("\n");
    const mailto = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    succeed();
    window.location.href = mailto;
  }

  // The input's error props. A hint's id, when there is one, comes first.
  const invalid = (f: Field, hint?: string) => ({
    "aria-invalid": !!errors[f],
    "aria-describedby": [hint, errors[f] && `${f}-err`].filter(Boolean).join(" ") || undefined,
  });

  return (
    <section id="book" className="wrap sec">
      <h2>Where are you going?</h2>
      <div className="book">
        <FareQuote errors={errors} />

        {ticket ? (
          <Ticket ride={ticket} onAgain={() => setTicket(null)} />
        ) : (
          <form onSubmit={onSubmit} onChange={clearError} className="fields" noValidate>
            <div className="cols">
              <div className="field">
                <label htmlFor="name">Full name</label>
                <input id="name" name="name" autoComplete="name" {...invalid("name")} />
                <FieldError id="name" error={errors.name} />
              </div>
              <div className="field">
                <label htmlFor="phone">Phone</label>
                <input id="phone" name="phone" type="tel" autoComplete="tel" {...invalid("phone")} />
                <FieldError id="phone" error={errors.phone} />
              </div>
              <div className="field">
                <label htmlFor="pickupDate">Pickup date</label>
                <input id="pickupDate" name="pickupDate" type="date" {...invalid("pickupDate", "pickupDate-hint")} />
                <p className="hint" id="pickupDate-hint">Sunday to Friday.</p>
                <FieldError id="pickupDate" error={errors.pickupDate} />
              </div>
              <div className="field">
                <label htmlFor="pickupTime">Pickup time</label>
                <input
                  id="pickupTime"
                  name="pickupTime"
                  type="time"
                  min={OPENS}
                  max={CLOSES}
                  {...invalid("pickupTime", "pickupTime-hint")}
                />
                <p className="hint" id="pickupTime-hint">Between 7am and 7pm.</p>
                <FieldError id="pickupTime" error={errors.pickupTime} />
              </div>
              {isReturn && (
                <div className="field full">
                  <label htmlFor="returnTime">Return pickup time</label>
                  <input
                    id="returnTime"
                    name="returnTime"
                    type="time"
                    min={OPENS}
                    max={CLOSES}
                    {...invalid("returnTime", "returnTime-hint")}
                  />
                  <p className="hint" id="returnTime-hint">Same day, by 7pm.</p>
                  <FieldError id="returnTime" error={errors.returnTime} />
                </div>
              )}
            </div>

            <fieldset>
              <legend>
                Please confirm <span className="optional">(all four are needed)</span>
              </legend>
              <div className="ticks">
                {CONFIRMS.map((c) => (
                  <div key={c.name}>
                    <label className="tick">
                      <input type="checkbox" id={c.name} name={c.name} {...invalid(c.name)} />
                      <span>
                        {c.label} {"hint" in c && <span className="hint">{c.hint}</span>}
                      </span>
                    </label>
                    <FieldError id={c.name} error={errors[c.name]} />
                  </div>
                ))}
              </div>
              {CONFIRMS.some((c) => errors[c.name]) && (
                <p className="ticks-note">
                  If one of these isn&apos;t possible, we&apos;re sorry, we can&apos;t take this trip. Not sure?{" "}
                  <a
                    className="inline-link"
                    href={`https://wa.me/${CONTACT.whatsApp}?text=${waMessage}`}
                    target="_blank"
                    rel="noopener"
                  >
                    Message us on WhatsApp
                  </a>
                  .
                </p>
              )}
            </fieldset>

            <details className="fold" ref={fold}>
              <summary>
                <span>
                  Add more details <span className="optional">(optional)</span>
                </span>
              </summary>
              <div className="cols">
                <div className="field">
                  <label htmlFor="passengers">People riding, with the caregiver</label>
                  <input
                    id="passengers"
                    name="passengers"
                    type="number"
                    inputMode="numeric"
                    min={2}
                    max={20}
                    placeholder="2"
                    {...invalid("passengers")}
                  />
                  <FieldError id="passengers" error={errors.passengers} />
                </div>
                <div className="field">
                  <label htmlFor="serviceType">Service type</label>
                  <select id="serviceType" name="serviceType">
                    <option value="">Choose a service</option>
                    {serviceOptions.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <fieldset className="full">
                  <legend>Mobility needs</legend>
                  <div className="ticks needs">
                    {MOBILITY.map((m) => (
                      <label key={m} className="tick">
                        <input type="checkbox" name="mobility" value={m} />
                        {m}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="field full">
                  <label htmlFor="email">Email</label>
                  <input id="email" name="email" type="email" autoComplete="email" />
                </div>
                <div className="field full">
                  <label htmlFor="notes">Anything else?</label>
                  <textarea id="notes" name="notes" />
                </div>
              </div>
            </details>

            {/* Honeypot — should remain empty */}
            <div hidden aria-hidden="true">
              <label>
                Leave this field empty
                <input name="company" tabIndex={-1} autoComplete="off" />
              </label>
            </div>

            {TURNSTILE_SITE_KEY && (
              <TurnstileWidget
                siteKey={TURNSTILE_SITE_KEY}
                onToken={setTurnstileToken}
                onExpire={() => setTurnstileToken("")}
                onError={() => setTurnstileToken("")}
              />
            )}

            {/* The count on show goes down as fields are fixed. It is read out once, as found. */}
            {(left > 0 || problem) && (
              <>
                <p className="sr-only" role="alert">{left ? toFix(foundCount) : problem}</p>
                <p className="summary" aria-hidden="true">{left ? toFix(left) : problem}</p>
              </>
            )}
            <div className="send">
              <button type="submit" className="btn" disabled={sending}>
                {sending ? "Sending…" : "Request my ride"}
              </button>
              <p className="hint">We&apos;ll call or WhatsApp to confirm the time and your fare.</p>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

/** What the customer keeps after a send, in the form's place. */
function Ticket({ ride, onAgain }: { ride: Ride; onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Focus reads the heading out, so the ticket needs no live region.
  useEffect(() => heading.current?.focus(), []);

  const rows = [
    ["From", ride.from],
    ["To", ride.to],
    ["Date", niceDate(ride.date) || "To be agreed"],
    ["Time", niceTime(ride.time) || "To be agreed"],
    [
      "Trip",
      !ride.isReturn ? "One way" : ride.returnTime ? `Return, pickup ${niceTime(ride.returnTime)}` : "Return",
    ],
  ];

  return (
    <div className="ticket">
      <div className="ticket-head on-navy">
        <p>Access Barbados</p>
        <h3 ref={heading} tabIndex={-1}>
          Ride requested
        </h3>
      </div>
      <div className="fare-slab">
        {ride.fare != null ? (
          <Fare fare={ride.fare} isReturn={ride.isReturn} />
        ) : (
          <p className="fare-label">{NO_FARE}</p>
        )}
      </div>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="ticket-foot">
        <p>
          <span className="cash">No cash</span> We confirm your fare, then you pay first by CIBC transfer.
        </p>
        <p>
          We&apos;ll call or WhatsApp to confirm. Need the ride today?{" "}
          <a className="inline-link" href={`tel:${CONTACT.phoneTel}`}>
            Call us
          </a>
          .
        </p>
        <a
          className="btn"
          href={`https://wa.me/?text=${encodeURIComponent(shareText(ride))}`}
          target="_blank"
          rel="noopener"
        >
          Send to family on WhatsApp
        </a>
        <button
          type="button"
          className="btn btn-plain"
          onClick={() => {
            onAgain();
            document.getElementById("pickupLocation")?.focus();
          }}
        >
          Book another ride
        </button>
      </div>
    </div>
  );
}
