"use client";

// The trip card, beside the form: the two places, the trip type, the fare and the
// map. The map loads only when asked for (see FareMap.tsx).
import { useEffect, useRef, useState, type ComponentType } from "react";
import LocationAutocomplete from "./LocationAutocomplete";
import type { FareMapProps } from "./FareMap";
import { FareSlab, LOCATIONIQ_TOKEN, TripChoice, hintFor, useRideQuote } from "./RideQuote";

export default function FareQuote({
  errors,
  locked,
}: {
  errors: { pickupLocation?: string; dropoffLocation?: string };
  /** The ride is being sent, or has been: show it, but don't let it change. */
  locked: boolean;
}) {
  const rq = useRideQuote();
  const { pickup, dropoff, quote, mapWanted, wantMap, typePoint, mapPick } = rq;
  const [FareMap, setFareMap] = useState<ComponentType<FareMapProps> | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const focusMap = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  // A board row or a typed place can ask for the map; with no token there is none to load.
  const showMap = mapWanted && !!LOCATIONIQ_TOKEN;

  useEffect(() => {
    if (!showMap) return;
    import("./FareMap").then(
      (m) => setFareMap(() => m.default),
      () => setMapFailed(true),
    );
  }, [showMap]);

  // Only a keyboard press on the outline moves focus to the map.
  useEffect(() => {
    if (!FareMap || !focusMap.current) return;
    focusMap.current = false;
    box.current?.querySelector<HTMLElement>(".leaflet-container")?.focus();
  }, [FareMap]);

  return (
    <div className={showMap ? "trip-card with-map" : "trip-card"} inert={locked}>
      <div className="trip-in">
        <div className="stop-a">
          <LocationAutocomplete
            id="pickupLocation"
            label="Pickup"
            placeholder="Home or care home"
            value={pickup}
            onChange={(v) => typePoint("pickup", v)}
            error={errors.pickupLocation}
          />
        </div>
        <div className="stop-b">
          <LocationAutocomplete
            id="dropoffLocation"
            label="Drop-off"
            placeholder="Hospital, church, shop"
            value={dropoff}
            onChange={(v) => typePoint("dropoff", v)}
            error={errors.dropoffLocation}
          />
        </div>
        <TripChoice />
      </div>

      <FareSlab {...rq} />

      {showMap ? (
        <div className="map-box" role="group" aria-label="Map" aria-describedby="map-hint">
          <p id="map-hint">
            {mapFailed
              ? "The map didn't load. You can still type your pickup and drop-off above."
              : FareMap
                ? hintFor(rq)
                : "Loading the map…"}
          </p>
          {!mapFailed && (
            <div ref={box} className="map-frame">
              {FareMap && (
                <FareMap
                  pickup={pickup}
                  dropoff={dropoff}
                  route={quote?.state === "ok" ? quote.line : null}
                  failed={quote?.state === "failed" || (quote?.state === "ok" && !quote.line)}
                  onPick={mapPick}
                  onFail={() => setMapFailed(true)}
                />
              )}
            </div>
          )}
        </div>
      ) : LOCATIONIQ_TOKEN ? (
        <button
          type="button"
          className="map-box"
          onClick={(e) => {
            focusMap.current = e.currentTarget.matches(":focus-visible");
            wantMap();
          }}
        >
          <IslandOutline />
          Choose on the map
        </button>
      ) : (
        <div className="map-box">
          <IslandOutline />
        </div>
      )}
    </div>
  );
}

// Coast: Natural Earth 1:10m, public domain, so it needs no credit.
function IslandOutline() {
  return (
    <svg viewBox="0 0 300 380" aria-hidden="true">
      <path d="M284.3 235.5L280.6 277.3L250.2 308.7L226.5 325.1L212.6 334.8L187.5 360.5L178.2 361.7L170.6 361.6L163.3 362.9L155.2 368.0L143.6 348.0L121.8 335.4L95.2 329.1L79.5 328.0L70.1 327.4L54.3 316.1L40.6 289.4L25.3 235.5L15.7 72.0L18.1 53.2L26.4 37.3L43.2 20.0L64.6 12.0L86.3 23.9L102.5 48.4L108.2 60.7L116.4 78.6L139.1 127.7L154.7 149.3L176.6 166.2L207.6 189.9L225.5 200.3L248.6 207.8L270.4 217.9Z" />
    </svg>
  );
}
