-- Keep submitted archive cases editable until a Tier-3 Manager signs them.
-- Final archival requires the signature recorded in the Application Center.

create or replace function public.zfc_case_has_signed_submission(p_case_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
	is_signed boolean := false;
begin
	if to_regclass('public.zfc_case_submissions') is null then
		return false;
	end if;
	execute 'select exists (
		select 1 from public.zfc_case_submissions
		where case_id = $1 and route = ''signature'' and status = ''signed''
	)' into is_signed using p_case_id;
	return is_signed;
end;
$$;
revoke all on function public.zfc_case_has_signed_submission(text) from public, anon, authenticated;

do $$
declare
	function_definition text;
	updated_definition text;
begin
	select pg_get_functiondef('public.zfc_validate_case_archive_workflow()'::regprocedure)
	into function_definition;
	updated_definition := regexp_replace(
		function_definition,
		$pattern$(?m)^[[:space:]]*if old_archive->>'status'='submitted'[[:space:]]*
			and \(case_item - array\['archiveWorkflow','updatedAt'\]\)[[:space:]]*
			is distinct from \(old_case - array\['archiveWorkflow','updatedAt'\]\) then[[:space:]]*
			raise exception 'Eingereichte Akten sind bis zum endgültigen Abschluss durch Tier 3 gesperrt\.';[[:space:]]*
			end if;[[:space:]]*$pattern$,
		'',
		'g'
	);
	updated_definition := replace(
		updated_definition,
		$find$if old_archive->>'status' is distinct from 'submitted'
				or actor_tier<>3
				or last_event->>'action' is distinct from 'archived'$find$,
		$replace$if old_archive->>'status' is distinct from 'submitted'
				or actor_tier<>3
				or not exists (
					select 1 from public.zfc_user_profiles actor
					where actor.id=auth.uid() and actor.access_role='tier3_manager'
				)
				or not public.zfc_case_has_signed_submission(case_item->>'id')
				or last_event->>'action' is distinct from 'archived'$replace$
	);
	if position('Eingereichte Akten sind bis zum endgültigen Abschluss durch Tier 3 gesperrt.' in updated_definition)>0
		or position('public.zfc_case_has_signed_submission(case_item->>''id'')' in updated_definition)=0 then
		raise exception 'Could not safely update the submitted archive workflow.';
	end if;
	if updated_definition is distinct from function_definition then
		execute updated_definition;
	end if;
end $$;

do $$
declare
	function_definition text;
	updated_definition text;
begin
	select pg_get_functiondef('public.zfc_validate_app_state_tier_workflow()'::regprocedure)
	into function_definition;
	if position('public.zfc_case_has_signed_submission(old_cases.value->>''id'')' in function_definition)>0
		and position('new_cases.value->''archiveWorkflow''->>''status''=''archived''' in function_definition)>0 then
		return;
	end if;
	updated_definition := replace(
		function_definition,
		$find$and new_cases.value is not distinct from old_cases.value$find$,
		$replace$and (
					new_cases.value is not distinct from old_cases.value
					or (
						old_cases.value->'archiveWorkflow'->>'status'='submitted'
						and new_cases.value->'archiveWorkflow'->>'status'='archived'
						and actor_tier=3
						and exists (
							select 1 from public.zfc_user_profiles actor
							where actor.id=auth.uid() and actor.access_role='tier3_manager'
						)
						and public.zfc_case_has_signed_submission(old_cases.value->>'id')
						and (new_cases.value - array['archiveWorkflow','updatedAt','history'])
							is not distinct from (old_cases.value - array['archiveWorkflow','updatedAt','history'])
						and jsonb_typeof(coalesce(old_cases.value->'history','[]'::jsonb))='array'
						and jsonb_typeof(coalesce(new_cases.value->'history','[]'::jsonb))='array'
						and jsonb_array_length(coalesce(new_cases.value->'history','[]'::jsonb))
							=jsonb_array_length(coalesce(old_cases.value->'history','[]'::jsonb))+1
						and (new_cases.value->'history' #- array[
							(jsonb_array_length(coalesce(new_cases.value->'history','[]'::jsonb))-1)::text
						]) is not distinct from coalesce(old_cases.value->'history','[]'::jsonb)
						and new_cases.value->'history'->(jsonb_array_length(coalesce(new_cases.value->'history','[]'::jsonb))-1)->>'actorId'=auth.uid()::text
						and (new_cases.value->'history'->(jsonb_array_length(coalesce(new_cases.value->'history','[]'::jsonb))-1)->>'actorTier')::smallint=actor_tier
						and new_cases.value->'history'->(jsonb_array_length(coalesce(new_cases.value->'history','[]'::jsonb))-1)->>'text'
							='Akte durch Tier 3 endgültig archiviert.'
					)
				)$replace$
	);
	if position('Eine unterschriebene Akte kann nicht mehr geändert oder gelöscht werden.' in function_definition)=0
		or position('and new_cases.value is not distinct from old_cases.value' in function_definition)=0 then
		raise exception 'Could not safely update the signed case lock.';
	end if;
	if updated_definition is distinct from function_definition then
		execute updated_definition;
	end if;
end $$;
