-- Toknary's database. Run once in the Supabase SQL editor.
--
-- Reports are public: anyone with the link can open one. Leads are private.
-- They are separate tables, so a report page never touches personal data.

create table public.reports (
  -- 128 random bits, so links can't be guessed.
  id text primary key check (id ~ '^[A-Za-z0-9_-]{22}$'),
  -- Only the workloads. Costs are worked out again on every view.
  lines jsonb not null check (
    jsonb_typeof(lines) = 'array'
    and jsonb_array_length(lines) between 1 and 20
    and pg_column_size(lines) < 20000
  ),
  -- The day the report was made. Decides which prices apply.
  made_on date not null,
  created_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id text not null references public.reports (id),
  -- 'report': send me this report. 'price-drop': tell me when prices drop.
  kind text not null check (kind in ('report', 'price-drop')),
  email text not null check (char_length(email) between 3 and 254),
  company text check (char_length(company) <= 100),
  role text check (char_length(role) <= 100),
  -- USD per month.
  spend_band text check (spend_band in ('under-1k', '1k-10k', '10k-50k', 'over-50k')),
  wants_call boolean not null default false,
  created_at timestamptz not null default now()
);

create index leads_report_id_idx on public.leads (report_id);

-- No policies on purpose: the browser never talks to the database.
alter table public.reports enable row level security;
alter table public.leads enable row level security;

-- The server gets only what it needs. It can add leads but not read them, so
-- a bug in the app can't leak an email address. Read leads in the dashboard.
revoke all on public.reports, public.leads from public, anon, authenticated, service_role;
grant select, insert on public.reports to service_role;
grant insert on public.leads to service_role;
