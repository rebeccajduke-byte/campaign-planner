-- Monthful: run once in Supabase > SQL Editor.
-- One row per saved campaign. Row level security makes sure people only ever see their own.
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default 'Untitled campaign',
  brief jsonb not null default '{}'::jsonb,
  campaign jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists campaigns_user_updated_idx on public.campaigns (user_id, updated_at desc);

alter table public.campaigns enable row level security;

-- New Supabase projects don't grant table access to signed-in users by default.
-- This lets the "authenticated" role use the table; the policies below still limit each person to their own rows.
grant select, insert, update, delete on public.campaigns to authenticated;

drop policy if exists "Read own campaigns" on public.campaigns;
create policy "Read own campaigns" on public.campaigns for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Add own campaigns" on public.campaigns;
create policy "Add own campaigns" on public.campaigns for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Edit own campaigns" on public.campaigns;
create policy "Edit own campaigns" on public.campaigns for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Delete own campaigns" on public.campaigns;
create policy "Delete own campaigns" on public.campaigns for delete to authenticated using (auth.uid() = user_id);
