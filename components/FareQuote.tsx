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

// Coast: geoBoundaries, Barbados ADM0 (CC BY 4.0, credited in the footer), simplified.
function IslandOutline() {
  return (
    <svg viewBox="0 0 300 380" aria-hidden="true">
      <path d="M57.8 12.0L48.7 12.3L29.0 21.9L12.0 47.4L13.1 76.4L20.7 97.8L18.9 127.9L21.7 135.1L20.8 145.5L25.0 167.0L21.9 180.4L27.1 192.0L25.5 203.1L28.3 220.1L26.2 246.1L33.0 271.2L39.3 279.4L41.8 291.1L37.2 295.1L38.0 300.2L46.9 305.8L55.1 307.9L60.5 312.6L61.2 321.1L57.7 325.6L58.5 327.9L74.0 332.7L86.0 333.3L114.2 344.8L129.4 342.7L138.1 345.0L146.3 350.5L153.7 366.1L159.7 368.3L187.8 359.5L199.0 341.7L210.9 338.9L236.7 320.6L247.6 310.6L251.9 300.8L255.8 299.3L264.9 284.0L276.4 271.3L277.5 264.6L285.8 250.6L288.0 241.0L286.3 232.9L282.2 231.6L280.1 226.0L274.2 221.5L265.6 222.4L260.0 220.3L252.2 211.6L253.5 208.6L250.9 208.6L242.9 198.1L231.1 202.0L219.1 190.4L209.5 188.0L207.4 181.0L197.5 179.6L182.9 166.2L169.5 162.1L157.2 154.2L126.9 113.8L111.9 83.7L111.0 73.7L104.0 60.2L99.6 57.4L104.1 53.9L102.1 50.2L99.0 49.5L100.2 44.8L90.2 39.2L72.9 20.8Z" />
    </svg>
  );
}
