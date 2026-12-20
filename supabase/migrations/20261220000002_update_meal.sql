-- Edit a meal and its blood reading in one transaction. Runs as the caller, so RLS applies.
create function public.update_meal(
  p_meal_id uuid,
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
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_patient uuid;
  v_blood uuid;
begin
  select patient_id, blood_measure_id into v_patient, v_blood
  from public.meals where id = p_meal_id;
  if not found then
    raise exception 'Meal not found';
  end if;

  if p_glucose is not null and v_blood is null then
    insert into public.blood_measure_records (patient_id, measured_at, value)
    values (v_patient, p_eaten_at, p_glucose)
    returning id into v_blood;
  elsif p_glucose is not null then
    update public.blood_measure_records
    set measured_at = p_eaten_at, value = p_glucose
    where id = v_blood;
  end if;

  update public.meals set
    eaten_at = p_eaten_at,
    ke = p_ke,
    blood_measure_id = case when p_glucose is null then null else v_blood end,
    dose_total = p_dose_total,
    carb_dose = p_carb_dose,
    correction_dose = p_correction_dose,
    ke_factor = p_ke_factor,
    correction_factor = p_correction_factor,
    correction_applied = p_correction_applied
  where id = p_meal_id;

  if p_glucose is null and v_blood is not null then
    delete from public.blood_measure_records where id = v_blood;
  end if;
end;
$$;

grant execute on function public.update_meal(uuid, timestamptz, numeric, numeric, numeric, numeric, numeric, numeric, numeric, boolean) to authenticated;
