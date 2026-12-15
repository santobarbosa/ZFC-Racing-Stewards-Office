-- Tier-3-managed process definitions, reusable case documents, and process requests.
-- Existing case and process records are intentionally preserved.

alter table public.zfc_user_profiles
	add column if not exists access_role text not null default 'staff';

alter table public.zfc_user_profiles
	drop constraint if exists zfc_user_profiles_access_role_check;
alter table public.zfc_user_profiles
	add constraint zfc_user_profiles_access_role_check
	check (access_role in ('staff', 'tier3_manager'));

update public.zfc_user_profiles
set access_role='tier3_manager',updated_at=now()
where lower(email)=lower('s.barbosa.galaxy@gmail.com') and access_tier=3;

grant update (access_role) on public.zfc_user_profiles to authenticated;

drop policy if exists zfc_user_profiles_tier3_update on public.zfc_user_profiles;
create policy zfc_user_profiles_tier3_update
	on public.zfc_user_profiles for update to authenticated
	using (public.zfc_current_tier() >= 3 and (access_tier < 3 or public.zfc_is_system_admin()))
	with check (
		public.zfc_current_tier() >= 3
		and (
			(access_tier <= 2 and lower(btrim(position)) <> 'ceo')
			or (access_tier = 3 and public.zfc_is_system_admin())
		)
		and (access_role <> 'tier3_manager' or (access_tier = 3 and public.zfc_is_system_admin()))
	);

create table if not exists public.zfc_process_definitions (
	id uuid primary key default gen_random_uuid(),
	process_code text not null unique,
	title text not null,
	purpose text not null default '',
	summary text not null default '',
	category text not null default 'admin'
		check (category in ('discipline','race','admin','finance','esport')),
	minimum_tier smallint not null default 1 check (minimum_tier between 1 and 3),
	is_published boolean not null default false,
	created_by uuid not null references public.zfc_user_profiles(id),
	created_by_name text not null default '',
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
alter table public.zfc_process_definitions enable row level security;
drop policy if exists zfc_process_definitions_read on public.zfc_process_definitions;
drop policy if exists zfc_process_definitions_tier3_manage on public.zfc_process_definitions;
drop policy if exists zfc_process_definitions_tier3_insert on public.zfc_process_definitions;
drop policy if exists zfc_process_definitions_tier3_update on public.zfc_process_definitions;
drop policy if exists zfc_process_definitions_tier3_delete on public.zfc_process_definitions;
create policy zfc_process_definitions_read
	on public.zfc_process_definitions for select to authenticated
	using (is_published or public.zfc_current_tier() >= 3);
create policy zfc_process_definitions_tier3_insert
	on public.zfc_process_definitions for insert to authenticated
	with check (
		public.zfc_current_tier() >= 3
		and created_by = auth.uid()
		and minimum_tier between 1 and 3
	);
create policy zfc_process_definitions_tier3_update
	on public.zfc_process_definitions for update to authenticated
	using (public.zfc_current_tier() >= 3)
	with check (
		public.zfc_current_tier() >= 3
		and minimum_tier between 1 and 3
	);
create policy zfc_process_definitions_tier3_delete
	on public.zfc_process_definitions for delete to authenticated
	using (public.zfc_current_tier() >= 3);
grant select, insert, update, delete on public.zfc_process_definitions to authenticated;
revoke all on public.zfc_process_definitions from anon;

create table if not exists public.zfc_document_templates (
	id uuid primary key default gen_random_uuid(),
	title text not null,
	description text not null default '',
	fields jsonb not null default '[]'::jsonb check (jsonb_typeof(fields) = 'array'),
	available_tiers smallint[] not null default array[1,2,3]::smallint[],
	is_published boolean not null default false,
	created_by uuid not null references public.zfc_user_profiles(id),
	created_by_name text not null default '',
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (cardinality(available_tiers) > 0),
	check (available_tiers <@ array[1,2,3]::smallint[])
);
alter table public.zfc_document_templates enable row level security;
drop policy if exists zfc_document_templates_read on public.zfc_document_templates;
drop policy if exists zfc_document_templates_tier3_manage on public.zfc_document_templates;
drop policy if exists zfc_document_templates_tier3_insert on public.zfc_document_templates;
drop policy if exists zfc_document_templates_tier3_update on public.zfc_document_templates;
drop policy if exists zfc_document_templates_tier3_delete on public.zfc_document_templates;
create policy zfc_document_templates_read
	on public.zfc_document_templates for select to authenticated
	using (
		(public.zfc_current_tier()::smallint = any(available_tiers) and is_published)
		or public.zfc_current_tier() >= 3
		or exists (
			select 1 from public.zfc_case_documents doc
			where doc.document_type='template-'||zfc_document_templates.id::text
				and public.zfc_case_document_access(doc.case_id)
		)
	);
create policy zfc_document_templates_tier3_insert
	on public.zfc_document_templates for insert to authenticated
	with check (
		public.zfc_current_tier() >= 3
		and created_by = auth.uid()
		and cardinality(available_tiers) > 0
		and available_tiers <@ array[1,2,3]::smallint[]
	);
create policy zfc_document_templates_tier3_update
	on public.zfc_document_templates for update to authenticated
	using (public.zfc_current_tier() >= 3)
	with check (
		public.zfc_current_tier() >= 3
		and cardinality(available_tiers) > 0
		and available_tiers <@ array[1,2,3]::smallint[]
	);
create policy zfc_document_templates_tier3_delete
	on public.zfc_document_templates for delete to authenticated
	using (public.zfc_current_tier() >= 3);
grant select, insert, update, delete on public.zfc_document_templates to authenticated;
revoke all on public.zfc_document_templates from anon;

create or replace function public.zfc_sync_document_template_catalog()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
	insert into public.zfc_case_document_type_catalog(document_type,title,requires_approval)
	values ('template-'||new.id::text,new.title,false)
	on conflict (document_type) do update
	set title=excluded.title,requires_approval=false;
	return new;
end;
$$;
drop trigger if exists zfc_sync_document_template_catalog on public.zfc_document_templates;
create trigger zfc_sync_document_template_catalog
	after insert or update of title on public.zfc_document_templates
	for each row execute function public.zfc_sync_document_template_catalog();

create or replace function public.zfc_validate_custom_template_document()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	template public.zfc_document_templates%rowtype;
	template_id uuid;
begin
	if new.document_type not like 'template-%' then return new; end if;
	begin
		template_id := substring(new.document_type from 10)::uuid;
	exception when invalid_text_representation then
		raise exception 'Ungültige Formularvorlage.';
	end;
	select * into template
	from public.zfc_document_templates
	where id=template_id;
	if not found or template.title is distinct from new.title then
		raise exception 'Die Formularvorlage wurde nicht gefunden.';
	end if;
	if tg_op='INSERT' and (
		not template.is_published
		or not (public.zfc_current_tier()::smallint = any(template.available_tiers))
	) then
		raise exception 'Diese Formularvorlage ist nicht für deine Tier-Stufe freigegeben.';
	end if;
	return new;
end;
$$;
drop trigger if exists zfc_validate_custom_template_document on public.zfc_case_documents;
create trigger zfc_validate_custom_template_document
	before insert or update on public.zfc_case_documents
	for each row execute function public.zfc_validate_custom_template_document();
revoke all on function public.zfc_sync_document_template_catalog() from public, anon, authenticated;
revoke all on function public.zfc_validate_custom_template_document() from public, anon, authenticated;

do $$
declare
	function_definition text;
begin
	select pg_get_functiondef('public.zfc_prepare_case_document()'::regprocedure)
	into function_definition;
	if position('new.document_type not like ''template-%'' and case_item->>''caseType'' = ''steward''' in function_definition) > 0 then
		return;
	end if;
	if position($find$if case_item->>'caseType' = 'steward' and actor_tier < 3 then$find$ in function_definition) = 0
		or position($find$if new.process_code = case_item->>'processCode' and new.process_code <> '' then$find$ in function_definition) = 0
		or position($find$elsif new.process_code <> '' then$find$ in function_definition) = 0
		or position($find$raise exception 'Unbekannte Dokumentart.';$find$ in function_definition) = 0 then
		raise exception 'Could not safely update the case-document workflow for reusable templates.';
	end if;
	function_definition := replace(
		function_definition,
		$find$if case_item->>'caseType' = 'steward' and actor_tier < 3 then$find$,
		$replace$if new.document_type not like 'template-%' and case_item->>'caseType' = 'steward' and actor_tier < 3 then$replace$
	);
	function_definition := replace(
		function_definition,
		$find$if new.process_code = case_item->>'processCode' and new.process_code <> '' then$find$,
		$replace$if new.document_type not like 'template-%' and new.process_code = case_item->>'processCode' and new.process_code <> '' then$replace$
	);
	function_definition := replace(
		function_definition,
		$find$elsif new.process_code <> '' then$find$,
		$replace$elsif new.document_type not like 'template-%' and new.process_code <> '' then$replace$
	);
	function_definition := replace(
		function_definition,
		$find$		else
			raise exception 'Unbekannte Dokumentart.';
		end if;$find$,
		$replace$		elsif new.document_type like 'template-%' then
			null;
		else
			raise exception 'Unbekannte Dokumentart.';
		end if;$replace$
	);
	execute function_definition;
end;
$$;

create table if not exists public.zfc_case_process_requests (
	id uuid primary key default gen_random_uuid(),
	case_id text not null,
	process_code text not null,
	process_title text not null,
	reason text not null,
	requested_by uuid not null references public.zfc_user_profiles(id),
	requested_by_name text not null default '',
	requested_tier smallint not null check (requested_tier in (1,2)),
	status text not null default 'Tier-3-Prüfung ausstehend'
		check (status in ('Tier-3-Prüfung ausstehend','Freigegeben','Abgelehnt')),
	reviewed_by uuid references public.zfc_user_profiles(id),
	reviewed_by_name text not null default '',
	review_note text not null default '',
	created_at timestamptz not null default now(),
	reviewed_at timestamptz
);
create index if not exists zfc_case_process_requests_case_idx
	on public.zfc_case_process_requests(case_id, created_at desc);
alter table public.zfc_case_process_requests enable row level security;
alter table public.zfc_case_process_requests replica identity full;
drop policy if exists zfc_case_process_requests_read on public.zfc_case_process_requests;
drop policy if exists zfc_case_process_requests_submit on public.zfc_case_process_requests;
drop policy if exists zfc_case_process_requests_review on public.zfc_case_process_requests;
create policy zfc_case_process_requests_read
	on public.zfc_case_process_requests for select to authenticated
	using (public.zfc_current_tier() >= 1);
create policy zfc_case_process_requests_submit
	on public.zfc_case_process_requests for insert to authenticated
	with check (
		public.zfc_current_tier() in (1,2)
		and requested_by = auth.uid()
		and requested_tier = public.zfc_current_tier()
		and status = 'Tier-3-Prüfung ausstehend'
		and nullif(btrim(reason),'') is not null
	);
create policy zfc_case_process_requests_review
	on public.zfc_case_process_requests for update to authenticated
	using (public.zfc_current_tier() >= 3 and status = 'Tier-3-Prüfung ausstehend')
	with check (
		public.zfc_current_tier() >= 3
		and reviewed_by = auth.uid()
		and status in ('Freigegeben','Abgelehnt')
		and nullif(btrim(review_note),'') is not null
	);
grant select, insert, update on public.zfc_case_process_requests to authenticated;
revoke all on public.zfc_case_process_requests from anon;

create or replace function public.zfc_validate_case_process_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
	if tg_op='INSERT' then
		if public.zfc_current_tier() not in (1,2)
			or new.requested_by is distinct from auth.uid()
			or new.requested_tier is distinct from public.zfc_current_tier()
			or new.status is distinct from 'Tier-3-Prüfung ausstehend'
			or not public.zfc_case_document_access(new.case_id) then
			raise exception 'Prozessanfragen sind nur von Tier 1 oder Tier 2 in zugänglichen, offenen Akten zulässig.';
		end if;
	elsif tg_op='UPDATE' then
		if old.status is distinct from 'Tier-3-Prüfung ausstehend'
			or new.case_id is distinct from old.case_id
			or new.process_code is distinct from old.process_code
			or new.process_title is distinct from old.process_title
			or new.reason is distinct from old.reason
			or new.requested_by is distinct from old.requested_by
			or new.requested_by_name is distinct from old.requested_by_name
			or new.requested_tier is distinct from old.requested_tier
			or new.created_at is distinct from old.created_at
			or new.status not in ('Freigegeben','Abgelehnt')
			or new.reviewed_by is distinct from auth.uid()
			or nullif(btrim(new.review_note),'') is null then
			raise exception 'Prozessanfragen sind nach dem Eingang unveränderlich; Tier 3 muss eine begründete Prüfentscheidung dokumentieren.';
		end if;
	end if;
	return new;
end;
$$;
drop trigger if exists zfc_validate_case_process_request on public.zfc_case_process_requests;
create trigger zfc_validate_case_process_request
	before insert or update on public.zfc_case_process_requests
	for each row execute function public.zfc_validate_case_process_request();
revoke all on function public.zfc_validate_case_process_request() from public, anon, authenticated;

do $$
begin
	if not exists (
		select 1 from pg_publication_tables
		where pubname = 'supabase_realtime'
			and schemaname = 'public'
			and tablename = 'zfc_process_definitions'
	) then
		alter publication supabase_realtime add table public.zfc_process_definitions;
	end if;
	if not exists (
		select 1 from pg_publication_tables
		where pubname = 'supabase_realtime'
			and schemaname = 'public'
			and tablename = 'zfc_document_templates'
	) then
		alter publication supabase_realtime add table public.zfc_document_templates;
	end if;
	if not exists (
		select 1 from pg_publication_tables
		where pubname = 'supabase_realtime'
			and schemaname = 'public'
			and tablename = 'zfc_case_process_requests'
	) then
		alter publication supabase_realtime add table public.zfc_case_process_requests;
	end if;
end;
$$;
