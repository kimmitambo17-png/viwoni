create table user_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table user_preferences enable row level security;
create policy own on user_preferences
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
grant select, insert, update, delete on user_preferences to authenticated;
