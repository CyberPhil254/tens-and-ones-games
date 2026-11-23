-- Accounts and sync for Tens and Ones. See docs/accounts-spec.md.
-- One family per signed-in parent, the children of that family, and one progress document per child.
-- A parent reaches only rows of their own family. Invite codes are checked here, on the server.

create schema if not exists private;

-- Invite codes: never reachable through the API. Philipp adds them in the SQL editor.
create table private.invite_codes (
  code text primary key check (code ~ '^[A-Z0-9]{6,20}$'),
  note text,
  max_uses integer not null default 1 check (max_uses > 0),
  used integer not null default 0 check (used >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table private.invite_codes enable row level security;

-- One row per account. The id is the signed-in parent's id; the email itself stays in Supabase's sign-in tables.
create table public.families (
  id uuid primary key references auth.users (id) on delete cascade,
  consent_at timestamptz not null default now(),
  consent_version text not null check (char_length(consent_version) between 1 and 20),
  invite_code text references private.invite_codes (code) on delete set null,
  created_at timestamptz not null default now()
);
create index families_invite_code_idx on public.families (invite_code);
alter table public.families enable row level security;

-- A child: nickname, animal picture, stage. The id is the one the app made on the device.
create table public.children (
  family_id uuid not null references public.families (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  nickname text not null check (char_length(nickname) between 1 and 24),
  picture text not null check (picture ~ '^[a-z]{1,20}$'),
  stage smallint not null check (stage in (1, 2)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (family_id, id)
);
alter table public.children enable row level security;

-- One progress document per child. The app reads it with the same reader it uses for saved data.
create table public.progress (
  family_id uuid not null,
  child_id text not null,
  doc jsonb not null check (jsonb_typeof(doc) = 'object' and octet_length(doc::text) < 500000),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (family_id, child_id),
  foreign key (family_id, child_id) references public.children (family_id, id) on delete cascade
);
alter table public.progress enable row level security;

-- Server time on every change; the version goes up by one on every update, so a device can tell
-- that it was not the last to write (update ... where version = the one it read).
create function private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_table_name = 'progress' then
    new.version := case when tg_op = 'UPDATE' then old.version + 1 else 1 end;
  end if;
  return new;
end $$;

create trigger children_touch before insert or update on public.children
  for each row execute function private.touch();
create trigger progress_touch before insert or update on public.progress
  for each row execute function private.touch();

-- A family holds a handful of children, not hundreds.
create function private.children_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.children c where c.family_id = new.family_id) >= 8 then
    raise exception 'A family can have up to 8 children' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger children_limit before insert on public.children
  for each row execute function private.children_limit();

-- Row-level security: own family only.
create policy families_select_own on public.families for select to authenticated
  using ((select auth.uid()) = id);

create policy children_select_own on public.children for select to authenticated
  using ((select auth.uid()) = family_id);
create policy children_insert_own on public.children for insert to authenticated
  with check ((select auth.uid()) = family_id);
create policy children_update_own on public.children for update to authenticated
  using ((select auth.uid()) = family_id) with check ((select auth.uid()) = family_id);
create policy children_delete_own on public.children for delete to authenticated
  using ((select auth.uid()) = family_id);

create policy progress_select_own on public.progress for select to authenticated
  using ((select auth.uid()) = family_id);
create policy progress_insert_own on public.progress for insert to authenticated
  with check ((select auth.uid()) = family_id);
create policy progress_update_own on public.progress for update to authenticated
  using ((select auth.uid()) = family_id) with check ((select auth.uid()) = family_id);
create policy progress_delete_own on public.progress for delete to authenticated
  using ((select auth.uid()) = family_id);

-- What a signed-in parent may reach through the API. Nobody who is not signed in reaches anything.
revoke all on public.families, public.children, public.progress from anon, authenticated;
grant select on public.families to authenticated;
grant select, insert, update, delete on public.children to authenticated;
grant select, insert, update, delete on public.progress to authenticated;

-- Creating the family: the only way in. Checks the invite code, counts the use, records the consent.
create function private.join_family(p_code text, p_consent text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  c text := upper(btrim(coalesce(p_code, '')));
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if exists (select 1 from public.families f where f.id = uid) then
    return;
  end if;
  update private.invite_codes i set used = i.used + 1
    where i.code = c and i.used < i.max_uses and (i.expires_at is null or i.expires_at > now());
  if not found then
    raise exception 'This invite code is not valid' using errcode = 'P0001';
  end if;
  insert into public.families (id, consent_version, invite_code) values (uid, p_consent, c);
end $$;

-- Deleting the account: the sign-in row goes, and the family, children and progress go with it.
create function private.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  delete from auth.users u where u.id = uid;
end $$;

-- The two calls the app makes. They only pass on to the private functions above.
create function public.join_family(invite_code text, consent_version text) returns void
language sql security invoker set search_path = '' as $$
  select private.join_family(invite_code, consent_version);
$$;

create function public.delete_account() returns void
language sql security invoker set search_path = '' as $$
  select private.delete_account();
$$;

revoke all on function private.touch(), private.children_limit(),
  private.join_family(text, text), private.delete_account() from public, anon, authenticated;
revoke all on function public.join_family(text, text), public.delete_account() from public, anon, authenticated;

grant usage on schema private to authenticated;
grant execute on function private.join_family(text, text), private.delete_account() to authenticated;
grant execute on function public.join_family(text, text), public.delete_account() to authenticated;
