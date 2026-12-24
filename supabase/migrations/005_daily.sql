create table tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null, kind text not null default 'task', date date not null, time time, done text not null default 'no'
);
alter table tasks enable row level security;
create policy own on tasks using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on tasks to authenticated;
