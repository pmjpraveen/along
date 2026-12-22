-- A trip can visit several places. destination_name stays the main one (header, painting, passport stamp); the rest are listed here in the
-- order they were added, never repeating the main one or each other.
alter table trips
  add column more_destinations text[] not null default '{}',
  add constraint trips_more_destinations_size check (cardinality(more_destinations) <= 9 and char_length(array_to_string(more_destinations, '')) <= 900);

drop function create_trip(text, text, date, date, char, text);
create function create_trip(
  p_name text, p_destination text, p_start date, p_end date,
  p_currency char(3), p_idempotency_key text, p_more_destinations text[] default '{}'
) returns trips
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_trip trips;
  v_user users;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_idempotency_key is null or length(trim(p_idempotency_key)) = 0 then
    raise exception 'idempotency key required' using errcode = '22023';
  end if;

  insert into trips (created_by_user_id, name, destination_name, more_destinations, start_date, end_date, primary_currency, idempotency_key)
  values (v_uid, trim(p_name), trim(p_destination),
    array(select d from (
      select btrim(x) as d, min(o) as o from unnest(coalesce(p_more_destinations, '{}')) with ordinality as u(x, o)
      where btrim(x) <> '' and lower(btrim(x)) <> lower(btrim(p_destination)) group by btrim(x)
    ) q order by o),
    p_start, p_end, p_currency, p_idempotency_key)
  on conflict (created_by_user_id, idempotency_key) where idempotency_key is not null do nothing
  returning * into v_trip;

  if v_trip.id is null then
    select * into v_trip from trips where created_by_user_id = v_uid and idempotency_key = p_idempotency_key;
    return v_trip;
  end if;

  select * into v_user from users where id = v_uid;
  insert into trip_members (trip_id, user_id, display_name, avatar_url, membership_type, role, status, joined_at)
  values (v_trip.id, v_uid, v_user.display_name, v_user.avatar_url, 'registered', 'owner', 'active', now());
  return v_trip;
end $$;
revoke execute on function create_trip from public, anon;
grant execute on function create_trip to authenticated;
