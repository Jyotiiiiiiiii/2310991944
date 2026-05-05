# Campus Notification Frontend

Responsive React application for Stage 7.

## Run

```bash
npm start
```

Open:

```text
http://localhost:3000
```

The app serves only from `127.0.0.1:3000` and exposes same-origin API routes:

- `GET /api/notifications?limit=10&page=1&notification_type=Placement`
- `GET /api/priority?limit=10&notification_type=All`

For the protected evaluation API, set a browser token before loading data:

```javascript
localStorage.setItem("notification_api_token", "<token>");
```

If the upstream API is unavailable or unauthorized, the server uses fallback campus notification data so the UI remains demonstrable.
