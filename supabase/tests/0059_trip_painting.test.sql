begin;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"full_name":"Asha"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com', '{"full_name":"Ben"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
create temp table t as select (create_trip('Goa', 'Goa', '2026-12-01', '2026-12-05', 'INR', 'k1')).id as id;
grant select on t to authenticated;

select lives_ok($$ select claim_trip_painting((select id from t)) $$, 'the owner claims a painting');
select lives_ok($$ select claim_trip_painting((select id from t)) from generate_series(1, 5) $$, 'up to 6 paintings a day are allowed');
select throws_ok($$ select claim_trip_painting((select id from t)) $$, 'P0001', 'painting_limit', 'the 7th painting in a day is refused');
select lives_ok($$ select set_trip_painting((select id from t), (select id::text from t) || '/painting-1.png') $$, 'the owner sets the painting');
select is((select painting_path from trips where id = (select id from t)), (select id::text from t) || '/painting-1.png', 'it is stored on the trip');
select throws_ok($$ select set_trip_painting((select id from t), 'other-trip/painting-1.png') $$, '22023', null, 'a file outside the trip folder is refused');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select throws_ok($$ select claim_trip_painting((select id from t)) $$, '42501', null, 'someone outside the trip cannot paint it');
select throws_ok($$ select set_trip_painting((select id from t), (select id::text from t) || '/painting-2.png') $$, '42501', null, 'someone outside the trip cannot set its painting');
select is((select count(*)::int from trip_paintings), 0, 'the usage table cannot be read directly');

select * from finish();
rollback;
