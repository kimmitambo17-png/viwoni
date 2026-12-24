drop function if exists copilot_commit(uuid, text, jsonb);

create function copilot_commit(p_id uuid, p_type text, p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  x jsonb;
  n uuid;
  r jsonb;
  old_cats numeric;
  u jsonb := '{"rows":[]}';
  records jsonb := '[]';
begin
  if auth.uid() is null then raise exception 'An authenticated user is required'; end if;

  insert into copilot_actions (id, user_id, type) values (p_id, auth.uid(), p_type);

  if p_type = 'create_unit' then
    if exists (
      select 1 from units
      where regexp_replace(lower(code), '[^a-z0-9]', '', 'g')
        = regexp_replace(lower(p->>'code'), '[^a-z0-9]', '', 'g')
    ) then
      raise exception 'A unit with that code already exists';
    end if;
    insert into units (user_id, year, semester, code, name, notes, target, assignments, cats, exam)
    values (
      auth.uid(), (p->>'year')::integer, (p->>'semester')::integer, p->>'code', p->>'name',
      p->>'notes', (p->>'target')::numeric, (p->>'assignments')::numeric,
      (p->>'cats')::numeric, (p->>'exam')::numeric
    )
    returning to_jsonb(units) into r;
    n := (r->>'id')::uuid;
    u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('units', n)));
    records := records || jsonb_build_array(r);

  elsif p_type = 'record_assessment' then
    select cats into old_cats from units where id = (p->>'unit_id')::uuid;
    if not found then raise exception 'Unit not found'; end if;
    u := u || jsonb_build_object('unit', p->>'unit_id', 'cats', old_cats);
    n := nullif(p->>'assessment_id', '')::uuid;
    if n is null then
      insert into assessments (user_id, unit_id, kind, title, due, score, out_of, source)
      values (auth.uid(), (p->>'unit_id')::uuid, 'CAT', p->>'title', (p->>'due')::date, (p->>'score')::numeric, (p->>'out_of')::numeric, 'copilot')
      returning to_jsonb(assessments) into r;
      n := (r->>'id')::uuid;
      u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('assessments', n)));
    else
      update assessments as a set score = (p->>'score')::numeric, out_of = (p->>'out_of')::numeric
      where a.id = n and a.unit_id = (p->>'unit_id')::uuid and a.score is null
      returning to_jsonb(a) into r;
      if not found then raise exception 'That CAT already has a score or is unavailable'; end if;
      u := u || jsonb_build_object('scored', n);
    end if;
    records := records || jsonb_build_array(r);
    update units as un set cats = (p->>'cats')::numeric where un.id = (p->>'unit_id')::uuid
    returning to_jsonb(un) into r;
    if not found then raise exception 'Unit is unavailable'; end if;
    records := records || jsonb_build_array(r);

  elsif p_type = 'create_reminder_and_study_plan' then
    for x in select value from jsonb_array_elements(p->'tasks') as item(value) loop
      insert into tasks (user_id, title, kind, date, time, source)
      select auth.uid(), x->>'title', x->>'kind', (x->>'date')::date, (x->>'time')::time, 'copilot'
      where not exists (
        select 1 from tasks t where t.title = x->>'title' and t.date = (x->>'date')::date
      )
      returning to_jsonb(tasks) into r;
      if not found then raise exception 'That task already exists. Nothing was changed'; end if;
      n := (r->>'id')::uuid;
      u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('tasks', n)));
      records := records || jsonb_build_array(r);
    end loop;
    if jsonb_typeof(p->'assessment') = 'object' then
      insert into assessments (user_id, unit_id, kind, title, due, source)
      values (auth.uid(), (p#>>'{assessment,unit_id}')::uuid, 'CAT', p#>>'{assessment,title}', (p#>>'{assessment,due}')::date, 'copilot')
      returning to_jsonb(assessments) into r;
      n := (r->>'id')::uuid;
      u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('assessments', n)));
      records := records || jsonb_build_array(r);
    end if;

  elsif p_type = 'budget_and_save_income' then
    insert into incomes (user_id, date, amount, payer)
    values (auth.uid(), (p->>'date')::date, (p->>'amount')::numeric, p->>'from')
    returning to_jsonb(incomes) into r;
    n := (r->>'id')::uuid;
    u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('incomes', n)));
    records := records || jsonb_build_array(r);
    for x in select value from jsonb_array_elements(p->'budgets') as item(value) loop
      insert into budgets (user_id, period, starts, amount, category, source)
      values (auth.uid(), 'semester', (p->>'date')::date, (x->>'amount')::numeric, x->>'category', 'copilot')
      returning to_jsonb(budgets) into r;
      n := (r->>'id')::uuid;
      u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('budgets', n)));
      records := records || jsonb_build_array(r);
    end loop;
    x := p->'saving';
    if jsonb_typeof(x) = 'object' then
      n := nullif(x->>'goal_id', '')::uuid;
      if n is null then
        insert into goals (user_id, name, target, saved, deadline)
        values (auth.uid(), x->>'name', (x->>'amount')::numeric, (x->>'amount')::numeric, (x->>'deadline')::date)
        returning to_jsonb(goals) into r;
        n := (r->>'id')::uuid;
        u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('goals', n)));
      else
        update goals as g set saved = g.saved + (x->>'amount')::numeric where g.id = n
        returning to_jsonb(g) into r;
        if not found then raise exception 'Savings goal is unavailable'; end if;
        u := u || jsonb_build_object('goal', n, 'added', x->'amount');
      end if;
      records := records || jsonb_build_array(r);
    end if;
  else
    raise exception 'Unknown action';
  end if;

  update copilot_actions set undo = u where id = p_id;
  return jsonb_build_object('id', p_id, 'type', p_type, 'records', records);
end
$$;

grant execute on function copilot_commit(uuid, text, jsonb) to authenticated;
