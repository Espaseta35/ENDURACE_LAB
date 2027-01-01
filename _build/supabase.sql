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

-- ============================================================
-- Entrenadores (fase 1: el entrenador VE el calendario, las actividades y el informe de sus atletas).
-- El atleta crea una invitación (enlace con código, caduca en 7 días) y acepta compartir sus datos;
-- el entrenador la acepta con su cuenta. Cualquiera de los dos puede cortar la relación cuando quiera.
create table if not exists public.entrenador_atletas (
  id               bigint generated always as identity primary key,
  atleta           uuid not null references auth.users (id) on delete cascade,
  entrenador       uuid references auth.users (id) on delete cascade,
  codigo           text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  estado           text not null default 'pendiente' check (estado in ('pendiente', 'activo')),
  atleta_nombre    text,
  entrenador_nombre text,
  consentimiento   timestamptz not null default now(),  -- cuándo aceptó el atleta compartir sus datos (incluyen pulso)
  caduca           timestamptz not null default now() + interval '7 days',
  creado           timestamptz not null default now(),
  aceptado         timestamptz,
  constraint no_a_uno_mismo check (entrenador is null or entrenador <> atleta)
);
create index if not exists ea_atleta on public.entrenador_atletas (atleta);
create index if not exists ea_entrenador on public.entrenador_atletas (entrenador);
create unique index if not exists ea_unico on public.entrenador_atletas (atleta, entrenador) where entrenador is not null;
alter table public.entrenador_atletas enable row level security;

-- Cada uno ve sus relaciones (como atleta o como entrenador) y puede borrarlas. Crear y aceptar va por funciones.
drop policy if exists "relaciones propias" on public.entrenador_atletas;
create policy "relaciones propias" on public.entrenador_atletas
  for select to authenticated using (atleta = auth.uid() or entrenador = auth.uid());
drop policy if exists "cortar relacion" on public.entrenador_atletas;
create policy "cortar relacion" on public.entrenador_atletas
  for delete to authenticated using (atleta = auth.uid() or entrenador = auth.uid());
revoke all on public.entrenador_atletas from anon;
grant select, delete on public.entrenador_atletas to authenticated;

-- ¿Soy entrenador (activo) de esta persona?
create or replace function public.es_mi_atleta(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.entrenador_atletas r
                 where r.atleta = a and r.entrenador = auth.uid() and r.estado = 'activo');
$$;
revoke all on function public.es_mi_atleta(uuid) from public, anon;
grant execute on function public.es_mi_atleta(uuid) to authenticated;

-- El atleta crea una invitación (solo una pendiente a la vez) y recibe el código del enlace
create or replace function public.invitar_entrenador(nombre text) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  delete from public.entrenador_atletas where atleta = auth.uid() and estado = 'pendiente';
  if (select count(*) from public.entrenador_atletas where atleta = auth.uid()) >= 5 then raise exception 'demasiados_entrenadores'; end if;
  insert into public.entrenador_atletas (atleta, atleta_nombre) values (auth.uid(), left(nullif(trim(nombre), ''), 80))
  returning codigo into c;
  return c;
end $$;
revoke all on function public.invitar_entrenador(text) from public, anon;
grant execute on function public.invitar_entrenador(text) to authenticated;

-- Qué invitación es (para enseñar «X quiere que seas su entrenador» antes de aceptar)
create or replace function public.ver_invitacion(c text) returns table (atleta_nombre text, valida boolean, propia boolean)
language sql stable security definer set search_path = '' as $$
  select r.atleta_nombre, (r.estado = 'pendiente' and r.caduca > now()), (r.atleta = auth.uid())
  from public.entrenador_atletas r where r.codigo = c;
$$;
revoke all on function public.ver_invitacion(text) from public, anon;
grant execute on function public.ver_invitacion(text) to authenticated;

-- El entrenador acepta con su cuenta
create or replace function public.aceptar_invitacion(c text, nombre text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.entrenador_atletas;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select * into r from public.entrenador_atletas where codigo = c for update;
  if r.id is null or r.estado <> 'pendiente' or r.caduca < now() then raise exception 'invitacion_no_valida'; end if;
  if r.atleta = auth.uid() then raise exception 'invitacion_propia'; end if;
  if exists (select 1 from public.entrenador_atletas where atleta = r.atleta and entrenador = auth.uid()) then
    delete from public.entrenador_atletas where id = r.id;   -- ya erais entrenador y atleta
    return r.atleta;
  end if;
  update public.entrenador_atletas
     set entrenador = auth.uid(), entrenador_nombre = left(nullif(trim(nombre), ''), 80), estado = 'activo', aceptado = now(),
         codigo = encode(extensions.gen_random_bytes(16), 'hex')   -- el enlace deja de valer
   where id = r.id;
  return r.atleta;
end $$;
revoke all on function public.aceptar_invitacion(text, text) from public, anon;
grant execute on function public.aceptar_invitacion(text, text) to authenticated;

-- Lo que el entrenador puede LEER de sus atletas (nunca escribir ni borrar)
drop policy if exists "entrenador ve calendario" on public.calendario;
create policy "entrenador ve calendario" on public.calendario
  for select to authenticated using (public.es_mi_atleta(user_id));
drop policy if exists "entrenador ve actividades" on public.garmin_actividades;
create policy "entrenador ve actividades" on public.garmin_actividades
  for select to authenticated using (public.es_mi_atleta(user_id));
drop policy if exists "entrenador ve entrenos" on public.entrenos;
create policy "entrenador ve entrenos" on public.entrenos
  for select to authenticated using (public.es_mi_atleta(user_id));

-- ============================================================
-- LAB PRO · suscripciones (las escribe solo Stripe a través de la función «stripe-webhook»).
-- Cada usuario ve la suya. Sirve para enseñar en Mi cuenta el plan, la renovación o la baja,
-- y para contar las plazas de fundador (100).
create table if not exists public.suscripciones (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  plan           text not null check (plan in ('mensual', 'anual', 'fundador')),
  estado         text not null,                 -- active, trialing, past_due, canceled, unpaid…
  stripe_customer text,
  stripe_subscription text unique,
  renueva        timestamptz,                   -- fin del periodo pagado
  cancela_al_final boolean not null default false,
  creado         timestamptz not null default now(),
  actualizado    timestamptz not null default now()
);
alter table public.suscripciones enable row level security;
drop policy if exists "suscripcion propia" on public.suscripciones;
create policy "suscripcion propia" on public.suscripciones for select to authenticated using (user_id = auth.uid());
revoke all on public.suscripciones from anon;
grant select on public.suscripciones to authenticated;

-- PRO también puede darse a mano con fecha de fin (app_metadata.pro_hasta = 'AAAA-MM-DD').
-- Así el servidor sabe quién es PRO de verdad (para los límites de la base de datos).
create or replace function public.es_pro() returns boolean language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'plan') = 'pro', false)
     and coalesce((auth.jwt() -> 'app_metadata' ->> 'pro_hasta') is null
                  or (auth.jwt() -> 'app_metadata' ->> 'pro_hasta')::date >= current_date, true);
$$;

-- ADMIN (solo desde el SQL Editor; nadie puede llamarlas desde la web):
--   select public.dar_pro('correo@ejemplo.com', 30);     -- regala 30 días de PRO (null = sin fecha de fin)
--   select public.quitar_pro('correo@ejemplo.com');      -- quita PRO dado a mano
create or replace function public.dar_pro(correo text, dias int default null) returns text
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update auth.users set raw_app_meta_data = (coalesce(raw_app_meta_data, '{}'::jsonb) - 'pro_hasta')
      || jsonb_build_object('plan', 'pro', 'pro_origen', 'manual')
      || case when dias is null then '{}'::jsonb else jsonb_build_object('pro_hasta', to_char(current_date + dias, 'YYYY-MM-DD')) end
   where lower(email) = lower(correo);
  get diagnostics n = row_count;
  return case when n = 0 then 'No hay ninguna cuenta con ese correo' else 'PRO activado' || coalesce(' hasta ' || to_char(current_date + dias, 'DD/MM/YYYY'), ' sin fecha de fin') || '. La persona debe cerrar sesión y volver a entrar.' end;
end $$;
create or replace function public.quitar_pro(correo text) returns text
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update auth.users set raw_app_meta_data = (coalesce(raw_app_meta_data, '{}'::jsonb) - 'pro_hasta' - 'pro_origen') || '{"plan":"free"}'::jsonb
   where lower(email) = lower(correo);
  get diagnostics n = row_count;
  return case when n = 0 then 'No hay ninguna cuenta con ese correo' else 'PRO quitado' end;
end $$;
revoke all on function public.dar_pro(text, int) from public, anon, authenticated;
revoke all on function public.quitar_pro(text) from public, anon, authenticated;

-- Para ver cómo va: suscripciones activas por plan
--   select plan, estado, count(*) from public.suscripciones group by 1, 2;

-- ============================================================
-- Entrenadores (fase 2: el entrenador PONE entrenos a sus atletas, con su permiso).
-- · El atleta decide en Mi cuenta → Ajustes → Tu entrenador si su entrenador puede ponerle entrenos
--   (en su calendario y, si tiene Garmin conectado, en su reloj). Por defecto, no.
-- · El entrenador guarda sus entrenos en su biblioteca y ajusta los umbrales de cada atleta.
-- · Los entrenos se escriben solo desde la función «garmin», que comprueba el permiso.
alter table public.entrenador_atletas add column if not exists planifica boolean not null default false;
alter table public.entrenador_atletas add column if not exists umbrales jsonb;
alter table public.calendario add column if not exists autor uuid references auth.users (id) on delete set null;  -- quién lo puso (null: el propio atleta)
alter table public.calendario add column if not exists notas text;                                                   -- notas del entrenador para el atleta
alter table public.calendario add column if not exists tss real;                                                     -- carga prevista

-- El atleta da o quita el permiso de ponerle entrenos
create or replace function public.permitir_planificar(rel bigint, si boolean) returns void
language sql security definer set search_path = '' as $$
  update public.entrenador_atletas set planifica = coalesce(si, false) where id = rel and atleta = auth.uid();
$$;
revoke all on function public.permitir_planificar(bigint, boolean) from public, anon;
grant execute on function public.permitir_planificar(bigint, boolean) to authenticated;

-- Umbrales del atleta para el creador de entrenos: los de su perfil, con los ajustes de su entrenador encima
create or replace function public.umbrales_atleta(a uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_strip_nulls(jsonb_build_object(
            'ftp', p -> 'ftp', 'umbral', p -> 'umbral', 'fcmax', p -> 'fcmax', 'fcrep', p -> 'fcrep',
            'nado', p -> 'nado', 'm10k', p -> 'm10k', 'vbici', p -> 'vbici', 'peso', p -> 'peso'))
          from (select u.raw_user_meta_data -> 'perfil' as p from auth.users u where u.id = a) x), '{}'::jsonb)
      || coalesce((select r.umbrales from public.entrenador_atletas r
                    where r.atleta = a and r.entrenador = auth.uid() and r.estado = 'activo'), '{}'::jsonb)
  where public.es_mi_atleta(a);
$$;
revoke all on function public.umbrales_atleta(uuid) from public, anon;
grant execute on function public.umbrales_atleta(uuid) to authenticated;

-- El entrenador ajusta los umbrales de su atleta (solo para sus entrenos; el perfil del atleta no cambia)
create or replace function public.guardar_umbrales(a uuid, u jsonb) returns void
language sql security definer set search_path = '' as $$
  update public.entrenador_atletas set umbrales = case when octet_length(u::text) < 2000 then u else umbrales end
   where atleta = a and entrenador = auth.uid() and estado = 'activo';
$$;
revoke all on function public.guardar_umbrales(uuid, jsonb) from public, anon;
grant execute on function public.guardar_umbrales(uuid, jsonb) to authenticated;

-- Biblioteca de entrenos (de cada usuario: sus plantillas, por carpetas)
create table if not exists public.biblioteca (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  carpeta     text not null default 'General',
  nombre      text not null,
  deporte     text not null,
  datos       jsonb not null,
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  constraint biblioteca_pequena check (octet_length(datos::text) < 60000 and char_length(nombre) <= 120 and char_length(carpeta) <= 60)
);
create index if not exists biblioteca_user on public.biblioteca (user_id, carpeta, nombre);
alter table public.biblioteca enable row level security;
drop policy if exists "biblioteca propia" on public.biblioteca;
create policy "biblioteca propia" on public.biblioteca
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.biblioteca from anon;
grant select, insert, update, delete on public.biblioteca to authenticated;

-- ============================================================
-- Captación de clientes para entrenadores (fase 1)
-- Formulario público por entrenador en /c/<slug>. Las solicitudes solo entran por la función «captacion»
-- (comprueba Turnstile, valida y manda los correos); el entrenador solo ve, cambia y borra las suyas.
-- ENDURACE LAB guarda estos datos por encargo de cada entrenador (él es el responsable del tratamiento).
create table if not exists public.captacion (
  entrenador  uuid primary key references auth.users (id) on delete cascade,
  slug        text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  nombre      text not null check (char_length(nombre) between 2 and 80),
  titular     text check (char_length(titular) <= 140),
  intro       text check (char_length(intro) <= 400),
  foto        text check (octet_length(foto) < 150000),          -- imagen pequeña (data:image/jpeg;base64,…)
  preguntas   jsonb,                                              -- fase 3: orden y preguntas activas
  aviso_email text check (aviso_email is null or aviso_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  activo      boolean not null default true,
  creado      timestamptz not null default now()
);
alter table public.captacion enable row level security;
drop policy if exists "captacion propia" on public.captacion;
create policy "captacion propia" on public.captacion
  for all to authenticated using (entrenador = auth.uid()) with check (entrenador = auth.uid());
revoke all on public.captacion from anon;
grant select, insert, update, delete on public.captacion to authenticated;

create table if not exists public.solicitudes (
  id            uuid primary key default gen_random_uuid(),
  entrenador    uuid not null references auth.users (id) on delete cascade,
  creado        timestamptz not null default now(),
  estado        text not null default 'nuevo' check (estado in ('nuevo', 'contactado', 'llamada', 'cliente', 'descartado')),
  nombre        text not null check (char_length(nombre) <= 120),
  email         text not null check (char_length(email) <= 254),
  contacto      text check (char_length(contacto) <= 120),       -- teléfono o @instagram
  edad          smallint check (edad between 10 and 100),
  deporte       text check (char_length(deporte) <= 40),
  objetivo      text check (char_length(objetivo) <= 1000),
  prueba        text check (char_length(prueba) <= 200),
  fecha_prueba  date,
  experiencia   text check (char_length(experiencia) <= 60),
  horas         text check (char_length(horas) <= 60),
  lesiones      text check (char_length(lesiones) <= 1000),      -- dato de salud: con consentimiento expreso
  presupuesto   text check (char_length(presupuesto) <= 60),
  conocio       text check (char_length(conocio) <= 60),
  respuestas    jsonb,                                            -- preguntas extra (fase 3)
  utm           jsonb,                                            -- utm_source, utm_medium, utm_campaign, utm_content, utm_term
  referrer      text check (char_length(referrer) <= 300),
  ip_hash       text not null,
  consentimiento text not null,                                   -- versión del texto que aceptó
  consentimiento_at timestamptz not null default now(),
  notas         text check (char_length(notas) <= 5000),
  atleta        uuid references auth.users (id) on delete set null,
  convertido    timestamptz
);
create index if not exists solicitudes_entrenador on public.solicitudes (entrenador, creado desc);
create index if not exists solicitudes_ip on public.solicitudes (ip_hash, creado);
alter table public.solicitudes enable row level security;
drop policy if exists "solicitudes propias ver" on public.solicitudes;
create policy "solicitudes propias ver" on public.solicitudes for select to authenticated using (entrenador = auth.uid());
drop policy if exists "solicitudes propias cambiar" on public.solicitudes;
create policy "solicitudes propias cambiar" on public.solicitudes for update to authenticated using (entrenador = auth.uid()) with check (entrenador = auth.uid());
drop policy if exists "solicitudes propias borrar" on public.solicitudes;
create policy "solicitudes propias borrar" on public.solicitudes for delete to authenticated using (entrenador = auth.uid());
revoke all on public.solicitudes from anon, authenticated;
grant select, delete on public.solicitudes to authenticated;
grant update (estado, notas) on public.solicitudes to authenticated;   -- el resto de campos no se puede tocar

-- Visitas al formulario: un contador por día y origen (sin cookies ni datos personales)
create table if not exists public.captacion_visitas (
  entrenador uuid not null references auth.users (id) on delete cascade,
  dia        date not null default current_date,
  origen     text not null default '' check (char_length(origen) <= 60),
  n          integer not null default 0,
  primary key (entrenador, dia, origen)
);
alter table public.captacion_visitas enable row level security;
drop policy if exists "visitas propias" on public.captacion_visitas;
create policy "visitas propias" on public.captacion_visitas for select to authenticated using (entrenador = auth.uid());
revoke all on public.captacion_visitas from anon, authenticated;
grant select on public.captacion_visitas to authenticated;

create or replace function public.sumar_visita(e uuid, o text) returns void
language sql security definer set search_path = '' as $$
  insert into public.captacion_visitas (entrenador, dia, origen, n) values (e, current_date, left(coalesce(o, ''), 60), 1)
  on conflict (entrenador, dia, origen) do update set n = public.captacion_visitas.n + 1;
$$;
revoke all on function public.sumar_visita(uuid, text) from public, anon, authenticated;
grant execute on function public.sumar_visita(uuid, text) to service_role;

-- ============================================================
-- Garmin: más datos de cada entreno (19-dic-2026)
-- Más campos del resumen de cada actividad y una tabla con el detalle (series de pulso, ritmo, altitud, potencia,
-- cadencia y temperatura, vueltas y, solo si la persona lo activa, el recorrido GPS). Lo escribe la función «garmin».
alter table public.garmin_actividades
  add column if not exists vel_media    real,       -- m/s
  add column if not exists vel_max      real,       -- m/s
  add column if not exists cad_media    real,       -- pasos/min (correr), rpm (bici) o brazadas/min (nado)
  add column if not exists cad_max      real,
  add column if not exists desnivel_neg real,
  add column if not exists pasos        int,
  add column if not exists largos       int,        -- largos de piscina
  add column if not exists movimiento   int,        -- segundos en movimiento
  add column if not exists lat          double precision,   -- punto de salida: solo con «Guardar mis recorridos GPS»
  add column if not exists lon          double precision,
  add column if not exists manual       boolean;

-- Lo que pone la propia persona en cada entreno: su nombre, notas, esfuerzo percibido (RPE 1-10) y sensaciones (1-5).
-- Solo esto se puede cambiar desde la web; el resto lo escribe la función «garmin».
alter table public.garmin_actividades
  add column if not exists titulo    text check (char_length(titulo) <= 120),
  add column if not exists notas     text check (char_length(notas) <= 2000),
  add column if not exists rpe       smallint check (rpe between 1 and 10),
  add column if not exists sensacion smallint check (sensacion between 1 and 5);
drop policy if exists "garmin actividades editar" on public.garmin_actividades;
create policy "garmin actividades editar" on public.garmin_actividades
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant update (titulo, notas, rpe, sensacion) on public.garmin_actividades to authenticated;

-- Recorridos GPS: desactivado por defecto; se activa en Entrenos → Mi reloj
alter table public.garmin_conexiones add column if not exists gps boolean not null default false;

create table if not exists public.garmin_detalles (
  user_id     uuid not null references auth.users (id) on delete cascade,
  activity_id text not null,
  series      jsonb,         -- { t:[s], d:[m], fc:[], v:[m/s], alt:[], pot:[], cad:[], temp:[] } (como mucho 600 puntos)
  vueltas     jsonb,         -- [{ s, m, fc, v, pot }]
  ruta        jsonb,         -- [[lat, lon], …] (como mucho 600 puntos) · null si no guarda recorridos
  temp_media  real,
  creado      timestamptz not null default now(),
  primary key (user_id, activity_id),
  constraint detalles_pequenos check (octet_length(coalesce(series::text, '')) + octet_length(coalesce(ruta::text, '')) < 200000)
);
alter table public.garmin_detalles enable row level security;
drop policy if exists "detalles propios" on public.garmin_detalles;
create policy "detalles propios" on public.garmin_detalles for select to authenticated using (user_id = auth.uid());
drop policy if exists "entrenador ve detalles" on public.garmin_detalles;
create policy "entrenador ve detalles" on public.garmin_detalles for select to authenticated using (public.es_mi_atleta(user_id));
revoke all on public.garmin_detalles from anon, authenticated;
grant select on public.garmin_detalles to authenticated;

-- ============================================================
-- ⚠️ NO EJECUTAR TODAVÍA: se activa el mismo día que los pagos (y en pagos.js → mesGratis: true).
-- Mes de LAB PRO gratis al registrarse (prueba). Al pasar la fecha, la cuenta vuelve sola al plan gratis
-- (es_pro() y la web miran pro_hasta). Si la persona paga, Stripe lo sustituye por su suscripción.
create or replace function public.prueba_pro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.raw_app_meta_data ->> 'plan', '') <> 'pro' then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('plan', 'pro', 'pro_origen', 'prueba', 'pro_hasta', to_char(current_date + 30, 'YYYY-MM-DD'));
  end if;
  return new;
end $$;
drop trigger if exists prueba_pro on auth.users;
create trigger prueba_pro before insert on auth.users for each row execute function public.prueba_pro();

-- (Opcional, una sola vez) dar también el mes de prueba a las cuentas que ya existían y no son PRO:
--   update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
--     || jsonb_build_object('plan', 'pro', 'pro_origen', 'prueba', 'pro_hasta', to_char(current_date + 30, 'YYYY-MM-DD'))
--   where coalesce(raw_app_meta_data ->> 'plan', '') <> 'pro';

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

-- ============================================================
-- ENDURACE LAB · Opiniones, directorio de entrenadores y correo del lunes
-- Pégalo entero en Supabase → SQL Editor → New query → Run. Se puede ejecutar más de una vez.
-- ============================================================

-- 1. OPINIONES. Solo escribe quien tiene cuenta, da permiso para publicarla y la revisa Joan.
--    Para publicar una: Table Editor → opiniones → cambia «estado» a  publicada  (o a  descartada).
create table if not exists public.opiniones (
  user_id   uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nombre    text not null check (char_length(nombre) between 2 and 40),
  deporte   text check (char_length(deporte) <= 60),
  texto     text not null check (char_length(texto) between 20 and 500),
  permiso   timestamptz not null default now(),        -- cuándo aceptó que se publique
  estado    text not null default 'pendiente' check (estado in ('pendiente', 'publicada', 'descartada')),
  creado    timestamptz not null default now(),
  publicado timestamptz
);
alter table public.opiniones enable row level security;
drop policy if exists "opinion propia" on public.opiniones;
create policy "opinion propia" on public.opiniones for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.opiniones from anon, authenticated;
grant select, delete on public.opiniones to authenticated;
grant insert (nombre, deporte, texto), update (nombre, deporte, texto) on public.opiniones to authenticated;
grant all on public.opiniones to service_role;

create or replace function public.opinion_revisar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then            -- la escribe o la cambia la persona: vuelve a revisión
    new.estado := 'pendiente'; new.publicado := null; new.permiso := now();
  elsif new.estado = 'publicada' and new.publicado is null then
    new.publicado := now();
  end if;
  return new;
end $$;
drop trigger if exists opinion_revisar on public.opiniones;
create trigger opinion_revisar before insert or update on public.opiniones
  for each row execute function public.opinion_revisar();

-- Lo único que ve todo el mundo: las publicadas, sin correo ni identificador
create or replace function public.opiniones_publicas()
returns table (nombre text, deporte text, texto text, desde text)
language sql stable security definer set search_path = '' as $$
  select o.nombre, o.deporte, o.texto, to_char(u.created_at, 'YYYY-MM')
    from public.opiniones o join auth.users u on u.id = o.user_id
   where o.estado = 'publicada' order by o.publicado desc limit 12;
$$;
revoke all on function public.opiniones_publicas() from public;
grant execute on function public.opiniones_publicas() to anon, authenticated;

-- 2. DIRECTORIO DE ENTRENADORES. Usa el formulario de captación que ya existe.
--    Para publicar una ficha: Table Editor → captacion → pon «directorio_ok» en true.
create table if not exists public.captacion (
  entrenador  uuid primary key references auth.users (id) on delete cascade,
  slug        text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  nombre      text not null check (char_length(nombre) between 2 and 80),
  titular     text check (char_length(titular) <= 140),
  intro       text check (char_length(intro) <= 400),
  foto        text check (octet_length(foto) < 150000),
  preguntas   jsonb,
  aviso_email text check (aviso_email is null or aviso_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  activo      boolean not null default true,
  creado      timestamptz not null default now()
);
alter table public.captacion enable row level security;
drop policy if exists "captacion propia" on public.captacion;
create policy "captacion propia" on public.captacion
  for all to authenticated using (entrenador = auth.uid()) with check (entrenador = auth.uid());
revoke all on public.captacion from anon;
grant select, insert, update, delete on public.captacion to authenticated;

alter table public.captacion add column if not exists directorio    boolean not null default false;   -- quiere salir
alter table public.captacion add column if not exists directorio_ok boolean not null default false;   -- Joan lo ha revisado
alter table public.captacion add column if not exists ciudad        text check (char_length(ciudad) <= 60);
alter table public.captacion add column if not exists deportes      text[] check (cardinality(deportes) <= 6 and octet_length(deportes::text) <= 200);
alter table public.captacion add column if not exists modalidad     text check (modalidad in ('online', 'presencial', 'las dos'));
alter table public.captacion add column if not exists precio_desde  smallint check (precio_desde between 0 and 2000);
alter table public.captacion add column if not exists titulacion    text check (char_length(titulacion) <= 120);

-- El entrenador no puede aprobarse a sí mismo, y si cambia lo importante se vuelve a revisar
create or replace function public.captacion_revisar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then new.directorio_ok := false;
    else
      new.directorio_ok := old.directorio_ok;
      if row(new.nombre, new.titulacion, new.titular, new.intro) is distinct from row(old.nombre, old.titulacion, old.titular, old.intro)
        then new.directorio_ok := false; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists captacion_revisar on public.captacion;
create trigger captacion_revisar before insert or update on public.captacion
  for each row execute function public.captacion_revisar();

create or replace function public.directorio_entrenadores()
returns table (slug text, nombre text, titular text, intro text, foto text, ciudad text, deportes text[], modalidad text, precio_desde smallint, titulacion text)
language sql stable security definer set search_path = '' as $$
  select c.slug, c.nombre, c.titular, c.intro, c.foto, c.ciudad, c.deportes, c.modalidad, c.precio_desde, c.titulacion
    from public.captacion c where c.activo and c.directorio and c.directorio_ok order by c.creado limit 200;
$$;
revoke all on function public.directorio_entrenadores() from public;
grant execute on function public.directorio_entrenadores() to anon, authenticated;

-- 3. CORREO SEMANAL (domingo por la tarde). Cada persona lo activa y lo quita cuando quiere; al quitarlo se borra su plan de aquí.
create table if not exists public.ajustes (
  clave text primary key, valor text not null, cambiado timestamptz not null default now()
);
alter table public.ajustes enable row level security;        -- sin permisos para la web: solo la base de datos y las funciones
revoke all on public.ajustes from anon, authenticated;
grant all on public.ajustes to service_role;
insert into public.ajustes (clave, valor) values
  ('correo_lunes', 'no'),
  ('correo_clave', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))   -- la crea sola: no hay que copiarla
on conflict (clave) do nothing;

create table if not exists public.correo_semanal (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  activo      boolean not null default true,
  idioma      text not null default 'es' check (idioma in ('es', 'en')),
  plan        jsonb check (plan is null or octet_length(plan::text) < 60000),     -- lo que queda de plan, para saber qué toca
  token       text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  alta        timestamptz not null default now(),      -- cuándo pidió recibirlo
  baja        timestamptz,
  enviado     date,                                     -- lunes del último correo
  actualizado timestamptz not null default now()
);
alter table public.correo_semanal enable row level security;
drop policy if exists "correo propio" on public.correo_semanal;
create policy "correo propio" on public.correo_semanal for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.correo_semanal from anon, authenticated;
grant select (user_id, activo, idioma, plan, alta, baja, enviado, actualizado), delete on public.correo_semanal to authenticated;
grant insert (activo, idioma, plan), update (activo, idioma, plan) on public.correo_semanal to authenticated;
grant all on public.correo_semanal to service_role;

create or replace function public.correo_semanal_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.actualizado := now();
  if tg_op = 'UPDATE' and new.activo is distinct from old.activo then
    if new.activo then new.alta := now(); new.baja := null; else new.baja := now(); end if;
  end if;
  if not new.activo then new.plan := null; end if;
  return new;
end $$;
drop trigger if exists correo_semanal_cambio on public.correo_semanal;
create trigger correo_semanal_cambio before insert or update on public.correo_semanal
  for each row execute function public.correo_semanal_cambio();

-- La web pregunta esto antes de enseñar la opción
create or replace function public.correo_disponible() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select valor = 'si' from public.ajustes where clave = 'correo_lunes'), false);
$$;
revoke all on function public.correo_disponible() from public, anon;
grant execute on function public.correo_disponible() to authenticated;

-- ADMIN (solo desde el SQL Editor):
--   select public.mandar_correo_lunes('tu@correo.com');   → te manda a ti el correo de prueba
--   select public.encender_correo();                      → lo enciende: sale solo cada domingo a las 18:00 UTC (19:00 en invierno, 20:00 en verano)
--   select public.encender_correo(false);                 → lo apaga
create or replace function public.mandar_correo_lunes(prueba text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare quien uuid;
begin
  if prueba is not null then
    select id into quien from auth.users where lower(email) = lower(prueba);
    if quien is null then return 'No hay ninguna cuenta con ese correo'; end if;
  end if;
  perform net.http_post(
    url := 'https://jhkbfdeswjebuuqfevue.supabase.co/functions/v1/correo-lunes',
    body := jsonb_build_object('accion', 'enviar', 'usuario', quien),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave', (select valor from public.ajustes where clave = 'correo_clave')),
    timeout_milliseconds := 140000);
  return case when prueba is null then 'Enviando los correos' else 'Prueba enviada. Mira tu correo en un minuto' end;
end $$;
create or replace function public.encender_correo(si boolean default true) returns text
language plpgsql security definer set search_path = '' as $$
begin
  update public.ajustes set valor = case when si then 'si' else 'no' end, cambiado = now() where clave = 'correo_lunes';
  if si then perform cron.schedule('correo-lunes', '0 18 * * 0', 'select public.mandar_correo_lunes()');
  elsif exists (select 1 from cron.job where jobname = 'correo-lunes') then perform cron.unschedule('correo-lunes'); end if;
  return case when si then 'Encendido: sale cada domingo por la tarde' else 'Apagado' end;
end $$;
revoke all on function public.mandar_correo_lunes(text) from public, anon, authenticated;
revoke all on function public.encender_correo(boolean) from public, anon, authenticated;

select 'Listo: opiniones, directorio y correo semanal' as resultado;

-- ============================================================
-- ENDURACE LAB · Entrenos de tu entrenador (TrainingPeaks o Garmin Connect)
-- Pégalo entero en Supabase → SQL Editor → New query → Run. Se puede ejecutar más de una vez.
-- Hazlo DESPUÉS de crear la función «agenda»: en cuanto esto está puesto, la opción sale en la web.
-- ============================================================

-- El enlace privado del calendario de cada persona. La web puede ver de dónde viene y cuándo se leyó, pero nunca el enlace:
-- eso solo lo lee la función «agenda». Se borra al quitarlo o al borrar la cuenta.
create table if not exists public.agendas (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  url      text not null check (char_length(url) <= 500),
  origen   text not null check (origen in ('trainingpeaks', 'garmin')),
  leido    timestamptz,                       -- última vez que se leyó bien
  visto    timestamptz,                       -- último intento
  entrenos int not null default 0,            -- entrenos por delante en la última lectura
  error    text check (char_length(error) <= 40),
  creado   timestamptz not null default now()
);
alter table public.agendas enable row level security;
drop policy if exists "agenda propia" on public.agendas;
create policy "agenda propia" on public.agendas
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.agendas from anon, authenticated;
grant select (user_id, origen, leido, entrenos, error) on public.agendas to authenticated;
grant all on public.agendas to service_role;

-- Los entrenos que se leen de ahí van a tu calendario de siempre, con su origen
alter table public.calendario add column if not exists notas  text;     -- lo que te escribe tu entrenador
alter table public.calendario add column if not exists tss    real;     -- carga prevista
alter table public.calendario add column if not exists origen text;     -- vacío: puesto en la web · trainingpeaks o garmin: leído de tu calendario
alter table public.calendario add column if not exists ext_id text;     -- para reconocerlo en la siguiente lectura
create unique index if not exists calendario_ext on public.calendario (user_id, origen, ext_id);

select 'Listo: entrenos de tu entrenador' as resultado;

-- ============================================================
-- Rutas del rodillo: las que traes de tu Garmin o de un archivo .GPX, para verlas en todos tus aparatos.
-- Cada persona solo ve y cambia lo suyo. Se borra al borrar la cuenta.
-- ============================================================
create table if not exists public.guardado (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  clave       text not null check (clave ~ '^[a-z]{1,20}:[A-Za-z0-9_.-]{1,50}$'),
  datos       jsonb not null check (octet_length(datos::text) < 60000),
  actualizado timestamptz not null default now(),
  primary key (user_id, clave)
);
alter table public.guardado enable row level security;
drop policy if exists "guardado propio" on public.guardado;
create policy "guardado propio" on public.guardado
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.guardado from anon;
grant select, insert, update, delete on public.guardado to authenticated;
-- Como mucho 60 cosas por persona
create or replace function public.guardado_tope() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.guardado where user_id = new.user_id and clave = new.clave)
     and (select count(*) from public.guardado where user_id = new.user_id) >= 60 then
    raise exception 'Demasiadas cosas guardadas';
  end if;
  return new;
end $$;
revoke all on function public.guardado_tope() from public, anon, authenticated;
drop trigger if exists guardado_tope on public.guardado;
create trigger guardado_tope before insert on public.guardado for each row execute function public.guardado_tope();

select 'Listo: rutas del rodillo' as resultado;

-- ============================================================
-- Descanso de Garmin (31-dic-2026): sueño, pulso en reposo y variabilidad del pulso (HRV) de cada noche.
-- Son datos de salud: solo se guardan si la persona lo activa en Entrenos → Mi reloj, solo los ve ella
-- (ni su entrenador) y se borran al desactivarlo, al desconectar Garmin o al borrar la cuenta.
-- Los escribe solo la función «garmin», que además borra lo de hace más de 4 meses.
-- ============================================================
alter table public.garmin_conexiones add column if not exists descanso boolean not null default false;
alter table public.garmin_conexiones add column if not exists descanso_desde timestamptz;   -- cuándo dio su consentimiento

create table if not exists public.garmin_descanso (
  user_id     uuid not null references auth.users (id) on delete cascade,
  fecha       date not null,                                    -- el día en que te despiertas
  sueno       smallint check (sueno between 0 and 1000),        -- minutos dormidos
  nota        smallint check (nota between 0 and 100),          -- puntuación del sueño de Garmin
  hrv         smallint check (hrv between 1 and 300),           -- media de la noche (ms)
  reposo      smallint check (reposo between 20 and 150),       -- pulso en reposo (ppm)
  actualizado timestamptz not null default now(),
  primary key (user_id, fecha)
);
alter table public.garmin_descanso enable row level security;
drop policy if exists "descanso propio" on public.garmin_descanso;
create policy "descanso propio" on public.garmin_descanso for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "descanso borrar" on public.garmin_descanso;
create policy "descanso borrar" on public.garmin_descanso for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.garmin_descanso from anon, authenticated;
grant select, delete on public.garmin_descanso to authenticated;
grant all on public.garmin_descanso to service_role;

select 'Listo: descanso de Garmin' as resultado;
