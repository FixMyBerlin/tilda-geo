-- Row count and an order-independent md5 over all rows (all columns, geometry included) of every
-- table osm2pgsql wrote. Two runs with equal lines wrote exactly the same data.
CREATE OR REPLACE FUNCTION pg_temp.table_fingerprint(table_name text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  result text;
BEGIN
  EXECUTE format(
    'SELECT count(*) || '' '' || coalesce(md5(string_agg(h, '''' ORDER BY h)), ''-'') FROM (SELECT md5(x::text) AS h FROM public.%I x) s',
    table_name
  ) INTO result;
  RETURN result;
END $$;

SELECT table_name || ' ' || pg_temp.table_fingerprint(table_name)
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  AND table_name NOT IN ('spatial_ref_sys', 'osm2pgsql_properties')
ORDER BY table_name;
