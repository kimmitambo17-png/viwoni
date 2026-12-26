create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device_label text not null default '',
  created_at timestamptz not null default now()
);

create table timetable_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  unit_code text not null,
  unit_name text not null,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  venue text not null default '',
  lecturer text not null default '',
  reminder_minutes_before smallint not null default 30 check (reminder_minutes_before in (20, 30, 45, 60)),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (end_time > start_time)
);

create table class_confirmations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  slot_id uuid not null,
  class_date date not null,
  status text not null default 'pending' check (status in ('confirmed', 'cancelled', 'pending')),
  notified_at timestamptz,
  unique (slot_id, class_date),
  foreign key (slot_id, user_id) references timetable_slots (id, user_id) on delete cascade
);

create table notification_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  evening_checkin_time time not null default '21:00',
  default_class_lead_min smallint not null default 30 check (default_class_lead_min in (20, 30, 45, 60)),
  notify_assignments boolean not null default true,
  notify_exams boolean not null default true,
  notify_events boolean not null default true,
  notify_classes boolean not null default true,
  notify_unconfirmed_classes boolean not null default false,
  updated_at timestamptz not null default now()
);

create table notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  notification_key text not null,
  status text not null default 'sent' check (status in ('pending', 'sent')),
  sent_at timestamptz not null default now(),
  unique (user_id, notification_key)
);

alter table push_subscriptions enable row level security;
alter table timetable_slots enable row level security;
alter table class_confirmations enable row level security;
alter table notification_preferences enable row level security;
alter table notification_deliveries enable row level security;

create policy own_push_subscriptions on push_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_timetable_slots on timetable_slots
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_class_confirmations on class_confirmations
  for all to authenticated using (
    user_id = auth.uid()
    and exists (
      select 1 from timetable_slots s
      where s.id = class_confirmations.slot_id and s.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from timetable_slots s
      where s.id = class_confirmations.slot_id and s.user_id = auth.uid()
    )
  );
create policy own_notification_preferences on notification_preferences
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on push_subscriptions, timetable_slots, class_confirmations, notification_preferences to authenticated;
grant select, insert, update, delete on notification_deliveries to service_role;

create index timetable_slots_schedule_idx on timetable_slots (day_of_week, active, start_time);
create index class_confirmations_date_idx on class_confirmations (class_date, status);
create index notification_deliveries_sent_at_idx on notification_deliveries (sent_at);
