# Sandbox Database Setup Instructions

Your sandbox and production environments are completely separate Supabase databases. To use the sandbox environment, you need to set up the database schema first.

## Quick Setup (5 minutes)

### Step 1: Open Sandbox SQL Editor

1. Go to your Sandbox Supabase dashboard: https://supabase.com/dashboard/project/jwfsfpxoxhkpvdhjdwnk
2. Click on **SQL Editor** in the left sidebar
3. Click **New Query**

### Step 2: Run the Setup Script

1. Open the file `SANDBOX_DATABASE_SETUP.sql` from this project
2. Copy the entire contents
3. Paste it into the SQL Editor in your sandbox project
4. Click **Run** (or press Cmd/Ctrl + Enter)

This will create all tables, indexes, policies, and other database objects in your sandbox environment.

### Step 3: Disable Email Confirmation (Important!)

For easier sandbox testing, disable email confirmation:

1. In the Sandbox Supabase dashboard, go to **Authentication** > **Providers**
2. Click on **Email** provider
3. Scroll down to **Confirm email**
4. Toggle it **OFF**
5. Click **Save**

### Step 4: Auto-Login Setup

The sandbox will automatically log you in with a test user:

- Email: `test.user@trimco.com`
- Password: `test123`

This user is created automatically when you run the setup script. Just click the "Sandbox" button and you'll be logged in!

### Step 5: Test the Sandbox

1. Return to your application
2. Click the **Sandbox** button
3. You'll be automatically logged in to the sandbox environment
4. Start testing!

## What's Different?

- **Sandbox**: Use for testing new features, experimenting with data, and training
- **Production**: Your live data and real operations

When you switch environments:
- You're connecting to a completely different database
- Authentication is separate (different user accounts)
- No data is shared between environments
- Changes in sandbox don't affect production at all

## Keeping Schema in Sync

When you add new features that require database changes:

1. Test the migration in sandbox first
2. If it works, apply it to production
3. This ensures production always has stable, tested changes

## Resetting Sandbox

To start fresh with clean data:

1. Go to Sandbox Supabase Dashboard > **SQL Editor**
2. Run:
   ```sql
   TRUNCATE TABLE manifests CASCADE;
   ```
3. This removes all data but keeps the schema

## Need Help?

If you see errors:
- Check that the SQL script ran completely without errors
- Verify you're in the sandbox project dashboard
- Make sure you created a user account in sandbox for logging in
