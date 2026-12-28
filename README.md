# Pitside (subscription edition)

The version of Pitside sold to customer companies on a monthly subscription. It has its own GitHub repository, Vercel project and Supabase project, separate from the company edition.

## Set up
1. New Supabase project for this app only. SQL Editor: run `supabase/team.sql`.
2. Vercel: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from Supabase > Project Settings > API. Redeploy.
3. Open the app, tap "Create login" with the platform owner's email, confirm, sign in.
4. SQL Editor, once: `insert into public.pitside_platform_admins (user_id, email) select id, email from auth.users where lower(email) = lower('you@example.com');`
5. Reload the app. The Platform tab appears: add customer companies, plans, user places and paid-until dates.

## How access is enforced
All rules live in the database (row level security in `team.sql`): each company sees only its own records, roles limit what each person can read and change, modules follow the plan, and after the paid-until date plus grace days the company becomes read only. The platform owner can manage companies but cannot read their records.
