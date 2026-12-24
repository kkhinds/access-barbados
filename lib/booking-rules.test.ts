import { test } from "node:test";
import assert from "node:assert/strict";
import { bookingBody, bookingErrors, hoursErrors, niceDate, niceTime, shareText } from "./booking-rules.ts";
import { CONTACT } from "./contact.ts";

const SATURDAY = "We're closed on Saturdays. Choose another day.";
const HOURS = "Choose a time between 7am and 7pm.";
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
    `Ride requested with Access Barbados
From: Four Roads, St. John
To: Queen Elizabeth Hospital
Tue, 17 Nov, 9:00 am
Return, back at 3:30 pm
Estimated fare: $238 BBD return
Payment is by bank transfer before the ride. No cash.
Access Barbados ${CONTACT.phoneDisplay}`,
  );
});

test("shareText leaves out what is not known, and always says to pay before the ride", () => {
  const oneWay = shareText({ ...ride, isReturn: false });
  assert.doesNotMatch(oneWay, /back at/);
  assert.match(oneWay, /Estimated fare: \$119 BBD\n/);
  assert.doesNotMatch(shareText({ ...ride, fare: null }), /fare/);
  assert.match(shareText({ ...ride, time: "" }), /\nTue, 17 Nov\n/);
  assert.match(shareText({ ...ride, date: "" }), /\n9:00 am\n/);
  const bare = shareText({ ...ride, date: "", time: "", returnTime: "", fare: null });
  assert.equal(bare.split("\n").length, 5);
  for (const t of [oneWay, bare]) {
    assert.match(t, /before the ride. No cash/);
    assert.doesNotMatch(t, /Paid/);
  }
});

test("shareText carries no customer details", () => {
  // Even when a caller hands it the whole booking.
  const booking = { ...ride, name: "Jane Doe", phone: "+12465550123" };
  assert.doesNotMatch(shareText(booking), /Jane Doe|2465550123/);
});

const TICKS = ["canTransfer", "aidFolds", "caregiverRides", "payFirst"] as const;
const place = (name: string) => ({ name, lat: 13.1, lng: -59.6 });

function body(change: Record<string, string> = {}, ticks: readonly string[] = TICKS, isReturn = false) {
  const form = new FormData();
  for (const [k, v] of Object.entries({ name: "Jane Doe", phone: "2465550123", ...change })) form.set(k, v);
  for (const t of ticks) form.set(t, "on");
  return bookingBody(form, place("Home"), place("QEH"), isReturn);
}

test("bookingBody sends each confirmation as it was ticked", () => {
  const b = body({}, ["canTransfer", "payFirst"]);
  assert.deepEqual(TICKS.map((t) => b[t]), [true, false, false, true]);
  assert.deepEqual(TICKS.map((t) => body()[t]), [true, true, true, true]);
});

test("bookingBody keeps the endpoint's keys, and sends a return time only for a return", () => {
  assert.deepEqual(Object.keys(body()).sort(), [
    "aidFolds", "canTransfer", "caregiverRides", "company", "dropoffLocation", "dropoffLocationLat",
    "dropoffLocationLng", "email", "isReturn", "mobility", "name", "notes", "passengers", "payFirst",
    "phone", "pickupDate", "pickupLocation", "pickupLocationLat", "pickupLocationLng", "pickupTime",
    "returnTime", "serviceType",
  ]);
  assert.equal(body({ returnTime: "15:30" }).returnTime, "");
  assert.equal(body({ returnTime: "15:30" }, TICKS, true).returnTime, "15:30");
});

test("a complete booking has no errors", () => assert.deepEqual(bookingErrors(body()), {}));

test("an unticked confirmation is an error on that one", () => {
  assert.deepEqual(bookingErrors(body({}, TICKS.slice(1))), { canTransfer: "Please tick this to book." });
  assert.equal(Object.keys(bookingErrors(body({}, []))).length, 4);
});

test("people: a whole number from 2 to 20, or blank", () => {
  for (const n of ["", "2", "20"]) assert.deepEqual(bookingErrors(body({ passengers: n })), {});
  assert.deepEqual(bookingErrors(body({ passengers: "1" })), {
    passengers: "Count the caregiver too. Enter 2 or more.",
  });
  for (const n of ["0", "-3", "2.5", "21", "x"])
    assert.deepEqual(bookingErrors(body({ passengers: n })), { passengers: "Enter a number from 2 to 20." });
});

test("email: a whole address, or blank", () => {
  for (const e of ["", "jane@example.com", "j.o-b+x@mail.example.co"]) assert.deepEqual(bookingErrors(body({ email: e })), {});
  // Each of these is refused by the admin's own check.
  for (const e of ["jane", "jane@example", "jane @example.com", "a..b@example.com", ".a@example.com", "jos\u00e9@example.com"])
    assert.deepEqual(bookingErrors(body({ email: e })), {
      email: "Enter an email like name@example.com, or leave it blank.",
    });
});

test("name, phone and both places are needed", () => {
  assert.deepEqual(bookingErrors(body({ name: " ", phone: "123" })), {
    name: "Enter your full name.",
    phone: "Enter a phone number we can call.",
  });
  const b = { ...body(), pickupLocation: " ", dropoffLocation: "" };
  assert.deepEqual(bookingErrors(b), {
    pickupLocation: "Tell us where to pick you up.",
    dropoffLocation: "Tell us where you're going.",
  });
});
