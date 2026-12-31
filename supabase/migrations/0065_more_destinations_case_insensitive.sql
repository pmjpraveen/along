-- Fix for 0060/0061: the other places were de-duplicated case-sensitively, so "Gokarna" and "gokarna" both stayed. They are now the same place
-- (the first spelling wins), as the comment on more_destinations says. Same signatures, so the grants stay.
create or replace function create_trip(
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
      select (array_agg(btrim(x) order by o))[1] as d, min(o) as o from unnest(coalesce(p_more_destinations, '{}')) with ordinality as u(x, o)
      where btrim(x) <> '' and lower(btrim(x)) <> lower(btrim(p_destination)) group by lower(btrim(x))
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
create or replace function update_trip_details(p_trip uuid, p_version int, p_name text, p_destination text, p_description text, p_more_destinations text[] default null) returns trips
language plpgsql security definer set search_path = public as $$
declare v_trip trips;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not is_trip_owner(p_trip) then raise exception 'only the owner can change the trip' using errcode = '42501'; end if;
  if p_name is null or length(trim(p_name)) = 0 then raise exception 'name required' using errcode = '23514'; end if;
  if p_destination is null or length(trim(p_destination)) = 0 then raise exception 'destination required' using errcode = '23514'; end if;
  select * into v_trip from trips where id = p_trip and deleted_at is null for update;
  if not found then raise exception 'trip not found' using errcode = 'P0002'; end if;
  if v_trip.status in ('completed', 'archived') then raise exception 'trip is not open' using errcode = '55000'; end if;
  if v_trip.version <> p_version then raise exception 'stale_version' using errcode = 'P0001'; end if;
  update trips set name = trim(p_name), destination_name = trim(p_destination), description = nullif(trim(coalesce(p_description, '')), ''),
    more_destinations = case when p_more_destinations is null then more_destinations else array(select d from (
      select (array_agg(btrim(x) order by o))[1] as d, min(o) as o from unnest(p_more_destinations) with ordinality as u(x, o)
      where btrim(x) <> '' and lower(btrim(x)) <> lower(btrim(p_destination)) group by lower(btrim(x))
    ) q order by o) end
   where id = p_trip returning * into v_trip;
  return v_trip;
end $$;
