create table ai_usage (user_id uuid not null references auth.users on delete cascade, day date not null, calls int not null default 1, primary key (user_id, day));
alter table ai_usage enable row level security;
create policy own_read on ai_usage for select using (user_id = auth.uid());
grant select on ai_usage to authenticated;
-- Counts one free-tier call. Returns null once 50 calls have been used today.
create function use_ai() returns boolean language sql security definer set search_path = '' as $$
  insert into public.ai_usage (user_id, day) values (auth.uid(), (now() at time zone 'Africa/Nairobi')::date)
  on conflict (user_id, day) do update set calls = public.ai_usage.calls + 1 where public.ai_usage.calls < 50
  returning true
$$;
revoke execute on function use_ai() from public, anon;
grant execute on function use_ai() to authenticated;
