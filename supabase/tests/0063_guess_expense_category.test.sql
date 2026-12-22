begin;
select plan(8);

select is(guess_expense_category('Dinner at the beach'), 'food', 'US-EXP dinner is food');
select is(guess_expense_category('Taxi from Hubli'), 'transport', 'US-EXP a taxi is transport');
select is(guess_expense_category('Beach Resort 2 nights'), 'stay', 'US-EXP a resort is a stay');
select is(guess_expense_category('Petrol'), 'fuel', 'US-EXP petrol is fuel');
select is(guess_expense_category('Boat ride'), 'transport', 'US-EXP a ride is transport');
select is(guess_expense_category('Kayaking'), 'activities', 'US-EXP kayaking is an activity');
select is(guess_expense_category('Misc'), 'other', 'US-EXP anything unrecognised stays other');
select is(guess_expense_category(null), 'other', 'US-EXP an empty title stays other');

select * from finish();
rollback;
