"use client";

// One piece of state for the ride: the two places, the fare and the ticket. The trip
// card and the fare board set the places, and the form sends them.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { FARE_BASE, FARE_RATE, boardKm, fareBbd, fareLine, inBarbados, toKm } from "@/lib/fare";
import { reverseGeocode, routeBetween } from "@/lib/locationiq";
import type { LocationValue } from "./LocationAutocomplete";
import type { Which } from "./FareMap";
import type { Ride } from "@/lib/booking-rules";

// Without a LocationIQ token there is no map and no fare.
export const LOCATIONIQ_TOKEN = process.env.NEXT_PUBLIC_LOCATIONIQ_TOKEN ?? "";

type Quote =
  | null
  | { state: "working" }
  | { state: "failed" }
  | { state: "same" }
  | { state: "ok"; fare: number; line: [number, number][] | null };

const EMPTY: LocationValue = { name: "", lat: null, lng: null };

export const NO_FARE = "We'll confirm this fare when we call.";
const WORKING = "Working out your fare…";
const NO_PLACE = "We couldn't find a place there. Try a spot on a road or a building.";
const SAME = "Pickup and drop-off are the same place. Move one pin to get a fare.";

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
  clearPins: () => void;
  /** The ride just sent, shown in the form's place until the next one starts. */
  ticket: Ride | null;
  setTicket: (t: Ride | null) => void;
};

const Ctx = createContext<RideQuote | null>(null);

export const useRideQuote = () => useContext(Ctx)!;

export function RideQuoteProvider({ children }: { children: ReactNode }) {
  const [pickup, setPickup] = useState<LocationValue>(EMPTY);
  const [dropoff, setDropoff] = useState<LocationValue>(EMPTY);
  const [quote, setQuote] = useState<Quote>(null);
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
    setQuote({ state: "working" });
    routeBetween({ lat: pickup.lat, lng: pickup.lng }, { lat: dropoff.lat, lng: dropoff.lng }, ctrl.signal).then(
      (r) => {
        if (ctrl.signal.aborted) return;
        // A fare board row keeps its own km, so the fare is the one the visitor pressed,
        // and it stands even when the route for the line can't be had.
        const km = boardKm(pickup, dropoff) ?? (r && toKm(r.metres));
        if (km === 0) return setQuote({ state: "same" });
        const fare = km && fareBbd(km, FARE_BASE, FARE_RATE);
        setQuote(fare ? { state: "ok", fare, line: r?.line ?? null } : { state: "failed" });
      },
    );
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

  function clearPins() {
    lookups.current.pickup?.abort();
    lookups.current.dropoff?.abort();
    setNoPlace(false);
    setPickup(EMPTY);
    setDropoff(EMPTY);
  }

  // The one live region for the fare. The slabs are not live, so a fare is read
  // out once. Typing hints are not announced.
  const announce = noPlace
    ? NO_PLACE
    : quote?.state === "same"
      ? SAME
      : quote?.state === "working"
        ? WORKING
        : quote?.state === "failed"
          ? NO_FARE
          : quote?.state === "ok"
            ? `Estimated fare: ${fareLine(quote.fare, isReturn)}.`
            : "";

  return (
    <Ctx
      value={{
        pickup, dropoff, quote, isReturn, setIsReturn, noPlace, mapWanted,
        wantMap: () => setMapWanted(true), typePoint, mapPick, clearPins, ticket, setTicket,
      }}
    >
      {children}
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </Ctx>
  );
}

/** The map hint, states 1, 2, 3, 7 and 8. */
export function hintFor({ pickup, dropoff, quote, noPlace }: RideQuote) {
  if (noPlace) return NO_PLACE;
  if (quote?.state === "same") return SAME;
  if (pickup.lat != null && dropoff.lat != null) return "Drag a pin to change it.";
  if (pickup.lat != null) return "Now tap your drop-off.";
  if (dropoff.lat != null) return "Now tap your pickup.";
  return "Type your pickup and drop-off, or pick them on the map.";
}

/** The gold slab's figure, on the trip card and the ticket. */
export function Fare({ fare, isReturn }: { fare: number; isReturn: boolean }) {
  return (
    <>
      <p className="fare-label">Estimated fare</p>
      <p className="fare-figure">
        ${isReturn ? fare * 2 : fare} <small>BBD</small>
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
          {quote?.state === "working"
            ? WORKING
            : quote?.state === "same"
              ? SAME
              : pickup.name.trim() && dropoff.name.trim()
                ? NO_FARE
                : "Enter both places to see your fare."}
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
