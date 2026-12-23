import { test } from "node:test";
import assert from "node:assert/strict";
import board from "./fare-board.json" with { type: "json" };
import { FARE_BASE, FARE_RATE, boardKm, toKm, fareBbd, fareLine, inBarbados, fitPoints } from "./fare.ts";

test("toKm rounds metres to a tenth of a km", () => {
  assert.equal(toKm(7449), 7.4);
  assert.equal(toKm(7450), 7.5);
  assert.equal(toKm(49), 0);
  assert.equal(toKm(50), 0.1);
});

test("fare is base plus rate per km, rounded up", () => {
  assert.equal(fareBbd(17.5, 40, 4.5), 119); // 118.75
  assert.equal(fareBbd(1, 40, 4.5), 45); // 44.50
  assert.equal(fareBbd(10, 40, 4.5), 85); // exact: not rounded up
});

test("integer maths: fareBbd does not overcharge from floating-point error", () => {
  assert.equal(fareBbd(4.4, 0, 12.5), 55); // float: 55.00000000000001 -> 56
});

test("no fare for zero distance, a bad rate or a bad base", () => {
  assert.equal(fareBbd(0, 40, 4.5), null);
  assert.equal(fareBbd(7.4, 40, 0), null);
  assert.equal(fareBbd(7.4, 40, NaN), null);
  assert.equal(fareBbd(7.4, -1, 4.5), null);
  assert.equal(fareBbd(7.4, NaN, 4.5), null);
  assert.equal(fareBbd(10, 0, 4.5), 45);
});

test("inBarbados", () => {
  assert.ok(inBarbados(13.0975, -59.613)); // Bridgetown
  assert.ok(inBarbados(13.0746, -59.4925)); // airport
  assert.ok(inBarbados(13.25, -59.642)); // Speightstown
  assert.ok(inBarbados(13.33, -59.613)); // North Point
  assert.ok(!inBarbados(13.9, -60.97)); // St Lucia
  assert.ok(!inBarbados(0, 0));
  assert.ok(!inBarbados(-59.613, 13.0975)); // swapped
  assert.ok(!inBarbados(null, -59.613));
  assert.ok(!inBarbados(13.0975, null));
});

test("fitPoints", () => {
  const route: [number, number][] = [[13.1, -59.6], [13.2, -59.5]];
  const a = { lat: 13.25, lng: -59.642 };
  const b = { lat: 13.07, lng: -59.54 };
  assert.deepEqual(fitPoints(route, false, a, b), route);
  assert.deepEqual(fitPoints(null, true, a, b), [[13.25, -59.642], [13.07, -59.54]]);
  assert.equal(fitPoints(null, false, a, b), null);
  assert.equal(fitPoints(null, true, a, { lat: null, lng: -59.54 }), null);
  assert.deepEqual(fitPoints([], true, a, b), [[13.25, -59.642], [13.07, -59.54]]);
});

test("fareLine shows one price", () => {
  assert.equal(fareLine(46, false), "$46 BBD");
  assert.equal(fareLine(46, true), "$92 BBD return");
});

test("a return is twice the one-way fare, not the fare of twice the distance", () => {
  assert.equal(fareLine(119, true), "$238 BBD return");
});

const row = board.rows[0];

test("the fare board", () => {
  assert.equal(board.rows.length, 11);
  assert.equal(new Set(board.rows.map((r) => r.parish)).size, 11);
  assert.ok(inBarbados(board.to.lat, board.to.lng));
  let last = 0;
  for (const r of board.rows) {
    assert.ok(r.landmark);
    assert.ok(inBarbados(r.lat, r.lng), r.parish);
    assert.ok(r.km > 0 && r.km >= last, `${r.parish} is out of order`);
    assert.ok(fareBbd(r.km, FARE_BASE, FARE_RATE)! > 0);
    last = r.km;
  }
});

test("boardKm", () => {
  assert.equal(boardKm(row, board.to), row.km);
  assert.equal(boardKm({ lat: row.lat + 0.0001, lng: row.lng }, board.to), null);
  assert.equal(boardKm(board.to, row), null);
  assert.equal(boardKm({ lat: null, lng: null }, board.to), null);
});
