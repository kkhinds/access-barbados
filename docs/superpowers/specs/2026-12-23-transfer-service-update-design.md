# Transfer service update: design spec

Date: 2026-12-23
Status: approved by Kemar, 2026-12-23
Repos: `access-barbados` (site, public), `access-barbados-admin` (admin, private). Both on a branch `feat/transfer-service`.
Builds on: `2026-11-17-return-trip-and-staff-email-design.md` and the specs it names. Anything not named here stays as those say.
Source: Kemar's master file of 29 Nov 2026, taking only what makes sense for the website. This repo is public, so nothing from the file's internal sections appears here.

## 1. What this is

A targeted update to a working site. The layout, the section order and the look stay. The site changes only where it is no longer true:

1. **What we are.** A wheelchair transfer service: ordinary cars, the rider moves to a car seat with a caregiver's help, the driver folds and loads the wheelchair. Every claim of wheelchair-accessible vehicles goes, and so does copy that says drivers lift people.
2. **The fare.** $40 base plus $4.50 per km by road, rounded up to a whole dollar. A return is still double.
3. **Who can book.** The form asks for four confirmations and the server checks them.
4. **Hours.** Sunday to Friday, 7am to 7pm. Closed Saturday. The public form and the public endpoint refuse anything else.
5. **Paying.** Pay first by CIBC transfer. No cash. The bank details are never on the site: they come on WhatsApp once the ride is agreed.

Still fixed: the "Coming soon" bar is untouched; the name Access Barbados and the logo stay; customers see the fare only (no distance, no rate, no formula); one `aria-live` region for the fare; integer fare maths; the server works out the price and never reads the browser's figure; the staff email is plain text; no new dependencies; no new database columns.

### Design rules that shaped this (`ui-design-rules`)

| Rule | What it changed |
|---|---|
| Layout 1, main button stays put | "Request My Ride" does not move and is never disabled. |
| Layout 2, labels above fields | The new hints sit under their fields; no placeholder carries a rule. |
| Layout 3, errors say how to fix it | Every new error sits under its own field and names the fix (section 6.4). |
| Layout 9, disabled buttons explain themselves | Avoided: the button stays live and the form explains what is missing. |
| Layout 10, readable lines | New running text is capped at 65ch. |
| Look: ruled rows beat cards | The new section uses a numbered list and ruled rows, no new cards. |
| Look: status by shape and word | "We can help if" and "We can't help if" are headed in words, with a tick or a cross beside them, never colour alone. |
| Copy | Sentence case, no em dashes, active verbs. |
| Motion | Nothing new moves, so reduced motion needs no extra work. |

## 2. Rules that apply everywhere

### 2.1 The fare

`fare = base + rate × km`, rounded up to the next whole dollar. Base $40, rate $4.50 per km. Both are settings in the admin.

- **km** is the road distance rounded to a tenth: `toKm(metres) = Math.round(metres / 100) / 10`. 7,449 m is 7.4 km.
- **Integer maths**, as today: `fareBbd(km, base, rate) = Math.ceil((Math.round(base * 100) * 10 + Math.round(km * 10) * Math.round(rate * 100)) / 1000)`. 17.5 km gives (40,000 + 78,750) / 1000 = 118.75, so **$119**.
- **No fare** (null) when km is 0, the rate is missing or not above 0, or the base is missing or below 0. A base of 0 is allowed.
- **Return** = 2 × the rounded one-way fare, exactly as now (`fareLine` on the site, `tripFare` in the admin). Not changed.
- **Stored prices do not change.** `price_bbd` on existing bookings stays what it was. `distance_km` was always km, so old bookings read correctly in km with no data change.
- `toMiles` is deleted from both repos. Nothing shows miles after this.

### 2.2 The four confirmations

A web booking is accepted only when all four are true:

| Field sent | Meaning |
|---|---|
| `canTransfer` | The rider can get into a car seat, with the caregiver's help. |
| `aidFolds` | Anything the rider brings (wheelchair, walker or scooter) folds and fits in a car trunk. True too when the rider brings none. |
| `caregiverRides` | A caregiver rides along for the whole trip. |
| `payFirst` | The customer agrees to pay the fare first by CIBC transfer. No cash. |

They are not stored. Every accepted web booking has all four, so a column would hold the same value in every row. The staff email states them (section 9).

### 2.3 Hours

Sunday to Friday, 07:00 to 19:00 Barbados time, both ends included. One rule, on the site and on the public endpoint:

- A pickup date must not be a Saturday. The day is read from the `YYYY-MM-DD` text itself (`new Date(date + "T00:00:00Z").getUTCDay() === 6`), so no time zone can shift it.
- A pickup time, and a return pickup time, must be from `07:00` to `19:00`. Both are `HH:MM`, so comparing as text is correct.
- Date and times stay optional. A blank passes.
- **Admin manual bookings and edits are not restricted.** Staff can enter anything.

The hours live in code in both repos (two constants each). The "business hours" text in Contact settings is only what the site prints.

### 2.4 At least two people

A caregiver always rides, so when the number of people is given it must be 2 or more.

## 3. Site: copy that changes

Exact final copy. Anything not listed is unchanged.

### 3.1 Page title and description (`app/layout.tsx`)

- `title`: **Access Barbados | Wheelchair Transfer Rides in Barbados**
- `description`: **Door-to-door rides across Barbados for elderly people and people with mobility challenges who can move from a wheelchair to a car seat with a caregiver's help. Doctor, QEH, physio, shopping, church, airport.**
- `keywords`: wheelchair transfer service Barbados; wheelchair transport Barbados; elderly transport Barbados; mobility transport Bridgetown; medical appointment transport Barbados; physio rides Barbados; QEH transport.
- `openGraph.title`: **Access Barbados | Wheelchair Transfer Rides**
- `openGraph.description`: **Door-to-door rides across Barbados for people who can move from a wheelchair to a car seat with a caregiver's help. Call us, we'll be there.**

### 3.2 Hero (`components/Hero.tsx`)

| Place | Now | New |
|---|---|---|
| Eyebrow | Wheelchair-accessible rides • Across Barbados | **Wheelchair transfer rides • Across Barbados** |
| Headline | Call us. We'll be there. | unchanged |
| Lead, all sizes | Reliable, accessible transport for Barbadians who need a little extra care getting around. | **Door-to-door rides for people who can move from a wheelchair to a car seat with a caregiver's help.** |
| Lead, from 640px only | Appointments, errands, family time… | **We fold the wheelchair and put it in the trunk. Doctor, QEH, polyclinic, physio, shopping, church, the airport.** |
| Buttons | Call, WhatsApp, Book a ride | unchanged |
| Hours line | Open {businessHours} | unchanged in code. Reads **Open Sunday to Friday, 7am to 7pm. Closed Saturday.** after the data edit in section 10. |
| New line under the hours | none | A text link: **See who we can help** to `#how`. Same link style as "Prefer to talk? Call" in the form. |

Trust strip, same six places, same layout:

| Now | New |
|---|---|
| On time, every ride | unchanged |
| Trained, caring drivers | **Your caregiver rides with you** |
| Wheelchair-ready vehicles | **We fold and load your wheelchair** |
| Door-to-door service | unchanged |
| Schedule in advance | **Pay first, no cash** |
| Anywhere on the island | unchanged |

### 3.3 Booking section (`components/BookingForm.tsx`, `RideQuote.tsx`)

| Place | Now | New |
|---|---|---|
| Intro under "Tell us where you need to go." | Name and phone is all we need to get started. Share as much else as you like. We'll call back to confirm pickup time, address, and anything special you need. | **Your name, your phone number and four quick confirmations are all we need. We'll call or WhatsApp to confirm the time, the address and your fare.** |
| Fare box, line 2, one way | We'll confirm the final fare when we call. | **We'll confirm your fare. Then you pay first by CIBC transfer. No cash.** |
| Fare box, line 2, return | For the trip there and back. We'll confirm the final fare when we call. | **For the trip there and back. We'll confirm your fare. Then you pay first by CIBC transfer. No cash.** |
| Success, paragraph 1 | Thanks. We'll call you back to confirm the pickup. If you need the ride today, give us a ring directly so we can sort it on the spot. | **Thanks. We'll call or WhatsApp you to confirm your ride and your fare. Then we'll send our CIBC details on WhatsApp so you can pay before the ride. Need the ride today? Call us.** |
| Success, fare line | Estimated fare: $46 BBD. We'll confirm the final fare when we call. | **Estimated fare: $46 BBD.** (the sentence after it goes; paragraph 1 now says it) |
| Success, unquoted | We'll confirm your fare when we call. | removed; paragraph 1 says it |

"Estimated fare" stays as the label: waiting time can add to it, and a typed address with no pin has no fare yet.

### 3.4 New section: How it works (`components/HowItWorks.tsx`, new)

Placed **after the booking section and before Services**, so the form stays where it is. `id="how"`, the Services section's background and spacing. Not added to the header menu: the hero link and the form link reach it.

Eyebrow: **How it works**
Heading (h2): **Four steps, door to door.**

An ordered list (`<ol>`), numbers shown, one column on a phone and two from 640px:

1. **Book.** Use the form above, WhatsApp us, or call.
2. **Pay first.** We confirm your fare and send our CIBC details on WhatsApp. You pay by bank transfer and send us the screenshot. We reply to confirm your ride.
3. **Ride.** Your caregiver helps you into the car seat. Your driver folds the wheelchair or walker and puts it in the trunk.
4. **Arrive safe.** Your driver takes the wheelchair out, your caregiver helps you back into it, and your driver waits until you are safely inside.

Heading (h3): **Is this the right ride for you?**

Two plain lists side by side from 768px, stacked on a phone. Each has a word heading and an `aria-hidden` icon (tick, cross).

**We can help if**
- You are elderly or find it hard to get around. You may use a wheelchair, a walker or a scooter.
- You can move to a car seat, with your caregiver's help.
- Your wheelchair, walker or scooter folds and fits in a car trunk.
- A caregiver rides with you on every trip.

**We're sorry, we can't help if**
- You need to stay in your wheelchair during the ride.
- You need a ramp van, a stretcher, a hoist, or medical care on the way.
- You would be travelling without a caregiver.

One paragraph under both: **We drive ordinary cars and SUVs, not ramp vans. Our drivers are not nurses and do not lift riders. Not sure? Message us on WhatsApp and we'll tell you honestly.** "Message us on WhatsApp" is the existing WhatsApp link.

The lists describe what a rider can do, never a diagnosis. The file's "paraplegic" line is left out on purpose: some paraplegic people transfer well, and the rule that matters is staying in the chair.

Heading (h3): **Paying, waiting and cancelling**

A definition list (`<dl>`) as ruled rows, term above its text on a phone, beside it from 640px:

| Term | Text |
|---|---|
| **Pay first** | Pay the full fare by CIBC FirstCaribbean transfer before the ride. For a return, pay for both ways up front. |
| **Bank details** | We send them on WhatsApp once your ride is agreed. They only ever come from the WhatsApp number on this page. |
| **No cash** | We never take cash and our drivers never collect money. If anyone asks you for cash, it is not our driver. Tell us on WhatsApp. |
| **Waiting** | The first 30 minutes are free. After that it is $20 BBD an hour, agreed with you before the ride and added to what you pay. |
| **Cancelling** | 24 hours or more before pickup: a full refund. Less than 24 hours: half back. If you are not there when we arrive: no refund. |

Under the list, a native `<details>`, closed by default on every screen:

- Summary: **Example fares to the QEH**
- A table: **From**, **One way**, **Return**. Figures right-aligned with `tabular-nums`. A real `<table>` with `<th scope="col">`.
- Under it: **By road from the centre of each area to the Queen Elizabeth Hospital. Your own fare comes from your two addresses in the calculator above.** "the calculator above" links to `#quote`.

**Where the example figures come from.** New file `lib/example-fares.json`: a list of `{ "from": "Holetown", "km": 12.3 }`. The page works each fare out at build with `fareBbd(km, FARE_BASE, FARE_RATE)` and `fareLine`, so the table can never disagree with the calculator, and a new rate in the admin changes it at the next republish. No fare is typed by hand.

The rows, in this order: Bridgetown, Warrens, Oistins, Holetown, St. George, Six Cross Roads, Speightstown, St. John, St. Lucy. The builder measures each once with the site's own `routeBetween` (the calculator's route call) from a named landmark to the QEH, and lists the landmark and the km in the plan for Kemar to see. Already measured, as a check at $40 + $4.50: St. George about $80, St. John about $119, Speightstown about $135, St. Lucy about $163.

### 3.5 Services (`components/Services.tsx`)

The nine cards are written in this file, not read from the admin.

| Card | Change |
|---|---|
| Section intro | "One call. We'll plan the route, the timing, and the help you need." becomes **One call or message. We'll plan the route and the timing with you.** |
| Wheelchair-Accessible Rides | Title **Wheelchair Transfer Rides**. Text: **Ordinary cars and SUVs with room for a folded wheelchair. Your caregiver helps you into the seat, and your driver folds the chair and loads it.** Same icon. |
| Bill Payments | Replaced. It asks customers to hand a driver money, which the no-cash rule forbids, and the admin already has it switched off. New card, same place: title **Church & Worship**, text **Sunday service, a wedding, a funeral. We get you and your caregiver there in good time, and home again.** A simple building icon in the same style. |
| Family Outings & Day Trips | "Sunday service." is removed from its text (the new card covers it). |
| Medication Pickup & Drop-off | Last sentence becomes **We'll collect your prescription and bring it to your door for a small fee. Message us on WhatsApp to arrange it.** See open question 1. |
| Airport & Cruise Transfers | "We'll meet you (or your guests) with the right vehicle, luggage and all." becomes **We'll meet you (or your guests) with room for the luggage and a folded wheelchair.** |
| Doctor, Senior Care, Physio, Shopping | unchanged |

### 3.6 About (`components/About.tsx`)

The two paragraphs are unchanged. The four points:

| Now | New |
|---|---|
| Bajan-owned, Barbadian-run: "…and answers the phone every time it rings." | Title unchanged. **A local team that knows the island and its people.** |
| Standing weekly rides | unchanged |
| We wait at appointments: "Short waits at the doctor's office come free…" | Title unchanged. **The first 30 minutes of waiting are free. No need to rush, no need to call a second ride home.** |
| Help in, help out, help with bags: "Drivers stay until you're settled. They lift, fetch, and load…" | Title **Your driver handles the wheelchair**. **Your driver folds it, loads it and takes it out again, then waits until you are safely inside. Your caregiver helps you in and out of the seat.** |

### 3.7 Contact and footer (`components/Contact.tsx`, `Footer.tsx`)

- Contact intro: "We answer during the day and get back to after-hours messages first thing the next morning." becomes **We answer Sunday to Friday, 7am to 7pm, and reply to later messages when we next open.**
- Footer blurb: "Reliable, wheelchair-accessible rides for Barbadians. Planned around your day, not ours." becomes **Wheelchair transfer rides across Barbados. Planned around your day, not ours.**
- Footer, new small paragraph above the copyright row, `max-w-prose`: **Access Barbados is a wheelchair transfer service, not a ramp-van service. Riders must be able to move to a car seat with their caregiver's help, and a caregiver rides on every trip. Drivers are not medical staff and do not lift riders or give medical care.**
- Footer quick links (640px and up): add **How it works** to `#how`, after "Book a Ride".
- `lib/contact.ts` fallback and `lib/contact.json`: `businessHours` becomes `Sunday to Friday, 7am to 7pm. Closed Saturday.`

Kept as they are: the tagline "Reliable. Accessible. Caring.", the header, the phone action bar, the WhatsApp opening message, the Contact form.

## 4. Site: the fare in km

| File | Change |
|---|---|
| `lib/fare.json` | `{ "baseBbd": 40, "perKmBbd": 4.5 }` |
| `lib/fare.ts` | `FARE_BASE`, `FARE_RATE` from the JSON. `toKm` replaces `toMiles`. `fareBbd(km, base, rate)` as in 2.1. `fareLine` unchanged. |
| `components/RideQuote.tsx` | `toKm`, `fareBbd(km, FARE_BASE, FARE_RATE)`. The quote's `miles` field becomes `km`. `km === 0` is the "same place" state, as 0 miles is now. |
| `scripts/sync-from-admin.mjs` | Reads `fare.baseBbd` and `fare.perKmBbd`. Fails (strict mode) unless `baseBbd` is a number from 0 up and `perKmBbd` is a number above 0. Writes both. Log line: `($40 + $4.5/km)`. |

Places under about 50 m apart now count as the same place (it was about 80 m).

## 5. Site: hours

In the booking form:

| Field | Change |
|---|---|
| Pickup date | Hint under it: **Sunday to Friday.** |
| Pickup time | `min="07:00" max="19:00"`. Hint under it: **Between 7am and 7pm.** |
| Return pickup time | `min="07:00" max="19:00"`. Its hint becomes **Same day as your pickup, by 7pm. We'll confirm it when we call.** |

Hints are linked with `aria-describedby`. The form is `noValidate`, so the checks in section 6.4 do the work; `min` and `max` only help the browser's time picker.

## 6. Site: the booking form

### 6.1 Mobility needs and people

- "Caregiver riding along" leaves the Mobility needs list. It is now always true, and the confirmation below says it. The list is: Wheelchair user, Walker, Cane, Oxygen tank, Extra boarding time.
- "Number of passengers (optional)" becomes **People riding, with the caregiver (optional)**. `min={2}`, placeholder `2`. The field name stays `passengers`.

### 6.2 The confirmations

A `<fieldset>` after Mobility needs and before "Anything else?", full width.

- Legend: **Please confirm** with the note **(all four are needed)** in the lighter weight used for "(optional)".
- Four native checkboxes, one per row on every screen size, in the Mobility-needs option styling (48px high, `has-checked` border and tint, so a ticked box is marked by more than colour: the tick itself). Names `canTransfer`, `aidFolds`, `caregiverRides`, `payFirst`.

| Name | Label |
|---|---|
| `canTransfer` | **The rider can get into a car seat, with the caregiver's help.** |
| `aidFolds` | **Any wheelchair, walker or scooter coming along folds and fits in a car trunk.** Hint under the label, same row: **Bringing none? Tick this too.** |
| `caregiverRides` | **A caregiver will ride along for the whole trip.** |
| `payFirst` | **I agree to pay the fare first by CIBC transfer, before the ride. No cash.** |

- Under the four, always shown: **Not sure about one of these? [See who we can help](#how) or message us on WhatsApp.**
- Nothing is pre-ticked. A successful send clears them (`form.reset()` already does).

### 6.3 What is sent

The POST body gains four booleans: `canTransfer`, `aidFolds`, `caregiverRides`, `payFirst`. The mailto fallback gains one line: `Confirmed: can transfer, aid folds, caregiver rides, pays first by CIBC`. The same checks run before either path.

### 6.4 Errors

New checks run on submit, after name and phone and before the Turnstile check. Nothing is sent while any fails. Each message sits **under its own field** in the form's error colours, with an "Error:" prefix for screen readers; the field gets `aria-invalid="true"` and the message's id is added to its `aria-describedby`. Focus moves to the first field with an error, which also scrolls it into view. A message clears when its field changes. The bottom alert box is not used for these; it keeps name and phone, the return-time order, Turnstile, and anything the server says.

| Check | Message |
|---|---|
| Pickup date is a Saturday | **We're closed on Saturdays. Choose a day from Sunday to Friday.** |
| Pickup time outside 07:00 to 19:00 | **We drive between 7am and 7pm. Choose a pickup time in those hours.** |
| Return time outside 07:00 to 19:00 | **We drive between 7am and 7pm. Choose a return pickup time in those hours.** |
| People is 1 | **A caregiver rides along, so at least 2 people travel. Enter 2 or more.** |
| `canTransfer` not ticked | **Our cars have ordinary seats and no ramp, so we can only take riders who can move to a car seat. If that isn't possible, we're sorry, we can't help with this trip.** |
| `aidFolds` not ticked | **Our cars only have trunk space for one that folds. We're sorry, we can't carry one that doesn't.** |
| `caregiverRides` not ticked | **Our drivers are not nurses and do not lift riders, so a caregiver needs to ride along to help.** |
| `payFirst` not ticked | **We take payment by CIBC transfer before every ride, and never cash. Tick this to book.** |

The submit button stays enabled and in its place. An unticked box is how a customer says "no"; the message under it is the kind explanation, and the WhatsApp line under the group is the way on.

A server refusal (section 8) arrives as text and shows in the bottom alert box as it does today.

### 6.5 Site files

| File | Change |
|---|---|
| `lib/booking-rules.ts` (new), `lib/booking-rules.test.ts` (new) | `hoursError(date, time, returnTime)` returning `{ field, message } \| null`, and the confirmation messages keyed by name. Pure, no React. |
| `components/BookingForm.tsx` | Sections 3.3, 5, 6. |
| `components/HowItWorks.tsx` (new), `app/page.tsx` | Section 3.4; one line in the page. |
| `lib/example-fares.json` (new) | Section 3.4. |
| `components/Hero.tsx`, `Services.tsx`, `About.tsx`, `Contact.tsx`, `Footer.tsx`, `app/layout.tsx`, `lib/contact.ts`, `lib/contact.json` | Copy. |
| `lib/fare.ts`, `lib/fare.json`, `lib/fare.test.ts`, `components/RideQuote.tsx`, `scripts/sync-from-admin.mjs` | Section 4. |

Not changed: `Header.tsx` (the bar stays), `MobileActionBar.tsx`, `FareMap.tsx`, `FareQuote.tsx`, `LocationAutocomplete.tsx`, `lib/locationiq.ts`, `globals.css`.

## 7. Admin: the fare in km

**Migration** `drizzle/manual/0005_km_fare.sql`:

```sql
-- Fare by km: a base fare plus a rate per km.
-- Apply manually after 0004_return_trip.sql. Safe to re-run.
-- fare_per_mile_bbd is left in place so the previous release can be rolled back to.

INSERT INTO public.site_settings (key, value) VALUES
  ('fare_base_bbd', '40'),
  ('fare_per_km_bbd', '4.50')
ON CONFLICT (key) DO NOTHING;
```

The old code never reads the new keys, so this is safe to run first.

| File | Change |
|---|---|
| `lib/format.ts` | `toKm` replaces `toMiles`. `formatFare` prints km: **"$74 BBD · 7.4 km"**, **"$148 BBD return ($74 each way) · 7.4 km each way"**. |
| `lib/fare.ts` | `fareBbd(km, base, rate)` as in 2.1. `fareRateSchema` unchanged (above 0, up to 1000, two decimals). New `fareBaseSchema`: 0 to 1000, two decimals, message **"Enter a number like 40 or 37.50"**. `quoteRide(pickup, dropoff, base, rate, isReturn = false)`: no quote, with a log line, when either setting is bad. `fareColumns` reads both keys in one query. |
| `lib/actions/settings.ts` | `updateFareSettings` reads `baseBbd` and `perKmBbd`, checks both, upserts both rows. On a bad value it returns `{ ok: false, error, field }` so the form can put the message under the right field. |
| `app/admin/settings/fare/page.tsx` | Intro: **Fare = base fare + road distance in km × the rate, rounded up to the next whole dollar. A return is double. New bookings are priced at the new figures as soon as you save. Old bookings keep their price. Republish after saving so the site quotes the same fare.** Reads both keys. |
| `app/admin/settings/fare/fare-form.tsx` | Two fields, labels above: **Base fare (BBD)** (`baseBbd`, placeholder 40, hint "From 0 to 1000, at most two decimals.") and **Rate per km (BBD)** (`perKmBbd`, placeholder 4.50, hint "Above 0, up to 1000, at most two decimals."). An error shows under its field with `aria-invalid` and `aria-describedby`. Saved message: **Saved. Republish so the site quotes the same fare.** One Save button, where it is now. |
| `app/admin/settings/page.tsx` | The Fare summary reads **$40 + $4.50 per km** (from the two values), or its current "not set" text when either is missing. |
| `app/api/public/sync/route.ts` | `fare: { baseBbd, perKmBbd }`. Each is a number, or null when its stored value is missing or invalid, so the site's strict sync fails and never publishes a wrong fare. `perMileBbd` is removed. |

Booking pages, the list, Today and the email all go through `formatFare`, so they show km with no other change. Editing a booking and moving a pin re-quotes at the new formula, as any re-quote does. Changing only the trip type still doubles or halves the stored price with no lookup.

## 8. Admin: the public endpoint checks the rules

`lib/validation/booking.ts`:

- `publicBookingSchema` gains `canTransfer`, `aidFolds`, `caregiverRides`, `payFirst`, each `z.boolean().optional().default(false)`.
- New `confirmError(data): string | null`. Any of the four not true gives **"We can only take a booking when all four points under "Please confirm" are ticked. If you can't see them, reload the page and try again."** The second sentence is for a page left open since before this release.
- New `hoursError(pickupDate, pickupTime, returnTime): string | null`, the rule in 2.3. Messages: **"We're closed on Saturdays. Please choose a day from Sunday to Friday."**, **"We drive between 7am and 7pm. Please choose a pickup time in those hours."**, **"We drive between 7am and 7pm. Please choose a return pickup time in those hours."** Saturday is checked first, then the pickup time, then the return time.
- New `peopleError(passengers): string | null`: 1 gives **"A caregiver rides along, so at least 2 people travel. Please enter 2 or more."** Blank passes.

`app/api/public/bookings/route.ts`: the three checks run **after the honeypot and before Turnstile**, in the order confirm, hours, people. The first message found is returned as `{ error }` with status 400. They run before Turnstile because a Turnstile token works once: checking it first would spend the customer's token on a booking that was going to be refused. A return time sent with `isReturn: false` is ignored, as now.

`lib/actions/bookings.ts` (manual bookings and edits) is not changed. Staff are not restricted.

The admin's own mobility list keeps "Caregiver riding along" and "Walker / cane" for phone bookings.

## 9. The staff email

`lib/email/notify.ts`, `newBookingEmail`. One new line, always present, after Needs. The Fare line now reads in km.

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
Fare:        $148 BBD return ($74 each way) · 7.4 km each way
Passengers:  2
Needs:       Wheelchair user, Oxygen tank
Confirmed:   Can transfer, aid folds, caregiver rides, pays first by CIBC

Notes:
Please ring the bell twice.

View in admin: https://…/admin/bookings/…
```

The Confirmed line is fixed text. The email is only sent for a web booking, and a web booking only exists when all four were confirmed. Everything else in the email is as the 2026-11-17 spec says.

## 10. Data edits (admin screens, by Kemar or with him)

These live in the admin's database, not in code. Do them before the site is deployed (section 11), without pressing Republish.

| # | Where | Edit |
|---|---|---|
| 1 | Settings, Services | **Hide** "WAV - Wheelchair Accessible Transport Sourcing / On Request". Hide, not delete: past bookings keep their service. |
| 2 | Settings, Services | Read every label and description, hidden ones too. Remove "accessible vehicles", "WAV", "ramp" and "wheelchair accessible" wherever they appear. Known: the "Senior care home visit / pickup" description ends "…with patient drivers and accessible vehicles."; change the ending to "…with patient drivers." |
| 3 | Settings, Services | "Medication pickup & drop-off": **Hide**, if Kemar agrees (open question 1). |
| 4 | Settings, Contact | Business hours: `Sunday to Friday, 7am to 7pm. Closed Saturday.` |
| 5 | Settings, Fare | After the admin is deployed: confirm it shows base 40 and rate 4.50. |

Hiding a service takes it out of the site's list and out of the admin's manual-booking list. The public endpoint still matches a hidden service by name, so nothing breaks for a page left open.

## 11. Release order

The site's build stops unless the admin's sync answer has the fare in the shape it expects. So the admin goes first, and the site follows at once.

Before building: run `npm outdated` in both repos and upgrade on the branch, as the standing rule says.

1. **Data edits 1 to 4** (section 10). No Republish. The live site does not change.
2. **Run `0005_km_fare.sql`** in Supabase. The live admin ignores the new keys.
3. **Deploy the admin** (merge to main).
4. **Deploy the site straight away** (merge to main; the push starts the build). Check the build log says `$40 + $4.5/km`.
5. **Data edit 5**, then the real-app checks in section 12.

**The gap between steps 3 and 4.** For those few minutes the live site still shows the old per-mile fare while the server prices in km, and the old form, which has no confirmations, is refused with the "reload the page" message. To keep that gap to one deploy:

- Do steps 3 and 4 back to back, with both branches already reviewed and green. Do not start step 3 unless step 4 can follow at once.
- Do them on a Saturday or after 7pm, when the service is closed. The "Coming soon" bar is still up.
- Nobody presses Republish between steps 3 and 4. It would fail anyway: the old site cannot read the new fare.
- If the site build fails, the old site stays live. Fix it and push again; if that will take more than a few minutes, roll the admin back first.

**Rolling back.** Promote the previous admin deployment in Vercel, then revert the site's merge and push. The old `fare_per_mile_bbd` row is still there, so the old pair works again. The new settings rows and the data edits can stay.

After a week without a rollback, the `fare_per_mile_bbd` row can be deleted by hand. Nothing reads it.

## 12. Tests

The builder writes each test first and watches it fail. `node --test`, no new tooling.

### Site, `lib/fare.test.ts`

- **"toKm rounds metres to a tenth of a km":** 7,449 is 7.4; 7,450 is 7.5; 49 is 0; 50 is 0.1.
- **"fare is base plus rate per km, rounded up":** `fareBbd(17.5, 40, 4.5)` is 119. `fareBbd(1, 40, 4.5)` is 45. `fareBbd(10, 40, 4.5)` is 85.
- **"integer maths":** `fareBbd(4.4, 0, 12.5)` is 55, not 56.
- **"no fare":** km 0, rate 0, rate NaN and base -1 each give null. Base 0 gives a fare.
- **"a return is twice the one-way fare":** `fareLine(119, true)` is "$238 BBD return". The existing `fareLine` cases still pass.
- **"example fares":** every row of `example-fares.json` has a name and a km above 0, and `fareBbd` gives each a fare.
- The `toMiles` tests are deleted with the function.

### Site, `lib/booking-rules.test.ts` (new)

- **"Saturday is closed":** 2026-12-26 (a Saturday) gives the Saturday message on the date field. 2026-12-25 (Friday) and 2026-12-27 (Sunday) give null.
- **"hours":** 06:59 and 19:01 give the pickup message; 07:00 and 19:00 give null. The same for the return time, with its own message and field.
- **"blanks pass":** no date, no time and no return time give null.
- **"order":** a Saturday with a 06:00 time gives the Saturday message.

### Admin, `lib/fare.test.ts`

- The `toKm` and `fareBbd` cases above, in the admin's copy.
- **"quoteRide prices by km":** 17,480 m at base "40", rate "4.50" gives `{ distanceKm: 17.48, priceBbd: 119 }`; with `isReturn` true, 238.
- **"quoteRide gives no quote on a bad setting":** base null, base "-1", rate null and rate "0" each give null.
- **"fareBaseSchema":** "40", "0" and "37.50" pass; "", "-1", "1000.01" and "4.505" fail.
- **"formatFare prints km":** `formatFare(74, 7.449)` is "$74 BBD · 7.4 km". `formatFare(148, 7.449, true)` is "$148 BBD return ($74 each way) · 7.4 km each way". Null price is still "Fare not quoted".

### Admin, `lib/validation/booking.test.ts`

- **"confirmError":** all four true gives null. Each one false in turn gives the message. A body with none of the four (an old page) gives the message.
- **"hoursError":** the site's cases, with the server's messages.
- **"peopleError":** 1 gives the message; 2, 5 and blank give null.
- **"the schema defaults the confirmations to false":** a body with only name and phone parses with all four false.

### Admin, `lib/email/notify.test.ts`

- **"a full return booking":** the text equals the block in section 9, line for line.
- **"the Confirmed line is always there":** present for a one-way booking with nothing else filled in.

### Real-app checks

Against the real admin and a temporary copy of Kemar's data, then the live pair after release.

1. Run `0005_km_fare.sql` twice. The second run changes nothing. With the old admin still deployed, a booking from the live site still saves and is priced per mile.
2. Fare settings shows 40 and 4.50. Save 4.505: the message shows under the rate field. Save -1 as the base: the message shows under the base field.
3. `/api/public/sync` returns `fare.baseBbd` 40 and `fare.perKmBbd` 4.5 and no `perMileBbd`. Blank the base in the database copy: `baseBbd` is null and the site's strict sync fails.
4. Site: QEH to Oistins. Note the fare. Send the booking. The admin and the email show the same fare, in km. An old booking still shows its old price, now beside km.
5. Return: the fare doubles on the site and in the admin.
6. The example table matches the calculator: pick Holetown's landmark and the QEH in the calculator and compare with the Holetown row. The four checked rows are within a dollar or two of $80, $119, $135 and $163.
7. Send with no confirmations ticked: four messages, one under each box, focus on the first, nothing sent (network panel). Tick them one at a time: each message clears.
8. Pick a Saturday: the message shows under the date. Pick 6:30am, then 7:30pm: the message shows under the time. The same for a return time.
9. Enter 1 person: the message shows under the field.
10. Post straight to the endpoint: all four false; a Saturday; 06:00; a 20:00 return; 1 person. Each answers 400 with its message, and no booking is saved. Post a valid body with a made-up price: the stored price is the server's.
11. In the admin, make a manual booking for a Saturday at 9pm with one passenger. It saves.
12. The service list on the site has no WAV entry. The page has no "accessible vehicle", "WAV", "ramp-ready", "wheelchair-ready" or "lift" claim (search the built HTML). The only "ramp" is in "not a ramp-van service" and "not ramp vans".
13. The built HTML and the repo hold no bank account details.
14. Screen reader: the confirmations are announced as a group named "Please confirm"; each error is read with its box; the fare is still read once.
15. Keyboard only: reach each checkbox, tick with Space, open the example fares with Enter.
16. At 375px wide the booking section starts no more than 40px lower than it does today (657px), and the form no more than 40px lower (1,656px).
17. The "Coming soon" bar is unchanged. Load the site and touch nothing: still no `locationiq.com` request and no Leaflet file.
18. Typecheck, tests and a production build pass in both repos.

### Screens for the design check

Phone (375px) and desktop, light and dark:

1. Hero.
2. The form with the confirmations, untouched; then with all four errors; then with a Saturday and an out-of-hours time.
3. The fare box, one way and return, with the new second line.
4. The success screen with a fare.
5. How it works: the steps, the two lists, the rows, and the example fares open.
6. Services, About and the footer.
7. Admin: Fare settings (clean, and with an error under each field), the Settings summary, and a booking page showing km.

## 13. Out of scope

- Everything in the master file that is not for customers, and its advertising and WhatsApp reply texts.
- Bank details on the site, in the repo, or in any email this system sends.
- The "Coming soon" bar. The name and the logo. The tagline "Reliable. Accessible. Caring."
- The question "what fare did the calculator show?": the site already knows.
- A promise to reply within 15 minutes.
- Showing the base, the rate or the distance to customers.
- Storing the confirmations, or showing them on admin screens.
- Charging for waiting time in the fare. Staff agree it and add it by hand.
- Refunds and cancellations in the admin. The site states the terms; staff apply them.
- Restricting admin manual bookings to the hours.
- Refusing past dates, or changing the 20-person limit on the people field.
- Reading the hours from Contact settings. They are constants in code.
- A page section or menu entry per service, and new services in the admin list.
- Putting "How it works" in the header menu.
- Moving every existing form error under its field. Only the new checks sit under theirs.

## 14. Open questions for Kemar

1. **Medication pickup.** Nobody rides, so the customer cannot honestly tick "can get into a car seat" or "a caregiver will ride along". This spec keeps the card, says "message us on WhatsApp to arrange it", and hides it from the booking form's list. Is that right, or should it go altogether? And does the customer pay for the medicine by transfer too?
2. **Bill payments.** The card asks customers to hand a driver money. The admin already has the service hidden, so this spec swaps the card for Church & Worship. Agreed?
3. **Is 7pm the last pickup, or the time the last ride must end?** This spec allows a pickup or a return pickup at 7:00pm exactly.
4. **Waiting.** Is $20 charged for each started hour, or by the part hour? The site only says "$20 BBD an hour".
5. **No WhatsApp.** The site says the bank details come on WhatsApp. What should staff do for a customer who gave a landline?

## 15. Summary for Kemar

The site stops promising wheelchair-accessible vehicles and says plainly what the service is: a car, a caregiver who helps the rider into the seat, and a driver who folds and loads the wheelchair. The hero, the service cards, the About points and the footer are reworded; nothing moves. One short new section sits under the booking form: the four steps, who we can and cannot help (by what the rider can do, never by diagnosis), paying first by CIBC transfer, no cash, waiting, cancelling, and a fold-away list of example fares to the QEH that is worked out by the calculator's own formula. The bank details are never on the site.

The fare becomes $40 plus $4.50 per km, with both figures editable in the admin's Fare settings. Old bookings keep their price. The form asks for four confirmations and explains kindly when one is missing; the server refuses a booking without them, on a Saturday, or outside 7am to 7pm. Staff can still enter anything by hand. The staff email says the four points were confirmed and shows distance in km. No new database columns. Release is admin first, site straight after, at a quiet hour, with a one-click way back.
