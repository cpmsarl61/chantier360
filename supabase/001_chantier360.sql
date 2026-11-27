begin;
create schema if not exists chantier360;
revoke all on schema chantier360 from public, anon, authenticated;
grant usage on schema chantier360 to authenticated;

create table chantier360.organizations (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(btrim(name)) between 1 and 120)
);
create table chantier360.members (
 org_id uuid not null references chantier360.organizations on delete cascade,
 user_id uuid not null references auth.users on delete cascade,
 role text not null check (role in ('owner','editor','reader')),
 primary key (org_id,user_id)
);
create table chantier360.projects (
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references chantier360.organizations on delete cascade,
 code text not null,
 payload jsonb not null check (jsonb_typeof(payload) = 'object'),
 revision bigint not null default 1,
 updated_at timestamptz not null default now(),
 unique (org_id, code)
);
alter table chantier360.organizations enable row level security;
alter table chantier360.members enable row level security;
alter table chantier360.projects enable row level security;

create function chantier360.member_role(p_org uuid)
returns text language sql stable security definer set search_path = ''
as $$ select role from chantier360.members where org_id=p_org and user_id=auth.uid() $$;
revoke all on function chantier360.member_role(uuid) from public, anon, authenticated;
grant execute on function chantier360.member_role(uuid) to authenticated;

create policy own_membership on chantier360.members for select to authenticated using (user_id=auth.uid());
create policy member_org on chantier360.organizations for select to authenticated using (chantier360.member_role(id) is not null);
create policy member_projects on chantier360.projects for select to authenticated using (chantier360.member_role(org_id) is not null);
grant select on chantier360.organizations, chantier360.members, chantier360.projects to authenticated;

create function public.c360_workspaces()
returns table(id uuid,name text,role text)
language sql stable security invoker set search_path = ''
as $$
 select o.id,o.name,m.role from chantier360.organizations o
 join chantier360.members m on m.org_id=o.id where m.user_id=auth.uid()
 order by o.name,o.id
$$;

create function public.c360_create_workspace(p_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_org uuid;
begin
 if auth.uid() is null then raise exception 'Authentification requise' using errcode='42501'; end if;
 insert into chantier360.organizations(name) values (btrim(p_name)) returning id into v_org;
 insert into chantier360.members(org_id,user_id,role) values(v_org,auth.uid(),'owner');
 return v_org;
end
$$;

create function public.c360_members(p_org uuid)
returns table(user_id uuid,role text) language plpgsql stable security definer set search_path = ''
as $$
begin
 if chantier360.member_role(p_org) is distinct from 'owner' then
  raise exception 'Accès administrateur requis' using errcode='42501';
 end if;
 return query select m.user_id,m.role from chantier360.members m where m.org_id=p_org order by m.role,m.user_id;
end
$$;

create function public.c360_set_member(p_org uuid,p_user uuid,p_role text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
 if chantier360.member_role(p_org) is distinct from 'owner' or p_user=auth.uid() then
  raise exception 'Accès administrateur requis' using errcode='42501';
 end if;
 if p_role='remove' then
  delete from chantier360.members where org_id=p_org and user_id=p_user and role<>'owner';
 elsif p_role in ('editor','reader') then
  insert into chantier360.members(org_id,user_id,role) values(p_org,p_user,p_role)
  on conflict (org_id,user_id) do update set role=excluded.role where members.role<>'owner';
 else
  raise exception 'Rôle invalide' using errcode='22023';
 end if;
end
$$;

create function public.c360_projects(p_org uuid)
returns table(id uuid,payload jsonb,revision bigint)
language sql stable security invoker set search_path = ''
as $$ select p.id,p.payload,p.revision from chantier360.projects p where p.org_id=p_org order by p.code $$;

create function public.c360_save_project(p_org uuid,p_id uuid,p_revision bigint,p_payload jsonb)
returns table(id uuid,revision bigint)
language plpgsql security definer set search_path = ''
as $$
declare v_code text; v_role text;
begin
 v_role:=chantier360.member_role(p_org);
 if v_role is null or v_role not in ('owner','editor') then
  raise exception 'Droit de modification requis' using errcode='42501';
 end if;
 v_code:=lower(btrim(p_payload->>'code'));
 if v_code is null or length(v_code) not between 1 and 80
    or length(btrim(coalesce(p_payload->>'name',''))) not between 1 and 180
    or octet_length(p_payload::text)>2000000
    or exists (
      select from unnest(array['zones','Travaux','Personnel','Engins','Finances','Stocks','Qualité']) as field(key)
      where jsonb_typeof(p_payload->field.key) is distinct from 'array'
    ) then
  raise exception 'Fiche chantier invalide' using errcode='22023';
 end if;
 if p_revision=0 then
  return query insert into chantier360.projects as p(id,org_id,code,payload)
   values(p_id,p_org,v_code,p_payload) returning p.id,p.revision;
 else
  return query update chantier360.projects p
   set code=v_code,payload=p_payload,revision=p.revision+1,updated_at=now()
   where p.org_id=p_org and p.id=p_id and p.revision=p_revision returning p.id,p.revision;
  if not found then
   raise exception 'Version modifiée ou chantier indisponible. Rechargez l’espace.' using errcode='40001';
  end if;
 end if;
end
$$;

revoke all on function
 public.c360_workspaces(),public.c360_create_workspace(text),public.c360_members(uuid),
 public.c360_set_member(uuid,uuid,text),public.c360_projects(uuid),
 public.c360_save_project(uuid,uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function
 public.c360_workspaces(),public.c360_create_workspace(text),public.c360_members(uuid),
 public.c360_set_member(uuid,uuid,text),public.c360_projects(uuid),
 public.c360_save_project(uuid,uuid,bigint,jsonb) to authenticated;
commit;
