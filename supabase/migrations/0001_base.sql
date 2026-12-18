-- Miloma version 1 database. Run ONCE in Supabase: SQL Editor > New query > paste > Run.
-- It first removes the test tables from the earlier starter app (only test data is lost).

drop table if exists reminders, health_events, milk_records, farmers cascade;
drop table if exists milk_entries, breedings, cows, members, farms cascade;

-- ---------- tables ----------

create table farms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  created_at timestamptz default now()
);

create table members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  farm_id uuid not null references farms(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  full_name text not null,
  role text not null check (role in ('owner','worker')),
  created_at timestamptz default now()
);
create index on members (farm_id);

create table cows (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  tag_no text not null,
  name text not null,
  breed text,
  photo_url text,
  status text not null default 'milking' check (status in ('milking','dry','pregnant','sold','dead')),
  created_at timestamptz default now(),
  unique (farm_id, tag_no)
);

create table breedings (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  cow_id uuid not null references cows(id) on delete cascade,
  breeding_date date not null,
  calf_birth_date date,
  calf_gender text check (calf_gender in ('male','female')),
  created_at timestamptz default now()
);
create index on breedings (cow_id, breeding_date desc);

create table milk_entries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farms(id) on delete cascade,
  entry_date date not null,
  session text not null check (session in ('morning','evening')),
  litres numeric(7,2) not null check (litres >= 0),
  cows_milked int not null check (cows_milked > 0),
  entered_by uuid default auth.uid(),
  created_at timestamptz default now(),
  unique (farm_id, entry_date, session)
);
create index on milk_entries (farm_id, entry_date desc);

-- ---------- helper functions ----------

create or replace function public.current_farm_id() returns uuid
language sql stable security definer set search_path = public as $$
  select farm_id from public.members where user_id = auth.uid()
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and role = 'owner')
$$;

-- Called once after an owner signs up: creates the farm and the owner membership.
create or replace function public.create_farm(p_farm_name text, p_phone text, p_username text, p_full_name text)
returns void language plpgsql security definer set search_path = public as $$
declare new_farm uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then raise exception 'already set up'; end if;
  insert into farms (name, phone) values (trim(p_farm_name), trim(p_phone)) returning id into new_farm;
  insert into members (user_id, farm_id, username, full_name, role)
  values (auth.uid(), new_farm, lower(trim(p_username)), trim(p_full_name), 'owner');
end $$;

-- Owner resets a worker's (or own) password.
create or replace function public.reset_member_password(target uuid, new_password text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  if length(new_password) < 6 then raise exception 'password too short'; end if;
  if not exists (select 1 from public.members where user_id = target and farm_id = public.current_farm_id()) then
    raise exception 'not in your farm';
  end if;
  update auth.users set encrypted_password = crypt(new_password, gen_salt('bf')), updated_at = now() where id = target;
end $$;

-- Owner removes a worker (deletes the login too).
create or replace function public.remove_member(target uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  if target = auth.uid() then raise exception 'cannot remove yourself'; end if;
  if not exists (select 1 from public.members where user_id = target and farm_id = public.current_farm_id() and role = 'worker') then
    raise exception 'not a worker of your farm';
  end if;
  delete from auth.users where id = target;
end $$;

revoke execute on function public.create_farm(text,text,text,text) from public, anon;
revoke execute on function public.reset_member_password(uuid,text) from public, anon;
revoke execute on function public.remove_member(uuid) from public, anon;
grant execute on function public.create_farm(text,text,text,text) to authenticated;
grant execute on function public.reset_member_password(uuid,text) to authenticated;
grant execute on function public.remove_member(uuid) to authenticated;

-- ---------- row level security: a user only ever sees their own farm ----------

alter table farms enable row level security;
alter table members enable row level security;
alter table cows enable row level security;
alter table breedings enable row level security;
alter table milk_entries enable row level security;

create policy "see own farm" on farms for select using (id = public.current_farm_id());
create policy "owner edits farm" on farms for update using (id = public.current_farm_id() and public.is_owner());

create policy "see farm members" on members for select using (farm_id = public.current_farm_id());
create policy "owner adds members" on members for insert
  with check (farm_id = public.current_farm_id() and public.is_owner() and role = 'worker');

create policy "cows read" on cows for select using (farm_id = public.current_farm_id());
create policy "cows add" on cows for insert with check (farm_id = public.current_farm_id());
create policy "cows edit" on cows for update using (farm_id = public.current_farm_id()) with check (farm_id = public.current_farm_id());
create policy "owner deletes cows" on cows for delete using (farm_id = public.current_farm_id() and public.is_owner());

create policy "breedings all" on breedings for all
  using (farm_id = public.current_farm_id()) with check (farm_id = public.current_farm_id());

create policy "milk all" on milk_entries for all
  using (farm_id = public.current_farm_id()) with check (farm_id = public.current_farm_id());

-- ---------- cow photos ----------

insert into storage.buckets (id, name, public) values ('cow-photos', 'cow-photos', true)
on conflict (id) do nothing;

create policy "farm uploads cow photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'cow-photos' and (storage.foldername(name))[1] = public.current_farm_id()::text);
create policy "farm updates cow photos" on storage.objects for update to authenticated
  using (bucket_id = 'cow-photos' and (storage.foldername(name))[1] = public.current_farm_id()::text);
create policy "farm deletes cow photos" on storage.objects for delete to authenticated
  using (bucket_id = 'cow-photos' and (storage.foldername(name))[1] = public.current_farm_id()::text);
