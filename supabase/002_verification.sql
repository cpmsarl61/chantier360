-- À exécuter sur un environnement de recette après 001.
-- La transaction annule les comptes fictifs et les données de test.
begin;
insert into auth.users(id,email) values
 ('a0000000-0000-4000-8000-000000000001','owner-c360@example.invalid'),
 ('a0000000-0000-4000-8000-000000000002','editor-c360@example.invalid'),
 ('a0000000-0000-4000-8000-000000000003','reader-c360@example.invalid'),
 ('a0000000-0000-4000-8000-000000000004','other-c360@example.invalid');
set local role authenticated;
do $$
declare
 owner_id constant uuid:='a0000000-0000-4000-8000-000000000001';
 editor_id constant uuid:='a0000000-0000-4000-8000-000000000002';
 reader_id constant uuid:='a0000000-0000-4000-8000-000000000003';
 other_id constant uuid:='a0000000-0000-4000-8000-000000000004';
 project_id constant uuid:='a0000000-0000-4000-8000-000000000005';
 org uuid;
 rev bigint;
 payload constant jsonb:='{"code":"TEST","name":"Chantier test","zones":[],"Travaux":[],"Personnel":[],"Engins":[],"Finances":[],"Stocks":[],"Qualité":[]}';
begin
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 org:=public.c360_create_workspace('Entreprise test');
 perform public.c360_set_member(org,editor_id,'editor');
 perform public.c360_set_member(org,reader_id,'reader');
 select revision into strict rev from public.c360_save_project(org,project_id,0,payload);
 if rev<>1 then raise exception 'Création incorrecte'; end if;

 perform set_config('request.jwt.claim.sub',editor_id::text,true);
 select revision into strict rev from public.c360_save_project(org,project_id,1,payload);
 if rev<>2 then raise exception 'Révision incorrecte'; end if;
 begin
  perform public.c360_save_project(org,project_id,1,payload);
  raise exception 'Écrasement concurrent autorisé';
 exception when serialization_failure then null;
 end;
 begin
  perform public.c360_set_member(org,other_id,'reader');
  raise exception 'Éditeur autorisé à gérer les accès';
 exception when insufficient_privilege then null;
 end;

 perform set_config('request.jwt.claim.sub',reader_id::text,true);
 if (select count(*) from public.c360_projects(org))<>1 then raise exception 'Lecteur sans accès'; end if;
 begin
  perform public.c360_save_project(org,project_id,2,payload);
  raise exception 'Lecteur autorisé à écrire';
 exception when insufficient_privilege then null;
 end;

 perform set_config('request.jwt.claim.sub',other_id::text,true);
 if exists(select from public.c360_projects(org)) then raise exception 'Fuite inter-entreprises'; end if;
 begin
  perform public.c360_save_project(org,project_id,2,payload);
  raise exception 'Écriture inter-entreprises';
 exception when insufficient_privilege then null;
 end;

 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 perform public.c360_set_member(org,editor_id,'remove');
 perform set_config('request.jwt.claim.sub',editor_id::text,true);
 if exists(select from public.c360_projects(org)) then raise exception 'Accès conservé après retrait'; end if;
end
$$;
rollback;
