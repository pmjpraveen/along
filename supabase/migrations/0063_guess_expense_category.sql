-- The app never sends a category, so every expense was "other". Pick it from the title instead, in the database so every client agrees.
-- A trigger fills it on insert, and again on a title change while the category is still what the old title guessed (so a category
-- someone set another way is never overwritten). Existing "other" expenses are filled in once below.
create function guess_expense_category(p_title text) returns expense_category
language sql immutable set search_path = public as $$
  select case
    when t ~ '(^|[^a-z])(hotel|hostel|stay|resort|homestay|airbnb|villa|room|rent|lodge|camp|check ?in)([^a-z]|$)' then 'stay'
    when t ~ '(^|[^a-z])(grocer|supermarket|mart|vegetable|fruits?|market)' then 'groceries'
    when t ~ '(^|[^a-z])(petrol|diesel|fuel|gas|cng)([^a-z]|$)' then 'fuel'
    when t ~ '(^|[^a-z])(taxi|cab|uber|ola|auto|bus|train|flight|ferry|metro|toll|parking|bike|scooter|car|ride|transport|travel|airport)([^a-z]|$)' then 'transport'
    when t ~ '(^|[^a-z])(ticket|entry|pass|admission|museum|fort)([^a-z]|$)' then 'tickets'
    when t ~ '(^|[^a-z])(dinner|lunch|breakfast|brunch|food|cafe|coffee|tea|snack|meal|restaurant|drinks?|beer|bar|pizza|biryani|thali|seafood|shack|bakery|ice ?cream)([^a-z]|$)' then 'food'
    when t ~ '(^|[^a-z])(trek|hike|boat|boating|kayak|snorkel|diving|surf|safari|tour|guide|rafting|paraglid|zip ?line|activity|show|spa|massage|party|club)' then 'activities'
    when t ~ '(^|[^a-z])(shop|shopping|souvenir|gift|clothes|market)([^a-z]|$)' then 'shopping'
    else 'other' end::expense_category
  from (select lower(coalesce(p_title, '')) as t) x
$$;

create function trg_expense_category() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.category = 'other' then new.category := guess_expense_category(new.title); end if;
  elsif new.title is distinct from old.title and old.category = guess_expense_category(old.title) then
    new.category := guess_expense_category(new.title);
  end if;
  return new;
end $$;
create trigger expenses_category before insert or update of title on expenses for each row execute function trg_expense_category();

update expenses set category = guess_expense_category(title) where category = 'other';
