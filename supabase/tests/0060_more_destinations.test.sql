begin;
select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"full_name":"Asha"}');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';

select is((create_trip('Coast', 'Hubli', '2026-12-24', '2026-12-26', 'INR', 'k1', array['Gokarna', ' Yana ', 'gokarna', 'Hubli', '', 'Honnavar'])).more_destinations,
  array['Gokarna', 'Yana', 'Honnavar'], 'extra places are trimmed, kept in order, and never repeat each other or the main one');
select is((create_trip('Goa', 'Goa', '2026-12-01', '2026-12-05', 'INR', 'k2')).more_destinations, '{}'::text[], 'a trip made the old way has no extra places');
select is((create_trip('Coast', 'Hubli', '2026-12-24', '2026-12-26', 'INR', 'k1', array['Elsewhere'])).more_destinations, array['Gokarna', 'Yana', 'Honnavar'], 'a retry with the same key returns the trip already made');
select is((select count(*)::int from trips where idempotency_key = 'k1'), 1, 'and makes no second trip');
select throws_ok($$ select create_trip('Big', 'A', '2026-12-01', '2026-12-05', 'INR', 'k3', array['b','c','d','e','f','g','h','i','j','k']) $$, '23514', null, 'more than nine extra places are refused');
select throws_ok($$ select create_trip('Long', 'A', '2026-12-01', '2026-12-05', 'INR', 'k4', array[repeat('x', 901)]) $$, '23514', null, 'extra places that are far too long are refused');

select * from finish();
rollback;
