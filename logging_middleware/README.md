# Logging Middleware

Shared structured logging middleware for the campus notification platform.

Application code should call:

```javascript
loggingMiddleware.record("event.name", { key: "value" });
```

The middleware stores structured events in memory and can optionally forward each event to a sink function. The app avoids `console.log` and framework request loggers.
