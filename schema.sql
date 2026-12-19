-- شغّل هذا الملف كاملاً في Supabase > SQL Editor

create extension if not exists pgcrypto;

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  price numeric(12,2) not null default 0 check (price >= 0),
  type text not null check (type in ('paid','free')),
  tag text check (tag is null or char_length(tag) <= 30),
  image text not null check (image ~* '^https?://'),
  gallery jsonb not null default '[]'::jsonb,
  description text check (description is null or char_length(description) <= 3000),
  created_at timestamptz not null default now()
);

create table if not exists public.popups (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) between 1 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  key text primary key check (key in ('site_title','welcome_message','support_url')),
  value text not null check (char_length(value) <= 500)
);

create table if not exists public.stats (
  id int primary key default 1 check (id = 1),
  visits bigint not null default 0
);
insert into public.stats (id, visits) values (1, 0) on conflict do nothing;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create or replace function public.increment_visits()
returns bigint language sql security definer set search_path = public as
$$ update public.stats set visits = visits + 1 where id = 1 returning visits $$;

revoke all on function public.increment_visits() from public;
grant execute on function public.increment_visits() to anon, authenticated;

-- Row Level Security
alter table public.items    enable row level security;
alter table public.popups   enable row level security;
alter table public.settings enable row level security;
alter table public.stats    enable row level security;
alter table public.admins   enable row level security;

-- القراءة للجميع
create policy "read items"    on public.items    for select using (true);
create policy "read popups"   on public.popups   for select using (true);
create policy "read settings" on public.settings for select using (true);
create policy "read stats"    on public.stats    for select using (true);

-- الكتابة للمدير فقط
create policy "admin write items"    on public.items    for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write popups"   on public.popups   for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write settings" on public.settings for all using (public.is_admin()) with check (public.is_admin());

-- المدير يرى سجله فقط، ولا أحد يكتب في admins من الواجهة
create policy "admin sees self" on public.admins for select using (auth.uid() = user_id);

-- بعد إنشاء حساب المدير من Authentication > Users، أضفه هنا (استبدل البريد):
-- insert into public.admins (user_id) select id from auth.users where email = 'YOUR_EMAIL@example.com';
