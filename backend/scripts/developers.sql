-- The developer badge (#545): marks the app developers' own accounts, whatever their role. No endpoint can set it, and
-- data.sql only has demo data, so on the live database this is run by hand once our accounts exist:
--
--   psql -h <host> -U <user> -d <database> -f backend/scripts/developers.sql
--
-- It only ever sets the flag, so running it again changes nothing. An e-mail with no account yet is skipped, so
-- after creating one, run it again. Taking the badge away is a manual UPDATE ... SET developer = false.
--
-- Fill in the list with our institutional e-mails before running it.

UPDATE users
SET developer = true
WHERE developer = false
  AND institutional_email IN (
    'developer.one@studymatch.com',
    'developer.two@studymatch.com',
    'developer.three@studymatch.com',
    'developer.four@studymatch.com'
  );

-- who has the badge now
SELECT number, name, institutional_email FROM users WHERE developer ORDER BY number;
