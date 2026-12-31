-- ORISIS workspace membership and private board storage.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default 'Personal workspace',
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invited_email text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled')),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists workspace_invites_one_pending_email
  on public.workspace_invites (workspace_id, lower(invited_email))
  where status = 'pending';

create table if not exists public.user_boards (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  board jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.user_boards enable row level security;

create or replace function public.bootstrap_orisis_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_workspace_id uuid;
begin
  insert into public.profiles (user_id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (user_id) do update set email = excluded.email, full_name = excluded.full_name;

  insert into public.workspaces (owner_id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), 'Personal') || '''s workspace')
  on conflict (owner_id) do update set owner_id = excluded.owner_id
  returning id into new_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (new_workspace_id, new.id, 'owner')
  on conflict (workspace_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_orisis_auth_user_created on auth.users;
create trigger on_orisis_auth_user_created
  after insert or update on auth.users
  for each row execute procedure public.bootstrap_orisis_user();

-- Backfill accounts created before this SQL was installed.
insert into public.profiles (user_id, email, full_name)
select id, coalesce(email, ''), coalesce(raw_user_meta_data ->> 'full_name', '') from auth.users
on conflict (user_id) do update set email = excluded.email, full_name = excluded.full_name;

insert into public.workspaces (owner_id, name)
select id, coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), 'Personal') || '''s workspace' from auth.users
on conflict (owner_id) do nothing;

insert into public.workspace_members (workspace_id, user_id, role)
select workspaces.id, workspaces.owner_id, 'owner' from public.workspaces
on conflict (workspace_id, user_id) do nothing;

create or replace function public.accept_orisis_invite(invite_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  invitation public.workspace_invites%rowtype;
  current_email text;
begin
  current_email := lower(coalesce(auth.jwt() ->> 'email', ''));
  select * into invitation from public.workspace_invites
    where id = invite_id and status = 'pending' and lower(invited_email) = current_email;
  if not found then
    raise exception 'This invitation is invalid, expired, or belongs to another email.';
  end if;
  insert into public.workspace_members (workspace_id, user_id, role)
  values (invitation.workspace_id, auth.uid(), invitation.role)
  on conflict (workspace_id, user_id) do nothing;
  update public.workspace_invites set status = 'accepted' where id = invitation.id;
  return invitation.workspace_id;
end;
$$;

revoke all on function public.accept_orisis_invite(uuid) from public;
grant execute on function public.accept_orisis_invite(uuid) to authenticated;

create or replace function public.is_orisis_workspace_member(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = target_workspace and m.user_id = auth.uid()
  );
$$;

create or replace function public.can_manage_orisis_workspace(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = target_workspace and m.user_id = auth.uid() and m.role in ('owner', 'admin')
  );
$$;

revoke all on function public.is_orisis_workspace_member(uuid) from public;
revoke all on function public.can_manage_orisis_workspace(uuid) from public;
grant execute on function public.is_orisis_workspace_member(uuid) to authenticated;
grant execute on function public.can_manage_orisis_workspace(uuid) to authenticated;

drop policy if exists "Users can read their own board" on public.user_boards;
drop policy if exists "Users can create their own board" on public.user_boards;
drop policy if exists "Users can update their own board" on public.user_boards;
drop policy if exists "Workspace members can read board" on public.user_boards;
drop policy if exists "Owners create board" on public.user_boards;
drop policy if exists "Workspace members update board" on public.user_boards;
create policy "Workspace members can read board"
  on public.user_boards for select to authenticated
  using (
    owner_id = (select auth.uid()) or exists (
      select 1 from public.workspaces w
      where w.owner_id = user_boards.owner_id and public.is_orisis_workspace_member(w.id)
    )
  );
drop policy if exists "Owners create board" on public.user_boards;
drop policy if exists "Workspace members create board" on public.user_boards;
create policy "Workspace members create board"
  on public.user_boards for insert to authenticated
  with check (
    owner_id = (select auth.uid()) or exists (
      select 1 from public.workspaces w
      where w.owner_id = user_boards.owner_id and public.is_orisis_workspace_member(w.id)
    )
  );
create policy "Workspace members update board"
  on public.user_boards for update to authenticated
  using (
    owner_id = (select auth.uid()) or exists (
      select 1 from public.workspaces w
      where w.owner_id = user_boards.owner_id and public.is_orisis_workspace_member(w.id)
    )
  )
  with check (
    owner_id = (select auth.uid()) or exists (
      select 1 from public.workspaces w
      where w.owner_id = user_boards.owner_id and public.is_orisis_workspace_member(w.id)
    )
  );

drop policy if exists "Members read workspaces" on public.workspaces;
drop policy if exists "Owners update workspaces" on public.workspaces;
create policy "Members read workspaces" on public.workspaces for select to authenticated
  using (public.is_orisis_workspace_member(id));
create policy "Owners update workspaces" on public.workspaces for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "Members read workspace members" on public.workspace_members;
drop policy if exists "Owners manage workspace members" on public.workspace_members;
drop policy if exists "Owners update workspace roles" on public.workspace_members;
create policy "Members read workspace members" on public.workspace_members for select to authenticated
  using (public.is_orisis_workspace_member(workspace_id));
create policy "Owners manage workspace members" on public.workspace_members for delete to authenticated
  using (exists (select 1 from public.workspaces w where w.id = workspace_members.workspace_id and w.owner_id = (select auth.uid()) and workspace_members.user_id <> w.owner_id));
create policy "Owners update workspace roles" on public.workspace_members for update to authenticated
  using (exists (select 1 from public.workspaces w where w.id = workspace_members.workspace_id and w.owner_id = (select auth.uid()) and workspace_members.user_id <> w.owner_id))
  with check (role in ('admin', 'member') and exists (select 1 from public.workspaces w where w.id = workspace_members.workspace_id and w.owner_id = (select auth.uid()) and workspace_members.user_id <> w.owner_id));

drop policy if exists "Members read workspace profiles" on public.profiles;
drop policy if exists "Users update own profile" on public.profiles;
create policy "Members read workspace profiles" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or exists (
    select 1 from public.workspace_members theirs
    where theirs.user_id = profiles.user_id and public.is_orisis_workspace_member(theirs.workspace_id)
  ));
create policy "Users update own profile" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Workspace admins manage invitations" on public.workspace_invites;
drop policy if exists "Workspace admins create invitations" on public.workspace_invites;
drop policy if exists "Workspace admins update invitations" on public.workspace_invites;
drop policy if exists "Workspace admins cancel invitations" on public.workspace_invites;
create policy "Workspace admins manage invitations" on public.workspace_invites for select to authenticated
  using (public.can_manage_orisis_workspace(workspace_id));
create policy "Workspace admins create invitations" on public.workspace_invites for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and public.can_manage_orisis_workspace(workspace_id)
    and (role = 'member' or exists (
      select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid())
    ))
  );
create policy "Workspace admins update invitations" on public.workspace_invites for update to authenticated
  using (public.can_manage_orisis_workspace(workspace_id))
  with check (public.can_manage_orisis_workspace(workspace_id));
create policy "Workspace admins cancel invitations" on public.workspace_invites for delete to authenticated
  using (public.can_manage_orisis_workspace(workspace_id));
