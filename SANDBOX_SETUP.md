# Sandbox Environment Setup Guide

This guide will help you set up a separate sandbox environment for testing changes without affecting your production data.

## Overview

The application now supports two environments:
- **Production**: Your live data and operations
- **Sandbox**: A separate testing environment for safely testing changes

## Setup Steps

### 1. Create a New Supabase Project for Sandbox

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Click "New Project"
3. Name it something like "Trimco Sandbox" or "COC Tracker Sandbox"
4. Wait for the project to be created

### 2. Copy Database Schema to Sandbox

You need to run all your migrations in the sandbox project:

1. In your sandbox project dashboard, go to the SQL Editor
2. Run each migration file from the `supabase/migrations` folder in order (by date in filename)
3. This will create all tables, policies, and functions in your sandbox database

Alternatively, if you have the Supabase CLI installed locally:
```bash
# Link to your sandbox project
supabase link --project-ref YOUR_SANDBOX_PROJECT_REF

# Push all migrations
supabase db push
```

### 3. Configure Environment Variables

1. Open your `.env` file in the project root
2. Find these lines:
   ```
   VITE_SANDBOX_SUPABASE_URL=YOUR_SANDBOX_URL_HERE
   VITE_SANDBOX_SUPABASE_ANON_KEY=YOUR_SANDBOX_ANON_KEY_HERE
   ```
3. Replace them with your sandbox project credentials:
   - Get URL and Anon Key from your Sandbox project's **Settings > API** page
   - Update the `.env` file:
     ```
     VITE_SANDBOX_SUPABASE_URL=https://your-sandbox-project.supabase.co
     VITE_SANDBOX_SUPABASE_ANON_KEY=your-sandbox-anon-key
     ```

### 4. Restart the Development Server

After updating `.env`:
```bash
# Stop the dev server (Ctrl+C)
# Start it again
npm run dev
```

## Using the Sandbox

### Switching Environments

In the Dashboard, you'll see an "Environment" toggle in the top right (next to the search bar):
- Click **Production** for live data
- Click **Sandbox** for test data

When you switch environments:
- The page will reload
- You'll be connected to the selected database
- Your authentication session is separate for each environment
- All data operations (create, read, update, delete) only affect the selected environment

### Environment Indicator

- **Production** button: Red background when active
- **Sandbox** button: Amber/orange background when active
- If sandbox is not configured, the Sandbox button will be disabled

### Best Practices

1. **Always test in Sandbox first**: Before making changes in production, test them in sandbox
2. **Create test data**: Add sample work orders and COCs in sandbox for testing
3. **Test workflows**: Run through complete workflows (intake → stages → final audit)
4. **Verify calculations**: Check that weight calculations and variances work correctly
5. **Test edge cases**: Try unusual scenarios (empty fields, very large numbers, etc.)

### What's Isolated

When using sandbox:
- ✅ All database tables and data
- ✅ User authentication (separate user accounts)
- ✅ Manifests and COCs
- ✅ Work orders
- ✅ Stage data
- ✅ Reports and calculations

### What's Shared

- ❌ Environment variables (same codebase)
- ❌ Local storage preferences
- ❌ Code and UI changes

## Troubleshooting

### Sandbox button is disabled
- Make sure you've updated the `.env` file with valid sandbox credentials
- Make sure the values are not still `YOUR_SANDBOX_URL_HERE`
- Restart the dev server after updating `.env`

### Getting authentication errors
- Each environment has separate user accounts
- You may need to create a new user in your sandbox project
- Go to Sandbox Supabase dashboard > Authentication > Users to add test users

### Database schema mismatch
- Make sure all migrations have been run in both environments
- Check that both databases have the same table structure

### Changes not appearing after switch
- The page should auto-reload when switching environments
- If not, manually refresh the page
- Clear browser cache if issues persist

## Maintenance

### Keeping Environments in Sync

When you add new migrations:
1. Test them in sandbox first
2. If they work, apply them to production
3. This ensures production always has stable, tested changes

### Resetting Sandbox Data

To start fresh in sandbox:
1. Go to Sandbox Supabase Dashboard > Table Editor
2. Delete data from tables (or drop and recreate tables)
3. Re-run migrations if needed
4. This won't affect production data

## Support

If you encounter issues:
1. Check the browser console for error messages
2. Verify environment variables are correct
3. Ensure migrations are applied to both environments
4. Check Supabase project status in dashboard
