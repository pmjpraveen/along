-- The app lists who owes whom pair by pair, but the check only allowed what each person owed overall, so a listed amount could be rejected.
-- A payment may now be as large as either: what the payer owes this receiver, or (as before, for simplified payments) what both owe and are owed overall.
create or replace function create_settlement(
  p_trip uuid, p_from uuid, p_to uuid, p_amount_minor bigint, p_idempotency_key text,
  p_date date default null, p_note text default null, p_allow_overpayment boolean default false
) returns settlements
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid;
  v_row settlements;
  v_owes bigint;
  v_owed bigint;
  v_pair bigint;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  v_me := my_member_id(p_trip);
  if v_me is null then raise exception 'not a member of this trip' using errcode = '42501'; end if;
  if p_idempotency_key is null or length(trim(p_idempotency_key)) = 0 then
    raise exception 'idempotency key required' using errcode = '22023';
  end if;

  select * into v_row from settlements where created_by_member_id = v_me and idempotency_key = p_idempotency_key;
  if found then return v_row; end if;

  if v_me <> p_from and v_me <> p_to and not is_trip_owner(p_trip) then
    raise exception 'only the payer, the receiver or the owner can record this payment' using errcode = '42501';
  end if;
  if p_from = p_to then raise exception 'payer and receiver must be different people' using errcode = '22023'; end if;
  if p_amount_minor is null or p_amount_minor <= 0 then raise exception 'amount must be positive' using errcode = '22023'; end if;
  if (select count(*) from trip_members where trip_id = p_trip and status = 'active' and id in (p_from, p_to)) <> 2 then
    raise exception 'both people must be active members of this trip' using errcode = '22023';
  end if;

  if not coalesce(p_allow_overpayment, false) then
    select coalesce(-sum(net_minor), 0) into v_owes from trip_member_balances where trip_id = p_trip and member_id = p_from;
    select coalesce(sum(net_minor), 0) into v_owed from trip_member_balances where trip_id = p_trip and member_id = p_to;
    -- What this payer still owes this receiver: shares on the receiver's expenses, less shares the other way, less payments between them.
    select coalesce(sum(case when e.paid_by_member_id = p_to then ep.owed_amount_minor else -ep.owed_amount_minor end), 0) into v_pair
    from expense_participants ep join expenses e on e.id = ep.expense_id
    where e.trip_id = p_trip and e.deleted_at is null
      and ((e.paid_by_member_id = p_to and ep.trip_member_id = p_from) or (e.paid_by_member_id = p_from and ep.trip_member_id = p_to));
    select v_pair - coalesce(sum(case when (s.from_member_id = p_from) = (s.kind = 'payment') then s.amount_minor else -s.amount_minor end), 0) into v_pair
    from settlements s
    where s.trip_id = p_trip and ((s.from_member_id = p_from and s.to_member_id = p_to) or (s.from_member_id = p_to and s.to_member_id = p_from));

    if p_amount_minor > greatest(least(v_owes, v_owed), v_pair, 0) then
      raise exception 'exceeds_outstanding_debt' using errcode = 'P0001';
    end if;
  end if;

  insert into settlements (trip_id, from_member_id, to_member_id, amount_minor, currency, settlement_date, note, created_by_member_id, idempotency_key)
  select p_trip, p_from, p_to, p_amount_minor, t.primary_currency, coalesce(p_date, current_date), nullif(trim(p_note), ''), v_me, p_idempotency_key
  from trips t where t.id = p_trip
  returning * into v_row;
  return v_row;
end $$;
