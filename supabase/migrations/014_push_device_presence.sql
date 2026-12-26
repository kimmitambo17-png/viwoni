alter table push_subscriptions
  add column device_type text not null default 'desktop'
    check (device_type in ('mobile', 'desktop')),
  add column last_seen_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.push_subscriptions'::regclass
      and conname = 'push_subscriptions_user_endpoint_key'
  ) then
    alter table push_subscriptions
      add constraint push_subscriptions_user_endpoint_key unique (user_id, endpoint);
  end if;

  if exists (
    select 1
    from pg_constraint
    where conrelid = 'public.push_subscriptions'::regclass
      and conname = 'push_subscriptions_endpoint_key'
  ) then
    alter table push_subscriptions
      drop constraint push_subscriptions_endpoint_key;
  end if;
end
$$;

create index push_subscriptions_user_last_seen_idx
  on push_subscriptions (user_id, last_seen_at desc);
