-- Knock-on times: after the first timed plan of a day is edited or the day is rearranged, the app works out each later plan's new time
-- from the distance between places and sends them here. Each entry is {id, version, start, end}. Only exact-time and range plans of that
-- day change; the version the app read must still be current (otherwise stale_order, nothing changes); plans the caller did not add are
-- skipped unless they own the trip. Returns how many plans changed. The version trigger bumps each one.
create function apply_itinerary_times(p_trip uuid, p_day date, p_times jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_me uuid; v_owner boolean; v_n int := 0; e jsonb; v_item itinerary_items;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  v_me := my_member_id(p_trip);
  v_owner := coalesce(is_trip_owner(p_trip), false);
  if v_me is null then raise exception 'not a member of this trip' using errcode = '42501'; end if;
  for e in select * from jsonb_array_elements(coalesce(p_times, '[]'::jsonb)) loop
    select * into v_item from itinerary_items
     where id = (e->>'id')::uuid and trip_id = p_trip and day_date = p_day and deleted_at is null for update;
    if not found or v_item.version <> (e->>'version')::int then raise exception 'stale_order' using errcode = 'P0001'; end if;
    if v_item.time_mode not in ('exact', 'range') then continue; end if;
    if not (v_item.created_by_member_id = v_me or v_owner) then continue; end if;
    update itinerary_items set start_time = (e->>'start')::time, end_time = nullif(e->>'end', '')::time where id = v_item.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke execute on function apply_itinerary_times from public, anon;
grant execute on function apply_itinerary_times to authenticated;
