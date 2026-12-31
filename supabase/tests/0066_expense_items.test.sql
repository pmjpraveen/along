begin;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"full_name":"Asha"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com', '{"full_name":"Ben"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
create temp table t as select (create_trip('Goa', 'Goa', '2026-12-01', '2026-12-05', 'INR', 'k1')).id as id;
create temp table asha as select my_member_id((select id from t)) as id;
grant select on t, asha to authenticated;
create temp table one as select jsonb_build_array(jsonb_build_object('member_id', (select id from asha), 'owed_minor', 115500)) as v;
grant select on one to authenticated;
create temp table its as select '[{"name":"Fish thali","amount_minor":62000},{"name":"Prawn fry","amount_minor":48000}]'::jsonb as v;
grant select on its to authenticated;

create temp table ex as select (create_expense((select id from t), 'Beach shack', 115500, '2026-12-02', (select v from one), 'k-a', null, 'equal', (select v from its))).id as id;
grant select on ex to authenticated;
select is((select jsonb_array_length(items) from expenses where id = (select id from ex)), 2, '6.1 an expense keeps the items of its bill');
select is((select items -> 0 ->> 'name' from expenses where id = (select id from ex)), 'Fish thali', '6.1 in the order they were read');

-- the same idempotency key returns the first expense and adds no second row
select is((create_expense((select id from t), 'Beach shack', 115500, '2026-12-02', (select v from one), 'k-a', null, 'equal', (select v from its))).id, (select id from ex), '6.1 a retry returns the same expense');
select is((select count(*)::int from expenses where trip_id = (select id from t)), 1, '6.1 and adds no second row');

-- an expense without items stores none
select is((select items from expenses where id = (create_expense((select id from t), 'Cab', 115500, '2026-12-02', (select v from one), 'k-b')).id), null, '6.1 no items is stored as null');

-- the shape is enforced by the database
select throws_ok($$ select create_expense((select id from t), 'Bad', 115500, '2026-12-02', (select v from one), 'k-c', null, 'equal', '[{"name":"","amount_minor":100}]') $$, '23514', null, '6.1 an item without a name is rejected');
select throws_ok($$ select create_expense((select id from t), 'Bad', 115500, '2026-12-02', (select v from one), 'k-d', null, 'equal', '[{"name":"Tea","amount_minor":1.5}]') $$, '23514', null, '6.1 a fractional amount is rejected');

-- editing: null keeps the items, an empty list clears them
select update_expense((select id from ex), 1, 'Beach shack', 115500, '2026-12-02', (select v from one));
select is((select jsonb_array_length(items) from expenses where id = (select id from ex)), 2, '6.1 an edit that sends no items keeps them');
select update_expense((select id from ex), 2, 'Beach shack', 115500, '2026-12-02', (select v from one), null, 'equal', '[]');
select is((select items from expenses where id = (select id from ex)), null, '6.1 an empty list clears them');

select * from finish();
rollback;
