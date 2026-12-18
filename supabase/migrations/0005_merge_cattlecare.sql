-- Miloma 0005: CattleCare integration, investment enhancement, role hardening.
-- Run AFTER 0001-0004 (the original Miloma schema). Safe to run once on an existing farm: it only
-- ADDS columns/tables and ARCHIVES (renames) the removed modules. Nothing is dropped, so no data is lost.
-- Idempotent where practical (if not exists / drop ... if exists).

-- =====================================================================================
-- A. Role safety: nobody (not even an owner) can change role / farm / buyer link in place.
--    There was already no UPDATE policy on members; this trigger is a second wall.
-- =====================================================================================
create or replace function public.members_lock_identity() returns trigger
language plpgsql as $$
begin
  if new.user_id  is distinct from old.user_id
  or new.farm_id  is distinct from old.farm_id
  or new.role     is distinct from old.role
  or new.buyer_id is distinct from old.buyer_id then
    raise exception 'role, farm and buyer link cannot be changed';
  end if;
  return new;
end $$;
drop trigger if exists members_lock_identity on public.members;
create trigger members_lock_identity before update on public.members
  for each row execute function public.members_lock_identity();

-- True for owners and workers (the two kinds of login that belong to a farm). Buyers get false.
create or replace function public.is_farm_member() returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_farm_id() is not null
$$;
revoke execute on function public.is_farm_member() from public, anon;
grant  execute on function public.is_farm_member() to authenticated;

-- =====================================================================================
-- B. Cattle profiles: CattleCare fields added to the existing cows table (no duplicate table).
--    CattleCare "lactation_stage" == Miloma "status" (milking = lactating), so status gains heifer/calf.
-- =====================================================================================
alter table public.cows drop constraint if exists cows_status_check;
alter table public.cows add constraint cows_status_check
  check (status in ('milking','dry','pregnant','heifer','calf','sold','dead'));

alter table public.cows add column if not exists gender text not null default 'female'
  check (gender in ('female','male'));
alter table public.cows add column if not exists date_of_birth date;
alter table public.cows add column if not exists weight_kg numeric(6,1)
  check (weight_kg is null or weight_kg >= 0);
alter table public.cows add column if not exists health_status text not null default 'healthy'
  check (health_status in ('healthy','attention','critical','recovering'));
alter table public.cows add column if not exists notes text;

-- Per-cow yield (CattleCare "milk records"). Farm totals that are sold to buyers stay in milk_entries,
-- so income and dues are never affected by per-cow records and nothing is double counted.
create table if not exists public.cow_milk_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  cow_id uuid not null references public.cows(id) on delete cascade,
  recorded_on date not null,
  session text not null check (session in ('morning','evening')),
  litres numeric(6,2) not null check (litres >= 0),
  fat_percent numeric(4,2) check (fat_percent is null or (fat_percent >= 0 and fat_percent <= 15)),
  entered_by uuid default auth.uid(),
  created_at timestamptz default now(),
  unique (cow_id, recorded_on, session)
);
create index if not exists cow_milk_records_farm_date on public.cow_milk_records (farm_id, recorded_on desc);
alter table public.cow_milk_records enable row level security;
create policy "cow milk read"   on public.cow_milk_records for select using (farm_id = public.current_farm_id());
create policy "cow milk add"    on public.cow_milk_records for insert with check (farm_id = public.current_farm_id());
create policy "cow milk edit"   on public.cow_milk_records for update
  using (farm_id = public.current_farm_id()) with check (farm_id = public.current_farm_id());
create policy "cow milk delete" on public.cow_milk_records for delete
  using (farm_id = public.current_farm_id() and (public.is_owner() or entered_by = auth.uid()));

-- =====================================================================================
-- C. Health events: extend the existing health_logs table.
-- =====================================================================================
alter table public.health_logs add column if not exists title text;
alter table public.health_logs add column if not exists severity text not null default 'info'
  check (severity in ('info','warning','critical'));
alter table public.health_logs add column if not exists status text not null default 'resolved'
  check (status in ('open','resolved'));
alter table public.health_logs add column if not exists resolved_on date;
create index if not exists health_logs_open on public.health_logs (farm_id, status) where status = 'open';
-- workers and owner can mark an event resolved (delete stays owner only)
drop policy if exists "farm health update" on public.health_logs;
create policy "farm health update" on public.health_logs for update
  using (farm_id = public.current_farm_id()) with check (farm_id = public.current_farm_id());

-- =====================================================================================
-- D. Breeding events: extend the existing breedings table (breeding_date doubles as the event date).
--    Existing rows are insemination records, which is exactly what the default says.
-- =====================================================================================
alter table public.breedings add column if not exists event_type text not null default 'inseminated'
  check (event_type in ('heat_observed','inseminated','pregnancy_check','calving','dry_off'));
alter table public.breedings add column if not exists semen_bull text;
alter table public.breedings add column if not exists expected_calving_date date;
alter table public.breedings add column if not exists result text
  check (result is null or result in ('pregnant','not_pregnant','pending'));
alter table public.breedings add column if not exists notes text;
create index if not exists breedings_farm_date on public.breedings (farm_id, breeding_date desc);

-- =====================================================================================
-- E. Investments: item name (product), price (amount), date (invested_on) per record.
--    Existing records and column names are kept. The investor link becomes optional (legacy data keeps it).
-- =====================================================================================
alter table public.investments alter column investor_id drop not null;
-- Deleting an investor must never silently delete money records: set null instead of cascade.
alter table public.investments drop constraint if exists investments_investor_id_fkey;
alter table public.investments add constraint investments_investor_id_fkey
  foreign key (investor_id) references public.investors(id) on delete set null;
alter table public.investments add column if not exists updated_at timestamptz not null default now();
-- NOT VALID: new and edited rows are checked, old rows are not re-scanned (so the migration cannot fail on old data)
alter table public.investments drop constraint if exists investments_product_len;
alter table public.investments add constraint investments_product_len
  check (char_length(btrim(product)) between 1 and 200) not valid;
create index if not exists investments_farm_date on public.investments (farm_id, invested_on desc);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists investments_touch on public.investments;
create trigger investments_touch before update on public.investments
  for each row execute function public.touch_updated_at();

-- The total always comes from the database: one SUM over the farm's current rows (no cached/hardcoded value).
create or replace function public.investment_summary()
returns table (total numeric, records bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.current_farm_id() is null or not public.is_owner() then raise exception 'owner only'; end if;
  return query
    select coalesce(sum(i.amount), 0)::numeric, count(*)
    from investments i where i.farm_id = public.current_farm_id();
end $$;
revoke execute on function public.investment_summary() from public, anon;
grant  execute on function public.investment_summary() to authenticated;

-- =====================================================================================
-- F. Removed features: To-do (reminders), Expenses, Salary (staff, salary_months).
--    ARCHIVED, not dropped: the tables are renamed, kept owner-only, and no screen reads them.
--    After you have checked/exported the old data you may drop them (statements at the bottom, commented).
-- =====================================================================================
alter table if exists public.expenses       rename to archived_expenses;
alter table if exists public.staff          rename to archived_staff;
alter table if exists public.salary_months  rename to archived_salary_months;
alter table if exists public.reminders      rename to archived_reminders;

-- reminders used to be readable by workers; archived data is owner-only
drop policy if exists "farm reminders" on public.archived_reminders;
create policy "owner archived reminders" on public.archived_reminders for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());

-- =====================================================================================
-- G. Knowledge tables (disease guide, schemes, nutrition guide, vet centres).
--    Read-only reference data for owners and workers. Buyers cannot read them.
--    Vet centres can also be added by the owner for their own farm.
-- =====================================================================================
create table if not exists public.diseases (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  name_ta text,
  category text not null,
  severity text not null check (severity in ('critical','warning','info')),
  is_notifiable boolean not null default false,
  description text not null,
  symptoms text[] not null default '{}',
  prevention text[] not null default '{}',
  treatment text not null,
  vaccination text,
  recovery_days text
);

create table if not exists public.govt_schemes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  ministry text,
  state text not null default 'Central',
  category text not null,
  description text not null,
  benefits text not null,
  eligibility text[] not null default '{}',
  documents text[] not null default '{}',
  apply_url text
);

create table if not exists public.feed_guides (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('breed','stage','fodder')),
  key text not null,
  data jsonb not null,
  unique (kind, key)
);

create table if not exists public.vet_centres (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid references public.farms(id) on delete cascade,   -- null = shared with every farm
  name text not null,
  kind text not null default 'clinic',
  phone text,
  address text,
  hours text,
  notes text,
  created_at timestamptz default now()
);
create index if not exists vet_centres_farm on public.vet_centres (farm_id);

alter table public.diseases      enable row level security;
alter table public.govt_schemes  enable row level security;
alter table public.feed_guides   enable row level security;
alter table public.vet_centres   enable row level security;

create policy "diseases read"     on public.diseases     for select using (public.is_farm_member());
create policy "schemes read"      on public.govt_schemes for select using (public.is_farm_member());
create policy "feed guides read"  on public.feed_guides  for select using (public.is_farm_member());
create policy "vet read"          on public.vet_centres  for select
  using (public.is_farm_member() and (farm_id is null or farm_id = public.current_farm_id()));
create policy "owner adds vet"    on public.vet_centres  for insert
  with check (farm_id = public.current_farm_id() and public.is_owner());
create policy "owner edits vet"   on public.vet_centres  for update
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());
create policy "owner deletes vet" on public.vet_centres  for delete
  using (farm_id = public.current_farm_id() and public.is_owner());

-- =====================================================================================
-- To remove the archived tables for good (ONLY after exporting/verifying the old data), run manually:
--   drop table public.archived_salary_months; drop table public.archived_staff;
--   drop table public.archived_expenses;      drop table public.archived_reminders;
-- =====================================================================================
