-- Local only. Production got these tables by hand, for the readings /api/health takes in.
-- Only what the browser tests need: the tables, and that everyone sees their own rows.
create table public.daily_steps (
  user_id    uuid not null references auth.users(id) on delete cascade,
  log_date   date not null,
  steps      integer not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, log_date)
);

create table public.health_samples (
  user_id     uuid not null references auth.users(id) on delete cascade,
  metric      text not null,
  measured_at timestamptz not null,
  log_date    date not null,
  units       text,
  value       jsonb not null,
  primary key (user_id, metric, measured_at)
);

alter table public.daily_steps enable row level security;
alter table public.health_samples enable row level security;

create policy daily_steps_own on public.daily_steps for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy health_samples_own on public.health_samples for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.daily_steps, public.health_samples to authenticated, service_role;
