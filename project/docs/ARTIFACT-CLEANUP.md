# Workbook artifact cleanup

The API records a cleanup receipt in `ArtifactCleanup` whenever a translation
job row is deleted. The receipt has no cascading user/job foreign key, so it
survives deletion of the job or account. A database trigger also rejects
deletion of a job whose status is `PROCESSING`. The history API checks ownership,
uses a status-conditional delete, and requires the receipt to exist before the
database transaction commits.

After deletion, the API attempts to unlink the source and translated files.
If cleanup fails, the history record is already deleted but the receipt remains;
the API reports that cleanup is pending. The API retries up to 25 queued receipts
per sweep, initially at startup and then every five minutes. Missing files count
as already removed. Failed entries record an attempt count and a generic error;
the worker orders by attempt count to avoid one bad entry blocking the queue.

Automatic cleanup only accepts paths equal to the current `DATA_DIR` plus the
server-generated `<job-id>.source.xlsx` and `<job-id>.translated.xlsx` names.
Paths from another environment or a previous storage layout remain queued for
operator review. Do not replace this check with a general recursive delete.

For an operator with authorized database access, inspect the queue with:

```sql
SELECT "jobId", "ownerId", "createdAt", "attempts", "lastError",
       "sourcePath", "outputPath"
FROM "ArtifactCleanup"
ORDER BY "createdAt";
```

Paths and owner IDs may be sensitive; restrict query output and logs. For a
path mismatch, first identify the corresponding storage host and backup, verify
the job ID, ownership, and actual artifacts, and follow the organization's
approved recovery or deletion procedure. Do not remove a receipt until every
relevant artifact is confirmed removed or an explicitly documented recovery
decision has been made. Preserve named volumes and backups during investigation.

This implementation has been built and deployed to the local database, but
failure injection, concurrent start/delete, restart recovery, path mismatch,
account-cascade and cleanup-worker checks are still pending. The existing local
database includes jobs with paths from another layout; their files have not been
moved or deleted as part of this change.
