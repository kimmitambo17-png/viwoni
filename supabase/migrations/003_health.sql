create table measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, age int not null, height numeric not null, weight numeric not null
);
alter table measurements enable row level security;
create policy own on measurements using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on measurements to authenticated;
create table health_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, kind text not null, value text not null
);
alter table health_logs enable row level security;
create policy own on health_logs using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on health_logs to authenticated;
create table health_issues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, time time, issue text not null
);
alter table health_issues enable row level security;
create policy own on health_issues using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on health_issues to authenticated;
create table contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null, phone text not null, note text not null default ''
);
alter table contacts enable row level security;
create policy own on contacts using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on contacts to authenticated;
