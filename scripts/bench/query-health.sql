\echo '== 1. Counting since'
select
  (select stats_reset from pg_stat_database where datname = current_database()) as table_counters_since,
  (select stats_reset from extensions.pg_stat_statements_info) as statement_counters_since;

\echo '== 2. Tables that sequential scans read the most rows from'
select schemaname as schema, relname as table_name,
  seq_scan as seq_scans,
  seq_tup_read as rows_read_by_seq_scans,
  round(seq_tup_read::numeric / seq_scan) as rows_per_seq_scan,
  coalesce(idx_scan, 0) as index_scans,
  n_live_tup as live_rows
from pg_stat_user_tables
where seq_scan > 0
order by seq_tup_read desc
limit 20;

\echo '== 3. Statements that read the most blocks, against the rows they return or change'
select r.rolname as role,
  s.calls,
  round(s.mean_exec_time::numeric, 1) as mean_ms,
  round((s.total_exec_time / 1000)::numeric, 1) as total_s,
  round(s.rows::numeric / s.calls, 1) as rows_per_call,
  round((s.shared_blks_hit + s.shared_blks_read)::numeric / s.calls) as blocks_per_call,
  left(regexp_replace(s.query, '\s+', ' ', 'g'), 160) as statement
from extensions.pg_stat_statements s
left join pg_roles r on r.oid = s.userid
where s.dbid = (select oid from pg_database where datname = current_database())
  and s.calls > 0
order by s.shared_blks_hit + s.shared_blks_read desc
limit 20;
