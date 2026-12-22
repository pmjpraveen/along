-- The owner can change a trip's other places along with its name, main destination and comment. Not sending the list (null) leaves it as it is.
drop function update_trip_details(uuid, int, text, text, text);
create function update_trip_details(p_trip uuid, p_version int, p_name text, p_destination text, p_description text, p_more_destinations text[] default null) returns trips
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
      select btrim(x) as d, min(o) as o from unnest(p_more_destinations) with ordinality as u(x, o)
      where btrim(x) <> '' and lower(btrim(x)) <> lower(btrim(p_destination)) group by btrim(x)
    ) q order by o) end
   where id = p_trip returning * into v_trip;
  return v_trip;
end $$;
revoke execute on function update_trip_details from public, anon;
grant execute on function update_trip_details to authenticated;
