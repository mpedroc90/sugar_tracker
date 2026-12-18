-- Store the calculator result with each meal so history does not depend on factors that change later.
alter table public.meals
  add column dose_total numeric check (dose_total >= 0),
  add column carb_dose numeric,
  add column correction_dose numeric,
  add column ke_factor numeric check (ke_factor > 0),
  add column correction_factor numeric check (correction_factor > 0),
  add column correction_applied boolean;

-- Blood reading + meal in one transaction. Runs as the caller, so RLS applies.
create function public.add_meal(
  p_patient_id uuid,
  p_eaten_at timestamptz,
  p_ke numeric,
  p_glucose numeric,
  p_dose_total numeric,
  p_carb_dose numeric,
  p_correction_dose numeric,
  p_ke_factor numeric,
  p_correction_factor numeric,
  p_correction_applied boolean
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_blood uuid;
  v_meal uuid;
begin
  if p_glucose is not null then
    insert into public.blood_measure_records (patient_id, measured_at, value)
    values (p_patient_id, p_eaten_at, p_glucose)
    returning id into v_blood;
  end if;

  insert into public.meals (
    patient_id, eaten_at, ke, blood_measure_id, dose_total, carb_dose,
    correction_dose, ke_factor, correction_factor, correction_applied
  )
  values (
    p_patient_id, p_eaten_at, p_ke, v_blood, p_dose_total, p_carb_dose,
    p_correction_dose, p_ke_factor, p_correction_factor, p_correction_applied
  )
  returning id into v_meal;

  return v_meal;
end;
$$;

-- Removes a meal and the blood reading it created.
create function public.delete_meal(p_meal_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_blood uuid;
begin
  delete from public.meals where id = p_meal_id returning blood_measure_id into v_blood;
  if v_blood is not null then
    delete from public.blood_measure_records where id = v_blood;
  end if;
end;
$$;

grant execute on function public.add_meal(uuid, timestamptz, numeric, numeric, numeric, numeric, numeric, numeric, numeric, boolean) to authenticated;
grant execute on function public.delete_meal(uuid) to authenticated;
