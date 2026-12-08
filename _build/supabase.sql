-- ENDURACE LAB · cuentas e historial (Supabase)
-- Pégalo entero en Supabase → SQL Editor → New query → Run. Se puede ejecutar más de una vez.
--
-- Qué guarda: solo RESÚMENES de cada informe del laboratorio (forma, fatiga, intensidad,
-- eficiencia, horas), nunca el CSV completo. Cada usuario solo puede ver y borrar lo suyo
-- (Row Level Security). Borrar la cuenta borra también todos sus datos.

-- 1. Perfil: consentimiento y carrera objetivo
create table if not exists public.perfiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  consentimiento timestamptz,              -- cuándo aceptó guardar datos (incluyen pulso = dato de salud)
  carrera       jsonb,                     -- {n: nombre, d: "AAAA-MM-DD", k: distancia}
  actualizado   timestamptz not null default now(),
  constraint carrera_pequena check (carrera is null or octet_length(carrera::text) < 2000)
);

-- 2. Historial de informes
create table if not exists public.informes (
  id        bigint generated always as identity primary key,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  huella    text not null,                 -- evita guardar dos veces el mismo archivo
  creado    timestamptz not null default now(),
  desde     date not null,
  hasta     date not null,
  perfil    text not null,
  datos     jsonb not null,                -- resumen: ctl, atl, tsb, intensidad, eficiencia, horas…
  unique (user_id, huella),
  constraint datos_pequenos check (octet_length(datos::text) < 20000)
);
create index if not exists informes_user_hasta on public.informes (user_id, hasta desc);

-- 3. Seguridad: cada uno solo accede a sus filas
alter table public.perfiles enable row level security;
alter table public.informes enable row level security;

drop policy if exists "perfil propio" on public.perfiles;
create policy "perfil propio" on public.perfiles
  for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "informes propios" on public.informes;
create policy "informes propios" on public.informes
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.perfiles, public.informes from anon;
grant select, insert, update, delete on public.perfiles, public.informes to authenticated;

-- 4. Borrar mi cuenta (y, en cascada, todos mis datos)
create or replace function public.borrar_mi_cuenta()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;

-- 5. Foto de perfil (imagen pequeña, 200×200, guardada como texto; se borra con la cuenta)
alter table public.perfiles add column if not exists foto text;
alter table public.perfiles drop constraint if exists foto_pequena;
alter table public.perfiles add constraint foto_pequena check (foto is null or (length(foto) < 80000 and foto like 'data:image/%'));

-- 6. Plan Pro. La marca va en app_metadata: solo el servidor (o tú, desde aquí) puede cambiarla;
--    el usuario no puede hacerse Pro desde su navegador. Más adelante la pondrá Stripe al pagar.
create or replace function public.es_pro() returns boolean language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'plan') = 'pro', false);
$$;

-- Las cuentas gratis guardan hasta 3 informes (volver a guardar el mismo no cuenta)
create or replace function public.limite_informes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce((auth.jwt() -> 'app_metadata' ->> 'plan') = 'pro', false) then return new; end if;
  if exists (select 1 from public.informes where user_id = new.user_id and huella = new.huella) then return new; end if;
  if (select count(*) from public.informes where user_id = new.user_id) >= 3 then
    raise exception 'limite_gratis' using hint = 'Las cuentas gratis guardan hasta 3 informes';
  end if;
  return new;
end $$;
drop trigger if exists informes_limite on public.informes;
create trigger informes_limite before insert on public.informes for each row execute function public.limite_informes();

-- Usuario Pro de prueba (cambia el correo para hacer Pro a otra persona; '{"plan":"free"}' para quitarlo)
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"plan":"pro"}'
where email = 'pro@endurace-lab.com';

-- 7. Tus entrenos guardados (formato compacto, nunca el archivo original) para ver tu informe al entrar
create table if not exists public.entrenos (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  csv         text not null,
  n           int,
  desde       date,
  hasta       date,
  actualizado timestamptz not null default now(),
  constraint entrenos_tamano check (length(csv) < 1500000)
);
alter table public.entrenos enable row level security;
drop policy if exists "entrenos propios" on public.entrenos;
create policy "entrenos propios" on public.entrenos
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.entrenos from anon;
grant select, insert, update, delete on public.entrenos to authenticated;

-- ============================================================
-- Garmin Connect (función «garmin»). Sin políticas: el navegador no puede leer los tokens;
-- solo la función, con la clave de servicio. Se borra sola si se borra la cuenta.
create table if not exists public.garmin_conexiones (
  user_id uuid primary key references auth.users(id) on delete cascade,
  garmin_user_id text unique,
  access_token text not null,
  refresh_token text not null,
  expira timestamptz not null,
  refresh_expira timestamptz,
  permisos text[] default '{}',
  creado timestamptz default now(),
  actualizado timestamptz default now()
);
alter table public.garmin_conexiones enable row level security;

-- ============================================================
-- Calendario de entrenos (enviados a Garmin) y actividades hechas. Los escribe solo la función «garmin»
-- (así lo que ves en la web y lo que hay en tu reloj siempre coinciden); cada usuario ve y borra lo suyo.
-- Se borra todo solo al borrar la cuenta o desconectar Garmin.
create table if not exists public.calendario (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  fecha       date not null,
  deporte     text not null,                -- RUNNING, CYCLING, LAP_SWIMMING
  nombre      text not null,
  minutos     int,                          -- duración prevista (si se sabe)
  desglose    text,                         -- «Calentamiento 15 min · 6 × 800 m · Calma 10 min»
  editor      jsonb,                        -- el entreno tal como está en el editor, para volver a abrirlo
  workout_id  bigint,                       -- id del entreno en Garmin
  schedule_id bigint,                       -- id de su día en el calendario de Garmin
  actividad   text,                         -- summary_id de la actividad que lo cumplió
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  constraint editor_pequeno check (editor is null or octet_length(editor::text) < 30000)
);
create index if not exists calendario_user_fecha on public.calendario (user_id, fecha);

create table if not exists public.garmin_actividades (
  summary_id  text primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  activity_id text,
  fecha       date not null,                -- día local de la actividad
  inicio      timestamptz,
  deporte     text,                         -- activityType de Garmin
  nombre      text,
  segundos    int,
  metros      real,
  fc_media    int,
  fc_max      int,
  potencia    int,
  kcal        int,
  desnivel    real,
  dispositivo text,
  creado      timestamptz not null default now()
);
create index if not exists garmin_actividades_user_fecha on public.garmin_actividades (user_id, fecha desc);

alter table public.calendario enable row level security;
alter table public.garmin_actividades enable row level security;
drop policy if exists "calendario propio" on public.calendario;
create policy "calendario propio" on public.calendario
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "garmin actividades propias" on public.garmin_actividades;
create policy "garmin actividades propias" on public.garmin_actividades
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "garmin actividades borrar" on public.garmin_actividades;
create policy "garmin actividades borrar" on public.garmin_actividades
  for delete to authenticated using (user_id = auth.uid());
revoke all on public.calendario, public.garmin_actividades from anon;
grant select on public.calendario to authenticated;
grant select, delete on public.garmin_actividades to authenticated;
