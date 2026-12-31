begin;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"full_name":"Asha"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com', '{"full_name":"Ben"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
create temp table t as select (create_trip('Goa', 'Goa', '2026-12-01', '2026-12-05', 'INR', 'k1')).id as id;
grant select on t to authenticated;
select add_member_by_email((select id from t), 'b@example.com');
create temp table a1 as select (create_itinerary_item((select id from t), 'Breakfast', 'activity', '2026-12-02', '08:00')).id as id;
create temp table a2 as select (create_itinerary_item((select id from t), 'Beach', 'activity', '2026-12-02', '10:00')).id as id;
create temp table a3 as select (create_itinerary_item((select id from t), 'Lunch', 'activity', '2026-12-02', null)).id as id;
grant select on a1, a2, a3 to authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
create temp table b1 as select (create_itinerary_item((select id from t), 'Fort', 'activity', '2026-12-02', '12:00')).id as id;
grant select on b1 to authenticated;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select is(apply_itinerary_times((select id from t), '2026-12-02', jsonb_build_array(
  jsonb_build_object('id', (select id from a2), 'version', 1, 'start', '09:25', 'end', null))), 1, 'US-04 the owner shifts a plan''s time');
select is((select start_time::text from itinerary_items where id = (select id from a2)), '09:25:00', 'US-04 the new time is saved');
select is((select version from itinerary_items where id = (select id from a2)), 2, 'US-04 a shifted plan''s version goes up');
select throws_ok($$ select apply_itinerary_times((select id from t), '2026-12-02', jsonb_build_array(
  jsonb_build_object('id', (select id from a2), 'version', 1, 'start', '11:00', 'end', null))) $$, 'P0001', 'stale_order', 'US-04 an out-of-date version is rejected');
select is(apply_itinerary_times((select id from t), '2026-12-02', jsonb_build_array(
  jsonb_build_object('id', (select id from a3), 'version', 1, 'start', '13:00', 'end', null))), 0, 'US-04 a plan without a time is never given one');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select is(apply_itinerary_times((select id from t), '2026-12-02', jsonb_build_array(
  jsonb_build_object('id', (select id from a1), 'version', 1, 'start', '07:00', 'end', null))), 0, 'US-04 a member cannot shift a plan someone else added');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c"}';
select throws_ok($$ select apply_itinerary_times((select id from t), '2026-12-02', '[]') $$, '42501', null, 'US-04 someone outside the trip cannot shift times');

select * from finish();
rollback;
