create function copilot_commit_finance(p_id uuid, p_type text, p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  n uuid;
  r jsonb;
  old_record jsonb;
  u jsonb := '{"rows":[]}';
  records jsonb := '[]';
begin
  if auth.uid() is null then raise exception 'An authenticated user is required'; end if;
  if p_type not in ('record_expense', 'record_income', 'set_monthly_budget', 'set_savings_target') then
    raise exception 'Unknown finance action';
  end if;

  insert into copilot_actions (id, user_id, type) values (p_id, auth.uid(), p_type);

  if p_type = 'record_expense' then
    insert into transactions (user_id, date, amount, category, tags)
    values (auth.uid(), (p->>'date')::date, (p->>'amount')::numeric, p->>'category', '')
    returning to_jsonb(transactions) into r;
    n := (r->>'id')::uuid;
    u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('transactions', n)));
    records := records || jsonb_build_array(r);

  elsif p_type = 'record_income' then
    insert into incomes (user_id, date, amount, payer, source)
    values (auth.uid(), (p->>'date')::date, (p->>'amount')::numeric, p->>'payer', 'copilot')
    returning to_jsonb(incomes) into r;
    n := (r->>'id')::uuid;
    u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('incomes', n)));
    records := records || jsonb_build_array(r);

  elsif p_type = 'set_monthly_budget' then
    n := nullif(p->>'budget_id', '')::uuid;
    if n is null then
      insert into budgets (user_id, period, starts, amount, category, source)
      values (auth.uid(), 'month', (p->>'starts')::date, (p->>'amount')::numeric, coalesce(p->>'category', ''), 'copilot')
      returning to_jsonb(budgets) into r;
      n := (r->>'id')::uuid;
      u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('budgets', n)));
    else
      select jsonb_build_object(
        'id', b.id, 'period', b.period, 'starts', b.starts, 'amount', b.amount, 'category', b.category
      )
      into old_record
      from budgets b
      where b.id = n and b.user_id = auth.uid() and b.period = 'month'
      for update;
      if not found then raise exception 'Monthly budget is unavailable'; end if;

      update budgets b
      set starts = (p->>'starts')::date, amount = (p->>'amount')::numeric, category = coalesce(p->>'category', '')
      where b.id = n and b.user_id = auth.uid()
      returning to_jsonb(b) into r;
      if not found then raise exception 'Monthly budget is unavailable'; end if;
      u := u || jsonb_build_object('budget_update', old_record);
    end if;
    records := records || jsonb_build_array(r);

  elsif p_type = 'set_savings_target' then
    n := nullif(p->>'goal_id', '')::uuid;
    if n is null then
      insert into goals (user_id, name, target, saved, deadline)
      values (auth.uid(), p->>'name', (p->>'target')::numeric, 0, (p->>'deadline')::date)
      returning to_jsonb(goals) into r;
      n := (r->>'id')::uuid;
      u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('goals', n)));
    else
      select jsonb_build_object('id', g.id, 'target', g.target, 'deadline', g.deadline)
      into old_record
      from goals g
      where g.id = n and g.user_id = auth.uid()
      for update;
      if not found then raise exception 'Savings goal is unavailable'; end if;

      update goals g
      set target = (p->>'target')::numeric, deadline = (p->>'deadline')::date
      where g.id = n and g.user_id = auth.uid() and g.saved <= (p->>'target')::numeric
      returning to_jsonb(g) into r;
      if not found then raise exception 'Savings goal is unavailable or the target is below the amount saved'; end if;
      u := u || jsonb_build_object('goal_target_update', old_record);
    end if;
    records := records || jsonb_build_array(r);
  end if;

  update copilot_actions set undo = u where id = p_id and user_id = auth.uid();
  return jsonb_build_object('id', p_id, 'type', p_type, 'records', records);
end
$$;

create or replace function copilot_undo(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  u jsonb;
  r jsonb;
begin
  update copilot_actions set undone = true
  where id = p_id and user_id = auth.uid() and not undone
  returning undo into u;
  if not found then raise exception 'Nothing to undo'; end if;

  for r in select * from jsonb_array_elements(u->'rows') loop
    execute format('delete from %I where id = $1 and user_id = auth.uid()', r->>0)
    using (r->>1)::uuid;
  end loop;
  if u ? 'scored' then
    update assessments set score = null, out_of = null where id = (u->>'scored')::uuid;
  end if;
  if u ? 'unit' then
    update units set cats = (u->>'cats')::numeric where id = (u->>'unit')::uuid;
  end if;
  if u ? 'goal' then
    update goals set saved = saved - (u->>'added')::numeric where id = (u->>'goal')::uuid;
  end if;
  if u ? 'budget_update' then
    update budgets
    set period = u->'budget_update'->>'period',
        starts = (u->'budget_update'->>'starts')::date,
        amount = (u->'budget_update'->>'amount')::numeric,
        category = u->'budget_update'->>'category'
    where id = (u->'budget_update'->>'id')::uuid and user_id = auth.uid();
  end if;
  if u ? 'goal_target_update' then
    update goals
    set target = (u->'goal_target_update'->>'target')::numeric,
        deadline = (u->'goal_target_update'->>'deadline')::date
    where id = (u->'goal_target_update'->>'id')::uuid and user_id = auth.uid();
  end if;
end
$$;

grant execute on function copilot_commit_finance(uuid, text, jsonb), copilot_undo(uuid) to authenticated;
