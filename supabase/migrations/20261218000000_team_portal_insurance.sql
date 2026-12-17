-- Tier-2+ team portal records, insurance contracts, and team documents.
create table if not exists public.zfc_team_portal_items (
	id uuid primary key default gen_random_uuid(),
	team_id text not null check (char_length(btrim(team_id)) between 1 and 120),
	item_type text not null check (item_type in ('insurance','driver_contract','reserve_driver','support_request')),
	title text not null check (char_length(btrim(title)) between 1 and 200),
	status text not null default 'draft' check (status in (
		'draft','requested','active','expired','declined','submitted','resolved'
	)),
	claim_id uuid references public.zfc_vehicle_damage_claims(id) on delete restrict,
	data jsonb not null default '{}'::jsonb check (jsonb_typeof(data)='object'),
	created_by uuid references public.zfc_user_profiles(id),
	created_by_name text not null default '',
	created_at timestamptz not null default now(),
	updated_by uuid references public.zfc_user_profiles(id),
	updated_by_name text not null default '',
	updated_at timestamptz not null default now(),
	check (claim_id is null or item_type='insurance'),
	check (item_type <> 'insurance' or coalesce(data->>'policy_type','') in (
		'vehicle_damage','third_party_liability','driver_accident','equipment','event_cancellation','legal_protection'
	))
);

create index if not exists zfc_team_portal_items_team_idx
	on public.zfc_team_portal_items(team_id, created_at desc);
create index if not exists zfc_team_portal_items_claim_idx
	on public.zfc_team_portal_items(claim_id) where claim_id is not null;
alter table public.zfc_team_portal_items enable row level security;
alter table public.zfc_team_portal_items replica identity full;

drop policy if exists zfc_team_portal_items_tier2_all on public.zfc_team_portal_items;
create policy zfc_team_portal_items_tier2_all
	on public.zfc_team_portal_items for all to authenticated
	using (public.zfc_current_tier() >= 2)
	with check (public.zfc_current_tier() >= 2);

create or replace function public.zfc_stamp_team_portal_item()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
	actor_tier smallint := public.zfc_current_tier();
	actor_label text;
	claim_details jsonb;
begin
	if actor_tier < 2 or auth.uid() is null then
		raise exception 'Teamportale dürfen nur ab Tier 2 bearbeitet werden.';
	end if;
	if new.item_type='insurance' and new.status='active'
		and (coalesce(btrim(new.data->>'contract_number'),'')='' or new.data->>'external_confirmation' is distinct from 'true') then
		raise exception 'Eine Police darf nur mit externer Vertragsnummer und bestätigtem Abschluss als aktiv dokumentiert werden.';
	end if;
	if new.item_type='driver_contract' and new.status='active'
		and new.data->>'contract_signed' is distinct from 'true' then
		raise exception 'Ein Fahrervertrag darf nur nach Bestätigung der Unterzeichnung als aktiv dokumentiert werden.';
	end if;
	if new.claim_id is not null then
		select details into claim_details
		from public.zfc_vehicle_damage_claims
		where id = new.claim_id;
		if not found or (
			claim_details->>'causing_team_id' is distinct from new.team_id
			and claim_details->>'affected_team_id' is distinct from new.team_id
		) then
			raise exception 'Die verknüpfte Schadenakte gehört nicht zu diesem Team.';
		end if;
	end if;
	select coalesce(nullif(display_name,''), email) into actor_label
	from public.zfc_user_profiles where id = auth.uid();
	if tg_op = 'UPDATE' then
		new.created_by := old.created_by;
		new.created_by_name := old.created_by_name;
		new.created_at := old.created_at;
	else
		new.created_by := auth.uid();
		new.created_by_name := coalesce(actor_label, 'Tier ' || actor_tier::text);
		new.created_at := now();
	end if;
	new.updated_by := auth.uid();
	new.updated_by_name := coalesce(actor_label, 'Tier ' || actor_tier::text);
	new.updated_at := now();
	return new;
end;
$$;

revoke all on function public.zfc_stamp_team_portal_item() from public, anon, authenticated;
drop trigger if exists zfc_stamp_team_portal_item on public.zfc_team_portal_items;
create trigger zfc_stamp_team_portal_item
	before insert or update on public.zfc_team_portal_items
	for each row execute function public.zfc_stamp_team_portal_item();

grant select, insert, update on public.zfc_team_portal_items to authenticated;
revoke delete on public.zfc_team_portal_items from authenticated;
revoke all on public.zfc_team_portal_items from anon;

create or replace function public.zfc_team_portal_damage_claim_options(p_team_id text)
returns table(id uuid, claim_number text, status text, incident_date text, event_name text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
	if public.zfc_current_tier() < 2 or auth.uid() is null then
		raise exception 'Schadenakten-Referenzen sind nur ab Tier 2 verfügbar.';
	end if;
	return query
	select claim.id, claim.claim_number, claim.status,
		coalesce(claim.details->>'incident_date',''),
		coalesce(claim.details->>'event',claim.details->>'location','')
	from public.zfc_vehicle_damage_claims claim
	where claim.details->>'causing_team_id' = p_team_id
		or claim.details->>'affected_team_id' = p_team_id
	order by claim.updated_at desc;
end;
$$;

revoke all on function public.zfc_team_portal_damage_claim_options(text) from public, anon;
grant execute on function public.zfc_team_portal_damage_claim_options(text) to authenticated;

do $$
begin
	if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
		and not exists (
			select 1 from pg_publication_tables
			where pubname='supabase_realtime'
				and schemaname='public'
				and tablename='zfc_team_portal_items'
		) then
		alter publication supabase_realtime add table public.zfc_team_portal_items;
	end if;
end;
$$;
