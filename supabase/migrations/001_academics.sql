create table units (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  year int not null check (year between 1 and 4),
  semester int not null check (semester between 1 and 2),
  code text not null, name text not null, notes text not null default '',
  target numeric check (target between 0 and 100),
  assignments numeric check (assignments between 0 and 100),
  cats numeric check (cats between 0 and 100),
  exam numeric check (exam between 0 and 100),
  unique (id, user_id)
);
create table topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  unit_id uuid not null, title text not null, done boolean not null default false,
  foreign key (unit_id, user_id) references units (id, user_id) on delete cascade
);
create table assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  unit_id uuid not null, kind text not null, title text not null, due date not null, plan text not null default '',
  foreign key (unit_id, user_id) references units (id, user_id) on delete cascade
);
alter table units enable row level security;
alter table topics enable row level security;
alter table assessments enable row level security;
create policy own on units using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on topics using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on assessments using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on units, topics, assessments to authenticated;

insert into storage.buckets (id, name, public) values ('papers', 'papers', false);
create policy own_papers on storage.objects for all to authenticated
  using (bucket_id = 'papers' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'papers' and (storage.foldername(name))[1] = auth.uid()::text);
