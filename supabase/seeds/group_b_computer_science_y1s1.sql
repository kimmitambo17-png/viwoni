-- Personalized seed: replace this UUID with your own Supabase Auth user ID.
-- Find it under Supabase Dashboard > Authentication > Users.
-- This inserts only missing weekly slots and leaves other timetable rows untouched.
-- Times use EAT (Africa/Nairobi); day_of_week is Sunday=0 through Saturday=6.
-- Group A streams and the crossed-out CTC 103 venue are intentionally excluded.
-- SZL 2111 (HIV AIDS) and HRD 2102 (Development Studies and Ethics) are online/SODEL.
-- They have no fixed day or time here, so they are not timetable_slots rows.
do $seed$
declare
  target_user_id_text text := 'b3d0fdd9-b66e-4796-87eb-2a76987f6daa';
  target_user_id uuid;
begin
  if target_user_id_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'Replace REPLACE_WITH_YOUR_AUTH_USER_UUID with your Supabase Auth user UUID.';
  end if;

  target_user_id := target_user_id_text::uuid;
  if not exists (select 1 from auth.users where id = target_user_id) then
    raise exception 'No Supabase Auth user exists with the supplied UUID.';
  end if;

  insert into public.timetable_slots (
    user_id, unit_code, unit_name, day_of_week, start_time, end_time, venue, lecturer
  )
  select
    target_user_id,
    seed.unit_code,
    seed.unit_name,
    seed.day_of_week,
    seed.start_time,
    seed.end_time,
    seed.venue,
    seed.lecturer
  from (values
    ('SMA 2100', 'Discrete Mathematics', 1, time '08:00', time '10:00', 'CLB 107', 'Dr. Barini'),
    ('ICS 2102 B', 'Introduction to Programming', 1, time '13:00', time '16:00', 'SCC 106', 'Kung''u'),
    ('ICS 2102', 'Introduction to Programming', 1, time '17:00', time '19:00', 'SCC 100', 'Kung''u'),
    ('ICS 2107', 'Internet Technologies', 2, time '07:00', time '09:00', 'CTC 02', 'Kagombe'),
    ('SMA 2104', 'Mathematics for Sciences', 2, time '13:00', time '16:00', '', 'Kiragu'),
    ('ICS 2100', 'Introduction to Computer Systems', 3, time '07:00', time '09:00', 'SCC 100', 'Ochongo'),
    ('ICS 2101', 'Computer Organisation', 3, time '09:00', time '11:00', 'H7 005', 'Ochongo'),
    ('ICS 2100', 'Introduction to Computer Systems', 3, time '11:00', time '13:00', 'CTC 01', ''),
    ('ICS 2101 B', 'Computer Organisation', 3, time '16:00', time '19:00', 'SCC 108', 'Ochongo'),
    ('SMA 2101', 'Calculus I', 4, time '07:00', time '10:00', 'CLB 106', 'Agutu'),
    ('ICS 2100 B', 'Introduction to Computer Systems', 4, time '10:00', time '13:00', 'SCC 108', ''),
    ('ICS 2107 B', 'Internet Technologies', 5, time '12:00', time '15:00', 'H7 029', 'Kagombe')
  ) as seed(unit_code, unit_name, day_of_week, start_time, end_time, venue, lecturer)
  where not exists (
    select 1
    from public.timetable_slots existing
    where existing.user_id = target_user_id
      and existing.unit_code = seed.unit_code
      and existing.day_of_week = seed.day_of_week
      and existing.start_time = seed.start_time
      and existing.end_time = seed.end_time
  );
end
$seed$;
