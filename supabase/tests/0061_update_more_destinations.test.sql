begin;
select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"full_name":"Asha"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com', '{"full_name":"Ben"}');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
create temp table t as select (create_trip('Coast', 'Hubli', '2026-12-24', '2026-12-26', 'INR', 'k1', array['Gokarna'])).id as id;
grant select on t to authenticated;

select is((update_trip_details((select id from t), 1, 'Coast', 'Hubli', null, array['Yana', ' Gokarna ', 'yana', 'Hubli'])).more_destinations, array['Yana', 'Gokarna'], 'the owner sets the other places: trimmed, in order, no repeats, never the main one');
select is((update_trip_details((select id from t), 2, 'Coast 2', 'Hubli', null)).more_destinations, array['Yana', 'Gokarna'], 'leaving the list out keeps the other places');
select is((update_trip_details((select id from t), 3, 'Coast 2', 'Sirsi', null, '{}')).more_destinations, '{}'::text[], 'an empty list clears them');
select throws_ok($$ select update_trip_details((select id from t), 3, 'x', 'Hubli', null, array['a']) $$, 'P0001', 'stale_version', 'a stale version is refused');
select throws_ok($$ select update_trip_details((select id from t), 4, 'x', 'Hubli', null, array['b','c','d','e','f','g','h','i','j','k']) $$, '23514', null, 'more than nine other places are refused');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select throws_ok($$ select update_trip_details((select id from t), 4, 'x', 'Hubli', null, array['a']) $$, '42501', null, 'someone who is not the owner cannot change them');

select * from finish();
rollback;
