| table_name        | column_name            | data_type                | is_nullable | column_default                                                                 |
| ----------------- | ---------------------- | ------------------------ | ----------- | ------------------------------------------------------------------------------ |
| api_keys          | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| api_keys          | user_id                | uuid                     | NO          | null                                                                           |
| api_keys          | name                   | text                     | NO          | null                                                                           |
| api_keys          | public_key             | text                     | NO          | null                                                                           |
| api_keys          | secret_key_hash        | text                     | NO          | null                                                                           |
| api_keys          | secret_key_prefix      | text                     | NO          | null                                                                           |
| api_keys          | mode                   | text                     | NO          | 'test'::text                                                                   |
| api_keys          | permissions            | ARRAY                    | YES         | ARRAY['payments:create'::text, 'payments:read'::text, 'webhooks:manage'::text] |
| api_keys          | rate_limit             | integer                  | YES         | 100                                                                            |
| api_keys          | is_active              | boolean                  | YES         | true                                                                           |
| api_keys          | last_used_at           | timestamp with time zone | YES         | null                                                                           |
| api_keys          | created_at             | timestamp with time zone | NO          | now()                                                                          |
| api_keys          | updated_at             | timestamp with time zone | NO          | now()                                                                          |
| api_logs          | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| api_logs          | api_key_id             | uuid                     | YES         | null                                                                           |
| api_logs          | user_id                | uuid                     | YES         | null                                                                           |
| api_logs          | method                 | text                     | NO          | null                                                                           |
| api_logs          | endpoint               | text                     | NO          | null                                                                           |
| api_logs          | request_body           | jsonb                    | YES         | null                                                                           |
| api_logs          | response_status        | integer                  | NO          | null                                                                           |
| api_logs          | response_time_ms       | integer                  | YES         | null                                                                           |
| api_logs          | ip_address             | text                     | YES         | null                                                                           |
| api_logs          | user_agent             | text                     | YES         | null                                                                           |
| api_logs          | error_message          | text                     | YES         | null                                                                           |
| api_logs          | created_at             | timestamp with time zone | NO          | now()                                                                          |
| checkout_sessions | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| checkout_sessions | merchant_id            | uuid                     | NO          | null                                                                           |
| checkout_sessions | api_key_id             | uuid                     | YES         | null                                                                           |
| checkout_sessions | invoice_id             | uuid                     | YES         | null                                                                           |
| checkout_sessions | external_id            | text                     | YES         | null                                                                           |
| checkout_sessions | amount                 | numeric                  | NO          | null                                                                           |
| checkout_sessions | currency               | text                     | NO          | 'ADA'::text                                                                    |
| checkout_sessions | description            | text                     | YES         | null                                                                           |
| checkout_sessions | item_name              | text                     | YES         | null                                                                           |
| checkout_sessions | metadata               | jsonb                    | YES         | '{}'::jsonb                                                                    |
| checkout_sessions | success_url            | text                     | YES         | null                                                                           |
| checkout_sessions | cancel_url             | text                     | YES         | null                                                                           |
| checkout_sessions | payment_address        | text                     | YES         | null                                                                           |
| checkout_sessions | status                 | text                     | NO          | 'pending'::text                                                                |
| checkout_sessions | payment_status         | text                     | NO          | 'unpaid'::text                                                                 |
| checkout_sessions | amount_received        | numeric                  | YES         | null                                                                           |
| checkout_sessions | tx_hash                | text                     | YES         | null                                                                           |
| checkout_sessions | paid_at                | timestamp with time zone | YES         | null                                                                           |
| checkout_sessions | expires_at             | timestamp with time zone | NO          | null                                                                           |
| checkout_sessions | created_at             | timestamp with time zone | NO          | now()                                                                          |
| checkout_sessions | updated_at             | timestamp with time zone | NO          | now()                                                                          |
| invoice_addresses | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| invoice_addresses | invoice_id             | uuid                     | NO          | null                                                                           |
| invoice_addresses | address                | text                     | NO          | null                                                                           |
| invoice_addresses | derivation_path        | text                     | NO          | null                                                                           |
| invoice_addresses | derivation_index       | integer                  | NO          | null                                                                           |
| invoice_addresses | created_at             | timestamp with time zone | NO          | now()                                                                          |
| invoice_balances  | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| invoice_balances  | invoice_id             | uuid                     | NO          | null                                                                           |
| invoice_balances  | ada_balance            | text                     | YES         | '0'::text                                                                      |
| invoice_balances  | usda_balance           | text                     | YES         | '0'::text                                                                      |
| invoice_balances  | last_checked_at        | timestamp with time zone | YES         | null                                                                           |
| invoice_balances  | updated_at             | timestamp with time zone | NO          | now()                                                                          |
| invoices          | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| invoices          | user_id                | uuid                     | NO          | null                                                                           |
| invoices          | invoice_number         | integer                  | NO          | null                                                                           |
| invoices          | amount                 | text                     | NO          | null                                                                           |
| invoices          | currency               | text                     | NO          | 'ADA'::text                                                                    |
| invoices          | memo                   | text                     | YES         | ''::text                                                                       |
| invoices          | item_name              | text                     | NO          | null                                                                           |
| invoices          | status                 | USER-DEFINED             | NO          | 'pending'::invoice_status                                                      |
| invoices          | expires_at             | timestamp with time zone | YES         | null                                                                           |
| invoices          | recipient_email        | text                     | YES         | null                                                                           |
| invoices          | payout_asset           | text                     | YES         | 'ADA'::text                                                                    |
| invoices          | swap_status            | text                     | YES         | null                                                                           |
| invoices          | created_at             | timestamp with time zone | NO          | now()                                                                          |
| invoices          | updated_at             | timestamp with time zone | NO          | now()                                                                          |
| payments          | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| payments          | invoice_id             | uuid                     | NO          | null                                                                           |
| payments          | tx_hash                | text                     | NO          | null                                                                           |
| payments          | amount                 | text                     | NO          | null                                                                           |
| payments          | currency               | text                     | NO          | 'ADA'::text                                                                    |
| payments          | status                 | USER-DEFINED             | NO          | 'pending'::payment_status                                                      |
| payments          | confirmations          | integer                  | NO          | 0                                                                              |
| payments          | created_at             | timestamp with time zone | NO          | now()                                                                          |
| payments          | updated_at             | timestamp with time zone | NO          | now()                                                                          |
| profiles          | id                     | uuid                     | NO          | null                                                                           |
| profiles          | email                  | text                     | YES         | null                                                                           |
| profiles          | display_name           | text                     | YES         | null                                                                           |
| profiles          | business_name          | text                     | YES         | null                                                                           |
| profiles          | default_wallet_address | text                     | YES         | null                                                                           |
| profiles          | created_at             | timestamp with time zone | NO          | now()                                                                          |
| profiles          | updated_at             | timestamp with time zone | NO          | now()                                                                          |
| swap_attempts     | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| swap_attempts     | invoice_id             | uuid                     | NO          | null                                                                           |
| swap_attempts     | payment_tx_hash        | text                     | YES         | null                                                                           |
| swap_attempts     | amount_ada_lovelace    | text                     | NO          | null                                                                           |
| swap_attempts     | estimated_usda         | text                     | NO          | '0'::text                                                                      |
| swap_attempts     | min_receive_usda       | text                     | NO          | '0'::text                                                                      |
| swap_attempts     | slippage_percent       | numeric                  | NO          | 0.5                                                                            |
| swap_attempts     | quote_timestamp        | timestamp with time zone | YES         | now()                                                                          |
| swap_attempts     | swap_tx_hash           | text                     | YES         | null                                                                           |
| swap_attempts     | actual_usda_received   | text                     | YES         | null                                                                           |
| swap_attempts     | status                 | text                     | NO          | 'pending'::text                                                                |
| swap_attempts     | error_reason           | text                     | YES         | null                                                                           |
| swap_attempts     | retry_count            | integer                  | YES         | 0                                                                              |
| swap_attempts     | created_at             | timestamp with time zone | NO          | now()                                                                          |
| swap_attempts     | updated_at             | timestamp with time zone | NO          | now()                                                                          |
| webhook_endpoints | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| webhook_endpoints | user_id                | uuid                     | NO          | null                                                                           |
| webhook_endpoints | url                    | text                     | NO          | null                                                                           |
| webhook_endpoints | description            | text                     | YES         | null                                                                           |
| webhook_endpoints | secret                 | text                     | NO          | null                                                                           |
| webhook_endpoints | events                 | ARRAY                    | NO          | ARRAY['payment.completed'::text, 'payment.failed'::text]                       |
| webhook_endpoints | is_active              | boolean                  | YES         | true                                                                           |
| webhook_endpoints | created_at             | timestamp with time zone | NO          | now()                                                                          |
| webhook_endpoints | updated_at             | timestamp with time zone | NO          | now()                                                                          |
| webhook_logs      | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| webhook_logs      | webhook_endpoint_id    | uuid                     | NO          | null                                                                           |
| webhook_logs      | event_type             | text                     | NO          | null                                                                           |
| webhook_logs      | payload                | jsonb                    | NO          | null                                                                           |
| webhook_logs      | response_status        | integer                  | YES         | null                                                                           |
| webhook_logs      | response_body          | text                     | YES         | null                                                                           |
| webhook_logs      | attempts               | integer                  | YES         | 1                                                                              |
| webhook_logs      | delivered_at           | timestamp with time zone | YES         | null                                                                           |
| webhook_logs      | created_at             | timestamp with time zone | NO          | now()                                                                          |
| withdrawals       | id                     | uuid                     | NO          | uuid_generate_v4()                                                             |
| withdrawals       | user_id                | uuid                     | NO          | null                                                                           |
| withdrawals       | invoice_ids            | ARRAY                    | NO          | null                                                                           |
| withdrawals       | destination_address    | text                     | NO          | null                                                                           |
| withdrawals       | amount                 | text                     | NO          | null                                                                           |
| withdrawals       | currency               | text                     | NO          | 'ADA'::text                                                                    |
| withdrawals       | tx_hash                | text                     | YES         | null                                                                           |
| withdrawals       | status                 | USER-DEFINED             | NO          | 'pending'::withdrawal_status                                                   |
| withdrawals       | created_at             | timestamp with time zone | NO          | now()                                                                          |
| withdrawals       | updated_at             | timestamp with time zone | NO          | now()                                                                          |