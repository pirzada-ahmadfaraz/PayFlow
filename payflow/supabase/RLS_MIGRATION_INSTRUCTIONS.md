# RLS Migration Instructions

## Verify RLS Migration Has Been Applied

The migration `20251129000000_fix_invoice_addresses_rls_v2.sql` must be run in your Supabase project to fix the address loading issue.

### Step 1: Check if Migration Has Been Applied

Run this SQL in Supabase SQL Editor to check current policies:

```sql
-- Check current policies on invoice_addresses
SELECT 
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies 
WHERE tablename = 'invoice_addresses'
ORDER BY policyname;
```

**Expected Result:**
You should see a policy named `"Allow all reads on invoice_addresses"` with `cmd = 'SELECT'` and `qual = 'true'`.

### Step 2: If Migration Not Applied, Run It

If you don't see the `"Allow all reads on invoice_addresses"` policy, run the migration:

1. Go to **Supabase Dashboard** → **SQL Editor**
2. Click **New Query**
3. Copy and paste the contents of `supabase/migrations/20251129000000_fix_invoice_addresses_rls_v2.sql`
4. Click **Run** (or press Cmd/Ctrl + Enter)

### Step 3: Verify Migration Success

After running the migration, verify it worked:

```sql
-- Should return 1 row with "Allow all reads on invoice_addresses"
SELECT policyname 
FROM pg_policies 
WHERE tablename = 'invoice_addresses' 
  AND cmd = 'SELECT'
  AND policyname = 'Allow all reads on invoice_addresses';
```

### Step 4: Test Address Access

Test that addresses can be read:

```sql
-- This should return addresses without errors
SELECT ia.invoice_id, ia.address 
FROM invoice_addresses ia
LIMIT 5;
```

## Troubleshooting

### If you see multiple SELECT policies:
The migration should have dropped old policies. If you still see conflicts, manually drop them:

```sql
DROP POLICY IF EXISTS "Users can view own invoice addresses" ON invoice_addresses;
DROP POLICY IF EXISTS "Public can view invoice addresses" ON invoice_addresses;
DROP POLICY IF EXISTS "Anyone can view addresses by address value" ON invoice_addresses;
```

### If addresses still don't load:
1. Check browser console for errors
2. Verify you're logged in (RLS requires authentication)
3. Check that invoice_addresses table has data (see `verify-addresses.sql`)

## Quick Fix (If Migration Fails)

If the migration fails for any reason, you can manually apply the fix:

```sql
-- Drop all existing SELECT policies
DROP POLICY IF EXISTS "Users can view own invoice addresses" ON invoice_addresses;
DROP POLICY IF EXISTS "Public can view invoice addresses" ON invoice_addresses;
DROP POLICY IF EXISTS "Anyone can view addresses by address value" ON invoice_addresses;
DROP POLICY IF EXISTS "Allow all reads on invoice_addresses" ON invoice_addresses;

-- Create the correct policy
CREATE POLICY "Allow all reads on invoice_addresses"
    ON invoice_addresses FOR SELECT
    USING (true);
```







