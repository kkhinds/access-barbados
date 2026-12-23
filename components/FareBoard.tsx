"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { FARE_BASE, FARE_RATE, fareBbd } from "@/lib/fare";
import board from "@/lib/fare-board.json";
import { useRideQuote } from "./RideQuote";

type Row = (typeof board.rows)[number];

/** The fare from each parish to the QEH. Pressing a row starts that booking. */
export default function FareBoard() {
  const { typePoint, setTicket } = useRideQuote();
  const [all, setAll] = useState(false);

  function book(r: Row) {
    // The form must be back on the page, in place of any ticket, before it can take focus.
    flushSync(() => {
      setTicket(null);
      typePoint("pickup", { name: r.landmark, lat: r.lat, lng: r.lng });
      typePoint("dropoff", board.to);
    });
    document.getElementById("book")?.scrollIntoView();
    document.getElementById("name")?.focus({ preventScroll: true });
  }

  const head = (
    <div className="board-head" aria-hidden="true">
      <span>From</span>
      <span>One way</span>
      <span>Return</span>
    </div>
  );

  return (
    <section className="fares on-navy">
      <div className="wrap">
        <h2>What will it cost?</h2>
        <p>
          By road to the Queen Elizabeth Hospital, in BBD. Press your parish to start a booking. Your
          exact fare depends on your address.
        </p>
        <div className="board-cols">
          {head}
          {head}
          <div id="board" className={all ? "board all" : "board"}>
            {board.rows.map((r) => {
              const fare = fareBbd(r.km, FARE_BASE, FARE_RATE)!;
              const from = r.landmark.split(",")[0];
              return (
                <button
                  key={r.parish}
                  type="button"
                  className="board-row"
                  aria-label={`${r.parish}, from ${from}: $${fare} one way, $${fare * 2} return. Use this trip.`}
                  onClick={() => book(r)}
                >
                  <span className="parish">
                    {r.parish}
                    <small>from {from}</small>
                  </span>
                  <span className="amount">${fare}</span>
                  <span className="amount">${fare * 2}</span>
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
          {all ? "Show fewer parishes" : `Show all ${board.rows.length} parishes`}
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
