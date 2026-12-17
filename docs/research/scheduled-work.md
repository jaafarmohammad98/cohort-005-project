# How can Cadence run scheduled and delayed work?

Research for [#6](https://github.com/jaafarmohammad98/cohort-005-project/issues/6), part of the notification system spec ([#4](https://github.com/jaafarmohammad98/cohort-005-project/issues/4)).

## The need

The notification system needs three kinds of timed work:

| Work | Shape | Timing tolerance |
| --- | --- | --- |
| **Study Reminders** | Recurring, per Student: chosen days + time of day, in the Student's time zone | Within a minute or so of the chosen time |
| **Daily digest** of low-urgency Activity Notifications | Recurring, once a day per recipient (in their time zone) | Loose |
| **Batch window** for urgent Activity Notifications | One-off delay: "send in N minutes, folding in anything else that arrives meanwhile" | Within a minute or so |

All of it must survive a server restart or deploy, and must not send the same email twice.

## What the app has today

- **One long-running Node server.** `npm start` runs `react-router-serve ./build/server/index.js` (`package.json`), with `ssr: true` (`react-router.config.ts`). There is no serverless target, no `app/entry.server.tsx`, and no app Dockerfile or deploy config. (`.sandcastle/Dockerfile` builds the agent sandbox, not the app.) So nothing ties us to a platform's scheduler, and nothing stops a long-lived process.
- **A single SQLite file.** `app/db/index.ts` opens `data.db` through better-sqlite3, lazily, with `journal_mode = WAL` and `foreign_keys = ON`. The bundled SQLite is 3.53.2 (checked locally with `select sqlite_version()`), so `UPDATE ... RETURNING` is available.
- **No queue, scheduler, Redis or Postgres** in `package.json`. `users` has no time zone column (noted in #4).

## Options

### A. In-memory timers (`setTimeout` / a cron library alone)

- Node's own timers can't hold long delays: "When `delay` is larger than `2147483647` or less than `1` or `NaN`, the `delay` will be set to `1`." That is about 24.8 days, and an oversized delay fires almost immediately. ([Node timers](https://nodejs.org/api/timers.html))
- [Croner](https://github.com/Hexagon/croner) fixes the cron and time zone side. It has zero dependencies, takes a `timezone` option such as `Europe/Stockholm`, defines DST behaviour, and has `protect` to stop runs overlapping. But it "Operates in-memory, with no need for a database or configuration files." Nothing survives a restart.
- **Verdict:** fine for a heartbeat, wrong as the source of truth. A deploy in the middle of a batch window would lose the batch. One timer per Student would also have to be rebuilt from the database at every boot.

### B. Off-the-shelf job queue (BullMQ, pg-boss, Graphile Worker)

- BullMQ "can run on top of Redis™ (or compatible datastores such as Valkey and Dragonfly) as well as on PostgreSQL." ([BullMQ docs](https://docs.bullmq.io/))
- pg-boss is "a job queue built in Node.js on top of PostgreSQL" and requires "PostgreSQL 13 or higher". It does offer "Cron and RRULE scheduling, job deferral." ([pg-boss](https://github.com/timgit/pg-boss))
- **Verdict:** they have the features we want, but each needs a new datastore (Redis or Postgres) next to the SQLite file. That is a big infrastructure jump for three small workloads.

### C. External trigger (host cron or a scheduled CI job calling a protected endpoint)

- This works with any host, but timing then depends on something outside the app. There is no deploy target today to provide host cron. It also still needs a durable table in SQLite to know what is due, so it is option D with a worse clock.

### D. Durable jobs table in SQLite + one polling worker (recommended)

Store scheduled work as rows. A single worker loop wakes every N seconds, claims the rows that are due, runs them, and records the result.

- **Durability.** Rows live in `data.db`, so restarts and deploys lose nothing. The worker picks up overdue rows when it comes back.
- **Claiming safely.** SQLite "supports multiple simultaneous read transactions ... but only one simultaneous write transaction". `BEGIN IMMEDIATE` "causes the database connection to start a new write immediately", and fails with `SQLITE_BUSY` if another writer is active. ([SQLite transactions](https://www.sqlite.org/lang_transaction.html)) better-sqlite3 exposes this as `fn.immediate(...)`, and waits up to `timeout` (default 5000 ms) on a locked database before throwing `SQLITE_BUSY`. ([better-sqlite3 API](https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md)) To claim, run one immediate transaction: `UPDATE jobs SET status='running', locked_until=? WHERE id IN (SELECT id FROM jobs WHERE status='pending' AND run_at <= ? ORDER BY run_at LIMIT ?) RETURNING *`. Even if a second worker or process appears, it cannot claim the same row.
- **Keep transactions synchronous.** better-sqlite3: "Transaction functions do not work with async functions", and keeping a transaction open across event loop ticks is "a very bad idea". (same source) So claim in one transaction, send email outside it, then mark the row done or failed in a second short transaction. A `locked_until` lease lets a crashed run be retried.
- **Time zones.** Store `run_at` as UTC. Work out the next local occurrence with Croner's `timezone` option (`new Cron(pattern, { timezone }).nextRun()`), which documents DST: a doubled time "runs once, at the first occurrence"; a skipped time "runs at the first valid time after the gap, on the same day". Official Node binaries ship `full-icu` ("supports all locales"; [Node Intl](https://nodejs.org/api/intl.html)). Locally, `Intl.DateTimeFormat` with `timeZone: 'Asia/Kolkata'` worked. **`users` needs an IANA time zone column.**
- **How each workload maps:**
  - *Study Reminder:* one pending row per Student schedule, holding the next occurrence. When it runs, it sends and then inserts the following occurrence. Changing the schedule deletes the pending row and inserts a new one.
  - *Batch window:* when the first urgent event for a recipient arrives and no batch is open, insert a `flush_batch` row with `run_at = now + window`. Later events only add Notifications. The flush sends everything unsent. A unique key `(kind, recipient, open)` stops duplicate batches.
  - *Daily digest:* one row per recipient per local day (or one sweep job each hour that picks up recipients whose local digest hour has arrived).
- **Where the worker runs.** There is no `entry.server.tsx`, and dev-server HMR can re-run module code, which risks duplicate loops. Prefer a separate process, `npm run worker` → `tsx scripts/worker.ts`, that imports the same `app/db` module. The `BEGIN IMMEDIATE` claim keeps it correct even if a second copy starts. Running it inside the web process is possible later, behind a guard.
- **Cost:** about 150-250 lines of our own code (table, claim/complete/retry, a few handlers). No new infrastructure. Croner is the only new dependency, and it has none of its own.
- **Limits:** one SQLite writer means one host. That is already true of Cadence as a whole. Delivery is at-least-once, so handlers must be idempotent (for example, mark Notifications as emailed in the same transaction that completes the job). Latency equals the poll interval (15-30 s is fine here).

## Recommendation

Use **option D**: a `scheduled_jobs` table in the existing SQLite database, polled by a single worker process. Claim rows with an immediate transaction and `UPDATE ... RETURNING`, and use leases and retries. Use **Croner** only to compute the next occurrence in a time zone. Add an IANA `timeZone` column to `users`. Move to pg-boss or BullMQ only if Cadence moves off SQLite to Postgres or Redis, or needs more than one host.

## Open questions for the spec

- Default time zone for existing users (browser-detected at first visit vs. asked in Settings).
- Poll interval and batch window length (proposed: poll 15 s, window 5 min).
- Retry policy for email failures. This overlaps the delivery-pipeline ticket and the email-provider research.
