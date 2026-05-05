# Campus Notification Platform

A full-stack campus notification platform where students receive updates about Placements, Events, and Results. The repository contains design documentation, a shared logging middleware, a Stage 6 priority inbox backend implementation, and a Stage 7 React frontend that runs on `localhost:3000`.

## Repository Structure

```text
repo/
├── logging_middleware/
├── notification_system_design.md
├── notification_app_be/
├── notification_app_fe/
├── .gitignore
└── README.md
```

## Folder Details

### `logging_middleware/`

Contains the shared logging middleware used by the backend and frontend server code.

Files:

```text
logging_middleware/
├── index.js
└── README.md
```

`index.js` exports `LoggingMiddleware`, which records structured events in memory. Application code uses this middleware instead of `console.log`, `console.error`, or framework default request loggers.

### `notification_system_design.md`

Contains the no-code design deliverables.

Covered sections:

```text
Stage 1 - REST API Design
Stage 2 - Database Design
Stage 3 - Query Optimization
Stage 4 - Caching And Performance Strategy
Stage 5 - Bulk Notification Redesign
Stage 6 - Priority Notifications
```

This file includes the REST API contract, database schema, SQL queries, indexing strategy, caching plan, bulk notification redesign, and Stage 6 algorithm explanation.

### `notification_app_be/`

Contains backend code for Stage 6.

Files:

```text
notification_app_be/
├── package.json
├── priorityInbox.js
├── stage6_priority_inbox.js
└── README.md
```

Important files:

- `priorityInbox.js`: reusable priority inbox algorithm.
- `stage6_priority_inbox.js`: runnable script that fetches notifications and prints the top 10.
- `package.json`: contains the `stage6` command.

The priority algorithm ranks notifications using:

```text
Placement = 3
Result = 2
Event = 1
```

If two notifications have the same type, the newer notification has higher priority. A min-heap is used to maintain the top `k` notifications efficiently without sorting the full list every time.

### `notification_app_fe/`

Contains the Stage 7 React frontend and the local Node server.

Files:

```text
notification_app_fe/
├── package.json
├── server.js
├── index.html
├── README.md
└── src/
    ├── App.js
    └── styles.css
```

Important files:

- `server.js`: serves the frontend on `127.0.0.1:3000` and exposes local API routes.
- `src/App.js`: React app with Material UI components.
- `src/styles.css`: small native CSS baseline.
- `index.html`: loads React, ReactDOM, Emotion, and Material UI from CDN.

Frontend pages:

- All Notifications
- Priority Inbox

Supported frontend features:

- Fetch notifications with `limit`, `page`, and `notification_type`.
- Paginated notification display.
- Filter by `All`, `Placement`, `Result`, and `Event`.
- Visually distinguish read and unread notifications.
- Locally persist read/unread state in browser `localStorage`.
- Display top priority notifications.
- Allow user-configurable priority count: `10`, `15`, or `20`.
- Responsive layout for desktop and mobile.
- Robust error handling with fallback demo data.

## External Evaluation API

The project uses this protected endpoint:

```text
GET http://20.207.122.201/evaluation-service/notifications
```

Expected API fields:

```json
{
  "ID": "notification-id",
  "Type": "Placement",
  "Message": "Notification message",
  "Timestamp": "2026-04-22 17:51:18"
}
```

Because the route is protected, an auth token may be required. If no token is available, the frontend server uses fallback campus notification data so the app can still be demonstrated.

## Run Stage 6 Priority Inbox

Open PowerShell:

```powershell
cd F:\test\2310991732\notification_app_be
npm.cmd run stage6
```

With an API token:

```powershell
$env:NOTIFICATION_API_TOKEN="your_token_here"
npm.cmd run stage6
```

Expected behavior:

- Fetch notifications from the protected evaluation API.
- Rank them by type and recency.
- Print the top 10 notifications as JSON.
- If the token is missing or invalid, the protected API may return an authorization error.

## Run Stage 7 Frontend

Open a new PowerShell terminal:

```powershell
cd F:\test\2310991732\notification_app_fe
npm.cmd start
```

Then open:

```text
http://localhost:3000
```

Use `npm.cmd` on Windows PowerShell because `npm.ps1` may be blocked by execution policy.

## Frontend API Routes

The frontend server exposes same-origin API routes.

Fetch notifications:

```text
GET /api/notifications?limit=10&page=1&notification_type=Placement
```

Fetch priority notifications:

```text
GET /api/priority?limit=10&notification_type=All
```

View in browser:

```text
http://localhost:3000/api/notifications?limit=2&page=1
http://localhost:3000/api/priority?limit=3
```

## Browser Token Setup

If the interviewer provides an API token, open browser DevTools and run:

```javascript
localStorage.setItem("notification_api_token", "your_token_here");
```

Then refresh the app.

## Evaluation Checklist

### Stage 1

Check `notification_system_design.md`.

Includes:

- REST API endpoints
- request headers
- request body schemas
- response schemas
- status codes
- real-time SSE mechanism

### Stage 2

Check `notification_system_design.md`.

Includes:

- PostgreSQL database choice
- schema
- constraints
- indexes
- SQL queries for API endpoints
- scaling discussion

### Stage 3

Check `notification_system_design.md`.

Includes:

- slow query analysis
- accuracy discussion
- index strategy
- cost improvement
- why indexing every column is bad
- optimized Placement query for last 7 days

### Stage 4

Check `notification_system_design.md`.

Includes:

- Redis caching
- pagination
- lazy loading
- CDN discussion
- read replicas
- event-driven updates
- recommended combination

### Stage 5

Check `notification_system_design.md`.

Includes:

- shortcomings of sequential bulk notification pseudocode
- failure behavior
- async queue redesign
- retry logic
- batch operations
- revised pseudocode

### Stage 6

Check `notification_app_be/`.

Includes:

- working priority inbox code
- API fetch support
- auth token support
- top 10 ranking
- min-heap for continuous updates
- JSON terminal output

### Stage 7

Check `notification_app_fe/`.

Includes:

- React frontend
- Material UI styling
- localhost:3000 server
- All Notifications page
- Priority Inbox page
- pagination
- type filters
- read/unread UI
- responsive layout
- error handling

## Suggested Interview Demo Flow

1. Open `notification_system_design.md`.
2. Show Stage 1 to Stage 6 headings.
3. Open `logging_middleware/index.js`.
4. Open `notification_app_be/priorityInbox.js`.
5. Run:

```powershell
cd F:\test\2310991732\notification_app_be
npm.cmd run stage6
```

6. Start frontend:

```powershell
cd F:\test\2310991732\notification_app_fe
npm.cmd start
```

7. Open:

```text
http://localhost:3000
```

8. Show All Notifications.
9. Filter by Placement, Result, and Event.
10. Mark a notification read/unread.
11. Open Priority Inbox.
12. Change the top count slider.
13. Open:

```text
http://localhost:3000/api/priority?limit=3
```

## Remaining Manual Submission Items

The code deliverables are present. For final submission, manually add:

- Stage 6 screenshot of terminal output.
- Stage 7 video recording showing desktop view.
- Stage 7 video recording or browser responsive mode showing mobile view.
- GitHub push with all files.

## Notes

- No login or registration screen is included because authentication is pre-assumed.
- The frontend uses fallback data if the protected evaluation API is unavailable.
- The UI loads React and Material UI from CDN, so the browser needs internet access for the page scripts.
- Read/unread state is stored locally because the evaluation API only exposes notification fetching.
