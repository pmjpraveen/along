begin;
select plan(9);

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
create temp table a3 as select (create_itinerary_item((select id from t), 'Dinner', 'activity', '2026-12-02', '19:00')).id as id;
grant select on a1, a2, a3 to authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
create temp table b1 as select (create_itinerary_item((select id from t), 'Fort', 'activity', '2026-12-03', '09:00')).id as id;
create temp table b2 as select (create_itinerary_item((select id from t), 'Market', 'activity', '2026-12-03', '11:00')).id as id;
grant select on b1, b2 to authenticated;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select lives_ok($$ select reorder_itinerary_day((select id from t), '2026-12-02', array[(select id from a3), (select id from a1), (select id from a2)]) $$, 'US-04 the owner rearranges a day');
select is((select string_agg(title || '@' || start_time::text, ',' order by start_time) from itinerary_items where trip_id = (select id from t) and day_date = '2026-12-02'),
  'Dinner@08:00:00,Breakfast@10:00:00,Beach@19:00:00', 'US-04 the plans take the day''s time slots in the new order');
select is((select version from itinerary_items where id = (select id from a3)), 2, 'US-04 a moved plan''s version goes up');
select throws_ok($$ select reorder_itinerary_day((select id from t), '2026-12-02', array[(select id from a3), (select id from a1)]) $$, 'P0001', 'stale_order', 'US-04 a list missing a plan is rejected as stale');
select throws_ok($$ select reorder_itinerary_day((select id from t), '2026-12-02', array[(select id from a3), (select id from a1), (select id from b1)]) $$, 'P0001', 'stale_order', 'US-04 a plan from another day is rejected');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select throws_ok($$ select reorder_itinerary_day((select id from t), '2026-12-02', array[(select id from a2), (select id from a1), (select id from a3)]) $$, '42501', null, 'US-04 a member cannot move plans someone else added');
select lives_ok($$ select reorder_itinerary_day((select id from t), '2026-12-03', array[(select id from b2), (select id from b1)]) $$, 'US-04 a member rearranges their own plans');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c"}';
select throws_ok($$ select reorder_itinerary_day((select id from t), '2026-12-03', array[(select id from b1), (select id from b2)]) $$, '42501', null, 'US-04 someone outside the trip cannot rearrange');

set local role anon;
select throws_ok($$ select reorder_itinerary_day((select id from t), '2026-12-03', array[(select id from b1), (select id from b2)]) $$, '42501', null, 'US-04 signed-out callers cannot rearrange');

select * from finish();
rollback;
