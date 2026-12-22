-- ============================================================
-- ENDURACE LAB · Rodillo: Strava, clasificaciones de los tramos y salidas en grupo
-- Ejecutar una vez en Supabase → SQL Editor. (También está al final de _build/supabase.sql)
-- ============================================================

-- Strava: permisos de cada persona (solo los lee la función «strava»)
create table if not exists public.strava_conexiones (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  athlete_id    text,
  access_token  text not null,
  refresh_token text not null,
  expira        timestamptz,
  actualizado   timestamptz not null default now()
);
alter table public.strava_conexiones enable row level security;
revoke all on public.strava_conexiones from anon, authenticated;

-- Clasificaciones de los tramos: la mejor marca de cada persona que quiere salir (con el nombre que elige)
create table if not exists public.rodillo_marcas (
  user_id  uuid not null references auth.users (id) on delete cascade,
  tramo    text not null check (char_length(tramo) <= 60),
  segundos int  not null check (segundos between 5 and 36000),
  alias    text not null check (char_length(alias) between 1 and 24),
  vatios   int,
  wkg      real,
  fecha    date not null default current_date,
  primary key (user_id, tramo)
);
create index if not exists rodillo_marcas_tramo on public.rodillo_marcas (tramo, segundos);
alter table public.rodillo_marcas enable row level security;
drop policy if exists "marcas visibles" on public.rodillo_marcas;
create policy "marcas visibles" on public.rodillo_marcas for select to authenticated using (true);
drop policy if exists "marcas propias" on public.rodillo_marcas;
create policy "marcas propias" on public.rodillo_marcas for insert to authenticated with check (user_id = auth.uid() and public.es_pro());
drop policy if exists "marcas propias cambiar" on public.rodillo_marcas;
create policy "marcas propias cambiar" on public.rodillo_marcas for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.es_pro());
drop policy if exists "marcas propias borrar" on public.rodillo_marcas;
create policy "marcas propias borrar" on public.rodillo_marcas for delete to authenticated using (user_id = auth.uid());
revoke all on public.rodillo_marcas from anon;
grant select, insert, update, delete on public.rodillo_marcas to authenticated;

-- Salidas en grupo: día, hora y recorrido (las crea quien tiene LAB PRO; las ve cualquiera con cuenta)
create table if not exists public.rodillo_salidas (
  id         bigint generated always as identity primary key,
  creada_por uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre     text not null check (char_length(nombre) between 3 and 80),
  ruta       text not null check (char_length(ruta) <= 40),
  empieza    timestamptz not null,
  creado     timestamptz not null default now()
);
create index if not exists rodillo_salidas_empieza on public.rodillo_salidas (empieza);
alter table public.rodillo_salidas enable row level security;
drop policy if exists "salidas visibles" on public.rodillo_salidas;
create policy "salidas visibles" on public.rodillo_salidas for select to authenticated using (true);
drop policy if exists "salidas crear" on public.rodillo_salidas;
create policy "salidas crear" on public.rodillo_salidas for insert to authenticated with check (creada_por = auth.uid() and public.es_pro() and empieza > now());
drop policy if exists "salidas borrar" on public.rodillo_salidas;
create policy "salidas borrar" on public.rodillo_salidas for delete to authenticated using (creada_por = auth.uid());
revoke all on public.rodillo_salidas from anon;
grant select, insert, delete on public.rodillo_salidas to authenticated;
