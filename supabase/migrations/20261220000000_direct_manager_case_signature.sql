-- Allow a Tier-3 Manager to submit and sign a case in one action.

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
	is_manager boolean := false;
begin
	if auth.uid() is null or actor_tier < 1 then
		raise exception 'Anmeldung und gültige Tier-Berechtigung sind für Aktenübergaben erforderlich.';
	end if;

	select exists (
		select 1
		from public.zfc_user_profiles actor
		where actor.id=auth.uid()
			and actor.access_tier>=3
			and actor.access_role='tier3_manager'
	) into is_manager;

	case_item := public.zfc_case_document_case(new.case_id);
	if case_item is null or not public.zfc_case_document_access(new.case_id) then
		raise exception 'Kein berechtigter Zugriff auf die eingereichte Akte.';
	end if;
	if tg_op='INSERT' then
		if exists (
			select 1 from public.zfc_case_submissions existing
			where existing.case_id=new.case_id and existing.status='signed'
		) then
			raise exception 'Eine bereits unterschriebene Akte kann nicht erneut eingereicht werden.';
		end if;

		history_length := jsonb_array_length(new.history);
		if new.created_by is distinct from auth.uid()
			or new.requested_by is distinct from auth.uid()
			or new.requested_tier is distinct from actor_tier
			or actor_tier<3
				and case_item->>'createdById' is distinct from auth.uid()::text
				and case_item->'processWorkflow'->>'createdById' is distinct from auth.uid()::text
				and case_item->>'assignedToId' is distinct from auth.uid()::text
			or (
				new.status is distinct from 'signed'
				and new.status is distinct from (case when new.route='signature' then 'awaiting_signature' else 'awaiting_review' end)
			)
			or new.status='signed' and (
				new.route is distinct from 'signature'
				or not is_manager
				or history_length<>2
				or new.history->0->>'actorId' is distinct from auth.uid()::text
				or new.history->1->>'actorId' is distinct from auth.uid()::text
				or new.history->1->>'action' is distinct from 'submitted_and_signed'
			)
			or new.status is distinct from 'signed' and history_length<>1
			or new.history->0->>'actorId' is distinct from auth.uid()::text
			or (new.history->0->>'actorTier')::smallint is distinct from actor_tier
			or nullif(btrim(new.history->0->>'reason'),'') is null
			or new.status='signed' and (
				nullif(btrim(new.history->1->>'reason'),'') is null
				or (new.history->1->>'actorTier')::smallint is distinct from actor_tier
				or new.assigned_to is distinct from auth.uid()
				or nullif(btrim(new.review_note),'') is null
			) then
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
				or new.status='signed' and (
					old.route<>'signature'
					or not is_manager
				) then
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
