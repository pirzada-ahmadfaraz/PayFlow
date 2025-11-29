Run this whole script in the Supabase SQL Editor (set “No limit” in the editor). It is idempotent—safe to run multiple times.

```sql
-- Extensions
create extension if not exists "uuid-ossp";

-- Enums
do $$ begin
  if not exists (select 1 from pg_type where typname = 'invoice_status') then
    create type invoice_status as enum ('pending','paid','partial','overpaid','expired','cancelled');
  end if;
  if not exists (
    select 1 from pg_enum e join pg_type t on e.enumtypid = t.oid
    where t.typname = 'invoice_status' and e.enumlabel = 'overpaid'
  ) then
    alter type invoice_status add value 'overpaid';
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_status') then
    create type payment_status as enum ('pending','confirmed','failed');
  end if;
  if not exists (select 1 from pg_type where typname = 'withdrawal_status') then
    create type withdrawal_status as enum ('pending','processing','completed','failed');
  end if;
end $$;

-- Helpers
create or replace function public.update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Core tables (created if missing; existing tables are left as-is)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  business_name text,
  default_wallet_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists invoices (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  invoice_number integer not null,
  amount text not null,
  currency text not null default 'ADA',
  memo text default '',
  item_name text not null,
  status invoice_status not null default 'pending',
  expires_at timestamptz,
  recipient_email text,
  payout_asset text default 'ADA',
  swap_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, invoice_number)
);

create table if not exists invoice_addresses (
  id uuid primary key default uuid_generate_v4(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  address text not null,
  derivation_path text not null,
  derivation_index integer not null,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default uuid_generate_v4(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  tx_hash text not null,
  amount text not null,
  currency text not null default 'ADA',
  status payment_status not null default 'pending',
  confirmations integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists withdrawals (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  invoice_ids uuid[] not null,
  destination_address text not null,
  amount text not null,
  currency text not null default 'ADA',
  tx_hash text,
  status withdrawal_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists swap_attempts (
  id uuid primary key default uuid_generate_v4(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  payment_tx_hash text,
  amount_ada_lovelace text not null,
  estimated_usda text not null default '0',
  min_receive_usda text not null default '0',
  slippage_percent numeric(5,2) not null default 0.5,
  quote_timestamp timestamptz default now(),
  swap_tx_hash text,
  actual_usda_received text,
  status text not null default 'pending',
  error_reason text,
  retry_count integer default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists invoice_balances (
  id uuid primary key default uuid_generate_v4(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  ada_balance text default '0',
  usda_balance text default '0',
  last_checked_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists api_keys (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  public_key text not null unique,
  secret_key_hash text not null,
  secret_key_prefix text not null,
  mode text not null default 'test',
  permissions text[] default array['payments:create','payments:read','webhooks:manage'],
  rate_limit integer default 100,
  is_active boolean default true,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists api_logs (
  id uuid primary key default uuid_generate_v4(),
  api_key_id uuid references api_keys(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  method text not null,
  endpoint text not null,
  request_body jsonb,
  response_status integer not null,
  response_time_ms integer,
  ip_address text,
  user_agent text,
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists checkout_sessions (
  id uuid primary key default uuid_generate_v4(),
  merchant_id uuid not null references auth.users(id) on delete cascade,
  api_key_id uuid references api_keys(id) on delete set null,
  invoice_id uuid references invoices(id) on delete set null,
  external_id text,
  amount numeric not null,
  currency text not null default 'ADA',
  description text,
  item_name text,
  metadata jsonb default '{}'::jsonb,
  success_url text,
  cancel_url text,
  payment_address text,
  status text not null default 'pending',
  payment_status text not null default 'unpaid',
  amount_received numeric,
  tx_hash text,
  paid_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists webhook_endpoints (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null,
  description text,
  secret text not null,
  events text[] not null default array['payment.completed','payment.failed'],
  is_active boolean default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists webhook_logs (
  id uuid primary key default uuid_generate_v4(),
  webhook_endpoint_id uuid references webhook_endpoints(id) on delete cascade,
  event_type text not null,
  payload jsonb not null,
  response_status integer,
  response_body text,
  attempts integer default 1,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

-- Constraints that might be missing
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'invoice_addresses_invoice_id_key') then
    alter table invoice_addresses add constraint invoice_addresses_invoice_id_key unique (invoice_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'invoice_addresses_address_key') then
    alter table invoice_addresses add constraint invoice_addresses_address_key unique (address);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'payments_tx_hash_key') then
    alter table payments add constraint payments_tx_hash_key unique (tx_hash);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'invoice_balances_invoice_id_key') then
    alter table invoice_balances add constraint invoice_balances_invoice_id_key unique (invoice_id);
  end if;
end $$;

-- Indexes (safe to re-run)
create index if not exists idx_invoices_user_id on invoices(user_id);
create index if not exists idx_invoices_status on invoices(status);
create index if not exists idx_invoices_created_at on invoices(created_at desc);
create index if not exists idx_invoices_recipient_email on invoices(recipient_email) where recipient_email is not null;
create index if not exists idx_invoices_swap_status on invoices(swap_status) where swap_status is not null;
create index if not exists idx_invoices_payout_asset on invoices(payout_asset);
create index if not exists idx_invoice_addresses_address on invoice_addresses(address);
create index if not exists idx_payments_invoice_id on payments(invoice_id);
create index if not exists idx_payments_status on payments(status);
create index if not exists idx_withdrawals_user_id on withdrawals(user_id);
create index if not exists idx_withdrawals_status on withdrawals(status);
create index if not exists idx_swap_attempts_invoice_id on swap_attempts(invoice_id);
create index if not exists idx_swap_attempts_status on swap_attempts(status);
create index if not exists idx_swap_attempts_created_at on swap_attempts(created_at desc);
create index if not exists idx_invoice_balances_invoice_id on invoice_balances(invoice_id);
create index if not exists idx_api_keys_user_id on api_keys(user_id);
create index if not exists idx_api_logs_api_key_id on api_logs(api_key_id);
create index if not exists idx_checkout_sessions_merchant on checkout_sessions(merchant_id);
create index if not exists idx_checkout_sessions_invoice on checkout_sessions(invoice_id);
create index if not exists idx_checkout_sessions_created on checkout_sessions(created_at desc);
create index if not exists idx_webhooks_user on webhook_endpoints(user_id);
create index if not exists idx_webhook_logs_endpoint on webhook_logs(webhook_endpoint_id);

-- Updated-at triggers
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'update_profiles_updated_at') then
    create trigger update_profiles_updated_at before update on profiles for each row execute function update_updated_at_column();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'update_invoices_updated_at') then
    create trigger update_invoices_updated_at before update on invoices for each row execute function update_updated_at_column();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'update_payments_updated_at') then
    create trigger update_payments_updated_at before update on payments for each row execute function update_updated_at_column();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'update_withdrawals_updated_at') then
    create trigger update_withdrawals_updated_at before update on withdrawals for each row execute function update_updated_at_column();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'update_swap_attempts_updated_at') then
    create trigger update_swap_attempts_updated_at before update on swap_attempts for each row execute function update_updated_at_column();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'update_invoice_balances_updated_at') then
    create trigger update_invoice_balances_updated_at before update on invoice_balances for each row execute function update_updated_at_column();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'update_api_keys_updated_at') then
    create trigger update_api_keys_updated_at before update on api_keys for each row execute function update_updated_at_column();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'update_checkout_sessions_updated_at') then
    create trigger update_checkout_sessions_updated_at before update on checkout_sessions for each row execute function update_updated_at_column();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'update_webhook_endpoints_updated_at') then
    create trigger update_webhook_endpoints_updated_at before update on webhook_endpoints for each row execute function update_updated_at_column();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'update_webhook_logs_updated_at') then
    create trigger update_webhook_logs_updated_at before update on webhook_logs for each row execute function update_updated_at_column();
  end if;
end $$;

-- RLS + policies (drop/recreate to ensure correctness)
alter table profiles enable row level security;
alter table invoices enable row level security;
alter table invoice_addresses enable row level security;
alter table payments enable row level security;
alter table withdrawals enable row level security;
alter table swap_attempts enable row level security;
alter table invoice_balances enable row level security;
alter table api_keys enable row level security;
alter table api_logs enable row level security;
alter table checkout_sessions enable row level security;
alter table webhook_endpoints enable row level security;
alter table webhook_logs enable row level security;

-- Profiles
drop policy if exists "profiles_select_own" on profiles;
create policy "profiles_select_own" on profiles for select using (auth.uid() = id);
drop policy if exists "profiles_update_own" on profiles;
create policy "profiles_update_own" on profiles for update using (auth.uid() = id);

-- Invoices
drop policy if exists "invoices_select_own" on invoices;
create policy "invoices_select_own" on invoices for select using (auth.uid() = user_id);
drop policy if exists "invoices_insert_own" on invoices;
create policy "invoices_insert_own" on invoices for insert with check (auth.uid() = user_id);
drop policy if exists "invoices_update_own" on invoices;
create policy "invoices_update_own" on invoices for update using (auth.uid() = user_id);
drop policy if exists "invoices_delete_own" on invoices;
create policy "invoices_delete_own" on invoices for delete using (auth.uid() = user_id);

-- Invoice addresses
drop policy if exists "invoice_addresses_select_public" on invoice_addresses;
create policy "invoice_addresses_select_public" on invoice_addresses for select using (true);
drop policy if exists "invoice_addresses_insert_owner" on invoice_addresses;
create policy "invoice_addresses_insert_owner" on invoice_addresses for insert
with check (
  exists (select 1 from invoices where invoices.id = invoice_addresses.invoice_id and invoices.user_id = auth.uid())
);
drop policy if exists "invoice_addresses_insert_service" on invoice_addresses;
create policy "invoice_addresses_insert_service" on invoice_addresses for insert with check (auth.role() = 'service_role');

-- Payments
drop policy if exists "payments_select_owner" on payments;
create policy "payments_select_owner" on payments for select
using (
  exists (select 1 from invoices where invoices.id = payments.invoice_id and invoices.user_id = auth.uid())
);
drop policy if exists "payments_insert_service" on payments;
create policy "payments_insert_service" on payments for insert with check (auth.role() = 'service_role');
drop policy if exists "payments_update_service" on payments;
create policy "payments_update_service" on payments for update using (auth.role() = 'service_role');

-- Withdrawals
drop policy if exists "withdrawals_select_own" on withdrawals;
create policy "withdrawals_select_own" on withdrawals for select using (auth.uid() = user_id);
drop policy if exists "withdrawals_insert_own" on withdrawals;
create policy "withdrawals_insert_own" on withdrawals for insert with check (auth.uid() = user_id);
drop policy if exists "withdrawals_update_own" on withdrawals;
create policy "withdrawals_update_own" on withdrawals for update using (auth.uid() = user_id);

-- Swap attempts
drop policy if exists "swap_attempts_select_owner" on swap_attempts;
create policy "swap_attempts_select_owner" on swap_attempts for select
using (
  exists (select 1 from invoices where invoices.id = swap_attempts.invoice_id and invoices.user_id = auth.uid())
);

-- Invoice balances
drop policy if exists "invoice_balances_select_owner" on invoice_balances;
create policy "invoice_balances_select_owner" on invoice_balances for select
using (
  exists (select 1 from invoices where invoices.id = invoice_balances.invoice_id and invoices.user_id = auth.uid())
);

-- API keys
drop policy if exists "api_keys_select_owner" on api_keys;
create policy "api_keys_select_owner" on api_keys for select using (auth.uid() = user_id);
drop policy if exists "api_keys_insert_owner" on api_keys;
create policy "api_keys_insert_owner" on api_keys for insert with check (auth.uid() = user_id or auth.role() = 'service_role');
drop policy if exists "api_keys_update_owner" on api_keys;
create policy "api_keys_update_owner" on api_keys for update using (auth.uid() = user_id);
drop policy if exists "api_keys_delete_owner" on api_keys;
create policy "api_keys_delete_owner" on api_keys for delete using (auth.uid() = user_id);

-- API logs
drop policy if exists "api_logs_select_owner" on api_logs;
create policy "api_logs_select_owner" on api_logs for select using (auth.uid() = user_id);
drop policy if exists "api_logs_insert_service" on api_logs;
create policy "api_logs_insert_service" on api_logs for insert with check (auth.role() = 'service_role');

-- Checkout sessions
drop policy if exists "checkout_sessions_select_owner" on checkout_sessions;
create policy "checkout_sessions_select_owner" on checkout_sessions for select using (auth.uid() = merchant_id);
drop policy if exists "checkout_sessions_insert_owner" on checkout_sessions;
create policy "checkout_sessions_insert_owner" on checkout_sessions for insert with check (auth.uid() = merchant_id or auth.role() = 'service_role');
drop policy if exists "checkout_sessions_update_owner" on checkout_sessions;
create policy "checkout_sessions_update_owner" on checkout_sessions for update using (auth.uid() = merchant_id or auth.role() = 'service_role');

-- Webhook endpoints
drop policy if exists "webhook_endpoints_select_owner" on webhook_endpoints;
create policy "webhook_endpoints_select_owner" on webhook_endpoints for select using (auth.uid() = user_id);
drop policy if exists "webhook_endpoints_insert_owner" on webhook_endpoints;
create policy "webhook_endpoints_insert_owner" on webhook_endpoints for insert with check (auth.uid() = user_id);
drop policy if exists "webhook_endpoints_update_owner" on webhook_endpoints;
create policy "webhook_endpoints_update_owner" on webhook_endpoints for update using (auth.uid() = user_id);
drop policy if exists "webhook_endpoints_delete_owner" on webhook_endpoints;
create policy "webhook_endpoints_delete_owner" on webhook_endpoints for delete using (auth.uid() = user_id);

-- Webhook logs
drop policy if exists "webhook_logs_select_owner" on webhook_logs;
create policy "webhook_logs_select_owner" on webhook_logs for select
using (
  exists (
    select 1 from webhook_endpoints we
    where we.id = webhook_logs.webhook_endpoint_id
    and we.user_id = auth.uid()
  )
);
drop policy if exists "webhook_logs_insert_service" on webhook_logs;
create policy "webhook_logs_insert_service" on webhook_logs for insert with check (auth.role() = 'service_role');
```
