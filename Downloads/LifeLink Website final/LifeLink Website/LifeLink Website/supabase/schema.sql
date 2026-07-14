-- ==========================================================================
-- LifeLink — Supabase schema
-- Run this once in your Supabase project's SQL Editor
-- (Project → SQL Editor → New query → paste → Run).
-- ==========================================================================

-- ---------------- users ----------------
create table if not exists public.users (
  id            uuid primary key default gen_random_uuid(),
  full_name     text not null,
  username      text not null unique,
  email         text not null unique,
  password      text not null,
  phone         text,
  address       text,
  blood_group   text,
  dob           date,
  gender        text,
  role          text not null check (role in ('donor','patient')),
  city          text,
  availability  text default 'available',
  last_donation date,
  medical       text default '',
  history       jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now()
);

-- ---------------- requests ----------------
create table if not exists public.requests (
  id             text primary key,
  requested_by   text not null references public.users(email) on delete cascade,
  patient_name   text not null,
  blood_group    text not null,
  hospital       text not null,
  address        text,
  city           text not null,
  units          integer not null default 1,
  required_date  date,
  urgency        text not null default 'Medium',
  contact        text not null,
  notes          text default '',
  status         text not null default 'Open',
  created_at     timestamptz not null default now()
);

-- ---------------- Row Level Security ----------------
-- NOTE (security): This app authenticates users with its own `users` table
-- and a public/anon Supabase key rather than Supabase Auth, so RLS cannot
-- check auth.uid(). The policies below are intentionally permissive (open
-- read/write) so the front end keeps working exactly like the localStorage
-- version. Anyone with the anon key can read/write these tables, including
-- the plaintext `password` column. That's fine for a demo/student project,
-- but before using this with real people's data, move login/signup behind
-- a server (e.g. a Supabase Edge Function) or switch to Supabase Auth and
-- tighten these policies to auth.uid()-based checks.

alter table public.users enable row level security;
alter table public.requests enable row level security;

drop policy if exists "public read users" on public.users;
drop policy if exists "public insert users" on public.users;
drop policy if exists "public update users" on public.users;
create policy "public read users"   on public.users for select using (true);
create policy "public insert users" on public.users for insert with check (true);
create policy "public update users" on public.users for update using (true) with check (true);

drop policy if exists "public read requests" on public.requests;
drop policy if exists "public insert requests" on public.requests;
drop policy if exists "public update requests" on public.requests;
create policy "public read requests"   on public.requests for select using (true);
create policy "public insert requests" on public.requests for insert with check (true);
create policy "public update requests" on public.requests for update using (true) with check (true);

-- ---------------- Demo seed data (same accounts as the README) ----------------
insert into public.users
  (full_name, username, email, password, phone, address, blood_group, dob, gender, role, city, availability, last_donation, medical, history)
values
  ('Ali Raza','aliraza','ali.donor@demo.com','Demo@1234','0300-1234567','Model Town, Lahore','O+','1996-04-12','Male','donor','Lahore','available','2026-04-02','', '[{"date":"2026-04-02","location":"City General Hospital"}]'::jsonb),
  ('Sana Khan','sanakhan','sana.donor@demo.com','Demo@1234','0301-9876543','DHA, Lahore','A-','1994-09-20','Female','donor','Lahore','available','2026-02-11','', '[]'::jsonb),
  ('Bilal Ahmed','bilalahmed','bilal.donor@demo.com','Demo@1234','0302-4561237','Gulberg, Lahore','B+','1990-01-05','Male','donor','Karachi','unavailable','2026-06-01','Mild anemia', '[]'::jsonb),
  ('Hira Malik','hiramalik','hira.patient@demo.com','Demo@1234','0333-7778889','Johar Town, Lahore','AB+','1998-07-15','Female','patient','Lahore', null, null, '', '[]'::jsonb)
on conflict (email) do nothing;

insert into public.requests
  (id, requested_by, patient_name, blood_group, hospital, address, city, units, required_date, urgency, contact, notes, status, created_at)
values
  ('REQ-1001','hira.patient@demo.com','Fatima Malik','AB+','City General Hospital','Ferozepur Road','Lahore',2,'2026-07-14','High','0333-7778889','Scheduled surgery','Open','2026-07-08T10:00:00Z')
on conflict (id) do nothing;
