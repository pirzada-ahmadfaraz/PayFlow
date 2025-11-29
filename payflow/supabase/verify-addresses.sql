

SELECT COUNT(*) as total_addresses FROM invoice_addresses;

SELECT 
    i.id as invoice_id,
    i.invoice_number,
    i.status,
    i.amount,
    i.item_name,
    i.created_at,
    ia.address,
    ia.derivation_index
FROM invoices i
LEFT JOIN invoice_addresses ia ON i.id = ia.invoice_id
ORDER BY i.invoice_number DESC;

SELECT 
    i.id as invoice_id,
    i.invoice_number,
    i.status,
    i.amount,
    ia.address,
    CASE WHEN ia.address IS NULL THEN 'NO ADDRESS' ELSE 'HAS ADDRESS' END as address_status
FROM invoices i
LEFT JOIN invoice_addresses ia ON i.id = ia.invoice_id
WHERE i.status IN ('paid', 'overpaid')
ORDER BY i.invoice_number;

SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies 
WHERE tablename = 'invoice_addresses';

SELECT ia.* 
FROM invoice_addresses ia
LEFT JOIN invoices i ON ia.invoice_id = i.id
WHERE i.id IS NULL;

SELECT
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_name = 'invoice_addresses';

