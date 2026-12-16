-- Tier-3-managed vehicle damage and insurance claims.
create table if not exists public.zfc_vehicle_damage_claims (
	id uuid primary key default gen_random_uuid(),
	claim_number text not null unique check (char_length(btrim(claim_number)) between 1 and 80),
	status text not null default 'draft' check (status in (
		'draft','review','evidence_requested','approved','rejected','assigned','closed'
	)),
	details jsonb not null default '{}'::jsonb check (jsonb_typeof(details)='object'),
	history jsonb not null default '[]'::jsonb check (jsonb_typeof(history)='array'),
	created_by uuid references public.zfc_user_profiles(id),
	created_by_name text not null default '',
	created_at timestamptz not null default now(),
	updated_by uuid references public.zfc_user_profiles(id),
	updated_by_name text not null default '',
	updated_at timestamptz not null default now()
);

create index if not exists zfc_vehicle_damage_claims_queue_idx
	on public.zfc_vehicle_damage_claims(status, updated_at desc);
alter table public.zfc_vehicle_damage_claims enable row level security;
alter table public.zfc_vehicle_damage_claims replica identity full;

drop policy if exists zfc_vehicle_damage_claims_tier3_all on public.zfc_vehicle_damage_claims;
create policy zfc_vehicle_damage_claims_tier3_all
	on public.zfc_vehicle_damage_claims for all to authenticated
	using (public.zfc_current_tier() >= 3)
	with check (public.zfc_current_tier() >= 3);

create or replace function public.zfc_stamp_vehicle_damage_claim()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
	actor_tier smallint := public.zfc_current_tier();
	actor_label text;
begin
	if actor_tier < 3 or auth.uid() is null then
		raise exception 'Schadenmeldungen dürfen nur durch Tier 3 bearbeitet werden.';
	end if;
	select coalesce(nullif(display_name,''), email) into actor_label
	from public.zfc_user_profiles where id = auth.uid();
	if tg_op = 'UPDATE' then
		new.created_by := old.created_by;
		new.created_by_name := old.created_by_name;
		new.created_at := old.created_at;
	else
		new.created_by := auth.uid();
		new.created_by_name := coalesce(actor_label, 'Tier 3');
		new.created_at := now();
	end if;
	new.updated_by := auth.uid();
	new.updated_by_name := coalesce(actor_label, 'Tier 3');
	new.updated_at := now();
	return new;
end;
$$;

revoke all on function public.zfc_stamp_vehicle_damage_claim() from public, anon, authenticated;
drop trigger if exists zfc_stamp_vehicle_damage_claim on public.zfc_vehicle_damage_claims;
create trigger zfc_stamp_vehicle_damage_claim
	before insert or update on public.zfc_vehicle_damage_claims
	for each row execute function public.zfc_stamp_vehicle_damage_claim();

grant select, insert, update on public.zfc_vehicle_damage_claims to authenticated;
revoke all on public.zfc_vehicle_damage_claims from anon;

do $$
begin
	if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
		and not exists (
			select 1 from pg_publication_tables
			where pubname='supabase_realtime' and schemaname='public' and tablename='zfc_vehicle_damage_claims'
		) then
		alter publication supabase_realtime add table public.zfc_vehicle_damage_claims;
	end if;
end;
$$;
