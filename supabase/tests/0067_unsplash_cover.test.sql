begin;
select plan(4);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"full_name":"Asha"}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@example.com', '{"full_name":"Cy"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
create temp table t as select (create_trip('Goa', 'Goa, India', '2020-12-01', '2020-12-05', 'INR', 'k1')).id as id;
grant select on t to authenticated;

select is((set_trip_cover((select id from t), 'https://images.unsplash.com/photo-1?w=1080')).cover_url, 'https://images.unsplash.com/photo-1?w=1080', 'US-01 the owner sets an Unsplash photo as the cover');
select throws_ok($$ select set_trip_cover((select id from t), 'https://evil.example/a.jpg') $$, '22023', null, 'US-01 no other address is accepted');
select throws_ok($$ select set_trip_cover((select id from t), 'https://images.unsplash.com.evil.example/a.jpg') $$, '22023', null, 'US-01 a look-alike host is refused');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c"}';
select throws_ok($$ select set_trip_cover((select id from t), 'https://images.unsplash.com/photo-2') $$, '42501', null, 'US-01 an outsider cannot set a cover');

select * from finish();
rollback;
