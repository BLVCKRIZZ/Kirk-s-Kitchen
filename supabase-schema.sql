-- Kirk's Kitchen: run this once in Supabase SQL Editor.
-- Only the public anon key belongs in this site's front-end config.

create table if not exists public.menu_items (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(trim(name)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 500),
  price numeric(10, 2) not null check (price > 0),
  category text not null check (char_length(trim(category)) between 1 and 60),
  photo_url text,
  photo_path text,
  available boolean not null default true,
  display_order integer not null default 0 check (display_order >= 0),
  add_on_name text check (add_on_name is null or char_length(add_on_name) <= 50),
  add_on_price numeric(10, 2) not null default 0 check (add_on_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((add_on_name is null and add_on_price = 0) or (add_on_name is not null and add_on_price > 0))
);

create table if not exists public.opening_hours (
  day_of_week smallint primary key check (day_of_week between 0 and 6),
  is_open boolean not null default false,
  open_time time,
  close_time time,
  display_order integer not null default 0,
  check (
    (is_open and open_time is not null and close_time is not null and close_time > open_time)
    or (not is_open and open_time is null and close_time is null)
  )
);

create table if not exists public.site_settings (
  key text primary key check (char_length(key) between 1 and 80),
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create or replace function public.is_site_owner()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.site_settings
    where key = 'owner_user_id'
      and value ->> 'user_id' = auth.uid()::text
  );
$$;

revoke all on function public.is_site_owner() from public;
grant execute on function public.is_site_owner() to authenticated;

alter table public.menu_items enable row level security;
alter table public.opening_hours enable row level security;
alter table public.site_settings enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.menu_items, public.opening_hours, public.site_settings to anon, authenticated;
grant insert, update, delete on public.menu_items, public.opening_hours, public.site_settings to authenticated;

drop policy if exists "Public can read menu" on public.menu_items;
create policy "Public can read menu"
  on public.menu_items for select
  to anon, authenticated
  using (true);

drop policy if exists "Owner can manage menu" on public.menu_items;
create policy "Owner can manage menu"
  on public.menu_items for all
  to authenticated
  using (public.is_site_owner())
  with check (public.is_site_owner());

drop policy if exists "Public can read opening hours" on public.opening_hours;
create policy "Public can read opening hours"
  on public.opening_hours for select
  to anon, authenticated
  using (true);

drop policy if exists "Owner can manage opening hours" on public.opening_hours;
create policy "Owner can manage opening hours"
  on public.opening_hours for all
  to authenticated
  using (public.is_site_owner())
  with check (public.is_site_owner());

drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Owner can add public site settings" on public.site_settings;
create policy "Owner can add public site settings"
  on public.site_settings for insert
  to authenticated
  with check (public.is_site_owner() and key <> 'owner_user_id');

drop policy if exists "Owner can update public site settings" on public.site_settings;
create policy "Owner can update public site settings"
  on public.site_settings for update
  to authenticated
  using (public.is_site_owner() and key <> 'owner_user_id')
  with check (public.is_site_owner() and key <> 'owner_user_id');

drop policy if exists "Owner can delete public site settings" on public.site_settings;
create policy "Owner can delete public site settings"
  on public.site_settings for delete
  to authenticated
  using (public.is_site_owner() and key <> 'owner_user_id');

-- A public bucket serves images directly. Only the linked owner can upload,
-- replace, or delete files inside it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 8388608, array['image/webp', 'image/jpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view site images" on storage.objects;
create policy "Public can view site images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'site-images');

drop policy if exists "Owner can upload site images" on storage.objects;
create policy "Owner can upload site images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'site-images' and public.is_site_owner());

drop policy if exists "Owner can update site images" on storage.objects;
create policy "Owner can update site images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'site-images' and public.is_site_owner())
  with check (bucket_id = 'site-images' and public.is_site_owner());

drop policy if exists "Owner can delete site images" on storage.objects;
create policy "Owner can delete site images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'site-images' and public.is_site_owner());
