begin;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"full_name":"Asha"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com', '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@example.com', '{"full_name":"Cy"}'),
  ('00000000-0000-0000-0000-00000000000d', 'd@example.com', '{"full_name":"Dee"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
create temp table t as select (create_trip('Goa', 'Goa', '2026-12-01', '2026-12-05', 'INR', 'k1')).id as id;
create temp table other_trip as select (create_trip('Elsewhere', 'X', '2026-12-01', '2026-12-05', 'INR', 'k2')).id as id;
create temp table tok as select create_invite((select id from t)) as v;
grant select on t, other_trip, tok to authenticated;
create temp table asha as select my_member_id((select id from t)) as id;
create temp table guest as select (add_guest_member((select id from t), 'Rahul')).id as id;
grant select on asha, guest to authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select accept_invite((select v from tok));
create temp table ben as select my_member_id((select id from t)) as id;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c"}';
select accept_invite((select v from tok));
grant select on ben to authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';

-- Asha pays 1500 split with Ben and Cy (500 each); Ben pays 10 split with Cy (5 each). Pair by pair Ben owes Asha 500,
-- while overall Ben owes only 495, because Cy owes Ben 5. The list in the app shows the pair, so 500 must be recordable.
create temp table cy as select id from trip_members where trip_id = (select id from t) and user_id = '00000000-0000-0000-0000-00000000000c';
grant select on cy to authenticated;
select create_expense((select id from t), 'Hotel', 1500, '2026-12-02', jsonb_build_array(
  jsonb_build_object('member_id', (select id from asha), 'owed_minor', 500),
  jsonb_build_object('member_id', (select id from ben), 'owed_minor', 500),
  jsonb_build_object('member_id', (select id from cy), 'owed_minor', 500)), 'k-e');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select create_expense((select id from t), 'Water', 10, '2026-12-02', jsonb_build_array(
  jsonb_build_object('member_id', (select id from ben), 'owed_minor', 5),
  jsonb_build_object('member_id', (select id from cy), 'owed_minor', 5)), 'k-w');

select is((select net_minor::int from trip_member_balances where member_id = (select id from ben)), -495, '5.5 overall Ben owes less than the pair shows');
select throws_ok($$ select create_settlement((select id from t), (select id from ben), (select id from asha), 501, 'p1') $$, 'P0001', 'exceeds_outstanding_debt',
  '5.5 more than the pair owes is still rejected');
select lives_ok($$ select create_settlement((select id from t), (select id from ben), (select id from asha), 500, 'p2') $$,
  '5.5 the amount one person owes another can be recorded');
select throws_ok($$ select create_settlement((select id from t), (select id from ben), (select id from asha), 1, 'p3') $$, 'P0001', 'exceeds_outstanding_debt',
  '5.5 once paid, the pair owes nothing more');
select is((select coalesce(sum(net_minor), 0)::int from trip_member_balances where trip_id = (select id from t)), 0, '5.5 balances still sum to zero');

select * from finish();
rollback;
