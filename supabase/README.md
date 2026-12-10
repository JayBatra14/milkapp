# Activate the hosted backend

Dairy Ledger can run in demo or Supabase mode. The supplied project settings live in the Git-ignored `.env.local`. Leave `EXPO_PUBLIC_DATA_BACKEND=mock` while provisioning the database.

## Apply the migrations

Sign into the Supabase CLI on a machine where you are authorized to manage the project. Run these commands from the repository root using your project reference.

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push --dry-run --remote
supabase db push --remote
```

The dry run should list the three migrations under `supabase/migrations/`. Enter any requested database password into the CLI prompt. Keep administrative credentials out of Expo and Git.

## Create the first owner

In Supabase **Authentication → Users → Add user**, create the owner's email/password account. Confirm the account before using it. Copy its User UID, then run this in the project's **SQL Editor**, substituting the UID, name, and phone.

```sql
insert into public.staff_profiles (id, name, phone, role)
values ('OWNER_AUTH_USER_UUID', 'Owner name', 'Owner phone', 'owner');
```

The profile UUID must be the existing Auth User UID. The owner role is granted through this admin-created record. Staff members cannot change their roles in the app. Keep public and anonymous signup disabled for staff-only access.

## Open the app and add an agent

1. Set `EXPO_PUBLIC_DATA_BACKEND=supabase` in `.env.local` and restart Expo. Sign in with the owner email and password.
2. Set the shop name and payment details. Create an agent under **Dashboard → Agents** and get the agent record's UUID from **Table Editor → agents**.
3. Create and confirm an email/password account for that person under **Authentication → Users**. Copy that account's User UID. Run the following once per agent, using the two distinct UUIDs.

```sql
insert into public.staff_profiles (id, name, phone, role, agent_id)
select 'AGENT_AUTH_USER_UUID'::uuid, name, phone, 'agent', id
from public.agents
where id = 'AGENT_RECORD_UUID'::uuid and is_active and not is_archived;
```

Creating an agent in the app creates the roster record. The Auth account and role link are provisioned by a project administrator. Customers, products and standing orders can then be entered in the app. The migrations start with an empty shop, with no demo transactions.

## Check the live project

- Sign in as the owner and create a test customer and product. Confirm another device sees the same data after a foreground refresh.
- Sign in as an agent. Check that all customers are visible and only today's assigned deliveries can be changed. Approve a leave with a substitute and verify the substituted delivery appears on the correct route.
- Record cash on a delivery, issue the bill twice, and verify that there is one monthly bill with the correct payment credit.
- Sign out on both devices and confirm neither account's data is still displayed.

The SQL integration assertions under `supabase/tests/ledger.sql` are intended for a disposable migrated database and roll back their fixtures. App changes invalidate local queries immediately. Cross-device data refreshes when the app comes to the foreground and roughly every 20 seconds while it is active.
