-- Miloma version 2: money and feed. Run ONCE in Supabase SQL Editor, after version 1's schema.sql.
-- It only adds things. Your existing cows and milk entries are kept.

-- ---------- tables ----------

create table buyers (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  name text not null,
  created_at timestamptz default now(),
  unique (farm_id, name)
);

alter table milk_entries add column buyer_id uuid references buyers(id) on delete set null;
create index on milk_entries (buyer_id, entry_date);

create table buyer_prices (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  effective_from date not null,
  price numeric(8,2) not null check (price >= 0),
  created_at timestamptz default now(),
  unique (buyer_id, effective_from)
);

create table buyer_payments (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  paid_on date not null,
  amount numeric(12,2) not null check (amount > 0),
  note text,
  created_at timestamptz default now()
);
create index on buyer_payments (buyer_id, paid_on);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  spent_on date not null,
  category text not null check (category in ('medicine','vet','electricity','transport','other')),
  amount numeric(12,2) not null check (amount > 0),
  note text,
  created_at timestamptz default now()
);
create index on expenses (farm_id, spent_on);

create table staff (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  name text not null,
  monthly_salary numeric(10,2) not null default 0 check (monthly_salary >= 0),
  active boolean not null default true,
  created_at timestamptz default now()
);

create table salary_months (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  staff_id uuid not null references staff(id) on delete cascade,
  month date not null,                      -- always the first day of the month
  total numeric(10,2) not null check (total >= 0),
  given numeric(10,2) not null default 0 check (given >= 0),
  unique (staff_id, month)
);

create table feed_items (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  name text not null,
  unit text not null default 'kg' check (unit in ('kg','bag','litre')),
  stock_qty numeric(10,2) not null default 0,
  created_at timestamptz default now(),
  unique (farm_id, name)
);

create table feed_purchases (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  item_id uuid not null references feed_items(id) on delete cascade,
  bought_on date not null,
  qty numeric(10,2) not null check (qty > 0),
  total_price numeric(12,2) not null check (total_price >= 0),
  retailer text,
  created_at timestamptz default now()
);
create index on feed_purchases (farm_id, bought_on);

create table feed_usage (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  item_id uuid not null references feed_items(id) on delete cascade,
  used_on date not null,
  qty numeric(10,2) not null check (qty >= 0),
  entered_by uuid default auth.uid(),
  created_at timestamptz default now(),
  unique (item_id, used_on)
);
create index on feed_usage (farm_id, used_on);

-- ---------- feed stock stays correct automatically ----------

create or replace function public.feed_stock_purchase() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update feed_items set stock_qty = stock_qty + new.qty where id = new.item_id;
  elsif tg_op = 'DELETE' then
    update feed_items set stock_qty = stock_qty - old.qty where id = old.item_id;
  end if;
  return null;
end $$;
create trigger feed_purchase_stock after insert or delete on feed_purchases
  for each row execute function public.feed_stock_purchase();

create or replace function public.feed_stock_usage() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update feed_items set stock_qty = stock_qty - new.qty where id = new.item_id;
  elsif tg_op = 'UPDATE' then
    update feed_items set stock_qty = stock_qty + old.qty - new.qty where id = new.item_id;
  elsif tg_op = 'DELETE' then
    update feed_items set stock_qty = stock_qty + old.qty where id = old.item_id;
  end if;
  return null;
end $$;
create trigger feed_usage_stock after insert or update or delete on feed_usage
  for each row execute function public.feed_stock_usage();

-- ---------- income per buyer (owner only) ----------
-- For each buyer: litres and income inside [p_from, p_to], all-time income, all-time payments.
-- Income = litres x the buyer's price that applied on each date.

create or replace function public.buyer_summary(p_from date, p_to date)
returns table (buyer_id uuid, period_litres numeric, period_income numeric,
               total_income numeric, total_paid numeric, missing_litres numeric)
language plpgsql stable security definer set search_path = public as $$
declare f uuid := public.current_farm_id();
begin
  if f is null or not public.is_owner() then raise exception 'owner only'; end if;
  return query
  with priced as (
    select m.buyer_id as bid, m.entry_date as d, m.litres as l, p.price as price
    from milk_entries m
    left join lateral (
      select bp.price from buyer_prices bp
      where bp.buyer_id = m.buyer_id and bp.effective_from <= m.entry_date
      order by bp.effective_from desc limit 1
    ) p on true
    where m.farm_id = f and m.buyer_id is not null
  )
  select b.id,
    coalesce(sum(pr.l) filter (where pr.d between p_from and p_to), 0),
    coalesce(sum(pr.l * coalesce(pr.price, 0)) filter (where pr.d between p_from and p_to), 0),
    coalesce(sum(pr.l * coalesce(pr.price, 0)), 0),
    (select coalesce(sum(x.amount), 0) from buyer_payments x where x.buyer_id = b.id),
    coalesce(sum(pr.l) filter (where pr.price is null), 0)
  from buyers b left join priced pr on pr.bid = b.id
  where b.farm_id = f
  group by b.id;
end $$;

revoke execute on function public.buyer_summary(date,date) from public, anon;
grant execute on function public.buyer_summary(date,date) to authenticated;

-- ---------- row level security ----------

alter table buyers enable row level security;
alter table buyer_prices enable row level security;
alter table buyer_payments enable row level security;
alter table expenses enable row level security;
alter table staff enable row level security;
alter table salary_months enable row level security;
alter table feed_items enable row level security;
alter table feed_purchases enable row level security;
alter table feed_usage enable row level security;

-- Everyone on the farm can read buyer names (workers pick a buyer when entering milk).
create policy "buyers read" on buyers for select using (farm_id = public.current_farm_id());
create policy "owner writes buyers" on buyers for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());

-- Money tables: owner only. Workers cannot read or write them.
create policy "owner prices" on buyer_prices for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());
create policy "owner payments" on buyer_payments for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());
create policy "owner expenses" on expenses for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());
create policy "owner staff" on staff for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());
create policy "owner salary" on salary_months for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());
create policy "owner purchases" on feed_purchases for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());

-- Feed items (names and stock): everyone reads, owner edits. Prices live in feed_purchases.
create policy "feed items read" on feed_items for select using (farm_id = public.current_farm_id());
create policy "owner writes feed items" on feed_items for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());

-- Daily feed use: workers and owner can record it.
create policy "feed usage read" on feed_usage for select using (farm_id = public.current_farm_id());
create policy "feed usage add" on feed_usage for insert with check (farm_id = public.current_farm_id());
create policy "feed usage edit" on feed_usage for update
  using (farm_id = public.current_farm_id()) with check (farm_id = public.current_farm_id());
create policy "feed usage delete" on feed_usage for delete
  using (farm_id = public.current_farm_id() and (public.is_owner() or entered_by = auth.uid()));
