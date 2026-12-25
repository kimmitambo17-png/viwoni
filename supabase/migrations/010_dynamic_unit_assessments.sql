create table unit_assessments (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references units (id) on delete cascade,
  title text not null,
  category text not null check (category in ('cat', 'assignment', 'project', 'lab', 'exam')),
  max_score numeric not null default 30 check (max_score > 0),
  weight numeric not null default 0 check (weight between 0 and 100),
  due_date timestamptz,
  order_index int not null default 0,
  created_at timestamptz not null default now()
);

create table assessment_scores (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references unit_assessments (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  score numeric check (score is null or score >= 0),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (assessment_id, user_id)
);

alter table unit_assessments enable row level security;
alter table assessment_scores enable row level security;

create policy own_unit_assessments on unit_assessments
  for all to authenticated
  using (exists (
    select 1 from units u where u.id = unit_assessments.unit_id and u.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from units u where u.id = unit_assessments.unit_id and u.user_id = auth.uid()
  ));

create policy own_assessment_scores on assessment_scores
  for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from unit_assessments ua
      join units u on u.id = ua.unit_id
      where ua.id = assessment_scores.assessment_id and u.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from unit_assessments ua
      join units u on u.id = ua.unit_id
      where ua.id = assessment_scores.assessment_id and u.user_id = auth.uid()
    )
  );

grant select, insert, update, delete on unit_assessments, assessment_scores to authenticated;
create index unit_assessments_unit_order_idx on unit_assessments (unit_id, order_index);
create index assessment_scores_user_idx on assessment_scores (user_id);

create function check_assessment_score_max()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  assessment_max numeric;
begin
  select max_score into assessment_max
  from unit_assessments
  where id = new.assessment_id;
  if not found then raise exception 'Assessment is unavailable'; end if;
  if new.score is not null and new.score > assessment_max then
    raise exception 'Score cannot exceed the assessment maximum';
  end if;
  return new;
end
$$;

create trigger assessment_score_max
before insert or update of assessment_id, score on assessment_scores
for each row execute function check_assessment_score_max();

create function check_assessment_max_for_scores()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if exists (
    select 1 from assessment_scores s
    where s.assessment_id = new.id and s.score > new.max_score
  ) then raise exception 'Maximum score cannot be lower than an already recorded score'; end if;
  return new;
end
$$;

create trigger assessment_max_for_scores
before update of max_score on unit_assessments
for each row execute function check_assessment_max_for_scores();

with legacy as (
  select
    a.*,
    case lower(a.kind)
      when 'cat' then 'cat'
      when 'assignment' then 'assignment'
      when 'project' then 'project'
      when 'lab' then 'lab'
      when 'exam' then 'exam'
    end as new_category,
    case lower(a.kind)
      when 'cat' then 'cats'
      when 'exam' then 'exam'
      else 'assignments'
    end as weight_group
  from assessments a
  where lower(a.kind) in ('cat', 'assignment', 'project', 'lab', 'exam')
), ranked as (
  select
    legacy.*,
    count(*) over (partition by unit_id, weight_group) as group_count,
    row_number() over (partition by unit_id order by due, id) - 1 as item_order
  from legacy
)
insert into unit_assessments (
  id, unit_id, title, category, max_score, weight, due_date, order_index
)
select
  r.id,
  r.unit_id,
  r.title,
  r.new_category,
  coalesce(nullif(r.out_of, 0), 30),
  coalesce(case r.weight_group
    when 'cats' then u.cats
    when 'assignments' then u.assignments
    when 'exam' then u.exam
  end, 0) / nullif(r.group_count, 0),
  r.due::timestamptz,
  r.item_order
from ranked r
join units u on u.id = r.unit_id;

insert into unit_assessments (unit_id, title, category, max_score, weight, order_index)
select u.id, p.title, p.category, p.max_score, p.weight, p.order_index
from units u
cross join lateral (values
  ('cats', 'CAT 1', 'cat', 30::numeric, u.cats, 0),
  ('assignments', 'Assignment', 'assignment', 30::numeric, u.assignments, 1),
  ('exam', 'Main Exam', 'exam', 100::numeric, u.exam, 2)
) as p(weight_group, title, category, max_score, weight, order_index)
where coalesce(p.weight, 0) > 0
  and not exists (
    select 1
    from unit_assessments ua
    where ua.unit_id = u.id
      and (
        (p.weight_group = 'cats' and ua.category = 'cat')
        or (p.weight_group = 'assignments' and ua.category in ('assignment', 'project', 'lab'))
        or (p.weight_group = 'exam' and ua.category = 'exam')
      )
  );

insert into assessment_scores (assessment_id, user_id, score, completed, updated_at)
select ua.id, a.user_id, a.score, true, now()
from assessments a
join unit_assessments ua on ua.id = a.id
where a.score is not null;

alter table units drop column assignments, drop column cats, drop column exam;

create or replace function copilot_commit(p_id uuid, p_type text, p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  x jsonb;
  n uuid;
  r jsonb;
  old_config jsonb;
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
    ) then raise exception 'A unit with that code already exists'; end if;
    insert into units (user_id, year, semester, code, name, notes, target)
    values (auth.uid(), (p->>'year')::integer, (p->>'semester')::integer, p->>'code', p->>'name', p->>'notes', (p->>'target')::numeric)
    returning to_jsonb(units) into r;
    n := (r->>'id')::uuid;
    u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('units', n)));
    records := records || jsonb_build_array(r);

  elsif p_type = 'configure_unit_assessments' then
    perform 1 from units where id = (p->>'unit_id')::uuid and user_id = auth.uid() for update;
    if not found then raise exception 'Unit is unavailable'; end if;
    select coalesce(jsonb_agg(
      to_jsonb(ua) || jsonb_build_object('assessment_scores', coalesce((
        select jsonb_agg(to_jsonb(s)) from assessment_scores s where s.assessment_id = ua.id
      ), '[]'::jsonb))
    ), '[]'::jsonb)
    into old_config
    from unit_assessments ua
    where ua.unit_id = (p->>'unit_id')::uuid;
    u := u || jsonb_build_object('assessment_config', jsonb_build_object(
      'unit_id', p->>'unit_id', 'assessments', old_config
    ));
    delete from unit_assessments where unit_id = (p->>'unit_id')::uuid;
    for x in select value from jsonb_array_elements(p->'assessments') as item(value) loop
      insert into unit_assessments (unit_id, title, category, max_score, weight, due_date, order_index)
      values (
        (p->>'unit_id')::uuid, x->>'title', x->>'category', (x->>'max_score')::numeric,
        (x->>'weight')::numeric, nullif(x->>'due_date', '')::timestamptz, (x->>'order_index')::integer
      )
      returning to_jsonb(unit_assessments) into r;
      records := records || jsonb_build_array(r);
    end loop;

  elsif p_type = 'record_assessment' then
    if not exists (
      select 1 from unit_assessments ua
      join units un on un.id = ua.unit_id
      where ua.id = (p->>'assessment_id')::uuid
        and ua.unit_id = (p->>'unit_id')::uuid
        and un.user_id = auth.uid()
    ) then raise exception 'Assessment is unavailable'; end if;
    if exists (
      select 1 from assessment_scores
      where assessment_id = (p->>'assessment_id')::uuid and user_id = auth.uid() and score is not null
    ) then raise exception 'That assessment already has a score'; end if;
    insert into assessment_scores (assessment_id, user_id, score, completed)
    values ((p->>'assessment_id')::uuid, auth.uid(), (p->>'score')::numeric, true)
    returning to_jsonb(assessment_scores) into r;
    n := (r->>'id')::uuid;
    u := jsonb_set(u, '{rows}', u->'rows' || jsonb_build_array(jsonb_build_array('assessment_scores', n)));
    records := records || jsonb_build_array(r);

  elsif p_type = 'create_reminder_and_study_plan' then
    for x in select value from jsonb_array_elements(p->'tasks') as item(value) loop
      insert into tasks (user_id, title, kind, date, time, source)
      select auth.uid(), x->>'title', x->>'kind', (x->>'date')::date, (x->>'time')::time, 'copilot'
      where not exists (select 1 from tasks t where t.title = x->>'title' and t.date = (x->>'date')::date)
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
        update goals g set saved = g.saved + (x->>'amount')::numeric
        where g.id = n and g.user_id = auth.uid()
        returning to_jsonb(g) into r;
        if not found then raise exception 'Savings goal is unavailable'; end if;
        u := u || jsonb_build_object('goal', n, 'added', x->'amount');
      end if;
      records := records || jsonb_build_array(r);
    end if;
  else
    raise exception 'Unknown action';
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
  assessment jsonb;
  score_record jsonb;
begin
  update copilot_actions set undone = true
  where id = p_id and user_id = auth.uid() and not undone
  returning undo into u;
  if not found then raise exception 'Nothing to undo'; end if;

  for r in select * from jsonb_array_elements(u->'rows') loop
    if r->>0 = 'assessment_scores' then
      delete from assessment_scores where id = (r->>1)::uuid and user_id = auth.uid();
    else
      execute format('delete from %I where id = $1 and user_id = auth.uid()', r->>0)
      using (r->>1)::uuid;
    end if;
  end loop;
  if u ? 'scored' then
    update assessments set score = null, out_of = null where id = (u->>'scored')::uuid and user_id = auth.uid();
  end if;
  if u ? 'assessment_config' then
    delete from unit_assessments where unit_id = (u#>>'{assessment_config,unit_id}')::uuid;
    for assessment in
      select value from jsonb_array_elements(u#>'{assessment_config,assessments}') as item(value)
    loop
      insert into unit_assessments (
        id, unit_id, title, category, max_score, weight, due_date, order_index, created_at
      ) values (
        (assessment->>'id')::uuid,
        (assessment->>'unit_id')::uuid,
        assessment->>'title',
        assessment->>'category',
        (assessment->>'max_score')::numeric,
        (assessment->>'weight')::numeric,
        nullif(assessment->>'due_date', '')::timestamptz,
        (assessment->>'order_index')::integer,
        (assessment->>'created_at')::timestamptz
      );
      for score_record in
        select value from jsonb_array_elements(coalesce(assessment->'assessment_scores', '[]'::jsonb)) as score_item(value)
      loop
        insert into assessment_scores (id, assessment_id, user_id, score, completed, updated_at)
        values (
          (score_record->>'id')::uuid,
          (assessment->>'id')::uuid,
          (score_record->>'user_id')::uuid,
          nullif(score_record->>'score', '')::numeric,
          coalesce((score_record->>'completed')::boolean, false),
          (score_record->>'updated_at')::timestamptz
        );
      end loop;
    end loop;
  end if;
  if u ? 'goal' then
    update goals set saved = saved - (u->>'added')::numeric where id = (u->>'goal')::uuid and user_id = auth.uid();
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
