alter table assessments add column score numeric, add column out_of numeric,
  add column source text not null default 'manual',
  add constraint score_ok check ((score is null and out_of is null) or (score >= 0 and out_of > 0 and score <= out_of));
alter table tasks add column source text not null default 'manual';
alter table budgets add column source text not null default 'manual';
create table incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, amount numeric(12,2) not null check (amount > 0), payer text not null, source text not null default 'copilot'
);
create table copilot_actions (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade,
  type text not null, undo jsonb not null default '{}', undone boolean not null default false, created_at timestamptz not null default now()
);
alter table incomes enable row level security;
alter table copilot_actions enable row level security;
create policy own on incomes using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on copilot_actions using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on incomes, copilot_actions to authenticated;

-- One transaction per action. Runs as the caller, so RLS applies.
create function copilot_commit(p_id uuid, p_type text, p jsonb) returns void language plpgsql security invoker set search_path = public as $$
declare x jsonb; n uuid; u jsonb := '{"rows":[]}';
begin
  insert into copilot_actions (id, type) values (p_id, p_type); -- a repeated id fails here
  if p_type = 'record_assessment' then
    u := u || jsonb_build_object('unit', p->>'unit_id', 'cats', (select cats from units where id = (p->>'unit_id')::uuid));
    n := (p->>'assessment_id')::uuid;
    if n is null then
      insert into assessments (unit_id, kind, title, due, score, out_of, source)
      values ((p->>'unit_id')::uuid, 'CAT', p->>'title', (p->>'due')::date, (p->>'score')::numeric, (p->>'out_of')::numeric, 'copilot') returning id into n;
      u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('assessments', n)));
    else
      update assessments set score = (p->>'score')::numeric, out_of = (p->>'out_of')::numeric where id = n and score is null;
      if not found then raise exception 'That CAT already has a score'; end if;
      u := u || jsonb_build_object('scored', n);
    end if;
    update units set cats = (p->>'cats')::numeric where id = (p->>'unit_id')::uuid;
  elsif p_type = 'create_reminder_and_study_plan' then
    for x in select * from jsonb_array_elements(p->'tasks') loop
      n := null;
      insert into tasks (title, kind, date, time, source)
      select x->>'title', x->>'kind', (x->>'date')::date, (x->>'time')::time, 'copilot'
      where not exists (select 1 from tasks where title = x->>'title' and date = (x->>'date')::date) returning id into n;
      if n is not null then u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('tasks', n))); end if;
    end loop;
    if jsonb_typeof(p->'assessment') = 'object' then
      insert into assessments (unit_id, kind, title, due, source)
      values ((p#>>'{assessment,unit_id}')::uuid, 'CAT', p#>>'{assessment,title}', (p#>>'{assessment,due}')::date, 'copilot') returning id into n;
      u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('assessments', n)));
    end if;
  elsif p_type = 'budget_and_save_income' then
    insert into incomes (date, amount, payer) values ((p->>'date')::date, (p->>'amount')::numeric, p->>'from') returning id into n;
    u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('incomes', n)));
    for x in select * from jsonb_array_elements(p->'budgets') loop
      insert into budgets (period, starts, amount, category, source)
      values ('semester', (p->>'date')::date, (x->>'amount')::numeric, x->>'category', 'copilot') returning id into n;
      u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('budgets', n)));
    end loop;
    x := p->'saving';
    if jsonb_typeof(x) = 'object' then
      n := (x->>'goal_id')::uuid;
      if n is null then
        insert into goals (name, target, saved, deadline) values (x->>'name', (x->>'amount')::numeric, (x->>'amount')::numeric, (x->>'deadline')::date) returning id into n;
        u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('goals', n)));
      else
        update goals set saved = saved + (x->>'amount')::numeric where id = n;
        u := u || jsonb_build_object('goal', n, 'added', x->'amount');
      end if;
    end if;
  else raise exception 'Unknown action';
  end if;
  update copilot_actions set undo = u where id = p_id;
end $$;

create function copilot_undo(p_id uuid) returns void language plpgsql security invoker set search_path = public as $$
declare u jsonb; r jsonb;
begin
  update copilot_actions set undone = true where id = p_id and not undone returning undo into u;
  if not found then raise exception 'Nothing to undo'; end if;
  for r in select * from jsonb_array_elements(u->'rows') loop
    execute format('delete from %I where id = $1', r->>0) using (r->>1)::uuid;
  end loop;
  if u ? 'scored' then update assessments set score = null, out_of = null where id = (u->>'scored')::uuid; end if;
  if u ? 'unit' then update units set cats = (u->>'cats')::numeric where id = (u->>'unit')::uuid; end if;
  if u ? 'goal' then update goals set saved = saved - (u->>'added')::numeric where id = (u->>'goal')::uuid; end if;
end $$;
grant execute on function copilot_commit(uuid, text, jsonb), copilot_undo(uuid) to authenticated;
