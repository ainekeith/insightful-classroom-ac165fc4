# Archived migration lineage

These are the original incremental migrations from the legacy repository and
the institutional implementation. They are retained for source-backend audit
and schema comparison; they are not the active migration stream for the fresh
owner-managed Supabase project.

The destination was inspected before deployment: it had no public application
tables, user accounts, storage buckets or migrations. The combined institutional
baseline was replayed against PostgreSQL 17 with isolation assertions before
being applied through Supabase MCP. Its recorded version is `20261027120640`.

Active migrations live in `../migrations`. Never replay the fresh baseline on top
of the legacy source database. Preserve the source's original migration history
when exporting it; transfer existing records/accounts/files separately using the
migration runbook. This archive contains schema definitions, not data backups.
