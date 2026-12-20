-- Food catalog (KE-Austauschtabelle): read-only reference data, names translated per language.

create type public.food_kind as enum ('per_ke', 'per_portion', 'free');
create type public.food_unit as enum ('g', 'ml');

-- Two levels: top-level categories (parent_id null) and their sections.
create table public.food_categories (
  id smallint generated always as identity primary key,
  slug text not null unique,
  parent_id smallint references public.food_categories(id) on delete cascade,
  sort_order smallint not null
);
create index on public.food_categories (parent_id);

create table public.food_category_translations (
  category_id smallint not null references public.food_categories(id) on delete cascade,
  lang text not null check (lang in ('de', 'es', 'en')),
  name text not null,
  primary key (category_id, lang)
);

-- kind per_ke:      `amount` (to `amount_max` for a range) of `unit` equals 1 KE.
--                   `amount_incl_waste` is the weight with stone/peel (fruit).
-- kind per_portion: one portion (`portion_amount` `portion_unit`, or a text note) is
--                   `ke_min`..`ke_max` KE (equal when exact).
-- kind free:        not counted, up to `free_up_to` `unit` (null = always/per portion).
create table public.foods (
  id integer generated always as identity primary key,
  category_id smallint not null references public.food_categories(id),
  kind public.food_kind not null,
  unit public.food_unit,
  amount numeric check (amount > 0),
  amount_max numeric,
  amount_incl_waste numeric check (amount_incl_waste > 0),
  ke_min numeric check (ke_min >= 0),
  ke_max numeric,
  free_up_to numeric check (free_up_to > 0),
  portion_amount numeric check (portion_amount > 0),
  portion_unit public.food_unit,
  sort_order integer not null,
  check (amount_max is null or amount_max > amount),
  check (ke_max is null or ke_max >= ke_min),
  check (kind <> 'per_ke' or (amount is not null and unit is not null)),
  check (kind <> 'per_portion' or (ke_min is not null and ke_max is not null)),
  check (free_up_to is null or unit is not null),
  check ((portion_amount is null) = (portion_unit is null))
);
create index on public.foods (category_id, sort_order);

create table public.food_translations (
  food_id integer not null references public.foods(id) on delete cascade,
  lang text not null check (lang in ('de', 'es', 'en')),
  name text not null,
  -- Household measure, e.g. "2 tablespoons".
  kitchen_measure text,
  -- Portion given as text, e.g. "medium portion", "2 pieces".
  portion_note text,
  primary key (food_id, lang)
);

-- Public reference data: readable without signing in (the app also works signed out).
alter table public.food_categories enable row level security;
alter table public.food_category_translations enable row level security;
alter table public.foods enable row level security;
alter table public.food_translations enable row level security;

create policy food_categories_select on public.food_categories for select to anon, authenticated using (true);
create policy food_category_translations_select on public.food_category_translations for select to anon, authenticated using (true);
create policy foods_select on public.foods for select to anon, authenticated using (true);
create policy food_translations_select on public.food_translations for select to anon, authenticated using (true);
