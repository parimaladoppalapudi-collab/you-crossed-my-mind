-- Run this AFTER creating your user in Authentication > Users.
-- Replace the email below with yours (edit it in Supabase, not on GitHub).

insert into private.owners (user_id)
select id from auth.users where lower(email) = lower('your-email@example.com')
on conflict do nothing;

-- Check: this must show exactly ONE row with your email.
select u.email from private.owners o join auth.users u on u.id = o.user_id;
