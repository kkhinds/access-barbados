"use client";

import { useState } from "react";
import { CONTACT } from "@/lib/contact";
import TurnstileWidget from "./TurnstileWidget";
import LocationAutocomplete from "./LocationAutocomplete";
import FareQuote from "./FareQuote";
import { FareSummary, TripChoice, useRideQuote } from "./RideQuote";
import { fareLine } from "@/lib/fare";
import servicesData from "@/lib/services.json";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
// Without a LocationIQ token there is no quote card and no fare; the form asks for the places itself.
const LOCATIONIQ_TOKEN = process.env.NEXT_PUBLIC_LOCATIONIQ_TOKEN ?? "";

type Status = "idle" | "submitting" | "success" | "error";

/** What the success screen says about the fare. Keeps the trip type: the choice is reset on success. */
type Sent = { fare: number; isReturn: boolean } | "unquoted" | null;

// Labels come from lib/services.json, which the CI sync script overwrites from
// the admin's /api/public/sync endpoint before each build.
const serviceOptions = (servicesData as Array<{ slug: string; label: string }>).map(
  (s) => s.label,
);

export default function BookingForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [sent, setSent] = useState<Sent>(null);
  // Places and fare are shared with the quote card beside the form.
  const { pickup, dropoff, quote, isReturn, setIsReturn, typePoint, clearPins } = useRideQuote();

  function succeed(form: HTMLFormElement) {
    setSent(
      !LOCATIONIQ_TOKEN
        ? null
        : quote?.state === "ok"
          ? { fare: quote.fare, isReturn }
          : pickup.name.trim() && dropoff.name.trim()
            ? "unquoted"
            : null,
    );
    setStatus("success");
    form.reset();
    clearPins();
    setIsReturn(false);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMsg("");

    const form = e.currentTarget;
    const formData = new FormData(form);
    const get = (k: string) => (formData.get(k)?.toString() ?? "").trim();

    // Bot honeypot: silently succeed without doing anything.
    if (get("company")) {
      setStatus("success");
      form.reset();
      return;
    }

    const name = get("name");
    const phone = get("phone");
    if (!name || !phone) {
      setStatus("error");
      setErrorMsg("Please include your name and phone number so we can reach you.");
      return;
    }

    // Same rule as the admin's returnTimeError: HH:MM compares correctly as text.
    const pickupTime = get("pickupTime");
    const returnTime = isReturn ? get("returnTime") : "";
    if (pickupTime && returnTime && returnTime <= pickupTime) {
      setStatus("error");
      setErrorMsg("Your return pickup time needs to be after your pickup time.");
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setStatus("error");
      setErrorMsg(
        "Please complete the verification check below the form, then try again.",
      );
      return;
    }

    const mobility = formData.getAll("mobility").map((v) => v.toString());
    const endpoint = process.env.NEXT_PUBLIC_BOOKING_ENDPOINT;

    // Preferred path: POST to the admin API when configured (real persistence).
    if (endpoint) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            company: get("company"),
            name,
            phone,
            email: get("email"),
            pickupDate: get("pickupDate"),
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
            passengers: get("passengers"),
            mobility,
            notes: get("notes"),
            turnstileToken,
          }),
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? "Your request didn't go through. Please try again or call us.");
        }

        succeed(form);
        setTurnstileToken("");
        return;
      } catch (err) {
        setStatus("error");
        setErrorMsg(err instanceof Error ? err.message : "Something went wrong. Please call us.");
        return;
      }
    }

    // Fallback path: no backend configured yet — open the visitor's email client.
    const lines = [
      `Name: ${name}`,
      `Phone: ${phone}`,
      get("email") && `Email: ${get("email")}`,
      get("pickupDate") && `Pickup date: ${get("pickupDate")}`,
      pickupTime && `Pickup time: ${pickupTime}`,
      isReturn && "Trip: Return",
      returnTime && `Return pickup time: ${returnTime}`,
      pickup.name && `Pickup: ${pickup.name}`,
      dropoff.name && `Drop-off: ${dropoff.name}`,
      quote?.state === "ok" && `Estimated fare: ${fareLine(quote.fare, isReturn)}`,
      get("serviceType") && `Service: ${get("serviceType")}`,
      get("passengers") && `Passengers: ${get("passengers")}`,
      mobility.length > 0 && `Mobility needs: ${mobility.join(", ")}`,
      get("notes") && `Notes: ${get("notes")}`,
    ].filter(Boolean);

    const subject = `Ride request from ${name}`;
    const body = lines.join("\n");
    const mailto = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    succeed(form);
    window.location.href = mailto;
  }

  return (
    <section id="book" className="section bg-linear-to-b from-brand-50/60 to-page
      dark:from-navy-800 dark:to-navy-900">
      <div className="container-page">
        <div className="max-w-3xl mx-auto text-center">
          <span className="eyebrow">Schedule a ride</span>
          <h2 className="h-display mt-3 sm:mt-4">Tell us where you need to go.</h2>
          <p className="mt-4 sm:mt-5 max-w-xl mx-auto text-base sm:text-lg/7 text-navy-700 leading-relaxed dark:text-mist-100">
            Name and phone is all we need to get started. Share as much else as you like.
            We&apos;ll call back to confirm pickup time, address, and anything special you need.
          </p>
        </div>

        {/* From 1024px: card left (two fifths), form right. Below: card first, form under it.
            No items-start: the left column stretches so the fare box can stick beside the form. */}
        <div className={LOCATIONIQ_TOKEN ? "mt-10 sm:mt-12 grid gap-6 lg:grid-cols-[2fr_3fr] lg:gap-8" : "mt-10 sm:mt-12 max-w-3xl mx-auto"}>
          {LOCATIONIQ_TOKEN && <div><FareQuote /></div>}
          <div className="card shadow-soft">
            {status === "success" ? (
              <div className="text-center py-6 sm:py-8" role="status" aria-live="polite">
                <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-brand-800
                  dark:bg-brand-900/40 dark:text-brand-300">
                  <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden>
                    <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z" />
                  </svg>
                </div>
                <h3 className="mt-4 text-xl sm:text-2xl font-bold text-navy-900 dark:text-mist-100">We&apos;ve got it.</h3>
                <p className="mt-3 text-base text-navy-700 max-w-md mx-auto dark:text-mist-100/85">
                  Thanks. We&apos;ll call you back to confirm the pickup. If you need the ride today,
                  give us a ring directly so we can sort it on the spot.
                </p>
                {sent && (
                  <p className="mt-3 text-base text-navy-700 max-w-md mx-auto dark:text-mist-100/85">
                    {sent === "unquoted"
                      ? "We'll confirm your fare when we call."
                      : `Estimated fare: ${fareLine(sent.fare, sent.isReturn)}. We'll confirm the final fare when we call.`}
                  </p>
                )}
                <div className="mt-6 grid grid-cols-1 sm:flex sm:flex-wrap sm:justify-center gap-3">
                  <a href={`tel:${CONTACT.phoneTel}`} className="btn-primary">
                    Call {CONTACT.phoneDisplay}
                  </a>
                  <button
                    type="button"
                    onClick={() => setStatus("idle")}
                    className="btn-secondary"
                  >
                    Book another ride
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2 items-end" noValidate>
                {!LOCATIONIQ_TOKEN && (
                  <>
                  <div className="sm:col-span-1">
                    <LocationAutocomplete
                      id="pickupLocation"
                      label={
                        <>
                          Pickup location <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional)</span>
                        </>
                      }
                      placeholder="Home address, hospital, hotel, landmark…"
                      value={pickup}
                      onChange={(v) => typePoint("pickup", v)}
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <LocationAutocomplete
                      id="dropoffLocation"
                      label={
                        <>
                          Drop-off location <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional)</span>
                        </>
                      }
                      placeholder="Destination"
                      value={dropoff}
                      onChange={(v) => typePoint("dropoff", v)}
                    />
                  </div>

                  <TripChoice className="sm:col-span-2" />
                  </>
                )}

                <div className="sm:col-span-1">
                  <label htmlFor="name" className="field-label">
                    Full name <span className="text-alert-700 dark:text-alert-300" aria-hidden>*</span>
                    <span className="sr-only">(required)</span>
                  </label>
                  <input id="name" name="name" required className="field-input" autoComplete="name" />
                </div>

                <div className="sm:col-span-1">
                  <label htmlFor="phone" className="field-label">
                    Phone <span className="text-alert-700 dark:text-alert-300" aria-hidden>*</span>
                    <span className="sr-only">(required)</span>
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    required
                    className="field-input"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="e.g. +1 (246) 555-0123"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="email" className="field-label">
                    Email <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional)</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className="field-input"
                    autoComplete="email"
                    placeholder="you@example.com"
                  />
                </div>

                <div className="sm:col-span-1">
                  <label htmlFor="pickupDate" className="field-label">
                    Pickup date <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional)</span>
                  </label>
                  <input id="pickupDate" name="pickupDate" type="date" className="field-input" />
                </div>

                <div className="sm:col-span-1">
                  <label htmlFor="pickupTime" className="field-label">
                    Pickup time <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional)</span>
                  </label>
                  <input id="pickupTime" name="pickupTime" type="time" className="field-input" />
                </div>

                {isReturn && (
                  // Its own row, so the pairs below keep their places.
                  <div className="sm:col-span-2 sm:w-[calc(50%-0.625rem)]">
                    <label htmlFor="returnTime" className="field-label">
                      Return pickup time <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional)</span>
                    </label>
                    <input id="returnTime" name="returnTime" type="time" className="field-input" aria-describedby="returnTime-hint" />
                    <p id="returnTime-hint" className="mt-1 text-sm text-navy-700 dark:text-mist-100/85">
                      Same day as your pickup. We&apos;ll confirm it when we call.
                    </p>
                  </div>
                )}

                <div className="sm:col-span-1">
                  <label htmlFor="serviceType" className="field-label">
                    Service type <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional)</span>
                  </label>
                  <select id="serviceType" name="serviceType" className="field-input">
                    <option value="">Choose a service…</option>
                    {serviceOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-1">
                  <label htmlFor="passengers" className="field-label">
                    Number of passengers <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional)</span>
                  </label>
                  <input
                    id="passengers"
                    name="passengers"
                    type="number"
                    min={1}
                    max={20}
                    className="field-input"
                    placeholder="1"
                  />
                </div>

                <fieldset className="sm:col-span-2">
                  <legend className="field-label">
                    Mobility needs <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional, select any)</span>
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {[
                      "Wheelchair user",
                      "Walker",
                      "Cane",
                      "Oxygen tank",
                      "Caregiver riding along",
                      "Extra boarding time",
                    ].map((m) => (
                      <label
                        key={m}
                        className="flex items-center gap-3 rounded-xl border-2 border-navy-600/30 bg-white px-3 py-3 min-h-[48px] hover:border-brand-700 has-checked:border-brand-700 has-checked:bg-brand-50 cursor-pointer transition
                          dark:bg-navy-900 dark:border-navy-700 dark:hover:border-brand-400 dark:has-checked:border-brand-400 dark:has-checked:bg-brand-900/30"
                      >
                        <input type="checkbox" name="mobility" value={m} className="h-5 w-5 accent-brand-600 flex-none dark:accent-brand-400" />
                        <span className="text-sm sm:text-base text-navy-800 dark:text-mist-100">{m}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="sm:col-span-2">
                  <label htmlFor="notes" className="field-label">
                    Anything else? <span className="text-navy-700 font-normal dark:text-mist-100/70">(optional)</span>
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={4}
                    className="field-input resize-none"
                    placeholder="Recurring weekly rides, multiple stops, things we should know to help you better…"
                  />
                </div>

                {/* Honeypot — should remain empty */}
                <div className="hidden" aria-hidden="true">
                  <label>
                    Leave this field empty
                    <input name="company" tabIndex={-1} autoComplete="off" />
                  </label>
                </div>

                {TURNSTILE_SITE_KEY && (
                  <div className="sm:col-span-2">
                    <TurnstileWidget
                      siteKey={TURNSTILE_SITE_KEY}
                      onToken={(t) => setTurnstileToken(t)}
                      onExpire={() => setTurnstileToken("")}
                      onError={() => setTurnstileToken("")}
                    />
                  </div>
                )}

                {status === "error" && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="sm:col-span-2 rounded-xl border-2 border-alert-600 bg-alert-50 px-4 py-3 text-alert-800 font-medium
                      dark:bg-alert-800/30 dark:border-alert-400 dark:text-alert-200"
                  >
                    <span className="sr-only">Error: </span>
                    {errorMsg || "Something went wrong. Please try again or call us."}
                  </div>
                )}

                {LOCATIONIQ_TOKEN && quote && quote.state !== "same" && (
                  // Not a live region: RideQuoteProvider announces the fare once for the page.
                  <div
                    className="sm:col-span-2 lg:hidden rounded-xl border-2 border-brand-700/40 bg-brand-50 px-4 py-3 text-base text-navy-800
                      dark:border-sky-500/50 dark:bg-navy-900 dark:text-mist-100"
                  >
                    <FareSummary quote={quote} isReturn={isReturn} />
                  </div>
                )}

                <div className="sm:col-span-2 flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-4 pt-2">
                  <p className="text-sm text-navy-700 text-center sm:text-left dark:text-mist-100/85">
                    Prefer to talk? Call{" "}
                    <a
                      href={`tel:${CONTACT.phoneTel}`}
                      className="font-semibold text-brand-800 underline underline-offset-2 decoration-2 hover:decoration-gold-500
                        dark:text-brand-300 dark:hover:decoration-gold-400"
                    >
                      {CONTACT.phoneDisplay}
                    </a>
                  </p>
                  <button
                    type="submit"
                    disabled={status === "submitting"}
                    className="btn-primary w-full sm:w-auto disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {status === "submitting" ? "Sending…" : "Request My Ride"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
