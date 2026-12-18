-- Miloma version 3: investment, reminders, health log. Run ONCE in Supabase SQL Editor, after schema.sql and schema_v2.sql.
-- It only adds things. Existing data is kept.

create table investors (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  name text not null,
  created_at timestamptz default now(),
  unique (farm_id, name)
);

create table investments (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  investor_id uuid not null references investors(id) on delete cascade,
  invested_on date not null,
  amount numeric(12,2) not null check (amount > 0),
  product text not null,
  note text,
  created_at timestamptz default now()
);
create index on investments (investor_id, invested_on);

create table reminders (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  cow_id uuid references cows(id) on delete cascade,
  kind text not null check (kind in ('heat','ai','pregnancy_check','vaccination','deworming','other')),
  due_on date not null,
  note text,
  done_on date,
  created_at timestamptz default now()
);
create index on reminders (farm_id, done_on, due_on);

create table health_logs (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  cow_id uuid not null references cows(id) on delete cascade,
  log_on date not null,
  kind text not null check (kind in ('illness','treatment','vaccination','deworming','checkup','heat','ai','pregnancy_check','other')),
  note text,
  created_at timestamptz default now()
);
create index on health_logs (cow_id, log_on);

alter table investors enable row level security;
alter table investments enable row level security;
alter table reminders enable row level security;
alter table health_logs enable row level security;

-- money: owner only
create policy "owner investors" on investors for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());
create policy "owner investments" on investments for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());

-- reminders and health log: everyone on the farm can read, add and update; owner deletes health entries
create policy "farm reminders" on reminders for all
  using (farm_id = public.current_farm_id())
  with check (farm_id = public.current_farm_id());
create policy "farm health read" on health_logs for select using (farm_id = public.current_farm_id());
create policy "farm health add" on health_logs for insert with check (farm_id = public.current_farm_id());
create policy "owner health delete" on health_logs for delete using (farm_id = public.current_farm_id() and public.is_owner());
