import { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Group,
  Paper,
  Skeleton,
  Stack,
  Text,
} from "@mantine/core";
import { CalendarDays, Tag } from "lucide-react";
import ApiService, { type ChangelogEntry } from "../../api";
import { useLocale } from "../shared/LocaleProvider";

const initialHistory: ChangelogEntry[] = [
  { id: "changelog-20261205-security-review-findings", title: "Record the defensive security review", details: "The security review documents two medium-risk authentication findings: public reset-link configurations that permit HTTP, and API sessions that remain valid after sign-out. It records recommended remediation and unverified areas; no security fixes are claimed.", publishedAt: "2026-12-05T13:57:03.000Z" },
  {
    id: "changelog-20261118-background-translation-verification-v7",
    title: "Started translations continue in the background",
    details:
      "A started translation can finish after you sign out or close your browser, while the API stays running. Sign in again to see the result and notification.",
    publishedAt: "2026-11-17T15:45:00.000Z",
  },
  {
    id: "changelog-20261118-workbook-string-cells-v7",
    title: "Translate more workbook text cells",
    details:
      "Text stored in additional workbook cell formats is now translated instead of being skipped. Formulas and unselected sheets remain unchanged.",
    publishedAt: "2026-11-17T15:41:00.000Z",
  },
  {
    id: "changelog-20261118-localized-notifications-v7",
    title: "Read notifications in your language",
    details:
      "Translation notifications now update when you switch between English, Japanese, and Chinese. Existing recognized notifications are included, while unfamiliar older messages remain readable.",
    publishedAt: "2026-11-17T15:20:00.000Z",
  },
  {
    id: "changelog-20261118-clear-upload-title-v7",
    title: "Clear completed upload and tab messages",
    details:
      "The upload banner now disappears after a successful upload, and completed translations no longer remain in the browser tab title. Daily usage details now include matching chart color and line indicators.",
    publishedAt: "2026-11-17T15:15:00.000Z",
  },
  {
    id: "changelog-20261118-usage-chart-details-v7",
    title: "Explore daily usage and token examples",
    details:
      "Hover, focus, or tap a day in the usage chart to see its input and output character counts and estimated tokens. The token guide now displays its examples in highlighted blocks.",
    publishedAt: "2026-11-17T15:05:00.000Z",
  },
  {
    id: "changelog-20261117-token-explanation-v7",
    title: "Learn how token estimates work",
    details:
      "Translation history now includes a localized guide to tokens, language and model differences, and how the app estimates input and output usage. Examples distinguish estimates from actual model counts.",
    publishedAt: "2026-11-17T14:53:00.000Z",
  },
  {
    id: "changelog-20261117-browser-title-alerts-v7",
    title: "See translation updates in the browser tab",
    details:
      "The browser tab now shows the current page, translation status, and unread notification count in your selected language. While the tab is away, completed or failed translations can briefly draw attention; reduced-motion settings are respected.",
    publishedAt: "2026-11-17T14:20:00.000Z",
  },
  {
    id: "changelog-20261117-blue-scrollbars-v7",
    title: "Blue scrollbars match the application",
    details:
      "Scrollbars now use the application blue in light and dark themes, while high-contrast mode keeps system colors.",
    publishedAt: "2026-11-17T14:00:00.000Z",
  },
  {
    id: "changelog-20261117-larger-status-chart-v7",
    title: "A clearer translation status chart",
    details:
      "The profile dashboard now shows a larger translation status donut, while keeping the status counts available beside it.",
    publishedAt: "2026-11-17T13:55:00.000Z",
  },
  {
    id: "changelog-20261117-history-table-layout-v7",
    title: "More room for translation history",
    details:
      "Search is now inside the history table, with the result count beside the pagination controls. The table has more room and remains usable on small screens.",
    publishedAt: "2026-11-17T13:50:00.000Z",
  },
  {
    id: "changelog-20261117-page-breadcrumbs-v7",
    title: "Find your way between pages",
    details:
      "Translate File, History, and System Settings now show breadcrumbs, with links back to relevant pages and localized labels.",
    publishedAt: "2026-11-17T13:45:00.000Z",
  },
  {
    id: "changelog-20261117-configurable-footer-v6",
    title: "Configure the footer company name",
    details:
      "The footer now uses Rimuru Company by default. Operators can change the displayed company name through the frontend environment configuration.",
    publishedAt: "2026-11-17T13:15:00.000Z",
  },
  {
    id: "changelog-20261117-usage-trends-v6",
    title: "Track translation usage over seven days",
    details:
      "The profile dashboard now combines daily character bars and estimated token lines in one seven-day chart, with four all-time usage cards and accessible daily details. History usage column headings now match the other headings.",
    publishedAt: "2026-11-17T12:50:00.000Z",
  },
  {
    id: "changelog-20261117-history-usage-bars-v6",
    title: "Compare translation usage in history",
    details:
      "History now shows characters and estimated tokens in separate columns, with labeled input and output bars for each file. The usage text matches the rest of the table.",
    publishedAt: "2026-11-17T12:30:00.000Z",
  },
  {
    id: "changelog-20261117-translation-usage-v6",
    title: "See translation character and token estimates",
    details:
      "Translation history now shows input and output character counts and estimated token equivalents. The profile dashboard summarizes completed translations. Estimates are based on text size, not actual model token usage. Older jobs do not have these measurements.",
    publishedAt: "2026-11-17T12:10:00.000Z",
  },
  {
    id: "changelog-20261117-upload-200mb-v6",
    title: "Upload workbooks up to 200 MB",
    details:
      "Workbook uploads and previews now accept files up to 200 MB. Existing 50 MB settings are raised to 200 MB; administrators can still choose a smaller limit. Large workbooks can take longer and require more memory, and archive safety limits still apply.",
    publishedAt: "2026-11-17T11:55:00.000Z",
  },
  {
    id: "changelog-20261117-stream-workbook-validation-v6",
    title: "Reduce workbook validation memory use",
    details:
      "Translated workbooks now compare unchanged files in small streamed pieces instead of loading each complete file twice. Exact preservation checks remain in place. The upload limit remains 50 MB while larger workbook processing is made safe.",
    publishedAt: "2026-11-17T11:48:00.000Z",
  },
  {
    id: "changelog-20261117-workbook-sheet-metadata-v6",
    title: "Reduce workbook settings memory use",
    details:
      "New workbook jobs retain their worksheet list, so opening job details or changing settings no longer reloads the entire workbook just to find its sheets. Existing jobs remain compatible. The upload limit remains 50 MB while larger workbook processing is made safe.",
    publishedAt: "2026-11-17T11:38:00.000Z",
  },
  {
    id: "changelog-20261116-stream-workbook-responses-v6",
    title: "Reduce workbook download memory use",
    details:
      "Workbook downloads and preview files now stream from storage instead of loading the entire file into server memory. The upload limit remains 50 MB while larger workbook processing is made safe.",
    publishedAt: "2026-11-16T06:32:24.382Z",
  },
  {
    id: "changelog-20261116-resumable-upload-controls-v6",
    title: "Resume interrupted workbook uploads",
    details:
      "Workbook uploads now save a browser copy for recovery, resume automatically for the same signed-in account, and provide progress, pause, resume, and cancel controls. The 200 MB limit remains disabled while large-workbook processing and preview safety work is completed.",
    publishedAt: "2026-11-16T06:10:00.000Z",
  },
  {
    id: "changelog-20261116-resumable-upload-orchestration-v6",
    title: "Prepare resumable upload progress and completion",
    details:
      "Resumable upload development now combines confirmed transfer progress with job completion and removes the saved browser copy only after success. The upload controls and automatic recovery are not connected yet, and the 200 MB limit remains disabled.",
    publishedAt: "2026-11-16T05:50:00.000Z",
  },
  {
    id: "changelog-20261116-upload-creation-cross-tab-cancellation-v6",
    title: "Verify upload setup cancellation across tabs",
    details:
      "A browser test now verifies that cancelling upload setup from another tab interrupts the pending request and reconciles the existing session before removing the saved workbook. Automatic upload recovery and 200 MB uploads remain disabled; existing uploads are unchanged.",
    publishedAt: "2026-11-16T05:39:00.000Z",
  },
  {
    id: "changelog-20261116-upload-creation-cancellation-v6",
    title: "Verify cancellation during upload setup",
    details:
      "A browser test now verifies that cancelling while upload setup is still responding reconciles the existing session before removing the saved workbook. Automatic upload recovery and 200 MB uploads remain disabled; existing uploads are unchanged.",
    publishedAt: "2026-11-16T05:06:00.000Z",
  },
  {
    id: "changelog-20261116-upload-creation-recovery-v6",
    title: "Verify recovery after upload setup interruption",
    details:
      "A browser test now checks that a lost upload setup response is retried using the same saved workbook and upload intent, producing one completed job. Automatic upload recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T04:34:00.000Z",
  },
  {
    id: "changelog-20261116-cross-tab-completion-v6",
    title: "Verify completed uploads across tabs",
    details:
      "A browser test now checks that cancellation from another tab preserves the saved workbook and completed job when the server finishes an upload before the completion response reaches the browser. Automatic upload recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T04:12:00.000Z",
  },
  {
    id: "changelog-20261116-upload-file-identity-v6",
    title: "Protect upload files from identity collisions",
    details:
      "Upload recovery now compares exact filesystem identities when checking or cleaning up a saved workbook, preventing another file from being mistaken for it. Automatic upload recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T03:40:00.000Z",
  },
  {
    id: "changelog-20261116-cross-tab-cancel-v6",
    title: "Verify upload cancellation across tabs",
    details:
      "A browser test now checks that cancellation from another tab reconciles a committed upload chunk before removing the saved workbook and releasing server storage. Automatic upload recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T03:36:00.000Z",
  },
  {
    id: "changelog-20261116-active-completion-cancel-v6",
    title: "Verify cancellation during upload completion",
    details:
      "A browser test now checks that cancellation preserves the saved workbook and completed job when the server finishes an upload before the completion response reaches the browser. Automatic upload recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T03:30:00.000Z",
  },
  {
    id: "changelog-20261116-active-cancel-v6",
    title: "Verify cancellation during an upload",
    details:
      "A browser test now checks that cancellation reconciles a committed upload chunk before removing the saved workbook and releasing server storage. Automatic upload recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T03:19:00.000Z",
  },
  {
    id: "changelog-20261116-completion-cancel-race-v6",
    title: "Verify completed uploads survive cancellation",
    details:
      "A browser test now checks that a workbook and its completed job are preserved when completion wins a race with cancellation. Automatic upload recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T03:10:00.000Z",
  },
  {
    id: "changelog-20261116-cancellation-retry-v6",
    title: "Verify upload cancellation retry",
    details:
      "A browser test now verifies that cancellation can retry a lost server response while keeping the saved workbook until the server confirms cancellation. Automatic upload recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T03:03:00.000Z",
  },
  {
    id: "changelog-20261116-cancellation-recovery-v6",
    title: "Verify safer upload cancellation",
    details:
      "A browser test now checks that a saved workbook is kept after a lost cancellation response and removed only after the server confirms cancellation. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T02:54:00.000Z",
  },
  {
    id: "changelog-20261116-api-restart-recovery-v6",
    title: "Verify upload recovery after server restart",
    details:
      "A browser test now checks that a saved workbook can continue after a lost upload response and a server restart, without selecting the file again or creating duplicate jobs. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T02:46:00.000Z",
  },
  {
    id: "changelog-20261116-browser-restart-recovery-v6",
    title: "Verify upload recovery after browser restart",
    details:
      "A browser test now verifies that a saved workbook can continue after a browser restart and a lost upload response, without selecting the file again or creating duplicate jobs. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T02:41:00.000Z",
  },
  {
    id: "changelog-20261116-real-browser-recovery-v6",
    title: "Verify upload recovery against a real server",
    details:
      "A browser test now checks that a saved workbook can recover from lost upload and completion responses against an isolated server, without creating duplicate jobs. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T02:25:00.000Z",
  },
  {
    id: "changelog-20261116-upload-cross-tab-cancel-v6",
    title: "Prepare upload cancellation across tabs",
    details:
      "The upload recovery foundation can now request an interruption in another browser tab and check server status before cancelling. Saved workbooks are kept until cancellation is confirmed, and completed jobs are preserved. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T02:06:00.000Z",
  },
  {
    id: "changelog-20261116-upload-cross-tab-pause-v6",
    title: "Prepare upload pause across tabs",
    details:
      "The upload recovery foundation can now save a pause and signal another browser tab to interrupt its active upload request. Server progress is checked before work resumes. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T01:56:00.000Z",
  },
  {
    id: "changelog-20261116-upload-cancel-interrupt-v6",
    title: "Prepare cancellation during uploads",
    details:
      "The upload recovery foundation can now pause and interrupt an active request in the same browser tab before checking server status and cancelling safely. Completed jobs are preserved. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T01:50:00.000Z",
  },
  {
    id: "changelog-20261116-upload-pause-interrupt-v6",
    title: "Prepare safer upload pause",
    details:
      "The upload recovery foundation can now save a pause before interrupting an active request in the same browser tab, so recovery can check the server before resuming. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T01:45:00.000Z",
  },
  {
    id: "changelog-20261116-upload-cancellation-retry-v6",
    title: "Prepare safer upload cancellation retries",
    details:
      "The upload recovery foundation can now retry interrupted cancellations after checking server status, keeping saved workbooks until cleanup is confirmed and preserving completed jobs. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T01:39:00.000Z",
  },
  {
    id: "changelog-20261116-upload-completion-retry-v6",
    title: "Prepare safer upload completion retries",
    details:
      "The upload recovery foundation can now retry interrupted completion requests after checking the server, while respecting pauses and recovery deadlines. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T01:33:00.000Z",
  },
  {
    id: "changelog-20261116-upload-cancellation-client-v6",
    title: "Prepare safer upload cancellation",
    details:
      "The upload recovery foundation can now reconcile an interrupted cancellation before removing its saved workbook, while preserving completed translation jobs. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T00:55:00.000Z",
  },
  {
    id: "changelog-20261116-upload-completion-client-v6",
    title: "Prepare upload completion recovery",
    details:
      "The upload recovery foundation can now check an upload before requesting completion and recover a confirmed job after an interrupted response. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T00:49:00.000Z",
  },
  {
    id: "changelog-20261116-sequential-upload-v6",
    title: "Prepare sequential upload recovery",
    details:
      "The upload recovery foundation can now transfer a saved workbook in order, resume after interrupted acknowledgements and stop when an upload is paused or replaced. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T00:43:00.000Z",
  },
  {
    id: "changelog-20261116-upload-retries-v6",
    title: "Prepare upload interruption retries",
    details:
      "The upload recovery foundation now waits between temporary failures, checks server progress before retrying and respects saved-upload deadlines and pauses. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T00:39:00.000Z",
  },
  {
    id: "changelog-20261116-upload-transfer-v6",
    title: "Prepare safer upload transfers",
    details:
      "The upload recovery foundation can now send a saved workbook one chunk at a time, checking server progress after interruptions and preventing competing tabs from sending simultaneously. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T00:31:00.000Z",
  },
  {
    id: "changelog-20261116-upload-reconciliation-v6",
    title: "Prepare upload recovery checks",
    details:
      "The upload recovery foundation can now match a saved workbook with its server session and confirmed progress, while respecting a manual pause and avoiding stale progress updates. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-16T00:29:00.000Z",
  },
  {
    id: "changelog-20261116-mobile-ongoing-actions",
    title: "Improve mobile translation actions",
    details:
      "Settings, Start and other ongoing translation actions are now aligned to the right on smaller screens.",
    publishedAt: "2026-11-16T00:22:00.000Z",
  },
  {
    id: "changelog-20261116-workspace-search-localization",
    title: "Improve workspace translations and search",
    details:
      "Ongoing translation details and dates now follow your selected language. The notification preview and user search have been simplified, and user search now has a clear button.",
    publishedAt: "2026-11-16T00:11:00.000Z",
  },
  {
    id: "changelog-20261116-upload-session-client-v6",
    title: "Prepare upload-session requests",
    details:
      "The upload recovery foundation now includes authenticated requests for creating, checking and completing upload sessions, sending chunks and cancelling sessions. Automatic recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-15T23:56:00.000Z",
  },
  {
    id: "changelog-20261116-browser-retention-v6",
    title: "Prepare browser storage for upload recovery",
    details:
      "The upload recovery foundation can now retain a workbook and its progress in browser storage, with account-scoped safeguards and clear storage errors. Automatic browser recovery and 200 MB uploads are not enabled yet; existing uploads are unchanged.",
    publishedAt: "2026-11-15T23:30:00.000Z",
  },
  {
    id: "changelog-20261116-upload-session-completion-v6",
    title: "Complete resumable uploads safely",
    details:
      "Completed upload sessions now validate the workbook and create one translation job, even when a request or server restart interrupts completion. Retrying returns the same job; a deleted job is not recreated. Existing workbook safeguards and the 50 MB limit remain in place. Automatic browser recovery and 200 MB uploads are not enabled yet.",
    publishedAt: "2026-11-15T23:01:33.621Z",
  },
  {
    id: "changelog-20261116-upload-chunk-safety-v6",
    title: "Strengthen resumable upload chunk handling",
    details:
      "Upload chunks now use bounded memory instead of an extra temporary disk copy, accept correctly sized streamed requests, and preserve acknowledged data after interrupted writes. The web proxy returns busy responses without waiting for the entire chunk. Automatic browser resume, job completion and 200 MB uploads are not enabled yet.",
    publishedAt: "2026-11-15T22:49:00.000Z",
  },
  {
    id: "changelog-20261116-upload-parser-review-v6",
    title: "Improve upload request handling",
    details:
      "The upload draft now keeps raw chunk requests separate from GraphQL JSON parsing, while preserving cross-origin error responses and existing GraphQL and REST behavior. The remaining chunk safety checks are still in review; automatic browser resume and 200 MB uploads are not enabled.",
    publishedAt: "2026-11-15T22:35:00.000Z",
  },
  {
    id: "changelog-20261116-upload-chunk-review-pause-v6",
    title: "Save chunk uploads as a review draft",
    details:
      "Chunk upload development is saved for further review. Storage accounting, abort and storage error handling, parser behavior, and crash and expiry checks still need correction or verification. Existing 50 MB uploads remain available; automatic browser resume and 200 MB support are not enabled.",
    publishedAt: "2026-11-15T15:14:12.563Z",
  },
  {
    id: "changelog-20261115-upload-chunk-receive-v6",
    title: "Receive verified upload chunks safely",
    details:
      "Authenticated upload sessions now accept ordered raw 1 MiB chunks with an exact shorter final chunk, verify SHA-256, and acknowledge only after synchronized private spool bytes and PostgreSQL progress are committed. Matching retries reconcile acknowledged bytes, while process restart recovery preserves committed data and discards only confirmed unacknowledged tails. Existing administrator choices and the 50 MB ceiling are preserved. Browser retention, automatic resume and the 200 MB ceiling are not enabled yet.",
    publishedAt: "2026-11-15T14:11:00.000Z",
  },
  {
    id: "changelog-20261115-upload-session-lifecycle-v6",
    title: "Manage resumable upload sessions safely",
    details:
      "Authenticated upload-session creation, status and cancellation now expose only owned upload metadata. A fixed 24-hour recovery deadline is cleaned in bounded startup and periodic batches; storage removal or ownership failures retain the reservation. Cancellation is repeatable and completed job receipts remain intact. Existing 50 MB administrator limits and legacy uploads are preserved; chunk transfer, automatic browser resume and the 200 MB ceiling are not enabled yet.",
    publishedAt: "2026-11-15T13:28:42.000Z",
  },
  {
    id: "changelog-20261115-upload-session-storage-v6",
    title: "Persist safe upload recovery reservations",
    details:
      "The upload recovery foundation now saves immutable file hashes, progress, a fixed 24-hour deadline and a stable completion identifier. Repeated requests reuse the same intent; concurrent requests cannot create multiple unfinished sessions per account or exceed the shared 1 GB temporary reservation budget. Existing accounts, administrator limits and legacy uploads are preserved. Chunk transfer, automatic browser recovery and the 200 MB ceiling are not enabled yet.",
    publishedAt: "2026-11-15T12:55:00.000Z",
  },
  {
    id: "changelog-20261115-disk-upload-v6",
    title: "Receive workbooks safely on private disk storage",
    details:
      "Workbook uploads now use private disk storage with the administrator's file-size limit enforced during reception. Validated files become jobs without retaining an in-memory receive buffer. Failed, oversized and interrupted temporary uploads are cleaned up, including after an API restart. Existing filenames, worksheet choices and the 50 MB ceiling are retained; automatic resumable uploads and the 200 MB ceiling are not enabled yet.",
    publishedAt: "2026-11-15T12:27:42.000Z",
  },
  {
    id: "changelog-20261115-upload-admission-v6",
    title: "Bound workbook uploads and recover aborted receives",
    details:
      "Only one workbook upload is received, validated and prepared as a job at a time. Overlapping uploads receive an explicit retryable busy response. Aborted receives release capacity, while validation already running keeps its reservation until it finishes. The 50 MB ceiling and administrator settings are retained; chunked automatic recovery and the 200 MB ceiling are not enabled yet.",
    publishedAt: "2026-11-15T12:08:55.000Z",
  },
  {
    id: "changelog-20261115-resumable-upload-plan-v6",
    title: "Approve resumable uploads and plan staged delivery",
    details:
      "The automatic 24-hour upload-recovery protocol is approved. A staged delivery plan now covers bounded disk reception, durable chunk progress, safe job completion, retained browser files and recovery controls. The delivery order awaits review; resumable uploads and the 200 MB ceiling are not enabled yet.",
    publishedAt: "2026-11-15T11:46:00.000Z",
  },
  {
    id: "changelog-20261115-resumable-upload-spec-v6",
    title: "Specify automatic resumable workbook uploads",
    details:
      "The V6 upload specification now covers temporary browser file retention, chunked transfers and automatic recovery for 24 hours after refresh or browser restart. It defines retryable busy responses, ownership, expiry and storage-failure handling. The protocol awaits approval; resumable uploads and the 200 MB ceiling are not enabled yet.",
    publishedAt: "2026-11-15T11:36:00.000Z",
  },
  {
    id: "changelog-20261115-upload-proxy-v6",
    title: "Allow supported workbook uploads through the web proxy",
    details:
      "The web proxy now accepts workbook uploads up to the current 50 MB file ceiling instead of rejecting requests above 1 MB. Administrator limits and archive safety checks remain unchanged. The safe 200 MB rollout strategy is documented; that higher ceiling is not enabled yet.",
    publishedAt: "2026-11-15T11:08:00.000Z",
  },
  {
    id: "changelog-20261115-user-acronym-ui-v6",
    title: "Use factory acronyms when managing accounts",
    details:
      "Account creation, editing and base assignment now use the acronym-based API. Login usernames stay separate from full names, existing base selections remain visible, and local and provider-managed password controls are preserved.",
    publishedAt: "2026-11-15T10:55:00.000Z",
  },
  {
    id: "changelog-20261115-user-acronym-api-v6",
    title: "Create and edit accounts using factory acronyms",
    details:
      "Administrators can create and edit accounts through the versioned API using a login username, separate full name, email and factory acronym. Existing login identities and UUID-based integrations remain compatible.",
    publishedAt: "2026-11-15T10:40:00.000Z",
  },
  {
    id: "changelog-20261115-base-acronym-api-v6",
    title: "Manage factory bases by acronym through the API",
    details:
      "Administrators can use the versioned base API to list, create, rename and delete bases by factory acronym. Existing UUID-based integrations and user assignments continue to work.",
    publishedAt: "2026-11-15T10:29:00.000Z",
  },
  {
    id: "changelog-20261115-base-acronym-ui-v6",
    title: "Simplify factory base management",
    details:
      "Administrators can create and edit bases using a single factory acronym. Base lists and user assignment controls show the acronym, while existing user assignments and older base details remain preserved.",
    publishedAt: "2026-11-15T09:31:53.629Z",
  },
  {
    id: "changelog-20261115-base-primary-key-v6",
    title: "Use factory acronyms as base primary keys",
    details:
      "Factory acronyms now identify bases in storage. Existing UUID-based API requests and user assignments remain compatible; editing an acronym preserves every assigned user and account identity. Duplicate acronyms and deletion of assigned bases remain blocked.",
    publishedAt: "2026-11-15T09:30:00.000Z",
  },
  {
    id: "changelog-20261115-full-name-storage-limit-v6",
    title: "Enforce the 50-character full-name limit",
    details:
      "Stored full names are limited to 50 Unicode characters. OIDC sign-in rejects longer provider names and asks you to shorten your provider profile name. Existing accounts and names are never truncated or silently discarded.",
    publishedAt: "2026-11-15T09:10:00.000Z",
  },
  {
    id: "changelog-20261115-identity-base-contract-v6",
    title: "Clarify account identity and base rules",
    details:
      "Documented and tested existing username, legacy GID, administrator and profile name rules. Existing account identities, OIDC links, and UUID-based base assignments remain unchanged while the acronym-key storage migration is planned.",
    publishedAt: "2026-11-15T08:46:00.000Z",
  },
  {
    id: "changelog-20261115-maintenance-notice-ui",
    title: "Configure and view maintenance notices",
    details:
      "Administrators can schedule maintenance notices using their browser time zone, with ambiguous or nonexistent local times rejected and saved instants shown in UTC. Signed-in users see a localized notice while maintenance is active; application access remains available.",
    publishedAt: "2026-11-15T08:21:00.000Z",
  },
  {
    id: "changelog-20261115-maintenance-schedule",
    title: "Schedule maintenance notices",
    details:
      "Administrators can save one enabled or disabled maintenance schedule in UTC. Authenticated users can retrieve the notice only while its window is active, and app access remains available.",
    publishedAt: "2026-11-15T08:09:00.000Z",
  },
  {
    id: "changelog-20261115-account-full-names",
    title: "Simplify user account details",
    details:
      "Administrators can use a login username and a separate full name when creating and editing users.",
    publishedAt: "2026-11-15T08:02:38.000Z",
  },
  {
    id: "changelog-20261115-profile-name-limit",
    title: "Keep profile names within 50 characters",
    details:
      "Profile editing now accepts full names of up to 50 characters, including Japanese names.",
    publishedAt: "2026-11-15T07:56:31.000Z",
  },
  {
    id: "changelog-20261115-sidebar-navigation",
    title: "Simplify workspace navigation",
    details:
      "Translate File, Changelog, and administrator System Settings are now easier to find in the sidebar.",
    publishedAt: "2026-11-15T07:46:53.000Z",
  },
  {
    id: "changelog-20261115-preview-cache-recovery",
    title: "Restore workbook preview after a connection fix",
    details:
      "Workbook previews now load the corrected preview files even if a browser cached an older, invalid response.",
    publishedAt: "2026-11-15T07:21:00.000Z",
  },
  {
    id: "changelog-20261115-private-preview-url",
    title: "Fix workbook preview over private connections",
    details:
      "Workbook previews can now use the same private HTTPS address as the app, including connections through Tailscale.",
    publishedAt: "2026-11-15T07:15:00.000Z",
  },
  {
    id: "changelog-20261115-editable-app-settings-private-tailnet",
    title: "Set upload and translation limits, and browse privately with Tailscale",
    details:
      "Administrators can change workbook upload limits from 1 to 50 MB and simultaneous translations from 1 to 5; the System Settings label follows the selected language. Docker can optionally serve the app privately over Tailscale HTTPS with same-origin API and preview routes.",
    publishedAt: "2026-11-15T06:01:00.000Z",
  },
  {
    id: "changelog-20261115-refine-search-shell-notifications",
    title: "Make search and app controls easier to use",
    details:
      "Workbook search now has a clearable search control, notification previews take less space with more legible icons, and the app uses Poppins with more distinct light and dark shell surfaces.",
    publishedAt: "2026-11-15T06:00:00.000Z",
  },
  {
    id: "changelog-20261115-sidebar-account-identity",
    title: "Make account controls easy to identify",
    details:
      "The sidebar now shows your name and email beside a stable GID-based brick avatar, with language and theme controls grouped together below your account.",
    publishedAt: "2026-11-15T05:00:00.000Z",
  },
  {
    id: "changelog-20261115-modernize-web-interface",
    title: "Bring a consistent look to the full app",
    details:
      "The workspace, history, vocabulary, profile, and notifications now share labeled navigation, clearer surfaces, and consistent controls across desktop and mobile.",
    publishedAt: "2026-11-15T04:50:00.000Z",
  },
  {
    id: "changelog-20261115-refresh-dev-stack-after-fixes",
    title: "Refresh the development app after fixes",
    details:
      "Application fixes and runtime configuration changes now trigger a Docker Compose rebuild and startup of the local development stack, so the latest update is ready to review.",
    publishedAt: "2026-11-15T04:25:00.000Z",
  },
  {
    id: "changelog-20261115-modern-system-settings",
    title: "Modernize System Settings",
    details:
      "System Settings now has left-aligned icon navigation, clearer filters and forms, consistent icons across user, base, and authentication settings, and switches to enable or disable user access.",
    publishedAt: "2026-11-15T04:00:00.000Z",
  },
  {
    id: "changelog-20261114-workspace-scroll-area",
    title: "Move the workspace scrollbar to the app edge",
    details:
      "Workspace content stays centered while its scroll area spans the app, and translation history keeps its own table scroll area.",
    publishedAt: "2026-11-14T03:21:00.000Z",
  },
  {
    id: "changelog-20261113-history-single-scroll",
    title: "Simplify history scrolling",
    details:
      "Translation history now uses one vertical scroll area, making rows and pagination easier to navigate.",
    publishedAt: "2026-11-13T14:15:00.000Z",
  },
  {
    id: "changelog-20261113-v5-verification",
    title: "Verify version 5 workflows",
    details:
      "The updated footer, history, breadcrumbs, navigation, and translation workflows have been checked together.",
    publishedAt: "2026-11-13T14:00:00.000Z",
  },
  {
    id: "changelog-20261113-v5-shell",
    title: "Keep the footer visible and refine controls",
    details:
      "The footer stays at the bottom while content scrolls, and navigation and account controls use more consistent styling.",
    publishedAt: "2026-11-13T13:50:00.000Z",
  },
  {
    id: "changelog-20261113-v5-history",
    title: "Make translation history easier to scan",
    details:
      "History now keeps table headings visible while scrolling, uses a clearer filename search, and removes redundant filters and totals.",
    publishedAt: "2026-11-13T13:40:00.000Z",
  },
  {
    id: "changelog-20261113-v5-breadcrumbs",
    title: "Navigate from vocabulary breadcrumbs",
    details:
      "The Workspace breadcrumb on Vocabulary now takes you back to your workspace.",
    publishedAt: "2026-11-13T13:30:00.000Z",
  },
  {
    id: "changelog-20261113-v5-plan",
    title: "Plan version 5 interface refinements",
    details:
      "A new plan covers a visible footer, clearer history, navigable breadcrumbs, and consistent button styling.",
    publishedAt: "2026-11-13T13:20:00.000Z",
  },
  {
    id: "changelog-20261113-v4-mobile-account",
    title: "Keep mobile account controls accessible",
    details:
      "The mobile language control no longer blocks the account menu when navigation is open.",
    publishedAt: "2026-11-13T12:50:00.000Z",
  },
  {
    id: "changelog-20261113-v4-visual",
    title: "Refresh the workspace appearance",
    details:
      "The application now has more consistent surfaces and spacing, a compact notification panel, and breathing room above the footer.",
    publishedAt: "2026-11-13T12:44:00.000Z",
  },
  {
    id: "changelog-20261113-v4-page-controls",
    title: "Refine history and vocabulary controls",
    details:
      "History page size now sits compactly beside pagination, and vocabulary actions and terms are easier to use on small screens.",
    publishedAt: "2026-11-13T12:43:00.000Z",
  },
  {
    id: "changelog-20261113-v4-shell",
    title: "Simplify navigation and account controls",
    details:
      "A compact navigation rail now holds the profile avatar and theme control, with one language selector and a clearer workspace icon.",
    publishedAt: "2026-11-13T12:39:00.000Z",
  },
  {
    id: "changelog-20261113-v4-roadmap",
    title: "Plan version 4 interface improvements",
    details:
      "A new plan outlines a more cohesive interface, compact navigation and notifications, and clearer history and vocabulary controls.",
    publishedAt: "2026-11-13T12:26:00.000Z",
  },
  {
    id: "changelog-20261113-v3-verification",
    title: "Verify version 3 workflows",
    details:
      "The updated vocabulary, history, account controls, workbook actions, and translation workflows have been checked together.",
    publishedAt: "2026-11-13T12:07:00.000Z",
  },
  {
    id: "changelog-20261113-translation-concurrency",
    title: "Control simultaneous translations",
    details:
      "Administrators can configure up to five simultaneous translations, with clear capacity errors and recovery for interrupted jobs.",
    publishedAt: "2026-11-13T12:00:00.000Z",
  },
  {
    id: "changelog-20261113-shell-controls",
    title: "Move account and language controls",
    details:
      "The account avatar, profile details, and theme toggle are now at the lower left, with a language selector at the lower right.",
    publishedAt: "2026-11-13T11:40:00.000Z",
  },
  {
    id: "changelog-20261113-recent-translation-columns",
    title: "Align recent translation details",
    details:
      "Recent translations now show filenames, statuses, and available file actions in separate aligned columns.",
    publishedAt: "2026-11-13T11:19:00.000Z",
  },
  {
    id: "changelog-20261113-workbook-svg-icons",
    title: "Use workbook icons throughout the app",
    details:
      "Workbook views now use an original Excel-style SVG icon that remains decorative for assistive technology.",
    publishedAt: "2026-11-13T11:16:00.000Z",
  },
  {
    id: "changelog-20261113-vocabulary-icon-actions",
    title: "Simplify vocabulary group actions",
    details:
      "Edit, add-term, and delete controls now sit together beside the vocabulary group name as accessible icon buttons.",
    publishedAt: "2026-11-13T11:13:00.000Z",
  },
  {
    id: "changelog-20261113-vocabulary-group-search",
    title: "Search and select vocabulary groups",
    details:
      "Vocabulary groups now appear in a searchable selector, so users can quickly find a group and manage its protected terms.",
    publishedAt: "2026-11-13T11:10:00.000Z",
  },
  {
    id: "changelog-20261113-history-automatic-updates",
    title: "Keep translation history up to date automatically",
    details:
      "Translation history now checks for new jobs and status changes automatically, preserves the current filters and page, and shows an error when an update fails.",
    publishedAt: "2026-11-13T11:08:00.000Z",
  },
  {
    id: "changelog-20261113-history-table-scrolling",
    title: "Keep history lists easy to scroll",
    details:
      "Long translation history lists now scroll within the table, while search controls and pagination remain outside the scrolling area and accessible on narrow screens.",
    publishedAt: "2026-11-13T11:05:00.000Z",
  },
  {
    id: "changelog-20261113-history-filename-preview",
    title: "Open workbook previews from history filenames",
    details:
      "History filenames now open the same original workbook preview as the View action, with an underline on hover and a visible keyboard focus indicator.",
    publishedAt: "2026-11-13T11:01:00.000Z",
  },
  {
    id: "changelog-20261113-history-pagination-layout",
    title: "Keep history pagination controls together",
    details:
      "Moved the rows-per-page selector below the history list beside the page controls, while preserving filters and shareable page settings.",
    publishedAt: "2026-11-13T10:58:00.000Z",
  },
  {
    id: "changelog-20261113-translation-settings-start",
    title: "Restore saving and starting translations",
    details:
      "Fixed an error that prevented translation settings from saving and jobs from starting when extra job details were sent with the settings.",
    publishedAt: "2026-11-13T10:55:00.000Z",
  },
  {
    id: "changelog-20261113-v3-implementation-plan",
    title: "Document the Version 3 implementation plan",
    details:
      "Added an implementation plan for the Version 3 checklist, including interface behavior, open decisions, translation concurrency, recovery, and verification. The planned features are not yet implemented.",
    publishedAt: "2026-11-13T10:46:35.000Z",
  },
  {
    id: "changelog-20261113-version-three-roadmap",
    title: "Record the Version 3 task roadmap",
    details:
      "Added a Version 3 checklist for vocabulary, translation history, profile and language controls, workbook presentation, and configurable translation concurrency. These changes are planned, not yet implemented.",
    publishedAt: "2026-11-13T10:45:00.000Z",
  },
  {
    id: "changelog-20261113-restore-rest-json",
    title: "Restore password sign-in and API requests",
    details:
      "Fixed a startup issue that prevented password sign-in and other REST requests from reading their JSON data while GraphQL was enabled.",
    publishedAt: "2026-11-13T09:12:00.000Z",
  },
  {
    id: "changelog-20261113-v2-branding-footer",
    title: "Add application branding and a backend-year footer",
    details:
      "Added an original workbook translation mark for the header and favicon, plus a responsive localized footer using the backend-provided Asia/Tokyo calendar year. The year endpoint uses a five-minute public cache, and the footer explains when year metadata is unavailable.",
    publishedAt: "2026-11-13T08:43:13.000Z",
  },
  {
    id: "changelog-20261112-v2-admin-auth-guardrails",
    title: "Protect configured administrator access",
    details:
      "OIDC administrator identity follows the provider username claim. Username edits cannot transfer local administrator access, and disabling an administrator requires another usable administrator login in the configured authentication mode.",
    publishedAt: "2026-11-12T14:10:00.000Z",
  },
  {
    id: "changelog-20261112-v2-search-performance",
    title: "Speed up administration search",
    details:
      "Administrator user and translation-history searches now use query-specific database indexes for faster substring searches. Existing search fields and results are unchanged.",
    publishedAt: "2026-11-12T13:30:00.000Z",
  },
  {
    id: "changelog-20261112-v2-history-controls",
    title: "Search and sort translation history",
    details:
      "Translation history now supports filename and metadata search, source and target language filters, sortable columns, and selectable page sizes from 10 to 50. Search, filters, sorting, and pagination are shareable through the URL and restore with browser navigation.",
    publishedAt: "2026-11-12T13:18:00.000Z",
  },
  {
    id: "changelog-20261112-v2-profile-home",
    title: "Make Profile the personal home",
    details:
      "Profile now brings together the account identity, read-only personal details, and owner-specific translation activity, with a clear Edit info flow and a New translation action. Old Dashboard links lead to Profile; the root and successful sign-in continue to open Workspace.",
    publishedAt: "2026-11-12T13:05:00.000Z",
  },
  {
    id: "changelog-20261112-v2-session-expiry",
    title: "Return safely to sign-in when a session expires",
    details:
      "When an application session expires, the app clears the server-issued sign-in token, stops authenticated polling, and returns to Login with a short message. After signing in again, users can resume a validated internal page; permission denials remain distinct from expired sessions.",
    publishedAt: "2026-11-12T12:45:00.000Z",
  },
  {
    id: "changelog-20261112-v2-authentication-ui",
    title: "Configure sign-in methods from System Settings",
    details:
      "Administrators can configure password-only, Keycloak-only, or combined sign-in on the Authentication settings page. Provider settings are checked before activation, Login follows the selected mode, and configuration or provider sign-in failures offer a retry without bypassing account restrictions.",
    publishedAt: "2026-11-12T12:30:00.000Z",
  },
  {
    id: "changelog-20261112-v2-authentication-modes",
    title: "Choose an authentication mode with safer recovery",
    details:
      "Administrators can select LOCAL, OIDC, or HYBRID authentication from one persisted setting. Existing enabled Keycloak configurations migrate to HYBRID to preserve local and provider sign-in; unsafe issuer URLs are rejected, and deployment guidance documents administrator lockout recovery.",
    publishedAt: "2026-11-12T12:00:00.000Z",
  },
  {
    id: "changelog-20261112-v2-user-password-audit",
    title: "Manage accounts and review administrator changes",
    details:
      "Administrators can edit account details, enable or disable accounts, and reset local passwords. Local users can change their own passwords, and successful account, Base, and authentication-setting changes now produce redacted audit records.",
    publishedAt: "2026-11-12T11:45:00.000Z",
  },
  {
    id: "changelog-20261112-v2-graphql-transport-validation",
    title: "Reject unexpected GraphQL transport fields",
    details:
      "GraphQL HTTP requests now reject unknown JSON body fields and URL query parameters instead of silently ignoring them. Validation errors do not echo submitted values.",
    publishedAt: "2026-11-12T11:08:00.000Z",
  },
  {
    id: "changelog-20261112-v2-validation-feedback",
    title: "Explain account and Base input requirements",
    details:
      "Administrator forms now explain invalid account and Base values before saving, support valid Japanese and Chinese names, and preserve password input exactly. Shared API validation also rejects unknown profile fields and enforces consistent management page sizes.",
    publishedAt: "2026-11-12T10:50:00.000Z",
  },
  {
    id: "changelog-20261112-v2-signin-graphql",
    title: "Restore Keycloak sign-in and GraphQL access",
    details:
      "Fixed Keycloak token verification and authenticated GraphQL requests, strengthened sign-in and request validation, and made successful sign-in open the Workspace.",
    publishedAt: "2026-11-12T05:00:00.000Z",
  },
  {
    id: "changelog-20261112-v2-base-reassignment",
    title: "Manage user Bases and strengthen setup",
    details:
      "Administrators can reassign a user to an existing Base. Workbook input checks and page navigation were improved, and database setup was repaired for new installations.",
    publishedAt: "2026-11-12T04:00:00.000Z",
  },
  {
    id: "changelog-20261112-v2-settings-hardening",
    title: "Improve Version 2 settings and navigation",
    details:
      "Improved account and Base management feedback, strengthened request validation and progress ownership checks, and fixed direct navigation through the deployed application path.",
    publishedAt: "2026-11-12T03:00:00.000Z",
  },
  {
    id: "changelog-20261112-v2-management-foundation",
    title: "Add Version 2 management foundations",
    details:
      "Added administrator settings for managing Bases and registering and finding users, shareable page navigation, account session checks, and stronger validation for several API inputs. Further integration and accessibility verification is in progress.",
    publishedAt: "2026-11-12T02:20:00.000Z",
  },
  {
    id: "changelog-20261112-notification-test",
    title: "Update notification pagination checks",
    details:
      "Updated the notification regression checks to cover ten-item pages and the total count returned by the current notification list.",
    publishedAt: "2026-11-12T02:10:00.000Z",
  },
  {
    id: "changelog-20261112-v2-baseline",
    title: "Prepare the Version 2 development baseline",
    details:
      "Fixed a Workspace layout type error and documented the account, access, and migration rules for Version 2. The existing notification test failure is recorded for follow-up.",
    publishedAt: "2026-11-12T02:00:00.000Z",
  },
  {
    id: "changelog-20261112-version-two-roadmap",
    title: "Record the Version 2 implementation roadmap",
    details:
      "Added a separate Version 2 plan and task checklist for administration, authentication, profile navigation, searchable history, security, branding, and footer improvements. These features are planned for implementation.",
    publishedAt: "2026-11-12T01:20:00.000Z",
  },
  {
    id: "changelog-20261112-profile-readonly-tabs",
    title: "Keep profile details read-only until edited",
    details:
      "Added Overview and Account tabs to the profile. Account details now stay read-only until Edit info is selected, with save and cancel actions in the page header.",
    publishedAt: "2026-11-12T01:10:00.000Z",
  },
  {
    id: "changelog-20261112-profile-activity-dashboard",
    title: "Bring profile and account activity together",
    details:
      "Moved account details out of the Settings dialog and added a responsive profile dashboard with personal workbook metrics, activity charts, and recent translations.",
    publishedAt: "2026-11-12T00:30:00.000Z",
  },
  {
    id: "changelog-20261112-notification-count-badge",
    title: "Show full unread notification counts",
    details:
      "The unread count beside Notifications now expands to fit multiple digits instead of clipping them.",
    publishedAt: "2026-11-12T01:00:00.000Z",
  },
  {
    id: "changelog-20261112-notification-pagination",
    title: "Browse notifications in pages of ten",
    details:
      "The Notifications page now shows ten updates at a time with numbered page controls at the bottom.",
    publishedAt: "2026-11-12T00:20:00.000Z",
  },
  {
    id: "changelog-20261112-sidebar-navigation-localization",
    title: "Fix sidebar labels in Japanese and Chinese",
    details:
      "Replaced question mark placeholders with Japanese and Chinese text for the dashboard, home navigation, and workspace description.",
    publishedAt: "2026-11-12T00:10:00.000Z",
  },
  {
    id: "changelog-20261112-fix-text-count-separator",
    title: "Fix the text count separator on ongoing translations",
    details:
      "Replaced the stray question mark between the added date and text item count with a readable separator.",
    publishedAt: "2026-11-12T00:00:00.000Z",
  },
  {
    id: "changelog-20261111-setup-guides",
    title: "Add setup guides for the application",
    details:
      "Updated the project, frontend and backend guides with local configuration, architecture and Docker Compose instructions.",
    publishedAt: "2026-11-11T17:10:00.000Z",
  },
  {
    id: "changelog-20261111-sort-recent-by-completion",
    title: "Sort recent translations by completion time",
    details:
      "Recent translations are now ordered by when they finished, so the most recently completed workbook appears first.",
    publishedAt: "2026-11-11T17:00:00.000Z",
  },
  {
    id: "changelog-20261111-notification-localization",
    title: "Show notification controls in Japanese and Chinese",
    details:
      "Fixed question mark placeholders and added Japanese and Chinese translations for notification search, filters, date labels, and actions.",
    publishedAt: "2026-11-11T16:40:00.000Z",
  },
  {
    id: "changelog-20261111-compact-recent-translations",
    title: "Compact recent translations into one card",
    details:
      "Recent translations now appear as five compact rows in a single card. View and Download use icon buttons, while progress bars remain on processing work in Ongoing.",
    publishedAt: "2026-11-11T16:30:00.000Z",
  },
  {
    id: "changelog-20261111-workspace-translation-columns",
    title: "See ongoing and recent translations side by side",
    details:
      "The Workspace now places ongoing translations beside the ten most recent translations on wide screens, stacks them on smaller screens, and links directly to full history.",
    publishedAt: "2026-11-11T16:20:00.000Z",
  },
  {
    id: "changelog-20261111-recent-translations-view-all",
    title: "Show ten recent translations with a direct link to history",
    details:
      "The dashboard now shows the ten newest translations and a View all link that opens the History page.",
    publishedAt: "2026-11-11T16:10:00.000Z",
  },
  {
    id: "changelog-20261111-history-navigation",
    title: "Browse translations with pages and clear language badges",
    details:
      "Added numbered pagination to recent translations and translation history, showing five workbooks per page. Language pairs now use readable badges with flag icons.",
    publishedAt: "2026-11-11T16:00:00.000Z",
  },
  {
    id: "changelog-20261111-notification-lazy-loading",
    title: "Load notifications as you scroll",
    details:
      "The Notifications page now shows 10 updates at first and adds 5 more as you scroll through older activity.",
    publishedAt: "2026-11-11T16:00:00.000Z",
  },
  {
    id: "changelog-20261111-changelog-pagination",
    title: "Browse changelog updates in pages",
    details:
      "The Changelog now shows the 10 newest updates first and lets you load older entries in pages, including when using the built-in timeline.",
    publishedAt: "2026-11-11T14:40:00.000Z",
  },
  {
    id: "changelog-20261111-admin-keycloak-settings",
    title: "Administrators can manage Keycloak sign-in",
    details:
      "Added an administrator-only Keycloak settings panel in Profile. Administrators can enable OIDC, set the provider and group requirement, and save changes to PostgreSQL; the API enforces administrator access.",
    publishedAt: "2026-11-11T14:35:00.000Z",
  },
  {
    id: "changelog-20261111-changelog-policy",
    title: "Every project update now gets a changelog entry",
    details:
      "Established a project-wide contribution rule to record each completed update in the Changelog and keep database history and the built-in timeline in sync.",
    publishedAt: "2026-11-11T14:31:00.000Z",
  },
  {
    id: "changelog-20261111-deployment",
    title: "Ready for deployment and workbook review",
    details:
      "Added configurable /excel-convert deployment, persistent production services, focused tests, and an optional checksum-pinned ibisOffice preview integration for translated workbooks.",
    publishedAt: "2026-11-11T12:00:00.000Z",
  },
  {
    id: "changelog-20261111-app-experience",
    title: "A complete workspace experience",
    details:
      "Introduced the Mantine application shell and workspace views for translation, history, vocabulary, notifications, and profile. Added saved English, Japanese, and Chinese preferences, light and dark themes, responsive layouts, and clearer loading and progress feedback.",
    publishedAt: "2026-11-11T09:00:00.000Z",
  },
  {
    id: "changelog-20261110-product-surfaces",
    title: "History, previews, and account tools arrive",
    details:
      "Added translation history with preview, download, and delete actions, along with profile editing, notifications, and the changelog. Application data surfaces support cursor pagination.",
    publishedAt: "2026-11-10T21:00:00.000Z",
  },
  {
    id: "changelog-20261110-workbook-integrity",
    title: "More faithful workbook handling",
    details:
      "Hardened XLSX extraction and patching to preserve formulas, formatting, and shared strings. Added archive safety checks and structural validation before translated workbooks are published.",
    publishedAt: "2026-11-10T18:00:00.000Z",
  },
  {
    id: "changelog-20261110-vocabulary",
    title: "Protect the terms that matter",
    details:
      "Added vocabulary groups and protected translations for supported language pairs. Choose worksheets and compatible vocabulary before starting a translation.",
    publishedAt: "2026-11-10T15:00:00.000Z",
  },
  {
    id: "changelog-20261110-translation-workflow",
    title: "Translation jobs become reliable",
    details:
      "Added persisted workbook settings, worksheet selection, language choices, retry-safe job claiming, lifecycle notifications, and recovery for jobs interrupted by an API restart.",
    publishedAt: "2026-11-10T12:00:00.000Z",
  },
  {
    id: "changelog-20261110-foundation",
    title: "The translator platform takes shape",
    details:
      "Established the persistent platform foundation with PostgreSQL-backed accounts and translation jobs. Added local and OIDC authentication boundaries, secure workbook storage, and a durable job lifecycle.",
    publishedAt: "2026-11-10T09:00:00.000Z",
  },
];

export default function ChangelogPage({ token }: { token: string }) {
  const { t, locale } = useLocale();
  const [entries, setEntries] = useState<ChangelogEntry[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(
    async (next?: string) => {
      setLoading(true);
      setError("");
      try {
        if (next?.startsWith("fallback:")) {
          const offset = Number(next.slice("fallback:".length));
          setEntries((current) => [
            ...current,
            ...initialHistory.slice(offset, offset + 10),
          ]);
          setCursor(
            offset + 10 < initialHistory.length
              ? `fallback:${offset + 10}`
              : null,
          );
          return;
        }
        const page = await ApiService.getChangelog(token, next);
        const useFallback = !next && page.data.length === 0;
        setEntries((current) =>
          next
            ? [...current, ...page.data]
            : useFallback
              ? initialHistory.slice(0, 10)
              : page.data,
        );
        setCursor(
          useFallback
            ? initialHistory.length > 10
              ? "fallback:10"
              : null
            : page.nextCursor,
        );
      } catch (reason) {
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load changelog.",
        );
      } finally {
        setLoading(false);
      }
    },
    [token],
  );
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <Stack gap="lg" className="changelog-page">
      <div className="changelog-heading">
        <Text component="h1" fz="h2" fw={700}>
          {t("Changelog")}
        </Text>
        <Text size="sm" c="dimmed">
          {t("Recent product updates.")}
        </Text>
      </div>
      {error && (
        <Text c="red" role="alert">
          {error}
        </Text>
      )}
      {loading && !entries.length ? (
        <Stack aria-label={t("Loading changelog")} aria-busy="true">
          <Skeleton height={120} />
          <Skeleton height={120} />
        </Stack>
      ) : !entries.length ? (
        <Paper withBorder p="xl">
          <Text c="dimmed">{t("No updates have been published.")}</Text>
        </Paper>
      ) : (
        <Stack gap="md" className="changelog-list">
          {entries.map((entry) => (
            <Paper
              component="article"
              key={entry.id}
              withBorder
              className="changelog-entry"
            >
              <Group gap="xs" className="changelog-meta">
                <Group gap={6} wrap="nowrap">
                  <CalendarDays size={14} />
                  <Text size="xs">
                    {new Date(entry.publishedAt).toLocaleDateString(locale, {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </Text>
                </Group>
                <Badge
                  leftSection={<Tag size={11} />}
                  variant="light"
                  color="blue"
                >
                  {t("Product update")}
                </Badge>
              </Group>
              <Text component="h2" fw={650} className="changelog-title">
                {entry.title}
              </Text>
              <Text size="sm" className="changelog-details">
                {entry.details}
              </Text>
            </Paper>
          ))}
        </Stack>
      )}
      {cursor && (
        <Group justify="center">
          <Button
            variant="default"
            loading={loading}
            onClick={() => void load(cursor)}
          >
            {t("Load older updates")}
          </Button>
        </Group>
      )}
    </Stack>
  );
}
