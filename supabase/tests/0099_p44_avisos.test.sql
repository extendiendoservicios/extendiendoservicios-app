-- pgTAP de la migración 0099_p44_observaciones_14_dic.sql (P44.1), segunda parte: avisos y anuncios.
--   Estructura (video_id, announcement_images, bucket announcement-media y sus políticas), video de
--   YouTube (formato y content_updated_at), imágenes (máximo 3, rutas, permisos, content_updated_at),
--   lectura por rol de las imágenes, de los objetos de Storage y de las vistas del celular y de
--   administración, y el medidor de espacio.
--
-- Convención (ver supabase/tests/README.md): transacción que termina en `rollback`. Prefijo de
-- fixtures propio: 'f99b0000-...'.

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests_0099b;
grant usage on schema tests_0099b to authenticated, anon;

create or replace function tests_0099b.as_user(p_email text)
returns void
language plpgsql
as $$
declare
  v_user_id uuid;
  v_claims jsonb;
begin
  perform set_config('role', 'postgres', true);
  select id into v_user_id from auth.users where email = p_email;
  if v_user_id is null then
    raise exception 'tests_0099b.as_user: no existe auth.users.email = %', p_email;
  end if;
  v_claims := (
    app.custom_access_token_hook(
      jsonb_build_object(
        'user_id', v_user_id::text,
        'claims', jsonb_build_object('sub', v_user_id::text, 'email', p_email, 'role', 'authenticated')
      )
    )
  ) -> 'claims';
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', v_claims::text, true);
end;
$$;

grant execute on function tests_0099b.as_user(text) to authenticated, anon;

-- Devuelve el hint del error (o el SQLSTATE si no trae), null si anduvo.
create or replace function tests_0099b.err(p_sql text)
returns text
language plpgsql
as $$
declare
  v_hint text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint;
  return coalesce(nullif(v_hint, ''), sqlstate);
end;
$$;

grant execute on function tests_0099b.err(text) to authenticated, anon;

create table tests_0099b.res (k text primary key, r jsonb);
grant select, insert on tests_0099b.res to authenticated;

select plan(67);

-- Fixtures -------------------------------------------------------------------------------------
-- 01 dueña, 02 administrador, 03 coordinador, 04 y 05 empleados.

insert into auth.users (id, email, raw_user_meta_data) values
  ('f99b0000-0000-0000-0000-000000000001', 'test-db0099b-owner@example.com', jsonb_build_object('first_name', 'Olga', 'last_name', 'Dueña')),
  ('f99b0000-0000-0000-0000-000000000002', 'test-db0099b-admin@example.com', jsonb_build_object('first_name', 'Ana', 'last_name', 'Admin')),
  ('f99b0000-0000-0000-0000-000000000003', 'test-db0099b-coord@example.com', jsonb_build_object('first_name', 'Coco', 'last_name', 'Coordi')),
  ('f99b0000-0000-0000-0000-000000000004', 'test-db0099b-emp1@example.com', jsonb_build_object('first_name', 'Emi', 'last_name', 'Uno')),
  ('f99b0000-0000-0000-0000-000000000005', 'test-db0099b-emp2@example.com', jsonb_build_object('first_name', 'Eva', 'last_name', 'Dos'));

insert into public.user_roles (profile_id, role) values
  ('f99b0000-0000-0000-0000-000000000001', 'owner'),
  ('f99b0000-0000-0000-0000-000000000002', 'admin'),
  ('f99b0000-0000-0000-0000-000000000003', 'supervisor'),
  ('f99b0000-0000-0000-0000-000000000004', 'employee'),
  ('f99b0000-0000-0000-0000-000000000005', 'employee');

-- a1: para empleados; a2: para coordinadores; a3: para empleados, archivado.
insert into public.announcements (id, title, body, audience, archived_at) values
  ('f99b0000-0000-0000-0000-0000000000a1', 'T99 empleados', 'Texto', 'employees', null),
  ('f99b0000-0000-0000-0000-0000000000a2', 'T99 coordinadores', 'Texto', 'supervisors', null),
  ('f99b0000-0000-0000-0000-0000000000a3', 'T99 archivado', 'Texto', 'employees', now());

-- Objetos «subidos» al bucket (el archivo real no hace falta: la RPC mira storage.objects).
insert into storage.objects (bucket_id, name, metadata) values
  ('announcement-media', 'f99b0000-0000-0000-0000-0000000000a1/i1.jpg', '{"size": 100000}'),
  ('announcement-media', 'f99b0000-0000-0000-0000-0000000000a1/i1_thumb.jpg', '{"size": 10000}'),
  ('announcement-media', 'f99b0000-0000-0000-0000-0000000000a1/i2.png', '{"size": 120000}'),
  ('announcement-media', 'f99b0000-0000-0000-0000-0000000000a1/i3.webp', '{"size": 90000}'),
  ('announcement-media', 'f99b0000-0000-0000-0000-0000000000a1/i4.jpg', '{"size": 80000}'),
  ('announcement-media', 'f99b0000-0000-0000-0000-0000000000a2/z1.jpg', '{"size": 70000}'),
  ('announcement-media', 'f99b0000-0000-0000-0000-0000000000a3/x1.jpg', '{"size": 60000}');

-- Estructura -----------------------------------------------------------------------------------

select has_column('public', 'announcements', 'video_id', 'announcements.video_id existe');
select has_table('public', 'announcement_images', 'existe announcement_images');
select col_is_pk('public', 'announcement_images', 'id', 'announcement_images: clave primaria id');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.announcement_images'::regclass),
  'RLS habilitada en announcement_images'
);
select ok(
  not has_table_privilege('anon', 'public.announcement_images', 'select')
    and has_table_privilege('authenticated', 'public.announcement_images', 'select')
    and not has_table_privilege('authenticated', 'public.announcement_images', 'insert')
    and not has_table_privilege('authenticated', 'public.announcement_images', 'update')
    and not has_table_privilege('authenticated', 'public.announcement_images', 'delete'),
  'announcement_images: solo select para authenticated, nada para anon'
);
select hasnt_function('public', 'create_announcement', array['text', 'text', 'announcement_audience', 'date', 'uuid[]'], 'ya no existe create_announcement de 5 parámetros');
select hasnt_function('public', 'update_announcement', array['uuid', 'text', 'text', 'announcement_audience', 'date', 'uuid[]'], 'ya no existe update_announcement de 6 parámetros');
select has_function('public', 'create_announcement', array['text', 'text', 'announcement_audience', 'date', 'uuid[]', 'text'], 'create_announcement con p_video_id');
select has_function('public', 'update_announcement', array['uuid', 'text', 'text', 'announcement_audience', 'date', 'uuid[]', 'text'], 'update_announcement con p_video_id');
select has_function('public', 'add_announcement_image', array['uuid', 'text', 'integer', 'integer', 'integer', 'text'], 'existe add_announcement_image');
select has_function('public', 'remove_announcement_image', array['uuid'], 'existe remove_announcement_image');
select ok(
  not has_function_privilege('anon', 'public.add_announcement_image(uuid, text, integer, integer, integer, text)', 'execute')
    and has_function_privilege('authenticated', 'public.add_announcement_image(uuid, text, integer, integer, integer, text)', 'execute')
    and not has_function_privilege('anon', 'public.remove_announcement_image(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.remove_announcement_image(uuid)', 'execute'),
  'grants de add_announcement_image y remove_announcement_image'
);
select ok(
  exists (select 1 from storage.buckets
          where id = 'announcement-media' and not public and file_size_limit = 5242880
            and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']),
  'bucket announcement-media: privado, 5 MB, jpg, png y webp'
);
select ok(
  (select count(*) from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname like 'announcement_media_%') = 3,
  'Storage: tres políticas del bucket announcement-media (lectura, alta, baja)'
);
select throws_ok(
  $$insert into public.announcements (title, body, audience, video_id) values ('T99 mal', 'x', 'all', 'corto')$$,
  '23514', null, 'el video_id tiene que tener exactamente 11 caracteres de YouTube'
);
select throws_ok(
  $$insert into public.announcement_images (announcement_id, storage_path, width, height, size_bytes, position)
    values ('f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/p.jpg', 10, 10, 10, 3)$$,
  '23514', null, 'la posición de la imagen va de 0 a 2'
);

-- Video ----------------------------------------------------------------------------------------

select tests_0099b.as_user('test-db0099b-admin@example.com');

insert into tests_0099b.res (k, r)
select 'v1', to_jsonb(a) from public.create_announcement('T99 con video', 'Mirá el video', 'employees', null, null, 'dQw4w9WgXcQ') a;
select is((select r ->> 'video_id' from tests_0099b.res where k = 'v1'), 'dQw4w9WgXcQ', 'create_announcement guarda el video_id');

insert into tests_0099b.res (k, r)
select 'v2', to_jsonb(a) from public.create_announcement('T99 sin video', 'Texto', 'employees', null, null, '   ') a;
select is((select r ->> 'video_id' from tests_0099b.res where k = 'v2'), null, 'un video vacío se guarda como null');

insert into tests_0099b.res (k, r)
select 'v3', to_jsonb(a) from public.create_announcement('T99 viejo', 'Texto', 'employees') a;
select is((select r ->> 'video_id' from tests_0099b.res where k = 'v3'), null, 'sin p_video_id (llamada anterior) funciona y queda sin video');

select is(tests_0099b.err($$select public.create_announcement('T99 x', 'y', 'all', null, null, 'https://youtu.be/dQw4w9WgXcQ')$$),
  'INVALID_VIDEO_ID', 'un enlace en vez del identificador: INVALID_VIDEO_ID');
select is(tests_0099b.err($$select public.create_announcement('T99 x', 'y', 'all', null, null, 'dQw4w9WgXcQQ')$$),
  'INVALID_VIDEO_ID', '12 caracteres: INVALID_VIDEO_ID');
select is(tests_0099b.err($$select public.create_announcement('T99 x', 'y', 'all', null, null, 'dQw4w9WgXc!')$$),
  'INVALID_VIDEO_ID', 'un carácter no permitido: INVALID_VIDEO_ID');
select is(tests_0099b.err($$select public.create_announcement('T99 x', 'y', 'all', null, null, 'dQw4w9-gX_Q')$$),
  null, 'guion y guion bajo son válidos');

-- Cambiar el video cuenta como cambio del aviso (D-15).
insert into tests_0099b.res (k, r)
select 'u_igual', to_jsonb(a) from public.update_announcement(
  (select (r ->> 'id')::uuid from tests_0099b.res where k = 'v1'), 'T99 con video', 'Mirá el video', 'employees', null, null, 'dQw4w9WgXcQ') a;
select is(
  (select r ->> 'content_updated_at' from tests_0099b.res where k = 'u_igual'),
  (select r ->> 'content_updated_at' from tests_0099b.res where k = 'v1'),
  'editar sin cambiar texto ni video no mueve content_updated_at'
);
insert into tests_0099b.res (k, r)
select 'u_video', to_jsonb(a) from public.update_announcement(
  (select (r ->> 'id')::uuid from tests_0099b.res where k = 'v1'), 'T99 con video', 'Mirá el video', 'employees', null, null, 'abcdefghijk') a;
select ok(
  (select (r ->> 'content_updated_at')::timestamptz > (select (r ->> 'content_updated_at')::timestamptz from tests_0099b.res where k = 'v1')
     and r ->> 'video_id' = 'abcdefghijk'
   from tests_0099b.res where k = 'u_video'),
  'cambiar el video actualiza content_updated_at'
);
insert into tests_0099b.res (k, r)
select 'u_sin', to_jsonb(a) from public.update_announcement(
  (select (r ->> 'id')::uuid from tests_0099b.res where k = 'v1'), 'T99 con video', 'Mirá el video', 'employees') a;
select is((select r ->> 'video_id' from tests_0099b.res where k = 'u_sin'), null, 'editar sin p_video_id quita el video');
select is(tests_0099b.err(format($e$select public.update_announcement(%L, 't', 'b', 'employees', null, null, 'malo')$e$, (select r ->> 'id' from tests_0099b.res where k = 'v1'))),
  'INVALID_VIDEO_ID', 'update_announcement valida el video_id');

-- Imágenes -------------------------------------------------------------------------------------

insert into tests_0099b.res (k, r)
select 'a1_antes', to_jsonb(a) from public.announcements a where id = 'f99b0000-0000-0000-0000-0000000000a1';
insert into tests_0099b.res (k, r)
select 'i1', to_jsonb(i) from public.add_announcement_image(
  'f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/i1.jpg', 1280, 960, 100000,
  'f99b0000-0000-0000-0000-0000000000a1/i1_thumb.jpg') i;
select ok(
  (select r ->> 'position' = '0' and r ->> 'width' = '1280' and r ->> 'height' = '960' and r ->> 'size_bytes' = '100000'
          and r ->> 'thumb_path' like '%i1_thumb.jpg' and r ->> 'created_by' = 'f99b0000-0000-0000-0000-000000000002'
   from tests_0099b.res where k = 'i1'),
  'add_announcement_image: ocupa la posición 0 y guarda los datos y quién la subió'
);

select ok(
  (select content_updated_at > (select (r ->> 'content_updated_at')::timestamptz from tests_0099b.res where k = 'a1_antes')
   from public.announcements where id = 'f99b0000-0000-0000-0000-0000000000a1'),
  'agregar una imagen mueve content_updated_at del aviso'
);

insert into tests_0099b.res (k, r)
select 'i2', to_jsonb(i) from public.add_announcement_image(
  'f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/i2.png', 800, 600, 120000) i;
select is((select r ->> 'position' from tests_0099b.res where k = 'i2'), '1', 'la segunda imagen ocupa la posición 1');

select is(tests_0099b.err($$select public.add_announcement_image('f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/i2.png', 800, 600, 120000)$$),
  'IMAGE_ALREADY_ADDED', 'la misma ruta dos veces: IMAGE_ALREADY_ADDED');
select is(tests_0099b.err($$select public.add_announcement_image('f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a2/z1.jpg', 800, 600, 1000)$$),
  'INVALID_IMAGE_PATH', 'una ruta de otro aviso: INVALID_IMAGE_PATH');
select is(tests_0099b.err($$select public.add_announcement_image('f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/no_subida.jpg', 800, 600, 1000)$$),
  'IMAGE_NOT_UPLOADED', 'un archivo que no está en el bucket: IMAGE_NOT_UPLOADED');
select is(tests_0099b.err($$select public.add_announcement_image('f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/i3.webp', 0, 600, 1000)$$),
  'INVALID_IMAGE', 'ancho cero: INVALID_IMAGE');
select is(tests_0099b.err($$select public.add_announcement_image(gen_random_uuid(), 'x/y.jpg', 800, 600, 1000)$$),
  'ANNOUNCEMENT_NOT_FOUND', 'aviso inexistente: ANNOUNCEMENT_NOT_FOUND');
select is(tests_0099b.err($$select public.add_announcement_image('f99b0000-0000-0000-0000-0000000000a3', 'f99b0000-0000-0000-0000-0000000000a3/x1.jpg', 800, 600, 1000)$$),
  'ANNOUNCEMENT_ARCHIVED', 'aviso archivado: ANNOUNCEMENT_ARCHIVED');

insert into tests_0099b.res (k, r)
select 'i3', to_jsonb(i) from public.add_announcement_image(
  'f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/i3.webp', 1024, 768, 90000) i;
select is((select r ->> 'position' from tests_0099b.res where k = 'i3'), '2', 'la tercera imagen ocupa la posición 2');
select is(tests_0099b.err($$select public.add_announcement_image('f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/i4.jpg', 800, 600, 80000)$$),
  'IMAGES_LIMIT_REACHED', 'la cuarta imagen: IMAGES_LIMIT_REACHED (máximo 3)');
select is((select count(*)::int from public.announcement_images where announcement_id = 'f99b0000-0000-0000-0000-0000000000a1'), 3, 'quedan exactamente 3 imágenes');

-- Lectura por rol ------------------------------------------------------------------------------

select is(
  (select jsonb_array_length(images) from public.v_announcements_admin where id = 'f99b0000-0000-0000-0000-0000000000a1'),
  3, 'administración: v_announcements_admin trae las 3 imágenes'
);
select is(
  (select video_id from public.v_announcements_admin where id = (select (r ->> 'id')::uuid from tests_0099b.res where k = 'v2')),
  null, 'administración: v_announcements_admin trae video_id'
);
select is(
  (select array_agg(o.name order by o.name collate "C") from storage.objects o where o.bucket_id = 'announcement-media'
    and o.name like 'f99b0000-0000-0000-0000-0000000000a_/%'),
  array[
    'f99b0000-0000-0000-0000-0000000000a1/i1.jpg', 'f99b0000-0000-0000-0000-0000000000a1/i1_thumb.jpg',
    'f99b0000-0000-0000-0000-0000000000a1/i2.png', 'f99b0000-0000-0000-0000-0000000000a1/i3.webp',
    'f99b0000-0000-0000-0000-0000000000a1/i4.jpg', 'f99b0000-0000-0000-0000-0000000000a2/z1.jpg',
    'f99b0000-0000-0000-0000-0000000000a3/x1.jpg'
  ],
  'administración: lee todos los objetos del bucket'
);
select ok(
  exists (select 1 from jsonb_array_elements(public.storage_usage() -> 'buckets') b where b ->> 'bucket' = 'announcement-media'),
  'storage_usage cuenta el bucket announcement-media en el medidor de espacio'
);

select tests_0099b.as_user('test-db0099b-emp1@example.com');
select is((select count(*)::int from public.announcement_images), 3, 'empleado destinatario: ve las 3 imágenes de su aviso y ninguna de otros');
select is(
  (select jsonb_array_length(images) from public.v_my_announcements where id = 'f99b0000-0000-0000-0000-0000000000a1'),
  3, 'empleado: v_my_announcements trae las imágenes'
);
select is(
  (select images -> 0 ->> 'storage_path' from public.v_my_announcements where id = 'f99b0000-0000-0000-0000-0000000000a1'),
  'f99b0000-0000-0000-0000-0000000000a1/i1.jpg', 'empleado: las imágenes vienen ordenadas por position'
);
select is(
  (select video_id from public.v_my_announcements where title = 'T99 sin video'),
  null, 'empleado: v_my_announcements trae video_id'
);
select is(
  (select count(*)::int from public.announcements where id = 'f99b0000-0000-0000-0000-0000000000a2'), 0,
  'empleado: no ve el aviso de coordinadores'
);
select is(
  (select array_agg(o.name order by o.name collate "C") from storage.objects o where o.bucket_id = 'announcement-media'
    and o.name like 'f99b0000-0000-0000-0000-0000000000a_/%'),
  array[
    'f99b0000-0000-0000-0000-0000000000a1/i1.jpg', 'f99b0000-0000-0000-0000-0000000000a1/i1_thumb.jpg',
    'f99b0000-0000-0000-0000-0000000000a1/i2.png', 'f99b0000-0000-0000-0000-0000000000a1/i3.webp'
  ],
  'empleado: lee solo los objetos de imágenes ya agregadas a un aviso suyo (ni la i4 sin agregar, ni las de otros avisos)'
);
select is(tests_0099b.err($$insert into storage.objects (bucket_id, name, metadata) values ('announcement-media', 'f99b0000-0000-0000-0000-0000000000a1/emp.jpg', '{"size": 1}')$$),
  '42501', 'empleado: no sube archivos al bucket');
select is(tests_0099b.err($$select public.add_announcement_image('f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/i4.jpg', 800, 600, 80000)$$),
  'FORBIDDEN', 'empleado: add_announcement_image da FORBIDDEN');
select is(tests_0099b.err(format($e$select public.remove_announcement_image(%L)$e$, (select r ->> 'id' from tests_0099b.res where k = 'i1'))),
  'FORBIDDEN', 'empleado: remove_announcement_image da FORBIDDEN');
-- Sin grant de insert: Postgres devuelve 42501 con un hint de grants que la ayuda de la prueba toma como código.
select ok(tests_0099b.err($$insert into public.announcement_images (announcement_id, storage_path, width, height, size_bytes, position)
    values ('f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/e.jpg', 1, 1, 1, 0)$$) ~* 'GRANT INSERT|^42501$',
  'empleado: no inserta imágenes directo');

select tests_0099b.as_user('test-db0099b-emp2@example.com');
select is((select count(*)::int from public.announcement_images), 3, 'otro empleado de la misma audiencia ve las mismas imágenes');

select tests_0099b.as_user('test-db0099b-coord@example.com');
select is((select count(*)::int from public.announcement_images where announcement_id = 'f99b0000-0000-0000-0000-0000000000a1'), 0, 'coordinador: no ve las imágenes de un aviso para empleados');
select is((select count(*)::int from storage.objects where bucket_id = 'announcement-media' and name like 'f99b0000-0000-0000-0000-0000000000a1/%'), 0, 'coordinador: no lee los objetos de un aviso para empleados');

-- Quitar imágenes ------------------------------------------------------------------------------

select tests_0099b.as_user('test-db0099b-admin@example.com');
insert into tests_0099b.res (k, r)
select 'quita_antes', to_jsonb(a) from public.announcements a where id = 'f99b0000-0000-0000-0000-0000000000a1';
insert into tests_0099b.res (k, r)
select 'rm2', to_jsonb(i) from public.remove_announcement_image((select (r ->> 'id')::uuid from tests_0099b.res where k = 'i2')) i;
select is((select r ->> 'storage_path' from tests_0099b.res where k = 'rm2'), 'f99b0000-0000-0000-0000-0000000000a1/i2.png', 'remove_announcement_image devuelve la fila borrada con su ruta');
select is((select count(*)::int from public.announcement_images where announcement_id = 'f99b0000-0000-0000-0000-0000000000a1'), 2, 'quedan 2 imágenes');
select ok(
  (select content_updated_at > (select (r ->> 'content_updated_at')::timestamptz from tests_0099b.res where k = 'quita_antes')
   from public.announcements where id = 'f99b0000-0000-0000-0000-0000000000a1'),
  'quitar una imagen mueve content_updated_at'
);
select is(tests_0099b.err(format($e$select public.remove_announcement_image(%L)$e$, (select r ->> 'id' from tests_0099b.res where k = 'i2'))),
  'IMAGE_NOT_FOUND', 'quitar una imagen que ya no está: IMAGE_NOT_FOUND');
insert into tests_0099b.res (k, r)
select 'i4', to_jsonb(i) from public.add_announcement_image(
  'f99b0000-0000-0000-0000-0000000000a1', 'f99b0000-0000-0000-0000-0000000000a1/i4.jpg', 800, 600, 80000) i;
select is((select r ->> 'position' from tests_0099b.res where k = 'i4'), '1', 'la nueva imagen ocupa la primera posición libre (1)');

select tests_0099b.as_user('test-db0099b-emp1@example.com');
select is((select count(*)::int from storage.objects where bucket_id = 'announcement-media' and name = 'f99b0000-0000-0000-0000-0000000000a1/i4.jpg'), 1,
  'empleado: la imagen recién agregada ya se puede leer');

-- Un aviso archivado no deja leer sus imágenes a la audiencia ----------------------------------

select tests_0099b.as_user('test-db0099b-admin@example.com');
select is(tests_0099b.err($$select public.archive_announcement('f99b0000-0000-0000-0000-0000000000a1')$$), null, 'se archiva el aviso con imágenes');
select tests_0099b.as_user('test-db0099b-emp1@example.com');
select is((select count(*)::int from public.announcement_images), 0, 'archivado: la audiencia deja de ver sus imágenes');
select is((select count(*)::int from storage.objects where bucket_id = 'announcement-media' and name like 'f99b0000-0000-0000-0000-0000000000a1/%'), 0, 'archivado: la audiencia deja de leer sus archivos');
select tests_0099b.as_user('test-db0099b-admin@example.com');
select is(tests_0099b.err(format($e$select public.remove_announcement_image(%L)$e$, (select r ->> 'id' from tests_0099b.res where k = 'i4'))),
  'ANNOUNCEMENT_ARCHIVED', 'no se quitan imágenes de un aviso archivado');
select is((select count(*)::int from public.announcement_images where announcement_id = 'f99b0000-0000-0000-0000-0000000000a1'), 3, 'la administración sigue viendo las imágenes del archivado');

select * from finish();

rollback;
