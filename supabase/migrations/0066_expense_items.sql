-- The items on a scanned bill, kept with the expense: [{"name": "Fish thali", "amount_minor": 62000}, ...]. They are for reading only; the split and balances
-- still come from the expense total and its participants. The shape is enforced here, so no client can store anything else.
create function valid_expense_items(p jsonb) returns boolean language sql immutable as $$
  select p is null or (
    jsonb_typeof(p) = 'array' and jsonb_array_length(p) <= 100 and not exists (
      select 1 from jsonb_array_elements(p) e
      where jsonb_typeof(e) <> 'object'
         or jsonb_typeof(e -> 'name') <> 'string' or length(trim(e ->> 'name')) not between 1 and 80
         or jsonb_typeof(e -> 'amount_minor') <> 'number' or (e ->> 'amount_minor')::numeric <> trunc((e ->> 'amount_minor')::numeric)
         or (e ->> 'amount_minor')::numeric <= 0));
$$;
alter table expenses add column items jsonb, add constraint expenses_items_valid check (valid_expense_items(items));

drop function create_expense(uuid, text, bigint, date, jsonb, text, uuid, split_method);
create function create_expense(
  p_trip uuid, p_title text, p_amount_minor bigint, p_expense_date date, p_split jsonb,
  p_idempotency_key text, p_paid_by uuid default null, p_split_method split_method default 'equal', p_items jsonb default null
) returns expenses
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid;
  v_row expenses;
  v_payer uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  v_me := my_member_id(p_trip);
  if v_me is null then raise exception 'not a member of this trip' using errcode = '42501'; end if;
  if exists (select 1 from trips where id = p_trip and status in ('completed', 'archived')) and not is_trip_owner(p_trip) then
    raise exception 'only the owner can add expenses to a completed trip' using errcode = '42501';
  end if;
  if p_idempotency_key is null or length(trim(p_idempotency_key)) = 0 then
    raise exception 'idempotency key required' using errcode = '22023';
  end if;

  select * into v_row from expenses where created_by_member_id = v_me and idempotency_key = p_idempotency_key;
  if found then return v_row; end if;

  v_payer := coalesce(p_paid_by, v_me);
  perform check_expense_input(p_trip, p_amount_minor, p_split, p_split_method, v_payer);

  insert into expenses (trip_id, created_by_member_id, paid_by_member_id, title, amount_minor, currency, expense_date, split_method, idempotency_key, items)
  select p_trip, v_me, v_payer, trim(p_title), p_amount_minor, t.primary_currency, p_expense_date, p_split_method, p_idempotency_key,
         case when jsonb_array_length(coalesce(p_items, '[]')) = 0 then null else p_items end
  from trips t where t.id = p_trip
  returning * into v_row;

  insert into expense_participants (trip_id, expense_id, trip_member_id, split_value, owed_amount_minor)
  select p_trip, v_row.id, (e ->> 'member_id')::uuid, (e ->> 'split_value')::bigint, (e ->> 'owed_minor')::bigint
  from jsonb_array_elements(p_split) e;
  return v_row;
end $$;
revoke execute on function create_expense from public, anon;
grant execute on function create_expense to authenticated;

-- On an edit, p_items null leaves the items as they were and an empty array clears them.
drop function update_expense(uuid, int, text, bigint, date, jsonb, uuid, split_method);
create function update_expense(
  p_expense uuid, p_version int, p_title text, p_amount_minor bigint, p_expense_date date, p_split jsonb,
  p_paid_by uuid default null, p_split_method split_method default 'equal', p_items jsonb default null
) returns expenses
language plpgsql security definer set search_path = public as $$
declare
  v_row expenses;
  v_payer uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into v_row from expenses where id = p_expense and deleted_at is null for update;
  if not found or not coalesce(v_row.created_by_member_id = my_member_id(v_row.trip_id) or is_trip_owner(v_row.trip_id), false) then
    raise exception 'only the person who added this expense or the owner can edit it' using errcode = '42501';
  end if;
  if v_row.version <> p_version then raise exception 'stale_version' using errcode = 'P0001'; end if;

  v_payer := coalesce(p_paid_by, v_row.paid_by_member_id);
  perform check_expense_input(v_row.trip_id, p_amount_minor, p_split, p_split_method, v_payer);

  update expenses set title = trim(p_title), amount_minor = p_amount_minor, expense_date = p_expense_date,
         paid_by_member_id = v_payer, split_method = p_split_method,
         items = case when p_items is null then items when jsonb_array_length(p_items) = 0 then null else p_items end
   where id = p_expense returning * into v_row;
  delete from expense_participants where expense_id = p_expense;
  insert into expense_participants (trip_id, expense_id, trip_member_id, split_value, owed_amount_minor)
  select v_row.trip_id, p_expense, (e ->> 'member_id')::uuid, (e ->> 'split_value')::bigint, (e ->> 'owed_minor')::bigint
  from jsonb_array_elements(p_split) e;
  return v_row;
end $$;
revoke execute on function update_expense from public, anon;
grant execute on function update_expense to authenticated;
