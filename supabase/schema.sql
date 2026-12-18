-- One versioned private document per account. No admin keys on the client.
create table if not exists public.ielts_state (
 owner uuid primary key references auth.users(id) on delete cascade default auth.uid(),
 version integer not null default 1 check (version > 0),
 body jsonb not null check (jsonb_typeof(body) = 'object')
);
alter table public.ielts_state enable row level security;
revoke all on public.ielts_state from anon, public, authenticated;
grant select, insert, update on public.ielts_state to authenticated;
drop policy if exists "own_study" on public.ielts_state;
create policy "own_study" on public.ielts_state for all to authenticated
using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
