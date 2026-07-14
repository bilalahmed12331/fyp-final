# LifeLink — Blood Donation & Blood Request Management System

A front-end (HTML/CSS/JS) blood donation and request platform, backed by a
real [Supabase](https://supabase.com) Postgres database (`users` and
`requests` tables) instead of `localStorage`.

## One-time setup: create the database tables
Before running the site, create the tables in your Supabase project:

1. Open your project at https://supabase.com/dashboard → **SQL Editor** → **New query**.
2. Paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   This creates the `users` and `requests` tables, enables Row Level Security
   with permissive demo policies, and inserts the demo accounts below.

The project's URL and public (`anon`/publishable) key are already set in
`js/supabase.js`. If you ever rotate the key or move to a different Supabase
project, update the two constants at the top of that file.

> **Security note:** this app does its own email/password check against the
> `users` table (no Supabase Auth), using the public anon key from the
> browser. The SQL policies are intentionally open so the app keeps working,
> which means anyone with the anon key can read/write the tables — including
> the plaintext `password` column. That's acceptable for a demo/student
> project, but before storing real people's data you should move auth behind
> a server (e.g. a Supabase Edge Function) or switch to Supabase Auth and
> lock the RLS policies down to `auth.uid()`.

## Running it
No build step needed. Open `index.html` in a browser, or serve the folder
with any static server, e.g.:

```
npx serve .
```

## Demo accounts
| Role    | Email                  | Password   |
|---------|------------------------|------------|
| Donor   | ali.donor@demo.com     | Demo@1234  |
| Donor   | sana.donor@demo.com    | Demo@1234  |
| Patient | hira.patient@demo.com  | Demo@1234  |
| Donor | bilal.donor@demo.com  | Demo@1234  |

## Structure
```
Blood-Donation-System/
├── index.html              Landing page
├── login.html               Login
├── signup.html               Registration (donor/patient)
├── donor-dashboard.html     Home · Donate · Blood Request · AI Assistant · Contact
├── patient-dashboard.html   Home · Find a Donor · Blood Request · Accepted Requests · AI Assistant · Contact
├── admin-login.html         Admin login
├── admin-dashboard.html     Admin overview of requests, donors, patients, messages
├── css/
│   ├── style.css            Design tokens + landing page
│   ├── auth.css             Login / signup
│   └── dashboard.css        Both dashboards
├── supabase/
│   └── schema.sql            Tables, RLS policies, demo seed data — run once
└── js/
    ├── supabase.js            Supabase client init (URL + anon key)
    ├── storage.js             Supabase data layer (DB object), toasts, confirm modal
    ├── validation.js          Form validation helpers
    ├── auth.js                Signup / login / session / logout
    ├── donor.js                Donor dashboard logic + chatbot
    ├── patient.js              Patient dashboard logic + chatbot
    ├── admin.js                Admin dashboard logic
    └── main.js                Landing page interactivity
```

## The data layer
All data access goes through the `DB` object in `js/storage.js`
(`getUsers`, `addUser`, `updateUser`, `findUserByEmail`, `getRequests`,
`addRequest`, `getSession`, `setSession`). Every one of those (except the
session helpers) is `async` and reads/writes the Supabase `users` and
`requests` tables via the `supabase` client created in `js/supabase.js` —
so every call site does `await DB.someMethod(...)`. The login/logout
"session" itself (just `{ email, role }`) stays in `localStorage`, since
it's not sensitive and doesn't need a round trip to the database.

## Design notes
Visual identity: **LifeLink** — a heartbeat/ECG line motif used in the logo,
hero visual, section dividers and loading states, on a white / crimson /
warm-gray palette (Fraunces for display type, Inter for body, IBM Plex Mono
for data and stats).
