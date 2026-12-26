alter table public.ai_usage
  add column provider text not null default 'legacy'
    check (provider in ('legacy', 'gemini', 'groq', 'openrouter', 'nvidia'));

alter table public.ai_usage
  drop constraint ai_usage_pkey,
  add constraint ai_usage_pkey primary key (user_id, day, provider);

create or replace function public.use_ai()
returns boolean
language sql
security definer
set search_path = ''
as $$
  insert into public.ai_usage (user_id, day, provider)
  values (auth.uid(), (now() at time zone 'Africa/Nairobi')::date, 'legacy')
  on conflict (user_id, day, provider) do update
    set calls = public.ai_usage.calls + 1
    where public.ai_usage.calls < 50
  returning true
$$;

create or replace function public.use_ai_provider(p_provider text, p_daily_limit integer)
returns boolean
language sql
security definer
set search_path = ''
as $$
  insert into public.ai_usage (user_id, day, provider)
  select auth.uid(), (now() at time zone 'Africa/Nairobi')::date, p_provider
  where p_daily_limit > 0
  on conflict (user_id, day, provider) do update
    set calls = public.ai_usage.calls + 1
    where public.ai_usage.calls < p_daily_limit
  returning true
$$;

revoke execute on function public.use_ai_provider(text, integer) from public, anon;
grant execute on function public.use_ai_provider(text, integer) to authenticated;
