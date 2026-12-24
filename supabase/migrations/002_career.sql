create table skills (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null, progress int not null default 0 check (progress between 0 and 100),
  milestone text not null default '', coursework text not null default ''
);
create table tech_events (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null, starts date not null, url text not null default '', prep jsonb not null default '[]'
);
create table takeaways (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  scope text not null check (scope in ('academics','career')), ref text not null, provider text not null, body text not null,
  created_at timestamptz not null default now()
);
alter table skills enable row level security;
alter table tech_events enable row level security;
alter table takeaways enable row level security;
create policy own on skills using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on tech_events using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on takeaways using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on skills, tech_events, takeaways to authenticated;
