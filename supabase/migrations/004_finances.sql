create table accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null, balance numeric(12,2) not null
);
alter table accounts enable row level security;
create policy own on accounts using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on accounts to authenticated;
create table transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, amount numeric(12,2) not null check (amount > 0), category text not null, tags text not null default ''
);
alter table transactions enable row level security;
create policy own on transactions using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on transactions to authenticated;
create table budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  period text not null, starts date not null, amount numeric(12,2) not null check (amount > 0), category text not null default ''
);
alter table budgets enable row level security;
create policy own on budgets using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on budgets to authenticated;
create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null, target numeric(12,2) not null check (target > 0), saved numeric(12,2) not null default 0, deadline date not null
);
alter table goals enable row level security;
create policy own on goals using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on goals to authenticated;
