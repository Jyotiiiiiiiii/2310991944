# Stage 1 - REST API Design

## Assumptions

- Students, admins, and system workers are pre-authorized by the campus identity layer.
- APIs receive trusted identity through headers. No login or registration API is required.
- Notification types are `Event`, `Result`, and `Placement`.
- All application logging goes through the shared `LoggingMiddleware`; application code does not use `console.log`.
- JSON uses camelCase consistently in API contracts.

## Common Headers

| Header | Required | Used By | Description |
| --- | --- | --- | --- |
| `Authorization: Bearer <token>` | yes | all endpoints | Pre-authorized access token or gateway-provided token. |
| `Accept: application/json` | yes | all endpoints | Client expects JSON. |
| `Content-Type: application/json` | yes for bodies | write endpoints | Request body format. |
| `X-Request-Id` | yes | all endpoints | Trace and idempotency correlation id. |
| `X-User-Id` | yes | student endpoints | Authenticated student id. |
| `X-User-Role` | yes | all endpoints | `student`, `admin`, or `system`. |
| `Idempotency-Key` | yes for creates/bulk | write endpoints | Prevents duplicate notification creation. |

## Error Response

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "notificationType must be Event, Result, or Placement",
    "requestId": "req_01J..."
  }
}
```

Common error status codes: `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `503`.

## Notification Object

```json
{
  "id": "ntf_01J...",
  "studentId": 1042,
  "notificationType": "Placement",
  "title": "Campus Drive: Orion Labs",
  "message": "Eligibility list has been published.",
  "isRead": false,
  "createdAt": "2026-05-05T07:15:30.000Z",
  "readAt": null,
  "metadata": {
    "department": "CSE",
    "batchYear": 2026
  }
}
```

## Fetch All Notifications

`GET /notifications?limit=20&page=1&notificationType=Placement&isRead=false&sort=createdAtDesc`

Response `200`:

```json
{
  "data": [
    {
      "id": "ntf_01J...",
      "studentId": 1042,
      "notificationType": "Placement",
      "title": "Campus Drive",
      "message": "Interview slots are open.",
      "isRead": false,
      "createdAt": "2026-05-05T07:15:30.000Z",
      "readAt": null,
      "metadata": {}
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 164,
    "totalPages": 9
  }
}
```

Status codes: `200`, `400`, `401`, `403`, `429`, `500`.

## Fetch Unread Notifications

`GET /notifications/unread?limit=20&page=1`

Equivalent to `GET /notifications?isRead=false`.

Status codes: `200`, `400`, `401`, `403`, `429`, `500`.

## Fetch Notifications By Type

`GET /notifications/type/{notificationType}?limit=20&page=1`

Path values: `Event`, `Result`, `Placement`.

Status codes: `200`, `400`, `401`, `403`, `429`, `500`.

## Fetch One Notification

`GET /notifications/{notificationId}`

Response `200`:

```json
{
  "data": {
    "id": "ntf_01J...",
    "studentId": 1042,
    "notificationType": "Result",
    "title": "Mid-sem result",
    "message": "Marks are available.",
    "isRead": false,
    "createdAt": "2026-05-05T07:15:30.000Z",
    "readAt": null,
    "metadata": {}
  }
}
```

Status codes: `200`, `401`, `403`, `404`, `429`, `500`.

## Mark One Notification As Read Or Unread

`PATCH /notifications/{notificationId}/read-state`

Request:

```json
{
  "isRead": true
}
```

Response `200`:

```json
{
  "data": {
    "id": "ntf_01J...",
    "isRead": true,
    "readAt": "2026-05-05T08:00:00.000Z",
    "updatedAt": "2026-05-05T08:00:00.000Z"
  }
}
```

Status codes: `200`, `400`, `401`, `403`, `404`, `409`, `429`, `500`.

## Mark All Notifications As Read

`PATCH /notifications/read-state`

Request:

```json
{
  "isRead": true,
  "notificationType": "Placement"
}
```

`notificationType` is optional. If omitted, all current student's notifications are updated.

Response `200`:

```json
{
  "data": {
    "updatedCount": 31,
    "isRead": true,
    "updatedAt": "2026-05-05T08:00:00.000Z"
  }
}
```

Status codes: `200`, `400`, `401`, `403`, `429`, `500`.

## Delete Notification

`DELETE /notifications/{notificationId}`

This performs a soft delete for the current student.

Response `204`: empty body.

Status codes: `204`, `401`, `403`, `404`, `409`, `429`, `500`.

## Create Notification

`POST /notifications`

Admin/system endpoint.

Request:

```json
{
  "notificationType": "Event",
  "title": "Tech Fest",
  "message": "Registrations are open.",
  "target": {
    "studentIds": [1042, 1043],
    "departmentIds": ["CSE"],
    "batchYears": [2026]
  },
  "channels": ["inApp", "email"],
  "scheduledAt": null,
  "metadata": {
    "venue": "Auditorium"
  }
}
```

Response `201`:

```json
{
  "data": {
    "templateId": "tpl_01J...",
    "deliveryJobId": "job_01J...",
    "targetCount": 850,
    "status": "queued"
  }
}
```

Status codes: `201`, `400`, `401`, `403`, `409`, `422`, `429`, `500`.

## Bulk Notify

`POST /notifications/bulk`

Request:

```json
{
  "notificationType": "Placement",
  "title": "Hiring Drive",
  "message": "Eligible students should upload resumes.",
  "studentIds": [1042, 1043, 1044],
  "channels": ["inApp", "email"]
}
```

Response `202`:

```json
{
  "data": {
    "deliveryJobId": "job_01J...",
    "acceptedCount": 3,
    "status": "queued"
  }
}
```

Status codes: `202`, `400`, `401`, `403`, `409`, `422`, `429`, `500`, `503`.

## Real-Time Notification Mechanism

Use Server-Sent Events because campus notifications are primarily server-to-client updates and SSE reconnects naturally in browsers.

Connection endpoint:

`GET /notifications/stream`

Headers:

```text
Authorization: Bearer <token>
Accept: text/event-stream
X-User-Id: 1042
X-Request-Id: req_01J...
```

Event format:

```text
event: notification.created
id: ntf_01J...
data: {"id":"ntf_01J...","studentId":1042,"notificationType":"Placement","title":"Campus Drive","message":"Slots are open","isRead":false,"createdAt":"2026-05-05T07:15:30.000Z","metadata":{}}
```

Supported events:

- `notification.created`
- `notification.readStateChanged`
- `notification.deleted`
- `notification.bulkJobCompleted`
- `heartbeat`

Clients reconnect with `Last-Event-Id` so the server can replay missed events from an event log.

# Stage 2 - Database Design

## Database Choice

Use PostgreSQL. The platform needs strong consistency for read-state changes, clear relationships between students, notification templates, and deliveries, and efficient indexed queries by student, type, read-state, and time. PostgreSQL also supports partitioning, JSONB metadata, transactional updates, and read replicas.

## Schema

```sql
CREATE TYPE notification_type AS ENUM ('Event', 'Result', 'Placement');
CREATE TYPE notification_channel AS ENUM ('inApp', 'email', 'push');
CREATE TYPE delivery_status AS ENUM ('queued', 'sent', 'failed', 'deleted');

CREATE TABLE students (
  id BIGINT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  department_id VARCHAR(32) NOT NULL,
  batch_year INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_type notification_type NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_by BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notification_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES notification_templates(id),
  student_id BIGINT NOT NULL REFERENCES students(id),
  notification_type notification_type NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  status delivery_status NOT NULL DEFAULT 'queued',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (template_id, student_id)
);

CREATE TABLE notification_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES notification_templates(id),
  requested_count INTEGER NOT NULL,
  success_count INTEGER NOT NULL DEFAULT 0,
  failure_count INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'queued',
  idempotency_key VARCHAR(120) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);
```

## Indexes

```sql
CREATE INDEX idx_deliveries_student_created
  ON notification_deliveries (student_id, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_deliveries_student_unread_created
  ON notification_deliveries (student_id, is_read, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_deliveries_student_type_created
  ON notification_deliveries (student_id, notification_type, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_deliveries_type_created_student
  ON notification_deliveries (notification_type, created_at DESC, student_id)
  WHERE deleted_at IS NULL;

CREATE INDEX idx_students_department_batch
  ON students (department_id, batch_year);
```

## API Queries

Fetch paginated notifications:

```sql
SELECT d.id, d.student_id, d.notification_type, t.title, t.message,
       d.is_read, d.created_at, d.read_at, t.metadata
FROM notification_deliveries d
JOIN notification_templates t ON t.id = d.template_id
WHERE d.student_id = $1
  AND d.deleted_at IS NULL
ORDER BY d.created_at DESC
LIMIT $2 OFFSET $3;
```

Fetch unread:

```sql
SELECT d.id, d.student_id, d.notification_type, t.title, t.message,
       d.is_read, d.created_at, d.read_at, t.metadata
FROM notification_deliveries d
JOIN notification_templates t ON t.id = d.template_id
WHERE d.student_id = $1
  AND d.is_read = false
  AND d.deleted_at IS NULL
ORDER BY d.created_at DESC
LIMIT $2 OFFSET $3;
```

Fetch by type:

```sql
SELECT d.id, d.student_id, d.notification_type, t.title, t.message,
       d.is_read, d.created_at, d.read_at, t.metadata
FROM notification_deliveries d
JOIN notification_templates t ON t.id = d.template_id
WHERE d.student_id = $1
  AND d.notification_type = $2
  AND d.deleted_at IS NULL
ORDER BY d.created_at DESC
LIMIT $3 OFFSET $4;
```

Mark one as read:

```sql
UPDATE notification_deliveries
SET is_read = $3,
    read_at = CASE WHEN $3 = true THEN now() ELSE NULL END,
    updated_at = now()
WHERE id = $1
  AND student_id = $2
  AND deleted_at IS NULL
RETURNING id, is_read, read_at, updated_at;
```

Mark all as read:

```sql
UPDATE notification_deliveries
SET is_read = true,
    read_at = now(),
    updated_at = now()
WHERE student_id = $1
  AND is_read = false
  AND deleted_at IS NULL
  AND ($2::notification_type IS NULL OR notification_type = $2)
RETURNING id;
```

Soft delete:

```sql
UPDATE notification_deliveries
SET deleted_at = now(),
    updated_at = now()
WHERE id = $1
  AND student_id = $2
  AND deleted_at IS NULL;
```

Bulk insert deliveries:

```sql
INSERT INTO notification_deliveries (template_id, student_id, notification_type, status)
SELECT $1, s.id, $2, 'queued'
FROM students s
WHERE s.id = ANY($3::BIGINT[])
ON CONFLICT (template_id, student_id) DO NOTHING;
```

## Growth Problems

At millions of rows, full scans become expensive, large offsets become slow, hot students may create skew, and write bursts during bulk notification jobs can lock indexes and saturate I/O. At thousands of students, fan-out writes for every notification can create spikes. Solutions include composite indexes, keyset pagination, partitioning by `created_at`, batching bulk inserts, queue-based delivery, caching unread counts, and read replicas for dashboard traffic.

# Stage 3 - Query Optimization

## Given Query

```sql
SELECT *
FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt ASC;
```

## Accuracy

The query is mostly accurate if the use case is "show all unread notifications for student 1042, oldest first." It is incomplete for a production API because it has no `LIMIT`, no pagination, no soft-delete filter, inconsistent naming, and `SELECT *` returns unnecessary columns. Most inboxes should show newer unread notifications first, so `ORDER BY createdAt DESC` is usually better.

## Why It Is Slow

With 5,000,000 notifications, the database may scan many rows to find `studentID = 1042` and `isRead = false`, then sort the result by `createdAt`. Without a matching composite index, the filter and order are not satisfied together.

## Index And Cost Improvement

```sql
CREATE INDEX idx_notifications_student_unread_created
ON notifications (studentID, isRead, createdAt DESC);
```

Optimized query:

```sql
SELECT id, studentID, notificationType, message, isRead, createdAt
FROM notifications
WHERE studentID = 1042
  AND isRead = false
ORDER BY createdAt DESC
LIMIT 20;
```

Without the index, cost is approximately `O(n)` scan plus `O(m log m)` sort, where `n = 5,000,000` and `m` is matched rows. With the composite index, lookup is approximately `O(log n + k)` for the first page, where `k = 20`.

## Should Every Column Be Indexed?

Indexing every column is bad advice. Indexes consume disk, slow inserts and updates, increase write amplification, and can confuse query planning. Index columns that match real access patterns: filters, joins, ordering, and uniqueness constraints.

## Students Who Received Placement Notifications In The Last 7 Days

```sql
SELECT DISTINCT studentID
FROM notifications
WHERE notificationType = 'Placement'
  AND createdAt >= now() - INTERVAL '7 days';
```

Supporting index:

```sql
CREATE INDEX idx_notifications_type_created_student
ON notifications (notificationType, createdAt DESC, studentID);
```

# Stage 4 - Caching And Performance Strategy

## Redis Caching

Cache each student's first inbox page and unread count:

```text
student:1042:notifications:page:1:type:All
student:1042:unread_count
```

It reduces database reads on page load. Tradeoff: cached data can be stale for a short time. Invalidate or update cache when new notifications arrive or read-state changes.

## Pagination

Return small pages using `limit` and `page`, or preferably keyset cursors for large datasets. This avoids loading thousands of notifications into memory. Tradeoff: pagination adds API complexity and cursor handling.

## Lazy Loading

Load the first page immediately and fetch older pages only when the user navigates or scrolls. This improves perceived speed and lowers initial DB/API load. Tradeoff: clients need loading states and retry behavior.

## CDN

A CDN helps static frontend assets, icons, and JS/CSS bundles. It does not directly cache personalized notifications unless edge caching is carefully scoped per user, which is risky for confidential data.

## Read Replicas

Send notification reads to read replicas while writes go to the primary database. This improves read capacity. Tradeoff: replicas can lag behind primary, so a just-created or just-read notification may appear stale briefly.

## Event-Driven Updates

Use SSE/WebSockets to push new notifications and read-state changes instead of refetching everything on every page load. Tradeoff: persistent connections require connection management and replay support.

## Recommendation

Use pagination plus Redis for first-page inbox cache and unread counts, invalidate cache on writes, push new notifications through SSE, and add read replicas once traffic grows. This gives the best balance of speed, consistency, and implementation complexity.

# Stage 5 - Bulk Notification Redesign

## Problems In The Original Pseudocode

```text
function notify_all(student_ids: array, message: string):
  for student_id in student_ids:
    send_email(student_id, message)
    save_to_db(student_id, message)
    push_to_app(student_id, message)
```

Shortcomings:

- Sequential processing makes 50,000 students slow.
- Email, DB, and push calls block each other.
- A failure midway leaves later students unprocessed.
- There is no retry, dead-letter queue, idempotency, batching, rate limiting, or progress tracking.
- Saving to DB after email can send an email without an in-app record if the DB write fails.
- One slow external provider can stall the whole job.

If `send_email` fails for 200 students midway, those students may have no email. Depending on where failure happens, they may also have no DB record or push notification. The function has no durable job state, so recovery requires manual investigation.

## Redesign

DB persistence and external delivery should be separated. First create durable notification records in the database, then enqueue channel delivery jobs. The database is the source of truth; email/push are side effects that can retry independently.

Revised pseudocode:

```text
function create_bulk_notification(admin_id, student_ids, payload, idempotency_key):
  if job_exists(idempotency_key):
    return existing_job

  begin transaction
    template_id = insert notification_template(payload, admin_id)
    job_id = insert notification_job(template_id, len(student_ids), idempotency_key)

    for batch in chunks(student_ids, 1000):
      bulk_insert notification_deliveries(template_id, batch, payload.notification_type)
      enqueue("delivery-batch", { job_id, template_id, student_ids: batch })
  commit

  return { job_id, status: "queued" }

worker delivery_batch_worker(message):
  for student_id in message.student_ids:
    enqueue("email-delivery", { job_id, template_id, student_id }, retries=5)
    enqueue("push-delivery", { job_id, template_id, student_id }, retries=5)
    publish_sse_if_connected(student_id, template_id)

worker email_delivery_worker(message):
  try:
    send_email(message.student_id, message.template_id)
    mark_channel_sent(message.student_id, message.template_id, "email")
  catch transient_error:
    retry_with_exponential_backoff(message)
  catch permanent_error:
    move_to_dead_letter_queue(message)
    mark_channel_failed(message.student_id, message.template_id, "email")

worker job_progress_worker(job_id):
  update success_count and failure_count from delivery status rows
  mark job completed when all channel tasks are terminal
```

This design supports retries, partial failure visibility, idempotent job creation, and fast API response with `202 Accepted`.

# Stage 6 - Priority Notifications

## Requirement

Fetch notifications from:

```text
GET http://20.207.122.201/evaluation-service/notifications
```

The protected API requires:

```text
Authorization: Bearer <token>
Accept: application/json
```

The response contains notifications with:

```json
{
  "ID": "b283218f-ea5a-4b7c-93a9-1f2f240d64b0",
  "Type": "Placement",
  "Message": "CSX Corporation hiring",
  "Timestamp": "2026-04-22 17:51:18"
}
```

## Approach

The implementation is in:

```text
notification_app_be/priorityInbox.js
notification_app_be/stage6_priority_inbox.js
stage6_priority_notifications.js
```

Priority order:

```text
Placement = 3
Result = 2
Event = 1
```

For equal type priority, newer `Timestamp` wins.

The code maintains a min-heap of size `k`, where `k = 10` by default. For each new notification:

1. Normalize the API fields.
2. If the heap has fewer than `k` items, insert it.
3. Otherwise compare it with the weakest item.
4. Replace the weakest item only if the new item has higher priority.

This handles continuous arrivals efficiently because each new notification costs only `O(log k)` instead of re-sorting all notifications.

## Complexity

For `n` notifications and top `k`:

```text
Initial build: O(n log k)
New notification: O(log k)
Memory: O(k)
```

With `k = 10`, heap operations are effectively constant time for normal usage.

## Run

```bash
cd notification_app_be
npm run stage6
```

With token:

```bash
set NOTIFICATION_API_TOKEN=<token>
npm run stage6
```

or:

```bash
node stage6_priority_inbox.js <token>
```

The script writes the top 10 priority notifications to stdout as JSON and writes errors to stderr. Logging uses `logging_middleware/`.
