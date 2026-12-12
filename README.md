# Yey or Ney

**Should you go?** Yey or Ney tells you whether a concert, festival or match in Romania is worth it for *you*,
based on the music you actually listen to, and then helps you get there with your friends.

**Live demo:** https://yey-or-ney--yeyney.europe-west4.hosted.app/ · Română: [README.ro.md](README.ro.md)

Built from scratch during HACKSTAGE 2026 (12–13 December 2026, Bucharest). Every commit in this repository
is from the event.

| | |
| --- | --- |
| ![Event page with the match score](docs/event.jpg) | ![Live crowd map](docs/live-map.jpg) |
| **A score for every event**, with the reasons behind it and a personal timetable without clashes | **Live map**: the venue split into 1 m² squares coloured by people per m², plus where your friends are |
| ![Groups](docs/groups.jpg) | ![Organiser dashboard](docs/organizer.jpg) |
| **Groups**: one score for the whole gang, public or private, with its own posts | **Organisers**: sales, AI event builder, timetable optimiser and post-event report |

## What it does

**For fans**

- A 0–100 match score for every event: **Yey** from 70, **Maybe** from 40, **Ney** below, always with the reason
  ("you listen to this artist often", "similar to an artist you like").
- Taste comes from a short quiz, from Spotify or YouTube (read once, nothing stored), or from a Google Takeout
  history that is counted in the browser and never uploaded.
- A personal festival timetable that picks your best artists without overlaps, and a calendar export.
- Groups: a shared score (60% average + 40% the least happy member, so nobody is dragged along), a group
  chemistry orb, invite codes and group posts.
- Tickets with real stock control, 10-minute reservations, a waiting room and promo codes; Stripe in test mode.
- A feed with posts and star reviews, open only to people who hold a ticket, and points that turn into discounts.
- A live map of the venue: crowd density per square metre, busiest zones, people on their way, friends arriving.

**For organisers**

- A dashboard with sales, reservations and net revenue per event.
- An AI event builder (Gemini): you talk to an assistant and it builds the plan, with a line-up from our artist
  catalogue, a timetable without clashes and ticket prices.
- A timetable optimiser that reduces clashes between artists the same fans want to see.
- A post-event report with an AI summary of what attendees wrote.

## How the score works

Each artist in a line-up gets the strongest of these signals: you already listen to them (70–100), they are
similar to an artist you like (45–80), they play your genres (0–60), or you ticked their genre in the quiz (45).
The event score is a weighted average in which the n-th best artist weighs 0.6ⁿ, so your favourites matter more
than the average of the whole line-up. Practical answers then adjust it by a few points, each with an
explanation: the kind of night you like, how far you are willing to travel, your ticket budget.

The code is in [`src/domain/matching.ts`](src/domain/matching.ts) and [`src/domain/group.ts`](src/domain/group.ts),
covered by tests in [`tests/`](tests).

## Tech stack

- **Angular 22** (zoneless, signals, server-side rendering) and **Express 5**, in TypeScript
- **Firebase**: Firestore (EU region) through `firebase-admin`, Firebase App Hosting for deployment
- **Stripe** Checkout in test mode · **Google Gemini** API for the organiser tools
- **Leaflet** with OpenStreetMap tiles · **Lucide** icons · Bricolage Grotesque and Unbounded fonts (Fontsource)
- `qrcode` for tickets · **Vitest** (281 tests) · **ESLint**

The browser never talks to the database: everything goes through `/api`, and an ESLint rule keeps server and
data code out of the Angular app. Sign-in happens on the server and the browser only holds an `httpOnly` cookie.
Secrets live only in `.env.local`, which is not in Git.

## Run it locally

You need Node.js 22.22.3, 24.15, 26 or newer.

```sh
npm install
npm start        # http://localhost:4200
npm test
npm run lint
npm run build && npm run serve:ssr   # production build, http://127.0.0.1:4000
```

Without any keys the app runs on demo data. Add `LOCAL_ACCOUNTS=1` to `.env.local` for a test account kept in
memory; the other keys are described in [`.env.example`](.env.example). Details in Romanian are in
[README.ro.md](README.ro.md).

## Project layout

| Folder | What is in it |
| --- | --- |
| `src/domain` | Pure logic: matching, groups, timetable, ticket sales, live crowd |
| `src/data` | The artist catalogue, events and demo fans |
| `src/server`, `src/server.ts` | The Express API, the only code that reads data |
| `src/app` | The Angular app, which only talks to `/api` |
| `src/styles/tokens.css` | Design tokens: the single source of colours and spacing |
| `tests` | Vitest suites for matching, sales, groups, feed, live map and the API |

## Data, third-party content and AI

**Data.** Real festivals contain only what was public on the date in `checkedAt`; line-ups are partial. Events
marked "demo", their clubs, the fans, the influencers and all sales figures are invented. The live map is a
simulation. Only tickets for invented events can be bought, and only with test payments. The project is not
affiliated with any festival, artist or club.

**Third-party content.**

- Artist photos come from Wikimedia Commons under free licences; authors and licences are listed in
  [`src/data/artist-photos.ts`](src/data/artist-photos.ts) and on the in-app credits page.
- Portraits of demo fans and atmosphere photos come from Unsplash; the people in them have no connection to the
  invented profiles.
- Some event images are the organisers' own posters, and the football crests belong to the clubs. They are shown
  for demonstration only and would need the owners' permission before any launch.
- Maps use data © OpenStreetMap contributors.
- Open-source libraries are listed in [`package.json`](package.json) and used under their own licences.

**AI.** The code in this repository was written with an AI coding assistant (Claude Code), directed and reviewed
by the team: we decided what to build, how it should look and behave, and tested it. Inside the app, Google
Gemini generates the organiser's draft event plans and the report summaries, in tools that are named as AI tools
in the interface.
The match score itself is a plain, explainable algorithm, not a model.

## Licence

[MIT](LICENSE)
