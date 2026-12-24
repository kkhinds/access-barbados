"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { boardRows, tripTotal } from "@/lib/fare";
import board from "@/lib/fare-board.json";
import { useRideQuote } from "./RideQuote";

type Row = (typeof boardRows)[number];

/** The fare from each parish to the QEH. Pressing a row starts that booking. */
export default function FareBoard() {
  const { typePoint, ticket, newRide } = useRideQuote();
  const [all, setAll] = useState(false);

  function book(r: Row) {
    flushSync(() => {
      if (ticket) newRide();
      typePoint("pickup", { name: r.landmark, lat: r.lat, lng: r.lng });
      typePoint("dropoff", board.to);
    });
    // The heading, not a field: the filled trip and its fare stay in view, and no keyboard opens.
    document.getElementById("book")?.scrollIntoView();
    document.getElementById("book-heading")?.focus({ preventScroll: true });
  }

  const head = (
    <div className="board-head" aria-hidden="true">
      <span>From</span>
      <span>One way</span>
      <span>Return</span>
    </div>
  );

  return (
    <section id="fares" className="fares on-navy">
      <div className="wrap">
        <h2>Fares to the QEH</h2>
        <p>
          Prices are in Barbados dollars. Choose your parish to start booking. Your exact fare depends
          on your address.
        </p>
        <div className="board-cols">
          {head}
          {head}
          <div id="board" className={all ? "board all" : "board"}>
            {boardRows.map((r) => {
              const from = r.landmark.split(",")[0];
              return (
                <button
                  key={r.parish}
                  type="button"
                  className="board-row"
                  aria-label={`${r.parish}, from ${from}: $${r.fare} one way, $${tripTotal(r.fare, true)} return. Book this trip.`}
                  onClick={() => book(r)}
                >
                  <span className="parish">
                    {r.parish}
                    <small>from {from}</small>
                  </span>
                  <span className="amount">${r.fare}</span>
                  <span className="amount">${tripTotal(r.fare, true)}</span>
                </button>
              );
            })}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-line board-more"
          aria-expanded={all}
          aria-controls="board"
          onClick={() => setAll(!all)}
        >
          {all ? "Show fewer parishes" : `Show all ${boardRows.length} parishes`}
        </button>
        {/* Without JavaScript every row shows. */}
        <noscript
          dangerouslySetInnerHTML={{
            __html: "<style>.board .board-row{display:grid!important}.board-more{display:none!important}</style>",
          }}
        />
      </div>
    </section>
  );
}
