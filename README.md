# Access Barbados

Wheelchair transfer rides across Barbados: ordinary cars, for people who can move to a car seat with a caregiver's help. Marketing and booking site for the service.

**Live:** https://accessbim.com

## Tech

- Next.js 16 (static export), React 19
- TypeScript 7, Node 26 LTS
- Tailwind CSS 4 (theme lives in `app/globals.css`)
- Deployed to GitHub Pages via GitHub Actions, custom domain `accessbim.com`

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Building the static export locally

```bash
npm run build
```

Output goes to `out/`. The build defaults to a root-path setup, which matches the live `accessbim.com` deployment. To rebuild for the legacy `kkhinds.github.io/access-barbados/` URL, run `BASE_PATH=/access-barbados npm run build` instead.

## Replacing the placeholders before launch

- `lib/contact.ts` — phone number, WhatsApp number, email address (search for `REPLACE_ME`)
- The booking form posts to `NEXT_PUBLIC_BOOKING_ENDPOINT`. Without it, the form opens the visitor's email client.

## Fares

`lib/fare.json` holds the base fare and the rate per km, and is overwritten from the admin at build. `lib/fare-board.json` holds the road distance from each parish's landmark to the QEH, measured once with the site's own `routeBetween`; the board's fares are worked out from it.
