-- Miloma version 4: buyer logins. Run ONCE in Supabase SQL Editor, after schema.sql, schema_v2.sql and schema_v3.sql.
-- A buyer is a third kind of login. A buyer can see ONLY their own milk account:
-- litres the farm sent them, litres they received, price, amount, their payments.
-- They cannot see cows, other buyers, feed, expenses, salary or investment.

-- ---------- roles ----------
alter table members add column buyer_id uuid references buyers(id) on delete cascade;
alter table members drop constraint if exists members_role_check;
alter table members add constraint members_role_check check (role in ('owner','worker','buyer'));
alter table members add constraint members_buyer_chk check ((role = 'buyer') = (buyer_id is not null));

-- IMPORTANT: buyers get NO farm. Every existing farm policy uses current_farm_id(),
-- so returning null for buyers locks them out of all farm data at once.
create or replace function public.current_farm_id() returns uuid
language sql stable security definer set search_path = public as $$
  select farm_id from public.members where user_id = auth.uid() and role <> 'buyer'
$$;

-- A buyer can read their own member row and their farm's name only.
create policy "see own member row" on members for select using (user_id = auth.uid());
create policy "see own farm name" on farms for select
  using (id in (select m.farm_id from members m where m.user_id = auth.uid()));

-- Owner can add workers and buyers (a buyer must belong to a buyer record of the same farm).
drop policy if exists "owner adds members" on members;
create policy "owner adds members" on members for insert
  with check (
    farm_id = public.current_farm_id() and public.is_owner() and (
      (role = 'worker' and buyer_id is null) or
      (role = 'buyer' and exists (select 1 from buyers b where b.id = buyer_id and b.farm_id = public.current_farm_id()))
    )
  );

create or replace function public.remove_member(target uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  if target = auth.uid() then raise exception 'cannot remove yourself'; end if;
  if not exists (select 1 from public.members where user_id = target and farm_id = public.current_farm_id() and role in ('worker','buyer')) then
    raise exception 'not a worker or buyer of your farm';
  end if;
  delete from auth.users where id = target;
end $$;

-- ---------- buyer-entered data ----------
create table buyer_receipts (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  buyer_id uuid not null references buyers(id) on delete cascade,
  entry_date date not null,
  session text not null check (session in ('morning','evening')),
  litres numeric(7,2) not null check (litres >= 0),
  created_at timestamptz default now(),
  unique (buyer_id, entry_date, session)
);
alter table buyer_receipts enable row level security;
create policy "owner reads receipts" on buyer_receipts for all
  using (farm_id = public.current_farm_id() and public.is_owner())
  with check (farm_id = public.current_farm_id() and public.is_owner());

-- Payments entered by a buyer wait for the owner to confirm them.
alter table buyer_payments add column source text not null default 'owner' check (source in ('owner','buyer'));
alter table buyer_payments add column confirmed boolean not null default true;

-- Owner's totals only count confirmed payments.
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
    (select coalesce(sum(x.amount), 0) from buyer_payments x where x.buyer_id = b.id and x.confirmed),
    coalesce(sum(pr.l) filter (where pr.price is null), 0)
  from buyers b left join priced pr on pr.bid = b.id
  where b.farm_id = f
  group by b.id;
end $$;

-- ---------- what a buyer can do (all checked inside, always scoped to their own buyer record) ----------
create or replace function public.my_buyer() returns table (farm_id uuid, buyer_id uuid)
language sql stable security definer set search_path = public as $$
  select m.farm_id, m.buyer_id from members m where m.user_id = auth.uid() and m.role = 'buyer'
$$;

-- Daily rows for a period: litres the farm recorded for this buyer, litres the buyer recorded, and the price.
create or replace function public.buyer_portal(p_from date, p_to date)
returns table (entry_date date, session text, farm_litres numeric, my_litres numeric, price numeric)
language sql stable security definer set search_path = public as $$
  with me as (select * from my_buyer()),
  k as (
    select m.entry_date d, m.session s, m.litres fl from milk_entries m, me
    where m.farm_id = me.farm_id and m.buyer_id = me.buyer_id and m.entry_date between p_from and p_to
  ), r as (
    select x.entry_date d, x.session s, x.litres ml from buyer_receipts x, me
    where x.buyer_id = me.buyer_id and x.entry_date between p_from and p_to
  )
  select coalesce(k.d, r.d), coalesce(k.s, r.s), k.fl, r.ml,
    (select bp.price from buyer_prices bp, me where bp.buyer_id = me.buyer_id and bp.effective_from <= coalesce(k.d, r.d)
     order by bp.effective_from desc limit 1)
  from k full outer join r on k.d = r.d and k.s = r.s
  order by 1 desc, 2
$$;

-- Whole-account position: what has been billed, what the farm confirmed as paid, what is waiting.
create or replace function public.buyer_account()
returns table (buyer_name text, farm_name text, current_price numeric, total_billed numeric, paid_confirmed numeric, paid_pending numeric)
language sql stable security definer set search_path = public as $$
  with me as (select * from my_buyer())
  select b.name, f.name,
    (select bp.price from buyer_prices bp where bp.buyer_id = me.buyer_id and bp.effective_from <= current_date order by bp.effective_from desc limit 1),
    (select coalesce(sum(m.litres * coalesce((select bp.price from buyer_prices bp where bp.buyer_id = me.buyer_id and bp.effective_from <= m.entry_date order by bp.effective_from desc limit 1), 0)), 0)
       from milk_entries m where m.farm_id = me.farm_id and m.buyer_id = me.buyer_id),
    (select coalesce(sum(x.amount), 0) from buyer_payments x where x.buyer_id = me.buyer_id and x.confirmed),
    (select coalesce(sum(x.amount), 0) from buyer_payments x where x.buyer_id = me.buyer_id and not x.confirmed)
  from me join buyers b on b.id = me.buyer_id join farms f on f.id = me.farm_id
$$;

create or replace function public.buyer_my_payments(p_from date, p_to date)
returns table (id uuid, paid_on date, amount numeric, note text, confirmed boolean, source text)
language sql stable security definer set search_path = public as $$
  select x.id, x.paid_on, x.amount, x.note, x.confirmed, x.source
  from buyer_payments x, my_buyer() me
  where x.buyer_id = me.buyer_id and x.paid_on between p_from and p_to
  order by x.paid_on desc, x.created_at desc
$$;

create or replace function public.buyer_set_receipt(p_date date, p_session text, p_litres numeric)
returns void language plpgsql security definer set search_path = public as $$
declare me record;
begin
  select * into me from my_buyer();
  if me.buyer_id is null then raise exception 'buyer only'; end if;
  if p_date > current_date then raise exception 'date is in the future'; end if;
  if p_session not in ('morning','evening') then raise exception 'bad session'; end if;
  if p_litres is null then
    delete from buyer_receipts where buyer_id = me.buyer_id and entry_date = p_date and session = p_session;
  else
    if p_litres < 0 then raise exception 'bad litres'; end if;
    insert into buyer_receipts (farm_id, buyer_id, entry_date, session, litres)
    values (me.farm_id, me.buyer_id, p_date, p_session, p_litres)
    on conflict (buyer_id, entry_date, session) do update set litres = excluded.litres;
  end if;
end $$;

create or replace function public.buyer_add_payment(p_date date, p_amount numeric, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare me record;
begin
  select * into me from my_buyer();
  if me.buyer_id is null then raise exception 'buyer only'; end if;
  if p_date > current_date then raise exception 'date is in the future'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'bad amount'; end if;
  insert into buyer_payments (farm_id, buyer_id, paid_on, amount, note, source, confirmed)
  values (me.farm_id, me.buyer_id, p_date, p_amount, nullif(trim(p_note), ''), 'buyer', false);
end $$;

create or replace function public.buyer_delete_payment(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me record;
begin
  select * into me from my_buyer();
  if me.buyer_id is null then raise exception 'buyer only'; end if;
  delete from buyer_payments where id = p_id and buyer_id = me.buyer_id and source = 'buyer' and not confirmed;
end $$;

revoke execute on function public.my_buyer() from public, anon;
revoke execute on function public.buyer_portal(date,date) from public, anon;
revoke execute on function public.buyer_account() from public, anon;
revoke execute on function public.buyer_my_payments(date,date) from public, anon;
revoke execute on function public.buyer_set_receipt(date,text,numeric) from public, anon;
revoke execute on function public.buyer_add_payment(date,numeric,text) from public, anon;
revoke execute on function public.buyer_delete_payment(uuid) from public, anon;
grant execute on function public.my_buyer() to authenticated;
grant execute on function public.buyer_portal(date,date) to authenticated;
grant execute on function public.buyer_account() to authenticated;
grant execute on function public.buyer_my_payments(date,date) to authenticated;
grant execute on function public.buyer_set_receipt(date,text,numeric) to authenticated;
grant execute on function public.buyer_add_payment(date,numeric,text) to authenticated;
grant execute on function public.buyer_delete_payment(uuid) to authenticated;
