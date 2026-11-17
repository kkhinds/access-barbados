# Return trip and fuller staff email: design spec

Date: 2026-11-17
Status: draft, awaiting Kemar's approval
Repos: `access-barbados` (site), `access-barbados-admin` (admin). Both on branch `feat/return-trip`.
Builds on: `2026-11-13-map-fare-quote-design.md`, `2026-11-13-hero-map-and-per-mile-design.md`, `2026-11-13-homepage-redesign-design.md`. Anything not named here stays as those say.

## 1. The two decisions

1. **Return trip.** The customer chooses One way or Return. Return doubles the fare (same route back) and asks for a return pickup time. The admin saves it and shows it wherever a booking is shown or edited. The server works out the price, doubling included.
2. **Fuller staff email.** The email staff get for a new web booking gains the fare, the trip type and return time, and everything the customer filled in that it leaves out today.

Still fixed: customers see the fare only (no distance, no rate); one `aria-live` region; integer fare maths; the map stays lazy; the "Coming soon" bar is untouched; the staff email is plain text; no new dependencies.

## 2. Rules that apply everywhere

### 2.1 Return fare = 2 × the one-way fare

Kemar, 2026-11-17: "return trips should be the same price back essentially." So the return fare is the rounded one-way price, doubled, on the site and on the server. It is never the fare of twice the distance. The two can differ by $1: 5.0 miles at $9.50 is $47.50, so $48 one way. Twice that is **$96**. Twice the distance is $95.

Why 2 × the fare:

- A customer who sees $48 and switches to Return must see exactly double. $95 would look like a mistake.
- Staff can explain it in one word: double.
- It is whole dollars times two, so there is no new rounding. `fareBbd` does not change.
- At the current $10 rate every fare is already a whole dollar, so the two rules give the same answer today. They part only if the rate gets cents.

### 2.2 What is stored

Two new columns on `bookings`:

| Column | Type | Meaning |
|---|---|---|
| `is_return` | `boolean NOT NULL DEFAULT false` | Return trip or not. |
| `return_at` | `timestamptz`, nullable | The return pickup time. Always null for a one-way trip. |

- **`price_bbd` holds the price of the trip as booked.** For a return it is the doubled figure. Nothing that reads `price_bbd` later has to remember to double.
- **`distance_km` stays the one-way road distance.** It is the measurement.
- **The return is on the same day as the pickup.** `return_at` is the pickup date plus the return time. With no pickup date there is no `return_at`, exactly as `pickup_at` works today. The column is a full timestamp, so a return on a later day can be added later with no migration.

### 2.3 Return time rule

One rule, used by the site, the public endpoint and both admin forms: when a pickup time and a return time are both given, **the return time must be later than the pickup time**. Both are `HH:MM`, so comparing them as text is correct. A return time is optional; with none, staff agree it on the call.

## 3. Site: the customer chooses One way or Return

### Now

One fare, one way. The form sends no trip type. The fare line reads "Estimated fare: $46 BBD".

### Change

**The choice** (`components/RideQuote.tsx`, `FareQuote.tsx`, `BookingForm.tsx`)

- `RideQuoteProvider` gains `isReturn` (default false) and `setIsReturn`. The route lookup does not run again when it changes; `quote.fare` stays the one-way figure.
- A small `TripChoice` in `RideQuote.tsx`: a `<fieldset>` with legend **"Trip"** and two native radios, **"One way"** and **"Return"**. Labels use the Mobility-needs option styling (48px high, `has-checked` border). Radios are controlled from the provider and carry no `name`.
- It renders **in the quote card, under Pickup and Drop-off, above the map label**: the price is decided there. With no LocationIQ token the card does not render, so it renders in the form under the two place fields, as they do today.
- "Clear map pins" does not change the trip choice. A successful send sets it back to One way.

**The return time** (`BookingForm.tsx`)

- When Return is chosen, a field appears directly after Pickup time, on its own row so the pairs below do not shift: label **"Return pickup time (optional)"**, `<input type="time" id="returnTime" name="returnTime">`, hint **"Same day as your pickup. We'll confirm it when we call."** linked with `aria-describedby`.
- Focus is not moved when it appears. It comes after the radios in tab order.
- On submit, before either send path: if Return is chosen and both times are filled and the return is not later, show the form error **"Your return pickup time needs to be after your pickup time."** and send nothing.

**The fare copy** (`lib/fare.ts`, `RideQuote.tsx`)

`fareLine` moves from `RideQuote.tsx` to `lib/fare.ts` so it can be tested, and becomes `fareLine(oneWay: number, isReturn: boolean)`. It is the one place the site doubles.

| Place | One way (unchanged) | Return |
|---|---|---|
| Fare box, line 1 | Estimated fare: $46 BBD | **Estimated fare: $92 BBD return** |
| Fare box, line 2 | We'll confirm the final fare when we call. | **For the trip there and back. We'll confirm the final fare when we call.** |
| Live region | Estimated fare: $46 BBD. | Estimated fare: $92 BBD return. |
| Success screen | Estimated fare: $46 BBD. We'll confirm… | Estimated fare: $92 BBD return. We'll confirm… |

- `FareSummary` takes `isReturn`. Both fare boxes (card and form) use it. Neither is a live region.
- Switching the radio changes the provider's announcement text, so the one live region reads the new fare once.
- No "each way" figure, no distance, no rate.
- The success screen keeps the trip type with the fare it shows (`Sent` gains it), because the choice is reset on success.

**What is sent**

POST body gains two fields; nothing else changes:

```
isReturn: boolean        // true when Return is chosen
returnTime: "HH:MM" | "" // "" for one way or when left blank
```

The mailto fallback gains `Trip: Return` and `Return pickup time: 15:30` lines for a return, and its fare line uses `fareLine`.

## 4. Admin: migration and schema

New file `drizzle/manual/0004_return_trip.sql`:

```sql
-- Return trip: the trip type and the return pickup time.
-- Apply manually after 0003_fare_quote.sql. Safe to re-run.

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS is_return boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS return_at timestamptz;
```

- Safe to re-run: `IF NOT EXISTS`.
- Safe for the old code: it never names the columns, so its inserts get `false` and null. Existing rows become one-way.
- `lib/db/schema.ts`: `isReturn: boolean("is_return").notNull().default(false)` and `returnAt: timestamp("return_at", { withTimezone: true })`, after `distanceKm`.

## 5. Admin: the server prices and saves the trip

### Now

`quoteRide` prices one way. The public endpoint, `createManualBooking` and `updateBookingFields` know nothing of a return.

### Change

**`lib/fare.ts`**

- New `tripFare(oneWay: number, isReturn: boolean)`: `isReturn ? oneWay * 2 : oneWay`. Its comment states the rule in 2.1 and "the site's `fareLine` has the same rule".
- `quoteRide(pickup, dropoff, rate, isReturn = false)` returns `priceBbd: tripFare(oneWay, isReturn)`. `distanceKm` is unchanged.
- `fareColumns(supabase, pickup, dropoff, isReturn = false)` passes it through. The defaults keep every existing call and test valid.

**`lib/validation/booking.ts`**

- `publicBookingSchema` gains `isReturn: z.boolean().optional().default(false)` and `returnTime`: `""` or a string matching `^([01]\d|2[0-3]):[0-5]\d$`, default `""`. An older site sends neither and gets a one-way booking.
- New `returnTimeError(pickupTime, returnTime): string | null`. Returns **"The return pickup time must be after the pickup time."** when both are given and the return is not later; otherwise null.
- New `returnColumns(isReturn, pickupDate, returnTime)`: returns `{ is_return, return_at }`, where `return_at` is `combinePickupDateTime(pickupDate, returnTime)` only when `isReturn` and `returnTime` are both set, else null. (The guard matters: `combinePickupDateTime` turns an empty time into midnight.)

**`app/api/public/bookings/route.ts`**

- After the phone check: if `data.isReturn` and `returnTimeError(...)` gives a message, answer 400 with that message as `error` (the form shows it as is). A return time sent with `isReturn: false` is ignored.
- `fareColumns(..., data.isReturn)`. The insert spreads `returnColumns(...)`. The browser's figure is still never read.

**`lib/actions/bookings.ts`**

- `createManualBooking`: reads `isReturn` (checkbox, `=== "on"`) and `returnTime`; same `returnTimeError` check, returned as the action error; `fareColumns(..., isReturn)`; insert spreads `returnColumns(...)`.
- `updateBookingFields`: reads the same two fields and selects `is_return, return_at, price_bbd` with the current row.
  - Points moved: re-quote with `fareColumns(..., isReturn)`, as now.
  - Points not moved but the trip type changed, and a fare is stored: double it or halve it. No Directions call, so a lookup failure cannot wipe a good fare. Halving is exact because a return fare is always even.
  - `return_at` is rebuilt from the pickup date and return time on every save, so it follows a changed pickup date.
  - Audit `changes` gains `is_return` and `return_at`. `audit-timeline.tsx` labels them "trip type" and "return time".

## 6. Admin: showing and editing the trip

### Now

No screen shows a trip type. `formatFare` gives "$46 BBD · 4.6 mi".

### Change

**`lib/format.ts`**

- `formatFare(price, km, isReturn = false)`: for a return, **"$92 BBD return ($46 each way) · 4.6 mi each way"**. The "each way" figure is the stored price halved, which is exact because a return fare is always even. It shows staff that the way back costs the same as the way there. Customers never see it. One way and "Fare not quoted" are unchanged.
- New `formatReturn(isReturn, returnAt): string | null`: null for one way; the time ("3:30 pm", via `formatTime`) for a return; **"Time TBC"** for a return with no time.

**Screens** (each adds `is_return, return_at` to its select)

| Screen | Change |
|---|---|
| Booking detail, header | Under the pickup line, for a return: **"Return pickup · 3:30 pm"** or **"Return pickup · Time TBC"**. |
| Booking detail, Quoted fare | `formatFare(price, km, is_return)`. |
| Bookings list card | For a return, a row **"Return: 3:30 pm"** beside the other labelled rows. |
| Today card (`ride-card.tsx`) | New prop `returnLabel: string | null`; the same "Return:" row. `fare` uses the new `formatFare`. |
| Manual booking form | After Pickup time: checkbox **"Return trip (fare doubles)"**, name `isReturn`. When ticked, **"Return pickup time"** (`type="time"`, name `returnTime`) with hint "Same day as the pickup." |
| Edit form | The same two controls, filled from `is_return` and `return_at` (Barbados time, `HH:mm`). `Initial` gains both. |

One-way bookings look exactly as they do today.

## 7. The staff email

### Now

`notifyNewBooking` builds the text inline. It carries name, phone, service, pickup date and time, From, To, notes and the admin link.

Checked against the form and the table, it **leaves out**: the fare (`price_bbd`, `distance_km`), passengers, every mobility need (`mobility_needs`: Wheelchair user, Walker, Cane, Oxygen tank, Caregiver riding along, Extra boarding time), the customer's email, and a pickup time typed without a date (not stored, so it vanishes). The trip type and return time are new.

Everything else the form sends is either in the email already or is not customer information (coordinates, the Turnstile token, the honeypot).

### Change

**`lib/email/notify.ts`**: extract a pure, exported `newBookingEmail(b): { subject: string; text: string }`. `notifyNewBooking` keeps the Resend and recipient handling and sends what it returns. Its arguments gain `customerEmail`, `passengers`, `mobilityNeeds`, `priceBbd`, `distanceKm`, `isReturn`, `returnAt`, `pickupTime`, `returnTime`; the route passes them from the validated input, the server's fare and `returnColumns`. Dates use `formatDateTime` and `formatTime` from `lib/format.ts` (imported as `../format.ts`), so the email reads like the admin.

The text, for a return booking with everything filled in:

```
New booking from Jane Doe

Phone:       +12465550123
Email:       jane@example.com
Service:     Medical appointment
Trip:        Return
Pickup:      Tue, 17 Nov · 9:00 am
Return:      3:30 pm
From:        Queen Elizabeth Hospital, Bridgetown
To:          Oistins, Christ Church
Fare:        $92 BBD return ($46 each way) · 4.6 mi each way
Passengers:  2
Needs:       Wheelchair user, Oxygen tank

Notes:
Please ring the bell twice.

View in admin: https://…/admin/bookings/…
```

Line rules:

| Line | Rule |
|---|---|
| Phone, Service, Trip, Pickup, Fare, Passengers, Needs | Always present, so a gap is stated, never silent. |
| Service | The label, or "(not specified)" as now. |
| Trip | "One way" or "Return". |
| Pickup | `formatDateTime(pickupAt)`. With no date but a typed time: "No date given, time 09:00". With neither: "Time TBC". |
| Return | Only for a return. `formatTime(returnAt)`; with no date but a typed time, "No date given, time 15:30"; with no time, "Time TBC". |
| Fare | `formatFare(priceBbd, distanceKm, isReturn)`. With no fare: **"No fare could be worked out. Agree the fare when you call."** |
| Passengers | The number, or "Not given". |
| Needs | The needs joined with ", ", or "None selected". |
| Email, From, To, Notes | Only when given, as From, To and Notes are now. |

Subject: unchanged in shape, `New ride request: Jane Doe (Tue, 17 Nov · 9:00 am)`; the date now uses `formatDateTime`.

Manual bookings still send no email; staff typed them in.

## 8. Tests

The builder writes each test first and watches it fail. `node --test`, no new tooling.

### Site, `lib/fare.test.ts`

- **"fareLine shows one price":** `fareLine(46, false)` is "$46 BBD". `fareLine(46, true)` is "$92 BBD return".
- **"a return is twice the one-way fare, not the fare of twice the distance":** `fareBbd(5, 9.5)` is 48; `fareLine(48, true)` is "$96 BBD return"; `fareBbd(10, 9.5)` is 95.

### Admin, `lib/fare.test.ts`

- **"tripFare doubles a return and leaves one way alone":** `tripFare(46, true)` is 92; `tripFare(46, false)` is 46.
- **"a return is twice the one-way fare, not the fare of twice the distance":** as above, with `tripFare(48, true)` is 96.
- **"quoteRide doubles a return and keeps the one-way distance":** 7,449 m at rate 10 with `isReturn` true gives `{ distanceKm: 7.449, priceBbd: 92 }`. The existing one-way test is unchanged.
- **"formatFare marks a return":** `formatFare(92, 7.449, true)` is "$92 BBD return ($46 each way) · 4.6 mi each way". `formatFare(null, null, true)` is "Fare not quoted". The existing cases still pass.
- **"formatReturn":** one way gives null; a return at `2026-11-17T19:30:00Z` gives "3:30 pm"; a return with null gives "Time TBC".

### Admin, `lib/validation/booking.test.ts` (new)

- **"returnTimeError":** ("09:00", "15:30") is null. ("09:00", "09:00") and ("15:30", "09:00") give the message. ("", "15:30") and ("09:00", "") are null.
- **"returnColumns":** (true, "2026-11-17", "15:30") gives `is_return` true and `return_at` "2026-11-17T19:30:00.000Z". (true, "2026-11-17", "") gives a null `return_at`, not midnight. (true, "", "15:30") gives null. (false, "2026-11-17", "15:30") gives `is_return` false and null.
- **"the schema defaults to one way":** a body with only name and phone parses with `isReturn` false and `returnTime` "". `returnTime: "25:00"` and `"3pm"` are rejected.

### Admin, `lib/email/notify.test.ts` (new), on `newBookingEmail`

- **"a full return booking":** the text equals the block in section 7, line for line.
- **"a one-way booking":** has "Trip:        One way", "$46 BBD · 4.6 mi", and no "Return:" line.
- **"no fare":** null price gives the "No fare could be worked out…" line, for one way and for a return.
- **"gaps are stated":** no passengers, no needs and no service give "Not given", "None selected" and "(not specified)".
- **"optional lines drop out":** no email, places or notes means no "Email:", "From:", "To:" or "Notes:" line.
- **"a time without a date is still shown":** null `pickupAt` with `pickupTime` "09:00" gives "No date given, time 09:00"; the same for the return.
- **"every need is listed":** all six of the site's needs appear, in order.
- **"subject":** with and without a pickup time.

### Real-app checks

Against the real admin and a temporary copy of Kemar's data.

1. Run `0004_return_trip.sql` twice. The second run changes nothing. Old bookings show as one way.
2. With the migration applied and the **old** admin code still deployed, a booking from the live site saves.
3. Site: get a fare, choose Return. The fare doubles in the card and in the form's box, with "return" and the "there and back" line. Choose One way: it goes back. No new route request in the network panel.
4. Screen reader: each switch reads the new fare once.
5. Keyboard only: reach the radios, switch with the arrow keys, tab on to the return time.
6. Return time earlier than pickup time: the form error shows and nothing is sent. Post the same body straight to the endpoint: 400 with the server's message.
7. Send a return booking. Success screen says "$92 BBD return". In the admin: detail, list card and Today card show the return time and the doubled fare with the one-way price and miles "each way"; `price_bbd` is the doubled figure, `distance_km` the one-way distance.
8. Post `isReturn: true` with a made-up price field. The stored price is the server's.
9. The email for that booking matches section 7: fare, trip, return time, passengers, every need ticked, email address.
10. A booking with typed addresses and no pins: the email says no fare could be worked out.
11. Admin edit: tick Return on a quoted one-way booking, save. The fare doubles with no Directions call. Untick: it halves. Move a pin on a return booking: the new fare is doubled. History names "trip type" and "return time".
12. Manual booking with Return ticked and a time: saved and shown the same way.
13. Load the site and touch nothing: still no `locationiq.com` request and no Leaflet file. The "Coming soon" bar is unchanged.
14. Typecheck, tests and a production build pass in both repos.

### Screens for the design check

Phone (375px) and desktop, light and dark:

1. Quote card with the Trip choice, One way, no fare yet.
2. Return chosen, fare shown, in the card and in the form's fare box.
3. The form with the return time field open, and with its error.
4. Success screen for a return.
5. The form with no LocationIQ token: Trip under the place fields (desktop, light only).
6. Admin: detail, list card and Today card for a return with a time, and for a return with no time; manual form and edit form with Return ticked.

## 9. Files to change

### Site

| File | Change |
|---|---|
| `lib/fare.ts`, `lib/fare.test.ts` | `fareLine(oneWay, isReturn)` moves here; tests. |
| `components/RideQuote.tsx` | `isReturn` state, `TripChoice`, announcement, `FareSummary`. |
| `components/FareQuote.tsx` | Renders `TripChoice` under the place fields; passes `isReturn` to `FareSummary`. |
| `components/BookingForm.tsx` | `TripChoice` when there is no token; return time field; the time check; POST fields; mailto lines; success copy. |

Not changed: `FareMap.tsx`, `LocationAutocomplete.tsx`, `lib/locationiq.ts`, `lib/fare.json`, the sync script, `app/page.tsx`.

### Admin

| File | Change |
|---|---|
| `drizzle/manual/0004_return_trip.sql` (new) | Section 4. |
| `lib/db/schema.ts` | Two columns. |
| `lib/fare.ts`, `lib/fare.test.ts` | `tripFare`; `isReturn` on `quoteRide` and `fareColumns`. |
| `lib/format.ts` | `formatFare` third argument; `formatReturn`. |
| `lib/validation/booking.ts`, `booking.test.ts` (new) | Schema fields, `returnTimeError`, `returnColumns`. |
| `app/api/public/bookings/route.ts` | Section 5; passes the new email arguments. |
| `lib/email/notify.ts`, `notify.test.ts` (new) | `newBookingEmail`. |
| `lib/actions/bookings.ts` | Section 5. |
| `app/admin/bookings/[id]/page.tsx`, `edit-form.tsx`, `audit-timeline.tsx` | Section 6. |
| `app/admin/bookings/page.tsx`, `app/admin/today/page.tsx`, `ride-card.tsx`, `bookings/new/manual-form.tsx` | Section 6. |

## 10. Release order

1. Run `0004_return_trip.sql` in Supabase (and `0003` first, if it has not been run). The old admin keeps working.
2. Deploy the admin. The old site sends no trip type, so every booking is one way.
3. Deploy the site.

## 11. Out of scope

- A return on a later day, or after midnight. Staff book two one-way trips, or note it.
- The return leg as its own card on Today or its own entry on the Calendar. The one booking shows its return time.
- A different drop-off for the way back, or more than two legs.
- A discount for a return, a minimum fare, waiting-time charges.
- Making the return time required.
- An email to the customer, an HTML email, or an email for manual bookings.
- Lining up the mobility lists. The site offers "Walker" and "Cane"; the admin's manual form offers "Walker / cane". The server stores whatever is sent, so nothing is lost; the email prints what the customer ticked.
- A pickup date with no time still shows as 12:00 am in the admin and the email, as today.
- Storing a time typed without a date. The email now shows it; the booking still does not.
- The "Coming soon" bar, the map, the hero, and every fare rule other than the doubling.

## 12. Summary for Kemar

Customers get a One way / Return choice beside the pickup and drop-off. Return shows one doubled price, "Estimated fare: $92 BBD return", and asks for a return pickup time on the same day, which must be after the pickup time. The return fare is exactly twice the one-way fare. The admin works the price out itself, saves the trip type and return time, and shows them on the booking page, the list, Today, and the new-booking and edit forms. The staff email now lists the fare (or says plainly that none could be worked out), the trip type, the return time, passengers, every mobility need ticked and the customer's email. One small database change, safe to run before anything else is deployed. Not included: returns on another day, and the return leg as a separate ride on Today.
