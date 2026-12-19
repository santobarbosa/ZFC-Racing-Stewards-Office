-- Permit Tier 1+ staff to work in regular case documents, keep insurance data
-- restricted to Tier 3, and reserve final case signatures for Tier-3-Managers.

do $$
declare
	function_definition text;
	updated_definition text;
begin
	select pg_get_functiondef('public.zfc_prepare_case_document()'::regprocedure)
	into function_definition;
	updated_definition := regexp_replace(
		function_definition,
		'(?m)^[[:space:]]*if (new\.document_type not like ''template-%'' and )?case_item->>''caseType'' = ''steward'' and actor_tier < 3 then[[:space:]]*\n[[:space:]]*raise exception ''Für einen Steward-Fall ist der Dokumentenbereich geschlossen.'';[[:space:]]*\n[[:space:]]*end if;[[:space:]]*\n',
		'',
		'g'
	);
	if updated_definition is distinct from function_definition then
		execute updated_definition;
	elsif position('caseType'' = ''steward'' and actor_tier < 3' in function_definition) > 0 then
		raise exception 'Could not safely remove the legacy Tier-3-only case-document restriction.';
	end if;
end $$;

do $$
declare
	function_definition text;
	updated_definition text;
	lock_guard text := $guard$
		if exists (
			select 1
			from jsonb_array_elements(coalesce(old_state->'cases', '[]'::jsonb)) old_cases(value)
			where exists (
				select 1 from public.zfc_case_submissions submission
				where submission.case_id = old_cases.value->>'id'
					and submission.status = 'signed'
			)
			and not exists (
				select 1
				from jsonb_array_elements(coalesce(new.state->'cases', '[]'::jsonb)) new_cases(value)
				where new_cases.value->>'id' = old_cases.value->>'id'
					and new_cases.value is not distinct from old_cases.value
			)
		) then
			raise exception 'Eine unterschriebene Akte kann nicht mehr geändert oder gelöscht werden.';
		end if;
	$guard$;
begin
	select pg_get_functiondef('public.zfc_validate_app_state_tier_workflow()'::regprocedure)
	into function_definition;
	updated_definition := function_definition;
	if position('old_state := coalesce(old.state' in updated_definition) = 0 then
		updated_definition := replace(
			updated_definition,
			$find$	if actor_tier >= 3 then
		return new;
	end if;$find$,
			$replace$	if tg_op = 'UPDATE' then
		old_state := coalesce(old.state, '{}'::jsonb);
	$replace$||lock_guard||$replace$

	if actor_tier >= 3 then
		return new;
	end if;$replace$
		);
	end if;
	if position('Eine unterschriebene Akte kann nicht mehr geändert oder gelöscht werden.' in updated_definition) = 0 then
		updated_definition := replace(
			updated_definition,
			$find$old_state := coalesce(old.state, '{}'::jsonb);$find$,
			$replace$old_state := coalesce(old.state, '{}'::jsonb);
	$replace$||lock_guard
		);
	end if;
	if updated_definition is distinct from function_definition then
		execute updated_definition;
	elsif position('old_state := coalesce(old.state' in function_definition) = 0
		or position('Eine unterschriebene Akte kann nicht mehr geändert oder gelöscht werden.' in function_definition) = 0 then
		raise exception 'Could not safely restore case-state tracking and finalization.';
	end if;
end $$;

drop policy if exists zfc_team_portal_items_tier2_all on public.zfc_team_portal_items;
drop policy if exists zfc_team_portal_items_read on public.zfc_team_portal_items;
drop policy if exists zfc_team_portal_items_insert on public.zfc_team_portal_items;
drop policy if exists zfc_team_portal_items_update on public.zfc_team_portal_items;
create policy zfc_team_portal_items_read
	on public.zfc_team_portal_items for select to authenticated
	using (
		public.zfc_current_tier() >= 3
		or public.zfc_current_tier() >= 2 and item_type <> 'insurance'
	);
create policy zfc_team_portal_items_insert
	on public.zfc_team_portal_items for insert to authenticated
	with check (
		public.zfc_current_tier() >= 3
		or public.zfc_current_tier() >= 2 and item_type <> 'insurance'
	);
create policy zfc_team_portal_items_update
	on public.zfc_team_portal_items for update to authenticated
	using (
		public.zfc_current_tier() >= 3
		or public.zfc_current_tier() >= 2 and item_type <> 'insurance'
	)
	with check (
		public.zfc_current_tier() >= 3
		or public.zfc_current_tier() >= 2 and item_type <> 'insurance'
	);

do $$
declare
	function_definition text;
	updated_definition text;
begin
	select pg_get_functiondef('public.zfc_stamp_team_portal_item()'::regprocedure)
	into function_definition;
	updated_definition := replace(
		function_definition,
		$find$	if new.item_type='insurance' and new.status='active' and$find$,
		$replace$	if new.item_type='insurance' and actor_tier < 3 then
		raise exception 'Versicherungsdaten dürfen nur durch Tier 3 und Tier-3-Manager bearbeitet werden.';
	end if;
	if new.item_type='insurance' and new.status='active' and$replace$
	);
	if updated_definition is distinct from function_definition then
		execute updated_definition;
	elsif position('new.item_type=''insurance'' and actor_tier < 3' in function_definition) = 0 then
		raise exception 'Could not safely apply the insurance editing restriction.';
	end if;
end $$;

do $$
declare
	function_definition text;
	updated_definition text;
begin
	select pg_get_functiondef('public.zfc_team_portal_damage_claim_options(text)'::regprocedure)
	into function_definition;
	updated_definition := replace(
		function_definition,
		$find$if public.zfc_current_tier() < 2 or auth.uid() is null then
		raise exception 'Schadenakten-Referenzen sind nur ab Tier 2 verfügbar.';$find$,
		$replace$if public.zfc_current_tier() < 3 or auth.uid() is null then
		raise exception 'Versicherungs- und Schadenakten-Referenzen sind nur für Tier 3 und Tier-3-Manager verfügbar.';$replace$
	);
	if updated_definition is distinct from function_definition then
		execute updated_definition;
	elsif position('zfc_current_tier() < 2' in function_definition) > 0 then
		raise exception 'Could not safely restrict insurance-linked claim references.';
	end if;
end $$;

do $$
declare
	function_definition text;
	updated_definition text;
begin
	select pg_get_functiondef('public.zfc_validate_case_submission()'::regprocedure)
	into function_definition;
	updated_definition := replace(
		function_definition,
		$find$	if tg_op='INSERT' then$find$,
		$replace$	if tg_op='INSERT' then
		if exists (
			select 1 from public.zfc_case_submissions existing
			where existing.case_id=new.case_id and existing.status='signed'
		) then
			raise exception 'Eine bereits unterschriebene Akte kann nicht erneut eingereicht werden.';
		end if;$replace$
	);
	updated_definition := replace(
		updated_definition,
		$find$or new.status='signed' and old.route<>'signature' then$find$,
		$replace$or new.status='signed' and (
					old.route<>'signature'
					or not exists (
						select 1 from public.zfc_user_profiles actor
						where actor.id=auth.uid()
							and actor.access_tier>=3
							and actor.access_role='tier3_manager'
					)
				) then$replace$
	);
	if updated_definition is distinct from function_definition then
		execute updated_definition;
	elsif position('actor.access_role=''tier3_manager''' in function_definition) = 0
		or position('Eine bereits unterschriebene Akte kann nicht erneut eingereicht werden.' in function_definition) = 0 then
		raise exception 'Could not safely restrict final case signatures to Tier-3-Managers.';
	end if;
end $$;
