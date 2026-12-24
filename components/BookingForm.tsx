"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CONTACT, waMessage } from "@/lib/contact";
import {
  CLOSES,
  CONFIRMS,
  OPENS,
  PEOPLE,
  bookingBody,
  bookingErrors,
  hoursErrors,
  niceDate,
  niceTime,
  shareText,
  type Body,
  type Ride,
} from "@/lib/booking-rules";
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
  "email",
] as const;
type Field = (typeof FIELDS)[number];
type Errors = Partial<Record<keyof Body, string>>;

const tally = (e: Errors) => FIELDS.filter((f) => e[f]).length;
const toFix = (n: number) =>
  n === 1 ? "One thing to fix. It's marked above." : `${n} things to fix. They're marked above.`;

export default function BookingForm() {
  const [sending, setSending] = useState(false);
  const [found, setFound] = useState<Errors>({});
  const [foundCount, setFoundCount] = useState(0);
  const [problem, setProblem] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileRound, setTurnstileRound] = useState(0);
  const fold = useRef<HTMLDetailsElement>(null);
  const { pickup, dropoff, quote, isReturn, typePoint, ticket, setTicket, newRide } = useRideQuote();

  // The places are set outside this form (the card, the map, the fare board), so
  // their messages go by the current values.
  const errors: Errors = {
    ...found,
    pickupLocation: pickup.name.trim() ? undefined : found.pickupLocation,
    dropoffLocation: dropoff.name.trim() ? undefined : found.dropoffLocation,
  };
  const left = tally(errors);

  // Leaving Return takes the field away, and its message with it.
  useEffect(() => {
    if (!isReturn) setFound((f) => ({ ...f, returnTime: undefined }));
  }, [isReturn]);

  function clearError(e: React.FormEvent<HTMLFormElement>) {
    const { name } = e.target as HTMLInputElement;
    const form = new FormData(e.currentTarget);
    const time = (k: string) => form.get(k)?.toString() ?? "";
    setFound((f) => ({
      ...f,
      [name]: undefined,
      // A return time can be wrong only because of the pickup time, so check it again.
      ...(name === "pickupTime" &&
        f.returnTime && { returnTime: hoursErrors("", time("pickupTime"), time("returnTime")).returnTime }),
    }));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProblem("");

    const form = e.currentTarget;
    const body = bookingBody(new FormData(form), pickup, dropoff, isReturn);
    const fare = quote?.state === "ok" ? quote.fare : null;

    function succeed() {
      setFound({});
      setTurnstileToken("");
      // The card keeps the ride as sent, even if a fare board row was pressed meanwhile.
      typePoint("pickup", pickup);
      typePoint("dropoff", dropoff);
      setTicket({
        from: body.pickupLocation,
        to: body.dropoffLocation,
        date: body.pickupDate,
        time: body.pickupTime,
        isReturn,
        returnTime: body.returnTime,
        fare,
      });
    }

    // Bot honeypot: silently succeed without doing anything.
    if (body.company) return succeed();

    const bad: Errors = bookingErrors(body);
    // Text in a number field reads as blank, so only the field itself knows.
    if ((form.elements.namedItem("passengers") as HTMLInputElement).validity.badInput) bad.passengers = PEOPLE;
    if (bad.passengers || bad.email) fold.current!.open = true;
    // Rendered before the focus moves, so the field already points at its message.
    flushSync(() => {
      setFound(bad);
      setFoundCount(tally(bad));
    });
    const first = FIELDS.find((f) => bad[f]);
    if (first) return document.getElementById(first)?.focus();

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setProblem("Complete the check above, then press Request my ride again.");
      return;
    }

    const endpoint = process.env.NEXT_PUBLIC_BOOKING_ENDPOINT;

    // Preferred path: POST to the admin API when configured (real persistence).
    if (endpoint) {
      setSending(true);
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...body, turnstileToken }),
        });
        if (res.ok) return succeed();
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setProblem(data.error ?? "Your request didn't go through. Please try again or call us.");
      } catch {
        setProblem("Something went wrong. Please call us.");
      } finally {
        setSending(false);
      }
      // The server may have used the token, and one works only once: draw a fresh check.
      setTurnstileToken("");
      setTurnstileRound((n) => n + 1);
      return;
    }

    // Fallback path: no backend configured yet — open the visitor's email client.
    const lines = [
      `Name: ${body.name}`,
      `Phone: ${body.phone}`,
      body.email && `Email: ${body.email}`,
      body.pickupDate && `Pickup date: ${body.pickupDate}`,
      body.pickupTime && `Pickup time: ${body.pickupTime}`,
      isReturn && "Trip: Return",
      body.returnTime && `Return pickup time: ${body.returnTime}`,
      `Pickup: ${body.pickupLocation}`,
      `Drop-off: ${body.dropoffLocation}`,
      fare != null && `Estimated fare: ${fareLine(fare, isReturn)}`,
      body.serviceType && `Service: ${body.serviceType}`,
      body.passengers && `Passengers: ${body.passengers}`,
      body.mobility.length > 0 && `Mobility needs: ${body.mobility.join(", ")}`,
      body.notes && `Notes: ${body.notes}`,
      "Confirmed: can transfer, aid folds, caregiver rides, pays first by bank transfer",
    ].filter(Boolean);

    const subject = `Ride request from ${body.name}`;
    succeed();
    window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
  }

  // The input's error props. A hint's id, when there is one, comes first.
  const invalid = (f: Field, hint?: string) => ({
    "aria-invalid": !!errors[f],
    "aria-describedby": [hint, errors[f] && `${f}-err`].filter(Boolean).join(" ") || undefined,
  });

  return (
    <section id="book" className="wrap sec">
      <h2 id="book-heading" tabIndex={-1}>
        Where are you going?
      </h2>
      <div className="book">
        <FareQuote errors={errors} locked={sending || !!ticket} />

        {ticket ? (
          <Ticket ride={ticket} onAgain={newRide} />
        ) : (
          // post: with no script, a stray Enter must not put personal details in the address bar.
          <form method="post" onSubmit={onSubmit} onChange={clearError} className="fields" noValidate>
            <div className="cols">
              <div className="field">
                <label htmlFor="name">Full name</label>
                <input id="name" name="name" maxLength={200} autoComplete="name" {...invalid("name")} />
                <FieldError id="name" error={errors.name} />
              </div>
              <div className="field">
                <label htmlFor="phone">Phone</label>
                <input id="phone" name="phone" type="tel" maxLength={50} autoComplete="tel" {...invalid("phone")} />
                <FieldError id="phone" error={errors.phone} />
              </div>
              <div className="field">
                <label htmlFor="pickupDate">Pickup date</label>
                {/* max keeps the year to four digits. */}
                <input
                  id="pickupDate"
                  name="pickupDate"
                  type="date"
                  max="9999-12-31"
                  {...invalid("pickupDate", "pickupDate-hint")}
                />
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
                Please confirm <span className="optional">(tick all four)</span>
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
                  If any of these isn&apos;t possible, we&apos;re sorry, but we can&apos;t take this trip. Not sure?{" "}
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
                  <label htmlFor="passengers">How many people, including the caregiver?</label>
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
                  <input id="email" name="email" type="email" autoComplete="email" {...invalid("email")} />
                  <FieldError id="email" error={errors.email} />
                </div>
                <div className="field full">
                  <label htmlFor="notes">Anything else we should know?</label>
                  <textarea id="notes" name="notes" maxLength={5000} />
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
                key={turnstileRound}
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
              <p className="hint">We&apos;ll call or WhatsApp you to confirm the time and your fare.</p>
            </div>
            <noscript>
              <style>{".send{display:none!important}"}</style>
              <p>
                This form needs JavaScript. To book, call{" "}
                <a className="inline-link" href={`tel:${CONTACT.phoneTel}`}>
                  {CONTACT.phoneDisplay}
                </a>{" "}
                or{" "}
                <a className="inline-link" href={`https://wa.me/${CONTACT.whatsApp}?text=${waMessage}`}>
                  message us on WhatsApp
                </a>
                .
              </p>
            </noscript>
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
      !ride.isReturn ? "One way" : ride.returnTime ? `Return, back at ${niceTime(ride.returnTime)}` : "Return",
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
          We&apos;ll confirm your fare, then you pay by bank transfer before the ride.{" "}
          <span className="cash">No cash.</span>
        </p>
        <p>
          We&apos;ll call or WhatsApp you to confirm. Need the ride today?{" "}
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
            // The trip card must be live again before it can take focus.
            flushSync(onAgain);
            document.getElementById("pickupLocation")?.focus();
          }}
        >
          Book another ride
        </button>
      </div>
    </div>
  );
}
