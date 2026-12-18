-- Miloma 0007: per-investor totals. Run after 0005. Safe to re-run.
-- Each investment keeps its investor_id; this returns one row per investor (even with no investments yet)
-- plus an "unassigned" row (investor_id null) for old records that had no investor.
create or replace function public.investment_by_investor()
returns table (investor_id uuid, investor_name text, total numeric, records bigint)
language plpgsql stable security definer set search_path = public as $$
declare f uuid := public.current_farm_id();
begin
  if f is null or not public.is_owner() then raise exception 'owner only'; end if;
  return query
    select v.id, v.name, coalesce(sum(i.amount), 0)::numeric, count(i.id)
    from investors v
    left join investments i on i.investor_id = v.id and i.farm_id = f
    where v.farm_id = f
    group by v.id, v.name
    union all
    select null::uuid, null::text, coalesce(sum(i.amount), 0)::numeric, count(i.id)
    from investments i where i.farm_id = f and i.investor_id is null
    having count(i.id) > 0
    order by 3 desc;
end $$;
revoke execute on function public.investment_by_investor() from public, anon;
grant  execute on function public.investment_by_investor() to authenticated;
