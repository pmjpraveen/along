-- Unsplash's rules require its photos to be shown from its own address, not copied, so the owner may also set an
-- images.unsplash.com address as the cover.
create or replace function set_trip_cover(p_trip uuid, p_path text) returns trips
language plpgsql security definer set search_path = public as $$
declare v_trip trips;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not is_trip_owner(p_trip) then raise exception 'only the owner can change the cover' using errcode = '42501'; end if;
  if p_path is null or (p_path not like p_trip::text || '/%' and p_path not like 'https://images.unsplash.com/%') then
    raise exception 'the cover must be a file in this trip''s folder or an Unsplash photo' using errcode = '22023';
  end if;
  update trips set cover_url = p_path where id = p_trip and deleted_at is null returning * into v_trip;
  if not found then raise exception 'trip not found' using errcode = '42501'; end if;
  return v_trip;
end $$;
