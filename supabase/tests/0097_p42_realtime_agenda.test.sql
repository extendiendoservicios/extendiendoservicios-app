-- pgTAP de la migración 0097_p42_realtime_agenda.sql (P42.3): Realtime de la Agenda.
-- Verifica que agenda_items y agenda_item_shares están en la publicación supabase_realtime y que
-- no se cambió la identidad de réplica (los DELETE solo llevan la clave primaria).

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

select plan(5);

select ok(exists (select 1 from pg_publication where pubname = 'supabase_realtime'),
  'existe la publicación supabase_realtime');

select ok(exists (select 1 from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agenda_items'),
  'agenda_items está en supabase_realtime');

select ok(exists (select 1 from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agenda_item_shares'),
  'agenda_item_shares está en supabase_realtime');

select is((select relreplident::text from pg_class where oid = 'public.agenda_items'::regclass), 'd',
  'agenda_items conserva la identidad de réplica por defecto (sin exponer contenido en DELETE)');

select is((select relreplident::text from pg_class where oid = 'public.agenda_item_shares'::regclass), 'd',
  'agenda_item_shares conserva la identidad de réplica por defecto');

select * from finish();
rollback;
