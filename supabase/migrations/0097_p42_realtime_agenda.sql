-- 0097_p42_realtime_agenda.sql
-- P42.3 (OQ-03, D-13, D-14): la Agenda se actualiza al instante para todos los que tienen acceso.
-- Se agregan agenda_items y agenda_item_shares a la publicación supabase_realtime; el frontend se
-- suscribe a postgres_changes y, ante cualquier evento, vuelve a leer el mes (no usa el payload).
--
-- Seguridad (revisado contra 0092 y 0095):
--   * INSERT y UPDATE: Realtime los filtra con la RLS de SELECT del suscriptor, evaluada con su JWT
--     (auth.uid() y app.is_admin() leen request.jwt.claims, que Realtime fija por conexión). Las
--     políticas agenda_items_select_author_or_recipient y agenda_item_shares_select_author_or_recipient
--     (autor o destinatario, siempre que sea dueño o administrador) alcanzan: a un empleado o
--     coordinador no le llega nada y a un administrador ajeno tampoco.
--   * Las funciones app.agenda_is_author / app.agenda_is_recipient son security definer y usan
--     auth.uid(), por lo que funcionan igual en el contexto de Realtime.
--   * DELETE: Realtime no puede evaluar RLS sobre una fila borrada, así que el evento llega a todo
--     suscriptor con permiso de SELECT en la tabla, pero solo con la clave primaria (replica
--     identity por defecto): ids de elemento y de destinatario, sin contenido. Por eso NO se usa
--     replica identity full: expondría el título y el texto en los DELETE. Con la clave primaria
--     alcanza para que el frontend relea el mes (incluida la baja de un compartido y el borrado en
--     cascada de los shares).
--   * anon no tiene grants sobre estas tablas, así que no recibe eventos.

do $$
begin
  -- En el entorno local la publicación la crea Supabase; si faltara, se crea vacía.
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agenda_items'
  ) then
    alter publication supabase_realtime add table public.agenda_items;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agenda_item_shares'
  ) then
    alter publication supabase_realtime add table public.agenda_item_shares;
  end if;
end
$$;
