-- Ensure profiles are created for new auth users
-- Run this in Supabase SQL editor or include in migrations

-- Function: insert profile row when a new auth user is created
create or replace function handle_new_user() returns trigger as $$
begin
  insert into profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

-- Trigger: call handle_new_user after insert on auth.users
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function handle_new_user();
