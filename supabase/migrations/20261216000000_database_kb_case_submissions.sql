-- Replace the seeded process catalog and add manager-published knowledge and case handoffs.
-- Case rows, documents, and process history are intentionally retained.

alter table public.zfc_process_definitions
	add column if not exists keywords text[] not null default array[]::text[],
	add column if not exists publish_to_kb boolean not null default false,
	add column if not exists requires_ceo_approval boolean not null default false;

delete from public.zfc_process_definitions;


alter table public.zfc_document_templates
	add column if not exists keywords text[] not null default array[]::text[],
	add column if not exists publish_to_kb boolean not null default false;

drop policy if exists zfc_process_definitions_read on public.zfc_process_definitions;
create policy zfc_process_definitions_read
	on public.zfc_process_definitions for select to authenticated
	using (is_published or publish_to_kb or public.zfc_current_tier() >= 3);

drop policy if exists zfc_document_templates_read on public.zfc_document_templates;
create policy zfc_document_templates_read
	on public.zfc_document_templates for select to authenticated
	using (
		((public.zfc_current_tier()::smallint = any(available_tiers) and is_published) or publish_to_kb)
		or public.zfc_current_tier() >= 3
		or exists (
			select 1 from public.zfc_case_documents doc
			where doc.document_type='template-'||zfc_document_templates.id::text
				and public.zfc_case_document_access(doc.case_id)
		)
	);

create table if not exists public.zfc_database_kb_entries (
	id uuid primary key default gen_random_uuid(),
	title text not null,
	category text not null check (category in ('Richtlinie','Leitfaden','Information')),
	summary text not null default '',
	content text not null,
	keywords text[] not null default array[]::text[],
	is_published boolean not null default false,
	created_by uuid not null references public.zfc_user_profiles(id),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (nullif(btrim(title),'') is not null),
	check (nullif(btrim(content),'') is not null)
);
alter table public.zfc_database_kb_entries enable row level security;
alter table public.zfc_database_kb_entries replica identity full;
drop policy if exists zfc_database_kb_entries_read on public.zfc_database_kb_entries;
drop policy if exists zfc_database_kb_entries_tier3_insert on public.zfc_database_kb_entries;
drop policy if exists zfc_database_kb_entries_tier3_update on public.zfc_database_kb_entries;
drop policy if exists zfc_database_kb_entries_tier3_delete on public.zfc_database_kb_entries;
create policy zfc_database_kb_entries_read
	on public.zfc_database_kb_entries for select to authenticated
	using (is_published or public.zfc_current_tier() >= 3);
create policy zfc_database_kb_entries_tier3_insert
	on public.zfc_database_kb_entries for insert to authenticated
	with check (public.zfc_current_tier() >= 3 and created_by=auth.uid());
create policy zfc_database_kb_entries_tier3_update
	on public.zfc_database_kb_entries for update to authenticated
	using (public.zfc_current_tier() >= 3)
	with check (public.zfc_current_tier() >= 3);
create policy zfc_database_kb_entries_tier3_delete
	on public.zfc_database_kb_entries for delete to authenticated
	using (public.zfc_current_tier() >= 3);
grant select,insert,update,delete on public.zfc_database_kb_entries to authenticated;
revoke all on public.zfc_database_kb_entries from anon;

create table if not exists public.zfc_case_submissions (
	id uuid primary key default gen_random_uuid(),
	case_id text not null,
	route text not null check (route in ('review','signature')),
	status text not null check (status in (
		'awaiting_review','awaiting_signature','in_progress','returned','forwarded','approved','signed'
	)),
	requested_by uuid not null references public.zfc_user_profiles(id),
	requested_by_name text not null default '',
	requested_tier smallint not null check (requested_tier between 1 and 3),
	created_by uuid not null references public.zfc_user_profiles(id),
	created_by_name text not null default '',
	assigned_to uuid references public.zfc_user_profiles(id),
	assigned_to_name text not null default '',
	review_note text not null default '',
	history jsonb not null default '[]'::jsonb check (jsonb_typeof(history)='array'),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index if not exists zfc_case_submissions_queue_idx
	on public.zfc_case_submissions(status,updated_at desc);
create index if not exists zfc_case_submissions_case_idx
	on public.zfc_case_submissions(case_id,created_at desc);
alter table public.zfc_case_submissions enable row level security;
alter table public.zfc_case_submissions replica identity full;
drop policy if exists zfc_case_submissions_read on public.zfc_case_submissions;
drop policy if exists zfc_case_submissions_create on public.zfc_case_submissions;
drop policy if exists zfc_case_submissions_update on public.zfc_case_submissions;
create policy zfc_case_submissions_read
	on public.zfc_case_submissions for select to authenticated
	using (public.zfc_case_document_access(case_id));
create policy zfc_case_submissions_create
	on public.zfc_case_submissions for insert to authenticated
	with check (
		public.zfc_case_document_access(case_id)
		and requested_by=auth.uid()
		and created_by=auth.uid()
		and requested_tier=public.zfc_current_tier()
		and status in ('awaiting_review','awaiting_signature')
	);
create policy zfc_case_submissions_update
	on public.zfc_case_submissions for update to authenticated
	using (
		public.zfc_current_tier() >= 3
		or assigned_to=auth.uid() and status in ('returned','forwarded')
	)
	with check (
		public.zfc_current_tier() >= 3
		or requested_by=auth.uid() and status in ('awaiting_review','awaiting_signature')
	);
grant select,insert,update on public.zfc_case_submissions to authenticated;
revoke all on public.zfc_case_submissions from anon;

create or replace function public.zfc_validate_case_submission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	actor_tier smallint := public.zfc_current_tier();
	case_item jsonb;
	history_length integer;
	last_event jsonb;
begin
	if auth.uid() is null or actor_tier < 1 then
		raise exception 'Anmeldung und gültige Tier-Berechtigung sind für Aktenübergaben erforderlich.';
	end if;
	case_item := public.zfc_case_document_case(new.case_id);
	if case_item is null or not public.zfc_case_document_access(new.case_id) then
		raise exception 'Kein berechtigter Zugriff auf die eingereichte Akte.';
	end if;
	if tg_op='INSERT' then
		if new.created_by is distinct from auth.uid()
			or new.requested_by is distinct from auth.uid()
			or new.requested_tier is distinct from actor_tier
			or new.status is distinct from (case when new.route='signature' then 'awaiting_signature' else 'awaiting_review' end)
			or actor_tier<3
				and case_item->>'createdById' is distinct from auth.uid()::text
				and case_item->'processWorkflow'->>'createdById' is distinct from auth.uid()::text
				and case_item->>'assignedToId' is distinct from auth.uid()::text
			or jsonb_array_length(new.history)<>1
			or new.history->0->>'actorId' is distinct from auth.uid()::text
			or (new.history->0->>'actorTier')::smallint is distinct from actor_tier
			or nullif(btrim(new.history->0->>'reason'),'') is null then
			raise exception 'Eine Akte muss von der angemeldeten Person mit einem nachvollziehbaren Prüf- oder Unterschriftsauftrag eingereicht werden.';
		end if;
	else
		if new.id is distinct from old.id
			or new.case_id is distinct from old.case_id
			or new.created_by is distinct from old.created_by
			or new.created_by_name is distinct from old.created_by_name
			or new.created_at is distinct from old.created_at then
			raise exception 'Identität und Aktenbezug einer Aktenübergabe sind unveränderlich.';
		end if;
		history_length := jsonb_array_length(new.history);
		if history_length<>jsonb_array_length(old.history)+1
			or (new.history #- array[(history_length-1)::text]) is distinct from old.history then
			raise exception 'Jede Statusänderung benötigt genau einen unveränderlichen Verlaufsvermerk.';
		end if;
		last_event := new.history->(history_length-1);
		if last_event->>'actorId' is distinct from auth.uid()::text
			or (last_event->>'actorTier')::smallint is distinct from actor_tier
			or nullif(btrim(last_event->>'reason'),'') is null then
			raise exception 'Verlaufsvermerk, handelnde Person und Begründung müssen übereinstimmen.';
		end if;
		if actor_tier>=3 then
			if new.route is distinct from old.route
				or new.requested_by is distinct from old.requested_by
				or new.requested_tier is distinct from old.requested_tier
				or old.status in ('approved','signed')
				or new.status not in ('in_progress','returned','forwarded','approved','signed')
				or nullif(btrim(new.review_note),'') is null
				or new.status in ('in_progress','returned','forwarded') and new.assigned_to is null
				or new.status='approved' and old.route<>'review'
				or new.status='signed' and old.route<>'signature' then
				raise exception 'Diese Prüf-, Rückgabe-, Weiterleitungs- oder Unterschriftsaktion ist nicht zulässig.';
			end if;
		elsif old.status not in ('returned','forwarded')
			or old.assigned_to is distinct from auth.uid()
			or new.requested_by is distinct from auth.uid()
			or new.requested_tier is distinct from actor_tier
			or new.status is distinct from (case when new.route='signature' then 'awaiting_signature' else 'awaiting_review' end)
			or new.assigned_to is not null then
			raise exception 'Nur die zugewiesene Person darf eine zurückgegebene Akte erneut einreichen.';
		end if;
	end if;
	return new;
end;
$$;
drop trigger if exists zfc_validate_case_submission on public.zfc_case_submissions;
create trigger zfc_validate_case_submission
	before insert or update on public.zfc_case_submissions
	for each row execute function public.zfc_validate_case_submission();
revoke all on function public.zfc_validate_case_submission() from public,anon,authenticated;

create or replace function public.zfc_validate_published_case_process_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
	if tg_op='INSERT' and not exists (
		select 1 from public.zfc_process_definitions definition
		where definition.process_code=new.process_code and definition.is_published
	) then
		raise exception 'Nur veröffentlichte Prozesse können aus einer Akte angefragt werden.';
	end if;
	return new;
end;
$$;
drop trigger if exists zfc_validate_published_case_process_request on public.zfc_case_process_requests;
create trigger zfc_validate_published_case_process_request
	before insert on public.zfc_case_process_requests
	for each row execute function public.zfc_validate_published_case_process_request();
revoke all on function public.zfc_validate_published_case_process_request() from public,anon,authenticated;

do $$
declare
	function_definition text;
	old_tier_guard text := $old$
				if actor_tier = 1 and case_code not in ('D1','D2','D3','D5','D6','R1','R2','R3','R6','R7','R8','V1','V2','V4','F1','F2','07b') then
					raise exception 'Dieser Prozess darf nicht durch Tier 1 eröffnet werden.';
				end if;
				if case_code in ('D4','D8','D9') and actor_tier < 3 then
					raise exception 'Dieser Prozess darf nur durch Tier 3 eröffnet werden.';
				end if;
$old$;
	new_tier_guard text := $new$
				if not exists (
					select 1 from public.zfc_process_definitions definition
					where definition.process_code=case_code
						and definition.is_published
						and definition.minimum_tier<=actor_tier
				) then
					raise exception 'Nur ein veröffentlichter Prozess für die angemeldete Tier-Stufe darf neu eröffnet werden.';
				end if;
$new$;
	old_link_guard text := $old$
			if actor_tier = 1 and linked_code not in ('D1','D2','D3','D5','D6','R1','R2','R3','R6','R7','R8','V1','V2','V4','F1','F2','07b')
				or linked_code in ('D4','D8','D9') and actor_tier < 3 then
				raise exception 'Dieser Prozess darf von der angemeldeten Tier-Stufe nicht mit der Akte verknüpft werden.';
			end if;
$old$;
	new_link_guard text := $new$
			if not exists (
				select 1 from public.zfc_process_definitions definition
				where definition.process_code=linked_code
					and definition.is_published
					and definition.minimum_tier<=actor_tier
			) then
				raise exception 'Dieser Prozess ist nicht veröffentlicht oder für die Tier-Stufe nicht freigegeben.';
			end if;
$new$;
	old_request_guard text := $old$
				or request_item->>'processCode' not in ('D1','D2','D3','D4','D5','D6','D7','D8','D9','07b','R1','R2','R3','R4','R5','R6','R7','R8','V1','V2','V3','V4','F1','F2')
$old$;
	new_request_guard text := $new$
				or not exists (
					select 1 from public.zfc_process_definitions definition
					where definition.process_code=request_item->>'processCode' and definition.is_published
				)
$new$;
	old_ceo_guard text := $old$if new_workflow->>'requiresCeoApproval' is distinct from
					(case when case_code in ('V2','V3','F1','F2') then 'true' else 'false' end) then$old$;
	new_ceo_guard text := $new$if new_workflow->>'requiresCeoApproval' is distinct from
					(case when exists (
						select 1 from public.zfc_process_definitions definition
						where definition.process_code=case_code and definition.requires_ceo_approval
					) then 'true' else 'false' end) then$new$;
begin
	select pg_get_functiondef('public.zfc_validate_app_state_tier_workflow()'::regprocedure)
	into function_definition;
	if position('Nur ein veröffentlichter Prozess für die angemeldete Tier-Stufe darf neu eröffnet werden.' in function_definition)>0
		and position('Dieser Prozess ist nicht veröffentlicht oder für die Tier-Stufe nicht freigegeben.' in function_definition)>0 then
		return;
	end if;
	if position(old_tier_guard in function_definition)=0
		or position(old_link_guard in function_definition)=0
		or position(old_request_guard in function_definition)=0
		or position(old_ceo_guard in function_definition)=0 then
		raise exception 'Could not safely replace the retired static process allowlists.';
	end if;
	function_definition := replace(function_definition,old_tier_guard,new_tier_guard);
	function_definition := replace(function_definition,old_link_guard,new_link_guard);
	function_definition := replace(function_definition,old_request_guard,new_request_guard);
	function_definition := replace(function_definition,old_ceo_guard,new_ceo_guard);
	execute function_definition;
end;
$$;

do $$
begin
	if not exists (
		select 1 from pg_publication_tables
		where pubname='supabase_realtime' and schemaname='public' and tablename='zfc_database_kb_entries'
	) then
		alter publication supabase_realtime add table public.zfc_database_kb_entries;
	end if;
	if not exists (
		select 1 from pg_publication_tables
		where pubname='supabase_realtime' and schemaname='public' and tablename='zfc_case_submissions'
	) then
		alter publication supabase_realtime add table public.zfc_case_submissions;
	end if;
end;
$$;
