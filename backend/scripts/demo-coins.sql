-- Coins to try the store (#550) on a local database: Diogo Student (50003) gets 500. On the live app coins only come
-- from missions, so this is never part of data.sql and is never run there. Run it by hand after the backend has
-- started once:
--
--   psql -h <host> -U <user> -d <database> -f backend/scripts/demo-coins.sql
--
-- It credits them once, so running it again changes nothing.

INSERT INTO coin_transaction (student_number, amount, reference, recorded_at)
SELECT 50003, 500, 'demo:store', CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM users WHERE number = 50003)
ON CONFLICT (student_number, reference) DO NOTHING;
