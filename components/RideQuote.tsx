"use client";

// One piece of state for the ride: the two places, the fare and the ticket. The trip
// card and the fare board set the places, and the form sends them.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { fareLine, inBarbados, priceRide, tripTotal } from "@/lib/fare";
import { reverseGeocode, routeBetween } from "@/lib/locationiq";
import type { LocationValue } from "./LocationAutocomplete";
import type { Which } from "./FareMap";
import type { Ride } from "@/lib/booking-rules";

// Without a LocationIQ token there is no map and no fare.
export const LOCATIONIQ_TOKEN = process.env.NEXT_PUBLIC_LOCATIONIQ_TOKEN ?? "";

type Quote =
  | null
  | { state: "working" }
  // line: the road, for the map. Null until the route is in, and when it can't be had.
  | (ReturnType<typeof priceRide> & { line: [number, number][] | null });

const EMPTY: LocationValue = { name: "", lat: null, lng: null };

export const NO_FARE = "We'll tell you the fare when we call.";
const WORKING = "Working out your fare…";
const NO_PLACE = "We couldn't find an address there. Try a road or a building.";
const SAME = "Your pickup and drop-off are the same place. Move one of the pins to see a fare.";

type RideQuote = {
  pickup: LocationValue;
  dropoff: LocationValue;
  quote: Quote;
  /** Return trip. quote.fare stays the one-way figure; fareLine doubles it. */
  isReturn: boolean;
  setIsReturn: (v: boolean) => void;
  /** State 7: a map tap found no address. */
  noPlace: boolean;
  /** True once the customer asks for the map or chooses a typed suggestion. */
  mapWanted: boolean;
  wantMap: () => void;
  typePoint: (which: Which, v: LocationValue) => void;
  mapPick: (which: Which, lat: number, lng: number) => void;
  /** The ride just sent, shown in the form's place until the next one starts. */
  ticket: Ride | null;
  setTicket: (t: Ride) => void;
  /** Clears the ticket, the places and the trip type. */
  newRide: () => void;
};

const Ctx = createContext<RideQuote | null>(null);

export const useRideQuote = () => useContext(Ctx)!;

export function RideQuoteProvider({ children }: { children: ReactNode }) {
  const [pickup, setPickup] = useState<LocationValue>(EMPTY);
  const [dropoff, setDropoff] = useState<LocationValue>(EMPTY);
  const [live, setQuote] = useState<Quote>(null);
  const [noPlace, setNoPlace] = useState(false);
  const [mapWanted, setMapWanted] = useState(false);
  const [isReturn, setIsReturn] = useState(false);
  const [ticket, setTicket] = useState<Ride | null>(null);
  const lookups = useRef<Partial<Record<Which, AbortController>>>({});

  // Quote whenever both points have coordinates, from the map or the fields.
  useEffect(() => {
    if (!LOCATIONIQ_TOKEN) return;
    if (pickup.lat == null || pickup.lng == null || dropoff.lat == null || dropoff.lng == null) {
      setQuote(null);
      return;
    }
    const ctrl = new AbortController();
    const [a, b] = [{ lat: pickup.lat, lng: pickup.lng }, { lat: dropoff.lat, lng: dropoff.lng }];
    // A fare board trip has its fare already; the route only adds the line.
    const now = priceRide(a, b, null);
    setQuote(now.state === "ok" ? { ...now, line: null } : { state: "working" });
    routeBetween(a, b, ctrl.signal).then((r) => {
      if (!ctrl.signal.aborted) setQuote({ ...priceRide(a, b, r?.metres ?? null), line: r?.line ?? null });
    });
    return () => ctrl.abort();
  }, [pickup.lat, pickup.lng, dropoff.lat, dropoff.lng]);

  const setPoint = (which: Which) => (which === "pickup" ? setPickup : setDropoff);

  function typePoint(which: Which, v: LocationValue) {
    lookups.current[which]?.abort();
    setNoPlace(false);
    // A chosen suggestion loads the map, so it can show the pin.
    if (v.lat != null) setMapWanted(true);
    setPoint(which)(v);
  }

  // A map tap or a pin's dragend. A newer lookup for the same pin aborts the older one.
  async function mapPick(which: Which, lat: number, lng: number) {
    lookups.current[which]?.abort();
    const ctrl = new AbortController();
    lookups.current[which] = ctrl;
    const name = inBarbados(lat, lng) ? await reverseGeocode(lat, lng, ctrl.signal) : null;
    if (ctrl.signal.aborted) return;
    setNoPlace(!name);
    // No address: a fresh object puts a dragged pin back where it was.
    setPoint(which)((p) => (name ? { name, lat, lng } : { ...p }));
  }

  function newRide() {
    typePoint("pickup", EMPTY);
    typePoint("dropoff", EMPTY);
    setIsReturn(false);
    setTicket(null);
  }

  // A ride sent before its fare was in was sent with none, and the card must keep saying so.
  const quote: Quote = ticket && ticket.fare == null && live ? { state: "failed", line: null } : live;

  // The one live region for the fare: it says what the slab shows, once. The slabs
  // are not live. "Enter both places" is a hint, so it is not announced.
  const announce = noPlace
    ? NO_PLACE
    : quote?.state === "ok"
      ? `Estimated fare: ${fareLine(quote.fare, isReturn)}.`
      : noteFor(pickup, dropoff, quote);

  return (
    <Ctx
      value={{
        pickup, dropoff, quote, isReturn, setIsReturn, noPlace, mapWanted,
        wantMap: () => setMapWanted(true), typePoint, mapPick, ticket, setTicket, newRide,
      }}
    >
      {children}
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </Ctx>
  );
}

/** The slab's line when there is no figure, or null while a place is missing. */
function noteFor(pickup: LocationValue, dropoff: LocationValue, quote: Quote) {
  if (quote?.state === "same") return SAME;
  if (quote?.state === "working") return WORKING;
  if (!pickup.name.trim() || !dropoff.name.trim()) return null;
  // Both pins are in and the lookup starts right after this render.
  if (LOCATIONIQ_TOKEN && !quote && pickup.lat != null && dropoff.lat != null) return WORKING;
  return NO_FARE;
}

/** The map hint. Nothing to say until there is a pin: the slab asks for both places. */
export function hintFor({ pickup, dropoff, quote, noPlace }: RideQuote) {
  if (noPlace) return NO_PLACE;
  if (quote?.state === "same") return SAME;
  if (pickup.lat != null && dropoff.lat != null) return "To change a place, drag its pin.";
  if (pickup.lat != null) return "Now tap your drop-off.";
  if (dropoff.lat != null) return "Now tap your pickup.";
  return "";
}

/** The gold slab's figure, on the trip card and the ticket. */
export function Fare({ fare, isReturn }: { fare: number; isReturn: boolean }) {
  return (
    <>
      <p className="fare-label">Estimated fare</p>
      <p className="fare-figure">
        ${tripTotal(fare, isReturn)} <small>BBD</small>
      </p>
      <p>{isReturn ? "There and back" : "One way"}</p>
    </>
  );
}

/** The trip card's slab. Not a live region: RideQuoteProvider announces the fare. */
export function FareSlab({ pickup, dropoff, quote, isReturn }: RideQuote) {
  return (
    <div className="fare-slab">
      {quote?.state === "ok" ? (
        <Fare fare={quote.fare} isReturn={isReturn} />
      ) : (
        <p className="fare-label">
          {noteFor(pickup, dropoff, quote) ?? "Enter your pickup and drop-off to see your fare."}
        </p>
      )}
    </div>
  );
}

export function TripChoice() {
  const { isReturn, setIsReturn } = useRideQuote();
  return (
    <fieldset>
      <legend>Trip</legend>
      <div className="segments">
        {[false, true].map((v) => (
          <label key={String(v)}>
            <input type="radio" name="trip" checked={isReturn === v} onChange={() => setIsReturn(v)} />
            {v ? "Return" : "One way"}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
