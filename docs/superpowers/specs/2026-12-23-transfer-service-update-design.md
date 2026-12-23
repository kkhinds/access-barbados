# Transfer service update: design spec

Date: 2026-12-23
Status: approved by Kemar, 2026-12-23. He chose design B on the same day; this revision builds it.
Repos: `access-barbados` (site, public), `access-barbados-admin` (admin, private). Both on a branch `feat/transfer-service`.
Builds on: `2026-11-17-return-trip-and-staff-email-design.md` and the specs it names. Anything not named here stays as those say.
Source: Kemar's master file of 29 Nov 2026, taking only what makes sense for the website. This repo is public, so nothing from the file's internal sections appears here.

## 1. What this is

A rebuild of the one-page site to design B, "The route", carrying the service change that started this spec.

**Visual reference:** `docs/superpowers/mockups/2026-12-23-homepage-b2.html`. Open it at 375px and at 1440px, in light and in dark. It is the source for the layout, the order, the copy, the colours, the type and the spacing. This spec says only what the mock-up cannot show, and where the mock-up is not the truth (1.1).

The site changes in six ways:

1. **What we are.** A wheelchair transfer service: ordinary cars, the rider moves to a car seat with a caregiver's help, the driver folds and loads the wheelchair. Every claim of wheelchair-accessible vehicles goes, and so does copy that says drivers lift people.
2. **The fare.** $40 base plus $4.50 per km by road, rounded up to a whole dollar. A return is still double.
3. **Who can book.** The form asks for four confirmations and the server checks them.
4. **Hours.** Sunday to Friday, 7am to 7pm. Closed Saturday. The public form and the public endpoint refuse anything else.
5. **Paying.** Pay first by CIBC transfer. No cash. The bank details are never on the site: they come on WhatsApp once the ride is agreed.
6. **Less to read.** Today's page has about 750 words outside its forms. The mock-up has about 300. The page answers five questions in the visitor's order: can you take me, what will it cost, how do I book, when are you open, how do I pay. Section 16 lists what goes.

Still fixed: the name Access Barbados and the logo stay; customers see the fare only (no distance, no rate, no formula); one `aria-live` region for the fare; integer fare maths; the server works out the price and never reads the browser's figure; the staff email is plain text; no new dependencies; no new database columns.

### 1.1 Where the mock-up is not the truth

The mock-up is one static file with typed-in data. Build these from the real thing:

| In the mock-up | In the build |
|---|---|
| Phone, WhatsApp, email and hours typed in | From `CONTACT` in `lib/contact.ts`, as today. WhatsApp links keep `waMessage`. The large number under "Reach us" prints `phoneDisplay` without its "+1", as in the mock-up; its link keeps the full number. |
| "What will it cost?" and "How do I reach you?" | **Fares to the QEH**, with **In BBD. Press your parish to start a booking. Your exact fare depends on your address.**, and **Reach us**. |
| Hours alone in the band | One line more under the hours: **From $49 one way. See fares**, linking to the board (`#fares`). The figure is the board's lowest fare, worked out at build. |
| "Skip to booking" | Today's skip link in `app/layout.tsx`, unchanged: "Skip to main content" to `#main`. The booking section is the first thing in `<main>`. |
| `id="book-ride"` on the section, `id="book"` on the form | `id="book"` on the section, as today. The phone bar's Book link goes there. |
| The brand is a link to `#top` | Plain logo and name, not a link. There is one page. |
| A `<datalist>` of places | The real `LocationAutocomplete` (6.1). |
| A typed-in fare table behind the calculator | The real `RideQuote` (4.1, 4.4). |
| A drawn island with pins and a route | Section 4.3. |
| Field names `pickup`, `dropoff`, `date`, `time`, `service`, `needs` | Today's names (6.3). |
| The Service type options | `lib/services.json`, as today (section 10). |
| The board's km and coordinates | Provisional. Measured again by the builder (4.2). |
| A short "Ride requested" message, and "Mockup: nothing was sent." | The ticket (6.6). |
| Fonts from Google's servers | `next/font` (3.3). |
| "© 2026" typed in | The year at build, as today's footer works it out. |

### Design rules that shaped this (`ui-design-rules`)

| Rule | What it changed |
|---|---|
| Layout 1, main button stays put | "Request my ride" is never disabled and never moves. |
| Layout 2, labels above fields | Every field has its label above it. Hints sit under the field; no placeholder carries a rule. |
| Layout 3, errors say how to fix it | Every field error sits under its own field and names the fix in one short line (6.4). |
| Layout 10, readable lines | Running text is capped at 65ch. |
| Look: ruled rows beat cards | The nine service cards and the four About cards go. The fare board, the confirmations and the terms are ruled rows. |
| Look: one accent | Gold marks the three things to act on: the phone number, the fare, and "Request my ride". |
| Look: status by shape and word | "Yes, if" rows carry a tick and "When can't you take me?" rows a cross, each beside words. A ticked box shows a drawn tick, not colour alone. |
| Look: tabular figures | The fare and every board figure use `tabular-nums`. |
| Copy | Sentence case, no em dashes, active verbs. Headings are the visitor's questions, or say plainly what is there. |
| Motion | The only movement is the scroll after a board row is pressed. It is instant under `prefers-reduced-motion: reduce`. |

## 2. Rules that apply everywhere

### 2.1 The fare

`fare = base + rate × km`, rounded up to the next whole dollar. Base $40, rate $4.50 per km. Both are settings in the admin.

- **km** is the road distance rounded to a tenth: `toKm(metres) = Math.round(metres / 100) / 10`. 7,449 m is 7.4 km.
- **Integer maths**, as today: `fareBbd(km, base, rate) = Math.ceil((Math.round(base * 100) * 10 + Math.round(km * 10) * Math.round(rate * 100)) / 1000)`. 17.5 km gives (40,000 + 78,750) / 1000 = 118.75, so **$119**.
- **No fare** (null) when km is 0, the rate is missing or not above 0, the base is missing or below 0, or either is not a finite number. A base of 0 is allowed.
- **Return** = 2 × the rounded one-way fare, exactly as now (`tripTotal` on the site, `tripFare` in the admin). `tripTotal` is the only place the site doubles.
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

## 3. Site: the page

The copy is the mock-up's, word for word, apart from the rows in 1.1. Nothing from today's page is kept unless the mock-up shows it.

### 3.1 Order, files and what is deleted

Top to bottom: skip link, "Coming soon" bar, navy band (logo and name, hours, headline, lead, Call and WhatsApp buttons, "Can you take me? Yes, if"), then `<main id="main">` with the booking section (`id="book"`), the fare board, "When can't you take me?" beside "How do I pay?", and "Reach us", then the footer, then the phone bar.

| File | What happens |
|---|---|
| `app/page.tsx` | The new order. `RideQuoteProvider` still wraps `<main>`, so the board and the booking section share one ride. |
| `components/Hero.tsx` | Rewritten: the "Coming soon" bar, the logo row, the hero and the "Yes, if" list. No script. The eyebrow, the "Book a ride" button and the six-place trust strip go. |
| `components/FareQuote.tsx` | Becomes the trip card: Pickup, Drop-off, the trip control, the fare slab, the map box (section 4). It is `inert` from the send until "Book another ride" or a board row starts a new one (6.6). |
| `components/BookingForm.tsx` | The section heading, the form beside the trip card, the ticket (section 6). |
| `components/RideQuote.tsx` | Sections 4.1 and 4.4. `TripChoice` is restyled as the mock-up's ticked control and keeps `name="trip"`. |
| `components/LocationAutocomplete.tsx` | Restyled. Gains one optional `error` prop (6.4) and `spellCheck={false}`. A search is dropped when a newer one starts or the place is set from outside, so an old reply cannot reopen the list or replace newer results. |
| `components/FareBoard.tsx` (new) | The parish fare board (4.2). |
| `components/Info.tsx` (new) | "When can't you take me?", "How do I pay?" with its fold, and "Reach us". Plain markup, no script. The fold is a native `<details>`, closed. |
| `components/Footer.tsx` | Rewritten to the mock-up's one line, plus the outline credit (4.3). |
| `components/MobileActionBar.tsx` | Restyled: Call, WhatsApp, Book. Same links as today. |
| `components/FareMap.tsx` | Small changes only (4.3). |
| `components/TurnstileWidget.tsx`, `lib/locationiq.ts` | Not changed. |
| `components/Header.tsx`, `Services.tsx`, `About.tsx`, `Contact.tsx` | **Deleted.** |

**Checked before deleting:**

- `TurnstileWidget` is imported by `Contact.tsx` and `BookingForm.tsx` only. `BookingForm` keeps it, so the file stays. Its "several widgets on one page" handling then has one user; leave it alone.
- `lib/contact.ts` exports `CONTACT` and `waMessage`. Both are still used. `addressLine` was read only by the old footer: remove it from the type and the fallback. The synced `contact.json` may still carry the key; nothing reads it.
- `Contact.tsx` holds its own submit handler and mailto builder. They go with the file. It posts to the booking form's endpoint (`NEXT_PUBLIC_BOOKING_ENDPOINT`), so that variable stays. Once section 8 is live the server would refuse those posts anyway: a message carries no confirmations.

**Dead after the rebuild. Delete each one; grep first to confirm nothing else uses it:**

- The header menu: `navLinks`, the mobile menu and `#mobile-nav`, the sticky header, and the effect that writes `--header-h`. With it go `scroll-padding-top` in `globals.css` and the `lg:top-[calc(var(--header-h…` class in `FareQuote.tsx`.
- Anchors `#top`, `#services`, `#about`, `#contact` and `#quote`. The only anchors left are `#main`, `#book` and `#fares`.
- The "Send a message" form and its fields `c-name`, `c-phone`, `c-email`, `c-message`.
- The nine service cards and their icons, the four About points, the trust strip, the footer's link columns and its "All rights reserved" row.
- `IslandOutline`'s hand-drawn path (4.3 replaces it), the "Clear map pins" button, and the second fare box inside the form (`lg:hidden`). `clearPins` becomes `newRide`, which also clears the ticket and the trip type.
- The duplicate Pickup and Drop-off fields the form showed when there was no map token (6.7).
- In `app/layout.tsx`: the three Montserrat `<link>` tags and `keywords`.
- In `globals.css`: every `@utility`, colour, shadow and radius token that nothing uses once the components above are rewritten. Likely: `eyebrow`, `h-display`, `card`, `section`, `shadow-soft`, `shadow-card`, `radius-xl2`, and most of the `mist`, `brand`, `sky` and `whatsapp` steps.

### 3.2 Page title, description and colour (`app/layout.tsx`)

- `title`: **Access Barbados | Wheelchair Transfer Rides in Barbados**
- `description`: **Door-to-door rides across Barbados for elderly people and people with mobility challenges who can move from a wheelchair to a car seat with a caregiver's help. Doctor, QEH, physio, shopping, church, airport.**
- `openGraph.title` (the title shown when the link is shared): **Access Barbados | Wheelchair Transfer Rides**
- `openGraph.description`: **Door-to-door rides across Barbados for people who can move from a wheelchair to a car seat with a caregiver's help. Call us, we'll be there.**
- `openGraph.type` and `locale`: as today.
- `keywords`: removed. Search engines ignore it.
- `themeColor`: one value, `#0b1d3a`, the navy of the band. Today's two entries already hold that same value, so the browser bar does not change colour.
- `colorScheme`: `light dark`, as today. Dark follows the device; there is no switch.

### 3.3 Fonts and theme (`app/layout.tsx`, `app/globals.css`)

- **Fonts through `next/font/google`**, which downloads them at build and serves them from accessbim.com. No request goes to Google from a visitor's browser. `Barlow` at 400, 500 and 600; `Barlow_Condensed` at 600 and 700; `subsets: ["latin"]`; `display: "swap"`; each as a CSS variable on `<html>`. No italics: the mock-up uses none.
- `globals.css` maps them in `@theme inline`: `--font-sans` to Barlow, `--font-display` to Barlow Condensed, each followed by the mock-up's fallbacks.
- **Montserrat is removed**: nothing uses it once the page is rebuilt.
- **Colours** are the two `:root` blocks of the mock-up, light and dark. Put them in `@theme`. Keep a token that already holds the value (`navy-900` `#0b1d3a`, `gold-400` `#ffc20e`, `gold-500` `#e8ae00`, `brand-700` `#1166cc`, `sky-500` `#2fb1ff`); add the others; delete the rest (3.1).
- Body text is 18px. Fields are 56px high. Every link and button is at least 48px high. Corners are 6px. There are no shadows and no gradients.
- Focus: the mock-up's 3px outline, blue on light surfaces and gold on navy and in dark. Keep it on every link, button, field, tick box, board row and `<summary>`.
- The Leaflet rules under `.fare-map` in `globals.css` stay. Change only their colours, to the new tokens.
- The mock-up uses `:has()` and the CSS `r` property on its drawn pins. `:has()` is already used on today's site. The drawn pins are not built (4.3), so `r` is not needed.

## 4. Site: the fare

### 4.1 The fare in km

| File | Change |
|---|---|
| `lib/fare.json` | `{ "baseBbd": 40, "perKmBbd": 4.5 }` |
| `lib/fare.ts` | `FARE_BASE`, `FARE_RATE` from the JSON. `toKm` replaces `toMiles`. `fareBbd(km, base, rate)` as in 2.1. `fareLine` prints the same text, through `tripTotal`. New `boardKm`, `boardRows` and `priceRide` (4.2). |
| `components/RideQuote.tsx` | `toKm`, `fareBbd(km, FARE_BASE, FARE_RATE)`. The quote's `miles` field becomes `km`. `km === 0` is the "same place" state, as 0 miles is now. |
| `scripts/sync-from-admin.mjs` | Reads `fare.baseBbd` and `fare.perKmBbd`. Fails (strict mode) unless `baseBbd` is a finite number from 0 up and `perKmBbd` is a finite number above 0. Writes both. Log line: `($40 + $4.5/km)`. |

Places under about 50 m apart now count as the same place (it was about 80 m).

### 4.2 The parish fare board (`components/FareBoard.tsx`, `lib/fare-board.json`)

Eleven rows, one for each parish: the fare from a named landmark to the Queen Elizabeth Hospital, one way and return. It answers "what will it cost?" before the visitor types anything, and pressing a row starts that booking.

**One data file,** `lib/fare-board.json`:

```json
{
  "to": { "name": "Queen Elizabeth Hospital", "lat": 0, "lng": 0 },
  "rows": [
    { "parish": "St. Michael", "landmark": "Bridgetown, St. Michael", "lat": 0, "lng": 0, "km": 0 }
  ]
}
```

The rows, in the file's order, which is the order shown (nearest first): St. Michael, Bridgetown. St. George, St. George Parish Church. Christ Church, Oistins. St. James, Holetown. St. Thomas, Welchman Hall. St. John, Four Roads. St. Philip, Six Cross Roads. St. Joseph, Bathsheba. St. Peter, Speightstown. St. Andrew, Belleplaine. St. Lucy, St. Lucy Parish Church.

**Filling the file.** The mock-up's coordinates and km are rough and are not used. The builder:

1. Takes each landmark's `name`, `lat` and `lng`, and the hospital's, from the site's own address search (the LocationIQ result a customer would choose), so each pin lands where a customer's pin would.
2. Measures each row once with the site's own `routeBetween`, from the landmark to the hospital, and stores `toKm(metres)`. This is a one-off run with Node and the map token. No script is committed.
3. Lists the eleven landmarks, km and fares in the plan for Kemar to see.

**Fares are never typed.** Each is `fareBbd(km, FARE_BASE, FARE_RATE)` at build, with the return as twice that. A new rate in the admin changes the board at the next republish. As measured, at $40 + $4.50: St. Michael $49, St. George $74, St. John $106, St. Peter $131, St. Lucy $150.

**Markup.** The board is a client component, and the static export still writes its rows into the HTML, so **the fares are readable with JavaScript off**. Each row is a `<button type="button">` showing the parish, the landmark in the lighter text, and the two fares. Its accessible name is one sentence: "St. George, from St. George Parish Church: $80 one way, $160 return. Use this trip." The From, One way and Return headings are `aria-hidden`, because each button already says them. The board shows fares only: no km on screen.

**Phone.** Under 640px the first four rows show, with a "Show all 11 parishes" button that becomes "Show fewer parishes" (`aria-expanded`, `aria-controls`). The seven other rows are hidden with a CSS class, not left out of the HTML. A `<noscript>` style rule shows them all and hides the button, so nothing is unreachable without JavaScript.

**Pressing a row** calls `typePoint` twice: pickup becomes the row's landmark, drop-off becomes the hospital, both with their coordinates from the file. So the real pins are set, the map loads (4.3), and the live calculator quotes that trip. The page then scrolls to the booking section and puts focus on its heading (`#book-heading`, `tabindex="-1"`), so the filled trip and its fare are in view and no keyboard pops up. When a ticket is showing, the row starts a new ride. The scroll is smooth, or instant under reduced motion. One way or Return is left as the visitor had it.

**The board and the live quote must not disagree.** The live calculator measures the road again, and a route can come back a tenth of a km different from the day the row was measured. That can move the fare by a dollar, and a visitor who pressed "$80" would see "$81". To avoid it:

- `boardKm(pickup, dropoff)` in `lib/fare.ts` returns a row's km when the pickup's `lat` and `lng` equal that row's and the drop-off's equal the hospital's, exactly. Otherwise null.
- `priceRide(pickup, dropoff, metres)` in `lib/fare.ts` prices with `boardKm(…) ?? toKm(metres)`. So a trip that came from a row is priced from the row's own km and always shows the board's figure.
- The fare of a board trip shows at once. The route call still runs, but only for the line on the map: a slow or failed route never takes the fare from the slab, the ticket or the share text. Until the line is in, or when it never comes, the map fits the two pins.
- Once the visitor drags a pin or types a new address, the coordinates no longer match and the quote is the live one.

**The server still prices the booking itself** (section 8 and the 2026-11-17 spec), from its own route. Its figure can differ from the board's by a dollar for the same reason. That is true of every quote today and is why the label is "Estimated fare"; staff confirm the fare when they call. Real-app check 6 compares all eleven rows with a fresh live route. If any row is more than $2 out, the builder measures the file again.

### 4.3 The map in the fare card

The fare card shows **the real Leaflet map from today's site**, not the mock-up's drawn pins and route. `FareMap.tsx` is still the only file that imports Leaflet. Three things in it change: the pins are not tab stops (they can only be dragged), Leaflet's own prefix leaves the credit line, and a route is fitted with 48px of room on each side, 84px on the left so no pin sits under the zoom buttons.

- **Before the map loads,** the gold map box shows the island's outline: one inline SVG path, `aria-hidden`, with no pins and no route. It replaces `IslandOutline`'s hand-drawn path with the mock-up's coastline (geoBoundaries, Barbados ADM0, simplified to 76 points, viewBox `0 0 300 380`). The mock-up's code that places pins on the drawing is not built.
- **The whole map box is a button** while the outline shows, with the visible words **Pick on the map** under the outline. It calls `wantMap`, as "Pick places on the map" does today. It must fit in the box's present height at 320px wide. With no map token it is plain, not a button.
- **When the map loads** is today's rule, unchanged: on that button, or when a typed suggestion is chosen. A board row counts, because it goes through `typePoint`. Nothing else loads it. So a visitor who only reads the page still causes no Leaflet code, no Leaflet CSS, no tile request and no call to `locationiq.com`.
- This loads the map one step earlier than "once both places are pinned". It is the smaller change: no new state and no second trigger. It also keeps tapping the map to set a place, which today's site offers and which needs the map before any pin exists.
- **Where the map sits.** Once wanted, the map box spans the full width of the trip card, under the fare slab: 240px high, 280px from 960px wide. Its 10px gold padding stays, so the map reads as set into the gold panel. The map has a 2px navy edge and square corners. Keep `isolate` on the box so Leaflet's layers stay under the phone bar and the suggestion lists.
- **Hint.** `hintFor`'s line shows above the map only once the map is wanted, and stays linked with `aria-describedby`. With no pin yet there is no hint: the slab already asks for both places. "Loading the map…" and "The map didn't load. You can still type your pickup and drop-off above." are kept, inside the box.
- **Credits.** The map keeps its own line, as today: © LocationIQ, © OpenStreetMap contributors. The outline ships, so the footer gains one small line: **Island outline: geoBoundaries, CC BY 4.0.** with "geoBoundaries" linked to `https://www.geoboundaries.org`.

### 4.4 The fare slab

The gold slab always shows one of these. It is not a live region: `RideQuoteProvider` keeps the page's single `aria-live` region, which says the slab's line for every state but the first, so a fare is read out once. The mock-up's `aria-live` on the slab is not copied.

| State | The slab shows |
|---|---|
| A place is missing | **Enter both places to see your fare.** |
| Working | **Working out your fare…** |
| Quoted | **Estimated fare**, then the figure as in the mock-up (**$80** with a small **BBD**), then **One way** or **There and back**. For a return the figure is the doubled fare. |
| Both typed, but one has no pin, or the route failed, or there is no map token | **We'll confirm this fare when we call.** This replaces today's longer "We couldn't work out a fare just now…" line, in the slab and in the live region. |
| Same place | Today's line: **Pickup and drop-off are the same place. Move one pin to get a fare.** |

The pay line is not on the trip card. It is in the ticket (6.6), the fourth confirmation and "How do I pay?".

"Estimated fare" stays as the label: waiting time can add to it, and a typed address with no pin has no fare yet. `fareLine` still writes the fare for the live region, the ticket, the share text, the email fallback and the board's row names.

## 5. Site: hours

Where the page says the hours, it prints `CONTACT.businessHours`: in the band and under "Reach us". After the data edit in section 10 that reads **Sunday to Friday, 7am to 7pm. Closed Saturday.** The fallback in `lib/contact.ts` and the placeholder in `lib/contact.json` get the same text.

In the booking form:

| Field | Change |
|---|---|
| Pickup date | Hint under it: **Sunday to Friday.** |
| Pickup time | `min="07:00" max="19:00"`. Hint under it: **Between 7am and 7pm.** |
| Return pickup time | Shown only for a return. `min="07:00" max="19:00"`. Hint: **Same day, by 7pm.** |

Hints are linked with `aria-describedby`. The form is `noValidate`, so the checks in 6.4 do the work; `min` and `max` only help the browser's time picker.

## 6. Site: the booking form

Everything the live form does today is kept: address search with pins, the honeypot, Turnstile, server errors, the email fallback, the no-token fallback, the return-time order check, and the same field names. What changes is the layout, the shorter messages, the four confirmations, the fold for optional fields, and the ticket.

### 6.1 Fields

| Field | Name sent | Needed? | Where |
|---|---|---|---|
| Pickup, Drop-off | `pickupLocation`, `dropoffLocation` and their `Lat` and `Lng` | Yes, new: see below | Trip card |
| Trip: One way or Return | `isReturn` | One way by default | Trip card |
| Full name | `name` | Yes | Form |
| Phone | `phone` | Yes | Form |
| Pickup date | `pickupDate` | No | Form |
| Pickup time | `pickupTime` | No | Form |
| Return pickup time | `returnTime` | No. Shown and sent only for a return. | Form |
| The four confirmations | `canTransfer`, `aidFolds`, `caregiverRides`, `payFirst` | All four | Form |
| People riding, with the caregiver | `passengers` | No. `min={2}`, `max={20}`, placeholder `2`. | Fold |
| Service type | `serviceType` | No | Fold |
| Mobility needs | `mobility` | No | Fold |
| Email | `email` | No | Fold |
| Anything else? | `notes` | No | Fold |

- **Pickup and Drop-off are the real `LocationAutocomplete`,** with today's suggestions, pins and behaviour. The trip card always holds them, with or without a map token.
- **They are now needed** before sending, as the mock-up shows: today a request can arrive with no places at all. Any typed text passes; a pin is not needed. This is a check in the browser only. The server still accepts a blank, so nothing in section 8 changes.
- The labels carry no asterisk and no "(optional)", as in the mock-up. The fold's summary says "(optional)" once for everything inside it.
- **Mobility needs** values, as sent today: Wheelchair user, Walker, Cane, Oxygen tank, Extra boarding time. "Caregiver riding along" leaves the list: it is now always true, and a confirmation says it.
- **Service type** options are the labels in `lib/services.json`, synced from the admin (section 10). The first option is "Choose a service".
- Placeholders are examples only, as in the mock-up: "Home or care home", "Hospital, church, shop".

### 6.2 The confirmations

A `<fieldset>` under the date and time, as in the mock-up. Legend: **Please confirm** with the note **(all four are needed)**. Four native checkboxes drawn as the mock-up's ruled rows, each at least 48px high. Nothing is pre-ticked. The next ride starts with them clear.

| Name | Label |
|---|---|
| `canTransfer` | **The rider can get into a car seat with the caregiver's help.** |
| `aidFolds` | **Any wheelchair, walker or scooter folds and fits in a car trunk.** Hint in the same row: **Bringing none? Tick this too.** |
| `caregiverRides` | **A caregiver rides along for the whole trip.** |
| `payFirst` | **I'll pay the fare first by CIBC transfer. No cash.** |

The drawn boxes are styled native inputs, so Space ticks them and a screen reader hears a checkbox.

### 6.3 What is sent

The POST body keeps every key it has today, spelled as today: `company`, `name`, `phone`, `email`, `pickupDate`, `pickupTime`, `isReturn`, `returnTime`, `pickupLocation`, `pickupLocationLat`, `pickupLocationLng`, `dropoffLocation`, `dropoffLocationLat`, `dropoffLocationLng`, `serviceType`, `passengers`, `mobility`, `notes`, `turnstileToken`. It gains four booleans: `canTransfer`, `aidFolds`, `caregiverRides`, `payFirst`. No fare is sent.

- A field inside the closed fold is still in the page and is still sent.
- **The honeypot** stays: the hidden `company` field. When it is filled, nothing is sent and the visitor sees the ticket, as today they see the thank-you.
- **Turnstile** stays, drawn only when there is a site key, between the fold and the button. Its token is cleared after a send. After a refused or failed send the token is cleared and the widget is drawn afresh, because a token works once. An error found in the browser leaves it alone.
- **The email fallback** stays for a build with no booking endpoint: the same lines as today, plus `Confirmed: can transfer, aid folds, caregiver rides, pays first by CIBC`. The same checks run before either path.
- **JavaScript off:** the form is `method="post"`, so a stray Enter never puts personal details in the address bar. A `<noscript>` line gives the phone and WhatsApp links, and hides the button.

### 6.4 Errors

On "Request my ride" every check runs at once. Nothing is sent while any fails. Each message sits **under its own field** in the error colour, with an "Error:" prefix for screen readers. The field gets `aria-invalid="true"`, and the message's id joins its `aria-describedby` beside the hint. A message clears when its field changes. The return time's message is checked again when the pickup time changes, and goes when the visitor leaves Return. Text fields have the server's length limits as `maxlength`, so nothing the form makes gets the server's "Invalid input".

| Check | Message under the field |
|---|---|
| Pickup is blank | **Enter where we collect you.** |
| Drop-off is blank | **Enter where you are going.** |
| Full name is blank | **Enter your full name.** |
| Phone is under 4 characters | **Enter a number we can call.** |
| Pickup date is a Saturday | **We're closed on Saturdays. Choose another day.** |
| Pickup time outside 07:00 to 19:00 | **Choose a time from 7am to 7pm.** |
| Return time outside 07:00 to 19:00 | **Choose a time from 7am to 7pm.** |
| Return time not after the pickup time | **Choose a time after your pickup time.** Today this shows in the box at the bottom, as "Your return pickup time needs to be after your pickup time." |
| People is 1 | **A caregiver rides too. Enter 2 or more.** |
| People is anything else but a whole number from 2 to 20 | **Enter a number from 2 to 20.** |
| Email is not a whole address | **Enter an email like name@example.com, or leave it blank.** The pattern is the server's own. |
| A confirmation is not ticked | **Tick this to book.** under each unticked box |

- When any confirmation is unticked, one line shows under the group: **If one of these isn't possible, we're sorry, we can't take this trip. Not sure? Message us on WhatsApp.** "Message us on WhatsApp" is the WhatsApp link. An unticked box is how a customer says "no"; this line is the kind answer and the way on.
- **The summary** sits above the button with `role="alert"`: **One thing to fix. It is marked above.** or **3 things to fix. They are marked above.**
- **Focus** moves to the first field with an error, which scrolls it into view. It moves after the messages are on the page, so the field already points at its own. If any field in the closed fold has an error, the fold opens, even when it is not the first.
- **Then Turnstile.** When there is a site key and no token, the summary reads **Complete the check above, then press Request my ride again.** This runs after the field checks, as today, so a token is never spent on a form with errors.
- **A server refusal** (section 8), or a failed send, shows its text in the same summary box. Today's fallback lines are kept: "Your request didn't go through. Please try again or call us." and "Something went wrong. Please call us."
- The button reads **Sending…** and is disabled only while a send is in flight, as today.

### 6.5 The fold: "Add more details (optional)"

A native `<details>`, closed by default, holding People riding, Service type, Mobility needs, Email and Anything else. Its `<summary>` is at least 48px high and has the focus outline. Enter or Space opens it. It stays as the visitor left it after a failed send.

### 6.6 The ticket: after a send

The mock-up's short "Ride requested" message is replaced by a ticket. It takes the form's place. The trip card beside it keeps the places, trip, fare and map as sent, and is `inert`. Built in the page's own parts: the 2px edge and 6px corners of the trip card, a navy head, a dashed rule under the head, the gold fare slab, and ruled rows.

1. **Head:** "Access Barbados" and the heading (h3) **Ride requested**.
2. **Fare slab,** as in the trip card: **Estimated fare**, the figure, **One way** or **There and back**. With no quote it reads **We'll confirm this fare when we call.**
3. **Rows,** a `<dl>`: **From**, **To**, **Date**, **Time**, **Trip**.
   - Date reads like "Tue, 17 Nov", worked out from the `YYYY-MM-DD` text in UTC so no time zone shifts it. Blank reads **To be agreed**.
   - Time reads like "9:00 am". Blank reads **To be agreed**.
   - Trip is **One way**, or **Return**, or **Return, back at 3:30 pm** when a return time was given.
4. **No cash,** set as a short label beside the pay line: **We confirm your fare, then you pay first by CIBC transfer.**
5. **We'll call or WhatsApp to confirm. Need the ride today? Call us.** "Call us" is the phone link.
6. Two buttons: **Send to family on WhatsApp** (gold) and **Book another ride** (plain).

- The ticket's values are copied when the form is sent: places, date, times, trip and fare. Today's `Sent` state grows to hold them.
- Focus moves to the "Ride requested" heading. That reads it out, so the ticket has no live region of its own.
- **Book another ride** clears the trip card, brings the empty form back and puts focus in Pickup.
- **Send to family on WhatsApp** is a link to `https://wa.me/?text=` followed by the encoded text below, opened in a new tab with `rel="noopener"`. It names no recipient: WhatsApp asks the customer who to send it to. Nothing is sent until they choose.

```
Access Barbados ride requested
From: Four Roads, St. John
To: Queen Elizabeth Hospital
Tue, 17 Nov, 9:00 am
Return, back at 3:30 pm
Estimated fare: $238 BBD return
Pay first by CIBC transfer, no cash.
Access Barbados +1 (246) 241-4607
```

- The text says **Pay first**, never "Paid": nothing has been paid when the ticket shows.
- It carries **no customer name and no customer phone**. The last line is the business number, `phoneDisplay`.
- The return line shows only for a return with a time. The fare line is left out when there is no quote. A blank date or time is left out of its line.
- The text is built by one pure function, `shareText`, in `lib/booking-rules.ts`, so a test can hold these rules.

### 6.7 With no map token, or no endpoint

- **No map token:** the trip card is the same card. The two address fields take plain text, the slab reads "We'll confirm this fare when we call." once both are typed, the outline shows and is not a button, and no fare is worked out. This replaces today's second copy of the address fields inside the form.
- **No booking endpoint:** the email fallback in 6.3.
- **No Turnstile key:** no widget and no check, as today.

### 6.8 Site files

| File | Change |
|---|---|
| `lib/booking-rules.ts` (new), `lib/booking-rules.test.ts` (new) | `hoursErrors(date, time, returnTime)`, which returns a message for each of `pickupDate`, `pickupTime` and `returnTime` that fails (the Saturday rule, the hours, and the return-after-pickup order), `CONFIRMS`, `bookingBody` (what is posted), `bookingErrors` (every check in 6.4) and `shareText`. Pure, no React. |
| `lib/fare-board.json` (new) | Section 4.2. |
| `lib/fare.ts`, `lib/fare.json`, `lib/fare.test.ts`, `scripts/sync-from-admin.mjs` and its test | Sections 4.1 and 4.2. |
| `lib/contact.ts`, `lib/contact.json` | Hours text; `addressLine` leaves the type and the fallback. |
| `app/layout.tsx`, `app/globals.css`, `app/page.tsx` | Sections 3.1 to 3.3. |
| `components/` | The table in 3.1. |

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
| 1 | Settings, Services | **Hide** "WAV - Wheelchair Accessible Transport Sourcing / On Request" and "Medication pickup & drop-off". Hide, not delete: past bookings keep their service. "Bill payments" stays hidden. |
| 2 | Settings, Services | Read every label and description, hidden ones too. Remove "accessible vehicles", "WAV", "ramp" and "wheelchair accessible" wherever they appear. Known: the "Senior care home visit / pickup" description ends "…with patient drivers and accessible vehicles."; change the ending to "…with patient drivers." The site no longer prints descriptions, but the admin does. |
| 3 | Settings, Services | **Add** a service with the label `Church & worship` and the description `Sunday service, a wedding, a funeral. There in good time, and home again.` Then set the order, so the site's list reads: Medical appointment, Senior care home visit / pickup, Physiotherapy, Shopping, Church & worship, Family outing / day trip, Airport transfer, Cruise terminal pickup, Other. |
| 4 | Settings, Contact | Business hours: `Sunday to Friday, 7am to 7pm. Closed Saturday.` |
| 5 | Settings, Fare | After the admin is deployed: confirm it shows base 40 and rate 4.50. |

Hiding a service takes it out of the site's list and out of the admin's manual-booking list. The public endpoint still matches a hidden service by name, so nothing breaks for a page left open.

Medication pickup is not a ride, so it is not in the form's list: nobody could honestly tick the four confirmations for it. The page says "Need a prescription collected? Arrange it on WhatsApp, for a small fee." Staff who take one by phone file it under "Other".

The form's list is whatever the admin's visible services are at the last republish. No service name is written in the site's code.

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
- **"the fare board":** `fare-board.json` has eleven rows with eleven different parishes. Every row has a landmark, a km above 0 and a point that `inBarbados` accepts, and so does the hospital. `fareBbd` gives each row a fare, and the rows are in rising order of km.
- **"boardKm":** a row's own point with the hospital's point gives that row's km. The same pickup moved by 0.0001 of a degree gives null. The hospital as pickup and the landmark as drop-off gives null. A blank point gives null.
- The `toMiles` tests are deleted with the function.

### Site, `lib/booking-rules.test.ts` (new)

- **"Saturday is closed":** 2026-12-26 (a Saturday) gives the Saturday message for `pickupDate`. 2026-12-25 (Friday) and 2026-12-27 (Sunday) give none.
- **"hours":** 06:59 and 19:01 give the hours message for `pickupTime`; 07:00 and 19:00 give none. The same for the return time, under `returnTime`.
- **"return after pickup":** pickup 10:00 with return 10:00 or 09:00 gives the order message for `returnTime`; 10:01 gives none. A return time outside the hours gives the hours message, not the order message.
- **"blanks pass":** no date, no time and no return time give nothing.
- **"every failing field is reported":** a Saturday with a 06:00 time gives both messages. (The server's copy gives the Saturday one first: section 8.)
- **"shareText":** a full return booking equals the block in 6.6, line for line. A one-way booking has no return line. With no fare there is no fare line. Whatever the input, the text contains "Pay first" and never "Paid".
- **"shareText carries no customer details":** `shareText` takes no name and no phone argument, and its text for a booking made as "Jane Doe, +12465550123" contains neither.

### Site, `scripts/sync-from-admin.test.mjs`

- The existing cases, moved to the new shape: `fare.baseBbd` 40 and `fare.perKmBbd` 4.5 write `{ "baseBbd": 40, "perKmBbd": 4.5 }`. A null, a missing key, a base of -1 or a rate of 0 fails in strict mode.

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
6. **The board.** Press each of the eleven rows in turn. Pickup and Drop-off fill, the map shows both pins and the route, focus is on "Where are you going?", and the slab shows exactly the row's one-way figure; choose Return and it shows the row's return figure. Then, for each row, type the same two places by hand and choose them from the suggestions: the live fare is within $2 of the row. Drag a pin after pressing a row: the fare changes to a live one.
7. **JavaScript off.** All eleven rows and their fares are readable on a phone-width screen, with no "Show all" button. The phone number, the hours, the "Yes, if" list and "How do I pay?" are readable.
8. Send with nothing filled in: a message under Pickup, Drop-off, Full name, Phone and each of the four boxes, the group line, the summary "8 things to fix. They are marked above.", focus in Pickup, nothing sent (network panel). Fix them one at a time: each message clears.
9. Pick a Saturday: the message shows under the date. Pick 6:30am, then 7:30pm: the message shows under the time. For a return, pick a return time before the pickup time, then 7:30pm: each message shows under the return time.
10. Open the fold, enter 1 person, close the fold and send: the fold opens, the message shows under the field and focus is in it.
11. Post straight to the endpoint: all four false; a Saturday; 06:00; a 20:00 return; 1 person. Each answers 400 with its message, and no booking is saved. Post a valid body with a made-up price: the stored price is the server's.
12. In the admin, make a manual booking for a Saturday at 9pm with one passenger. It saves.
13. **The send is the same as today's.** Send a full return booking with every field in the fold filled. The request body has today's keys and the four booleans (6.3). The admin shows the service, the people, the mobility needs, the email and the notes. Fill the honeypot by hand: the ticket shows and no request is made.
14. **Fallbacks.** Build with no map token: one pair of address fields, no map button, the booking still sends. Build with no endpoint: the email opens with the lines in 6.3. With a Turnstile key: sending before the check finishes shows the Turnstile line, and a token is not spent on a form with errors.
15. **The ticket.** After a send it shows the places, date, time, trip and fare that were sent. "Send to family on WhatsApp" opens WhatsApp with the text in 6.6: it says "Pay first", and it holds no name and no customer phone. Check the link's address as well as the WhatsApp screen. "Book another ride" brings back an empty form.
16. The service list on the site matches section 10: Church & worship is there; WAV, Medication pickup and Bill payments are not. Search the built HTML: no "accessible vehicle", "WAV", "ramp-ready", "wheelchair-ready" or "lift" claim. The only "ramp" is in "a ramp van", and the only "lift" is in "do not lift riders".
17. The built HTML, the built scripts and the repo hold no bank account details.
18. **Nothing loads early.** Load the site and touch nothing: no request to `locationiq.com`, no Leaflet file, and no request to `fonts.googleapis.com` or `fonts.gstatic.com`. The fonts come from accessbim.com. Press "Pick on the map": the map loads, with its LocationIQ and OpenStreetMap credit. The footer credits geoBoundaries.
19. The "Coming soon" bar reads as it does today.
20. Screen reader: the confirmations are announced as a group named "Please confirm"; each error is read with its field; the summary is read once; a fare is read once; a board row is read as one sentence; the ticket's heading is read after a send.
21. Keyboard only: reach every field, tick with Space, change the trip with the arrow keys, open both folds with Enter, press a board row with Enter, and see the focus outline at every stop.
22. At 375px wide the Full name field starts no lower than 1,400px (today 1,656px), and the page is under half today's height (9,400px). Nothing scrolls sideways at 320px, 375px or 1440px, with Return chosen and the board open. The whole page read through the address fields at 320px: no text is cut off.
23. Contrast, measured with a tool in light and in dark: body text, hints, error text, the text on gold, the text on navy, and every focus outline pass WCAG AA.
24. Firefox and Safari as well as Chrome: the drawn tick boxes, the trip control and the phone bar look and work the same.
25. Typecheck, tests and a production build pass in both repos.

### Screens for the design check

Phone (375px) and desktop (1440px), light and dark, each beside the mock-up:

1. The top of the page: the bar, the band and the start of the booking section.
2. The trip card: empty; with one place; with a fare, one way and return; with the real map loaded; with "We'll confirm this fare when we call."
3. The form: untouched; with the fold open; with every error; with a Saturday and an out-of-hours time.
4. The ticket: with a fare, and without one.
5. The fare board: on a phone closed and open; on a desktop in two columns.
6. "When can't you take me?", "How do I pay?" with its fold open, "Reach us", the footer and the phone bar.
7. Admin: Fare settings (clean, and with an error under each field), the Settings summary, and a booking page showing km.

## 13. Out of scope

- Everything in the master file that is not for customers, and its advertising and WhatsApp reply texts.
- Bank details on the site, in the repo, or in any email this system sends.
- Changing the name, the logo, or the wording of the "Coming soon" bar. Taking the bar down is a later, separate step.
- Photographs. The business has none of its own cars or people yet, and stock or made-up pictures would not be honest. The design does not need one.
- Testimonials, ratings, counts, staff names, years in business. None exist to quote.
- A second page, a menu, or a section for each service.
- A light and dark switch. The page follows the device.
- The question "what fare did the calculator show?": the site already knows.
- A promise to reply within 15 minutes.
- Showing the base, the rate or the distance to customers, on the board as much as in the calculator.
- Fares between any two parishes. The board prices trips to the QEH; the calculator prices the rest.
- Pins and a route drawn on the island outline. The real map shows them.
- Storing the confirmations, or showing them on admin screens.
- Charging for waiting time in the fare. Staff agree it and add it by hand.
- Refunds and cancellations in the admin. The site states the terms; staff apply them.
- Restricting admin manual bookings to the hours.
- Refusing past dates, or changing the 20-person limit on the people field.
- Reading the hours from Contact settings. They are constants in code.
- Sending the ticket by email or SMS, or saving it. It is a screen and a WhatsApp link.
- Any change to the admin beyond sections 7 to 10.

## 14. Open questions for Kemar

None of these stops the build. Each has a working answer in this spec.

1. **Is 7pm the last pickup, or the time the last ride must end?** This spec allows a pickup or a return pickup at 7:00pm exactly.
2. **Waiting.** Is $20 charged for each started hour, or by the part hour? The site only says "$20 BBD an hour".
3. **No WhatsApp.** The site says the bank details come on WhatsApp. What should staff do for a customer who gave a landline?
4. **Prescriptions.** The page says "for a small fee". Is there a set fee, and does the customer pay for the medicine by transfer too?
5. **The eleven landmarks** (4.2). Are these the places you would price each parish from? St. Thomas has no obvious centre; this spec uses Welchman Hall.
6. **Pickup and drop-off are now needed** before a request is sent (6.1). Today a request can arrive with a name and a phone number only. Say if you would rather keep that.
7. **Section 16** lists what a visitor loses. Object to any line and it comes back.

## 15. Summary for Kemar

The site is rebuilt to the design you chose, B. It says plainly what the service is: a car, a caregiver who helps the rider into the seat, and a driver who folds and loads the wheelchair. It has well under half of today's words. The top shows the phone number and three ticks for "Can you take me?". The booking form comes straight after, with the fare in a gold panel as soon as both places are in, and the real map. Name, phone, date, time and four confirmations are on show; the rest sits behind "Add more details". After a send, the customer gets a ticket they can pass to family on WhatsApp. It says "pay first", never "paid", and holds no name or number of theirs.

Below the form, a board gives the fare to the QEH from each of the eleven parishes, worked out by the calculator's own formula; pressing a parish starts that booking. Then three short answers: when we can't take you, how to pay, how to reach us. The message form, the service cards, the About section and the menu go (section 16). The bank details are never on the site.

The fare becomes $40 plus $4.50 per km, with both figures editable in the admin's Fare settings. Old bookings keep their price. The server refuses a booking without the four confirmations, on a Saturday, or outside 7am to 7pm. Staff can still enter anything by hand. The staff email says the four points were confirmed and shows distance in km. No new database columns. Release is admin first, site straight after, at a quiet hour, with a one-click way back.

## 16. What a visitor loses compared with today

So Kemar can object. Each line is something on today's site that the new page does not have.

| Gone | What a visitor does instead |
|---|---|
| The "Send a message" form | Calls, uses WhatsApp, or emails `bookings@accessbim.com`. A question with no ride attached can no longer be left on the site itself. |
| The nine service cards and their descriptions | One line: "We go anywhere on the island: the doctor, physio, shopping, church, the airport." The Service type list in the form still names each service. |
| Cruise terminal pickup, care home visits and family outings, as named things on the page | They are in the Service type list only, inside the fold. |
| Medication pickup as a bookable service | One line under "Reach us", arranged on WhatsApp. |
| The About section: its two paragraphs, "Standing weekly rides" and "We wait at appointments" | "Bajan-owned, Barbadian-run" stays in the footer. Waiting is in the pay fold. Weekly rides are not mentioned; a customer can ask, or write it under "Anything else?". |
| The trust strip ("On time, every ride" and five more) | Nothing. Two of them are in the lead and the "Yes, if" list. |
| The header menu and the footer links | Nothing to reach: the page is short enough to scroll. |
| A header that stays on screen while scrolling | On a phone, the Call, WhatsApp and Book bar stays at the bottom. On a computer nothing stays; the number is at the top and again near the foot. |
| The "Book a ride" button in the hero | The form starts right under the hero. The phone bar has Book. |
| The tagline "Reliable. Accessible. Caring." as text | It remains only if it is in the logo. |
| The big map, shown before any place is chosen (on a computer) | A small island outline with "Pick on the map". The same map opens when it is pressed or a place is chosen. |
| "Clear map pins" | Type over a place, or drag its pin. |
| Sending a request with no places | Both places are needed (open question 6). |
| Email, service type, people, mobility needs and notes on show | One press on "Add more details". |
| A phone number link beside the send button ("Prefer to talk? Call") | The number is in the hero, in the phone bar, and under "Reach us". |
| The address line "Bridgetown, Barbados" | "Access Barbados, Bridgetown." in the footer. |
| The longer, gentler error messages, and a reason under each unticked confirmation | One short line each, and one kind line for the group. |
| "All rights reserved" | The © line only. |

Nothing a customer needs in order to book is lost: every field today's form sends is still sent.
