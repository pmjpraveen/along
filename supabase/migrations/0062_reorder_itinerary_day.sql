-- Rearrange one day's plans. The caller sends every plan of the day in the order they want; the day's time slots (time, range or period, in
-- their current order, plans without a time last) are handed out to the plans in that order, so the day still reads top to bottom by time.
-- Only plans whose slot changes are touched, and the person must have added each of those or own the trip. A list that is not exactly the
-- day's current plans (someone added, deleted or moved one meanwhile) is rejected as stale_order. The version trigger bumps each changed plan.
create function reorder_itinerary_day(p_trip uuid, p_day date, p_ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare v_me uuid; v_owner boolean;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  v_me := my_member_id(p_trip);
  v_owner := coalesce(is_trip_owner(p_trip), false);
  if v_me is null then raise exception 'not a member of this trip' using errcode = '42501'; end if;
  perform 1 from itinerary_items where trip_id = p_trip and day_date = p_day and deleted_at is null for update;
  if (select array_agg(id order by id) from itinerary_items where trip_id = p_trip and day_date = p_day and deleted_at is null)
     is distinct from (select array_agg(x order by x) from unnest(p_ids) x) then
    raise exception 'stale_order' using errcode = 'P0001';
  end if;
  if exists (
    with slots as (
      select time_mode, start_time, end_time, day_period, row_number() over (order by start_time nulls last, sort_order, id) as k
      from itinerary_items where trip_id = p_trip and day_date = p_day and deleted_at is null),
    want as (select x as id, n::int as k from unnest(p_ids) with ordinality as u(x, n))
    select 1 from itinerary_items i join want w on w.id = i.id
    join slots s on s.k = w.k
    where (i.time_mode, i.start_time, i.end_time, i.day_period) is distinct from (s.time_mode, s.start_time, s.end_time, s.day_period)
      and not (i.created_by_member_id = v_me or v_owner)
  ) then raise exception 'only the creator or owner can move this plan' using errcode = '42501'; end if;
  with slots as (
    select time_mode, start_time, end_time, day_period, row_number() over (order by start_time nulls last, sort_order, id) as k
    from itinerary_items where trip_id = p_trip and day_date = p_day and deleted_at is null),
  want as (select x as id, n::int as k from unnest(p_ids) with ordinality as u(x, n))
  update itinerary_items i
     set time_mode = s.time_mode, start_time = s.start_time, end_time = s.end_time, day_period = s.day_period, sort_order = w.k
    from want w join slots s on s.k = w.k
   where i.id = w.id;
end $$;
revoke execute on function reorder_itinerary_day from public, anon;
grant execute on function reorder_itinerary_day to authenticated;
