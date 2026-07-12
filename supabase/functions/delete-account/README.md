# delete-account

Secure account deletion Edge Function for FitAI.

## Required Secret

```powershell
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Never put the service-role key in the mobile app.

## Behavior

- Verifies the caller with the Supabase JWT from the mobile app.
- Deletes user-owned FitAI rows from the production tables that currently exist.
- Calls Supabase Admin `deleteUser`.
- Returns `{ "deleted": true }` on success.
