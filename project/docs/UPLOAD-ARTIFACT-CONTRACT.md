# Upload and artifact lifecycle contract

Status: implementation in progress, 2026-12-05. New resumable sessions now
capture and copy the identity/Base snapshot to the completed job. Direct
multipart reception captures the same values before receiving file bytes. New
uploads also record a server-computed source SHA-256; existing hashes remain unknown.
These changes have been built but their database, integrity, retry, and
change-during-upload checks are deferred. A durable deletion receipt and
bounded retry worker have also been added; their safety and recovery checks
remain deferred, especially for paths outside the active storage layout.
The current system does not yet implement the other fields or guarantees below.
See `TECHNICAL.md` and the task trackers for current behavior and remaining work.

## Ownership and immutable metadata

Each upload belongs to the authenticated user identified by the server. The
current owner ID remains the authorization key for job history, preview,
download and deletion; snapshots must never grant access. Capture the user's
ID, username/GID, Base ID and Base code at the beginning of an upload attempt,
including explicit nulls for missing values. A resumable upload must retain its
original snapshot through retries and completion, even if the user or Base
changes. The legacy multipart route captures its server-side snapshot after
admission and before its receive storage is created. This snapshot read and the
later job creation are separate operations, so recovery checks remain needed.

Record the submitted filename separately from storage paths, the server's UTC
upload timestamp, validated media type, byte size, whole-file SHA-256 digest,
status and the artifact names. A full-file digest must be calculated from the
server-validated bytes; a list of chunk hashes is not a whole-file SHA-256.
Stream hashing so the digest does not require another workbook-sized buffer.
For resumable uploads, do not acknowledge completion until the verified digest,
job record and completion receipt are committed consistently. A retry must
resolve to the same job and digest rather than creating another artifact.

## Artifacts and names

Physical paths use server-generated owner/job identifiers and fixed artifact
roles, never submitted paths. File and directory permissions must restrict
access to the service identity. Storage migration must preserve existing files
and owner checks until copied artifacts have been verified and rollback has
been rehearsed; do not delete the existing volume as part of migration.

Download names follow
`{safe-stem}_{YYYYMMDDTHHmmssZ}_{job-id}_{original|translated}.xlsx`.
Use the recorded UTC upload time and stable job ID so two uploads with the
same name do not collide. Remove path separators, control characters and
platform-invalid filename characters from the display stem; bound its length
without cutting Unicode characters. Keep the original submitted filename as
metadata. Encode HTTP `Content-Disposition` safely for Unicode and make the
browser use the server-provided filename for original downloads. Translated
downloads from Workspace and History instead use a short UI-language suffix:
`{safe-stem}-translated.xlsx` for English/Chinese and
`{safe-stem}-翻訳済み.xlsx` for Japanese, with no timestamp or job ID. This
display-name override does not change stored artifact names, metadata, or
ownership. Repeated download names are handled by the browser. Original and translated downloads
are distinct capabilities to implement; a preview endpoint is not proof of an
original-download feature.

## Retention and deletion

No automatic retention duration is established here. Until an explicit policy
is configured, do not promise automatic job deletion. Existing upload sessions
expire after their configured recovery deadline, independently of completed
jobs. Retain source and translated artifacts for a completed job until an
authorized deletion or a separately approved retention operation.

Deletion must remain owner-scoped, reject active processing, and survive
partial filesystem or database failure. Persist a deletion/cleanup state or
equivalent durable record before unlinking, keep enough information to retry,
treat an already-missing owned artifact as idempotent cleanup, and report
unresolved failures to the operator. A crash or failed unlink must not silently
orphan a workbook after the database has forgotten its path. Coordinate cleanup
with upload completion and job start so the same artifact cannot be processed
and removed concurrently. Backups and restoration must keep metadata and
artifacts consistent.

## Existing jobs and rollout

New nullable snapshot and digest fields need an explicit provenance marker.
Do not label a user's current Base or username as an upload-time historical
fact. Where historical data is unavailable, mark it unknown; derive hashes
only by reading the actual verified existing artifact, and record failures.
Backfill in bounded, resumable batches with an operator-visible report. Keep
existing download and preview behavior operational while old rows are migrated.
Document expansion, backfill, cutover and rollback, including how to handle
missing artifacts and interrupted work without data loss.

Before completing this work, verify fresh and upgraded databases; duplicate
filenames; Unicode and timestamp boundaries; Base/user changes during upload;
large-file hashing and interruption; concurrent completion, cancellation and
deletion; missing files and permission failures; replay after restart; and
cross-owner access. Retest rollback and restore using disposable data.
