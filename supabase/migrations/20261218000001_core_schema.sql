-- Core schema: patients, membership, invites, readings, meals, insulin factors, settings.

create type public.member_role as enum ('owner', 'member');
create type public.factor_type as enum ('ke', 'correction');

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.patient_users (
  patient_id uuid not null references public.patients(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (patient_id, user_id)
);
create index on public.patient_users (user_id);

create table public.invites (
  token uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.invites (patient_id);

create table public.blood_measure_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  measured_at timestamptz not null default now(),
  -- mmol/L (typical range 4-10)
  value numeric(4,1) not null check (value between 0.5 and 40)
);
create index on public.blood_measure_records (patient_id, measured_at desc);

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  eaten_at timestamptz not null default now(),
  ke numeric not null check (ke >= 0),
  blood_measure_id uuid references public.blood_measure_records(id) on delete set null
);
create index on public.meals (patient_id, eaten_at desc);

-- One row per (patient, type, time window). type tells KE factor from correction factor.
create table public.insulin_factors (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  type public.factor_type not null,
  time_start time not null,
  time_end time not null,
  factor numeric not null check (factor > 0),
  check (time_start <> time_end)
);
create index on public.insulin_factors (patient_id, type);

-- Per-patient limits: max correction (Maximal Korrektur) and target glucose (Korrekturziel, mmol/L).
create table public.patient_settings (
  patient_id uuid primary key references public.patients(id) on delete cascade,
  max_correction numeric not null check (max_correction >= 0),
  correction_target numeric not null check (correction_target > 0)
);

-- Membership helper (security definer avoids RLS recursion on patient_users).
create function public.is_patient_member(p_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.patient_users
    where patient_id = p_patient_id and user_id = auth.uid()
  );
$$;

create function public.is_patient_owner(p_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.patient_users
    where patient_id = p_patient_id and user_id = auth.uid() and role = 'owner'
  );
$$;

-- Create patient and make caller owner in one step.
create function public.create_patient(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  insert into public.patients (name) values (p_name) returning id into v_id;
  insert into public.patient_users (patient_id, user_id, role) values (v_id, auth.uid(), 'owner');
  return v_id;
end;
$$;

-- Join patient via invite link token.
create function public.accept_invite(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_patient uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select patient_id into v_patient
  from public.invites
  where token = p_token and revoked_at is null and expires_at > now();
  if v_patient is null then
    raise exception 'invalid or expired invite';
  end if;
  insert into public.patient_users (patient_id, user_id)
  values (v_patient, auth.uid())
  on conflict do nothing;
  return v_patient;
end;
$$;

revoke all on function public.create_patient(text), public.accept_invite(uuid) from public, anon;
grant execute on function public.create_patient(text), public.accept_invite(uuid) to authenticated;

-- RLS
alter table public.patients enable row level security;
alter table public.patient_users enable row level security;
alter table public.invites enable row level security;
alter table public.blood_measure_records enable row level security;
alter table public.meals enable row level security;
alter table public.insulin_factors enable row level security;
alter table public.patient_settings enable row level security;

create policy patients_select on public.patients for select to authenticated
  using (public.is_patient_member(id));
create policy patients_update on public.patients for update to authenticated
  using (public.is_patient_owner(id));
create policy patients_delete on public.patients for delete to authenticated
  using (public.is_patient_owner(id));

create policy patient_users_select on public.patient_users for select to authenticated
  using (public.is_patient_member(patient_id));
create policy patient_users_delete on public.patient_users for delete to authenticated
  using (user_id = auth.uid() or public.is_patient_owner(patient_id));

create policy invites_all on public.invites for all to authenticated
  using (public.is_patient_owner(patient_id))
  with check (public.is_patient_owner(patient_id) and created_by = auth.uid());

create policy blood_measure_records_all on public.blood_measure_records for all to authenticated
  using (public.is_patient_member(patient_id))
  with check (public.is_patient_member(patient_id));

create policy meals_all on public.meals for all to authenticated
  using (public.is_patient_member(patient_id))
  with check (public.is_patient_member(patient_id));

create policy insulin_factors_all on public.insulin_factors for all to authenticated
  using (public.is_patient_member(patient_id))
  with check (public.is_patient_member(patient_id));

create policy patient_settings_all on public.patient_settings for all to authenticated
  using (public.is_patient_member(patient_id))
  with check (public.is_patient_member(patient_id));
