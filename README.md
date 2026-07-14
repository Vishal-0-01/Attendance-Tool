# Attendance Tracker

A fast, single-user, dark-mode attendance tracker for a semester's worth of classes.
Built with Next.js (App Router), React, TypeScript, and Tailwind CSS. No backend,
no database, no accounts — everything is stored locally in your browser.

## Features

- Setup wizard: semester -> subjects -> weekly timetable
- Dashboard with overall + per-subject attendance, an attendance advisor
  (classes you can still miss, classes you must attend, "what if" projections),
  today's classes with one-click status cycling, and a pending-days catch-up list
- Timetable: full CRUD on your recurring weekly schedule
- Lecture exceptions: cancel a single occurrence, move it to another day/time,
  or add a one-off extra lecture — without ever touching the recurring timetable
- Calendar: month view, color-coded by attendance status, click any day to edit
- History: every lecture ever recorded, individually, filterable and editable
- Settings: edit semester/subjects, archive a semester, start a fresh one

## Tech stack

- Next.js 14 (App Router) + React 18 + TypeScript
- Tailwind CSS
- Browser `localStorage` for persistence (no server, no database)

## Project structure

```
attendance-tracker/
  app/                  Routes (dashboard, setup, timetable, calendar, history, settings)
  components/           Reusable UI, grouped by feature area
  lib/                  Data store (React Context), calculations, date helpers, storage
  types/                Shared TypeScript types
  public/               Static assets
```

## How data works

Nothing is ever stored as a percentage. Every lecture occurrence is stored as a
single raw record (subject, date, time, status). Attendance percentages, the
"can still miss" / "must attend" advisor numbers, and calendar colors are all
computed live from that raw data, every time, so editing any past lecture
instantly updates everything else.

The weekly timetable is a separate, purely recurring schedule. Cancelling,
moving, or adding an extra lecture creates a one-time "exception" tied to a
specific date — the timetable itself is never modified by these actions.

Data lives in your browser's `localStorage` under a single key. It's private
to your browser/device; clearing site data will remove it. There is no login
and no multi-device sync, by design — this is a personal, single-user tool.

## Getting started locally

Requires Node.js 18.18+ (Node 20 LTS recommended).

```bash
npm install
npm run dev
```

Open http://localhost:3000 — you'll land on the setup wizard the first time.

## Building for production

```bash
npm run build
npm start
```

## Deploying to Vercel

1. Push this project to a new GitHub repository.
2. Go to https://vercel.com/new and import that repository.
3. Vercel will auto-detect Next.js — no configuration needed. No environment
   variables are required.
4. Click Deploy. That's it.

Since all data is stored in `localStorage`, there's nothing to configure on
the server side — every visitor to your deployed URL gets their own local copy
of whatever they enter (this app is intended for your personal use only, from
your own browser).

## Notes

- Everything works offline once loaded (no external API calls at runtime).
- To start over completely, clear your browser's site data for this domain,
  or use Settings -> Danger zone -> Start new semester.
