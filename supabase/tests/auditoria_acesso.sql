-- Consulta apenas o catálogo. Execute exclusivamente no mcostatech-dev.
with relations as (
  select c.oid, n.nspname as schema_name, c.relname, c.relkind, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v', 'm', 'S')
), routines as (
  select p.oid, n.nspname as schema_name, p.proname, p.prosecdef, p.proconfig
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prokind = 'f'
), roles as (
  select * from (values ('anon'::text), ('authenticated'::text)) as roles(name)
)
select
  (select count(*) from relations where schema_name = 'public' and relkind in ('r', 'p')) as public_tables,
  (select count(*) from relations where schema_name = 'private' and relkind in ('r', 'p')) as private_tables,
  (select count(*) from relations where schema_name = 'public' and relkind in ('r', 'p') and not relrowsecurity) as public_without_rls,
  (select array_agg(relname order by relname) from relations where schema_name = 'private' and relkind in ('r', 'p') and not relrowsecurity) as private_without_rls,
  (select count(*) from relations where relkind in ('v', 'm')) as views,
  (select count(*) from pg_policies where schemaname in ('public', 'private')) as policies,
  (select count(*) from routines) as functions,
  (select count(*) from routines where prosecdef and not exists (
    select 1 from unnest(proconfig) as config where config like 'search_path=%'
  )) as definer_search_path_missing,
  (select count(*) from relations join roles on roles.name = 'anon' or schema_name = 'private'
    where relkind in ('r', 'p', 'v', 'm') and (
      has_table_privilege(roles.name, oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      or has_any_column_privilege(roles.name, oid, 'SELECT,INSERT,UPDATE,REFERENCES')
    )) as direct_data_grants,
  (select count(*) from relations cross join roles where relkind = 'S'
    and has_sequence_privilege(roles.name, oid, 'USAGE,SELECT,UPDATE')) as direct_sequence_grants,
  (select count(*) from routines cross join roles where schema_name = 'private'
    and has_function_privilege(roles.name, oid, 'EXECUTE')) as private_execute_grants,
  (select array_agg(roles.name || ':' || proname order by roles.name, proname) from routines cross join roles where schema_name = 'private'
    and has_function_privilege(roles.name, oid, 'EXECUTE')) as private_execute_names,
  (select count(*) from roles where has_schema_privilege(roles.name, 'private', 'USAGE')) as private_schema_grants,
  (select array_agg(proname order by proname) from routines where schema_name = 'public'
    and has_function_privilege('anon', oid, 'EXECUTE')) as anonymous_rpcs;
