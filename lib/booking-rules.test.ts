import { test } from "node:test";
import assert from "node:assert/strict";
import { hoursErrors, niceDate, niceTime, shareText } from "./booking-rules.ts";
import { CONTACT } from "./contact.ts";

const SATURDAY = "We're closed on Saturdays. Choose another day.";
const HOURS = "Choose a time from 7am to 7pm.";
const ORDER = "Choose a time after your pickup time.";

test("Saturday is closed", () => {
  assert.deepEqual(hoursErrors("2026-12-26", "", ""), { pickupDate: SATURDAY });
  assert.deepEqual(hoursErrors("2026-12-25", "", ""), {});
  assert.deepEqual(hoursErrors("2026-12-27", "", ""), {});
});

test("hours, both ends included", () => {
  for (const t of ["06:59", "19:01"]) {
    assert.deepEqual(hoursErrors("", t, ""), { pickupTime: HOURS });
    assert.deepEqual(hoursErrors("", "", t), { returnTime: HOURS });
  }
  for (const t of ["07:00", "19:00"]) {
    assert.deepEqual(hoursErrors("", t, ""), {});
    assert.deepEqual(hoursErrors("", "", t), {});
  }
});

test("return after pickup", () => {
  assert.deepEqual(hoursErrors("", "10:00", "10:00"), { returnTime: ORDER });
  assert.deepEqual(hoursErrors("", "10:00", "09:00"), { returnTime: ORDER });
  assert.deepEqual(hoursErrors("", "10:00", "10:01"), {});
  assert.deepEqual(hoursErrors("", "10:00", "06:00"), { returnTime: HOURS });
});

test("blanks pass", () => assert.deepEqual(hoursErrors("", "", ""), {}));

test("every failing field is reported", () => {
  assert.deepEqual(hoursErrors("2026-12-26", "06:00", ""), { pickupDate: SATURDAY, pickupTime: HOURS });
});

test("dates and times read plainly", () => {
  assert.equal(niceDate("2026-11-17"), "Tue, 17 Nov");
  assert.equal(niceDate("2026-11-01"), "Sun, 1 Nov");
  assert.equal(niceDate(""), "");
  assert.equal(niceTime("09:00"), "9:00 am");
  assert.equal(niceTime("12:05"), "12:05 pm");
  assert.equal(niceTime("15:30"), "3:30 pm");
  assert.equal(niceTime(""), "");
});

const ride = {
  from: "Four Roads, St. John",
  to: "Queen Elizabeth Hospital",
  date: "2026-11-17",
  time: "09:00",
  isReturn: true,
  returnTime: "15:30",
  fare: 119,
};

test("shareText: a full return booking", () => {
  assert.equal(
    shareText(ride),
    `Access Barbados ride requested
From: Four Roads, St. John
To: Queen Elizabeth Hospital
Tue, 17 Nov, 9:00 am
Return pickup: 3:30 pm
Estimated fare: $238 BBD return
Pay first by CIBC transfer, no cash.
Access Barbados ${CONTACT.phoneDisplay}`,
  );
});

test("shareText leaves out what is not known, and always says Pay first", () => {
  const oneWay = shareText({ ...ride, isReturn: false });
  assert.doesNotMatch(oneWay, /Return pickup/);
  assert.match(oneWay, /Estimated fare: \$119 BBD\n/);
  assert.doesNotMatch(shareText({ ...ride, fare: null }), /fare/);
  assert.match(shareText({ ...ride, time: "" }), /\nTue, 17 Nov\n/);
  assert.match(shareText({ ...ride, date: "" }), /\n9:00 am\n/);
  const bare = shareText({ ...ride, date: "", time: "", returnTime: "", fare: null });
  assert.equal(bare.split("\n").length, 5);
  for (const t of [oneWay, bare]) {
    assert.match(t, /Pay first/);
    assert.doesNotMatch(t, /Paid/);
  }
});

test("shareText carries no customer details", () => {
  // Even when a caller hands it the whole booking.
  const booking = { ...ride, name: "Jane Doe", phone: "+12465550123" };
  assert.doesNotMatch(shareText(booking), /Jane Doe|2465550123/);
});
