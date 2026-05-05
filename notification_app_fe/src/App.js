(function initializeCampusNotificationPlatform() {
  const { useEffect, useMemo, useState } = React;
  const {
    Alert,
    AppBar,
    Badge,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Container,
    CssBaseline,
    Divider,
    FormControl,
    Grid,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Slider,
    Stack,
    Tab,
    Tabs,
    ThemeProvider,
    Toolbar,
    Typography,
    createTheme
  } = MaterialUI;

  const PAGE_SIZE = 10;
  const TYPES = ["All", "Placement", "Result", "Event"];
  const TYPE_COLORS = {
    Placement: "primary",
    Result: "success",
    Event: "warning"
  };

  class LoggingMiddleware {
    constructor() {
      this.events = [];
    }

    record(eventName, details) {
      this.events.push({
        eventName,
        details: details || {},
        timestamp: new Date().toISOString()
      });
    }
  }

  const loggingMiddleware = new LoggingMiddleware();

  const theme = createTheme({
    palette: {
      primary: { main: "#185abc" },
      background: { default: "#f4f7fb", paper: "#ffffff" }
    },
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: "Inter, Roboto, Arial, sans-serif",
      h1: { fontSize: "2.25rem", fontWeight: 800, letterSpacing: 0 },
      h2: { fontSize: "1.25rem", fontWeight: 800, letterSpacing: 0 }
    }
  });

  function authHeaders() {
    const headers = { Accept: "application/json" };
    const token = window.localStorage.getItem("notification_api_token");
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  async function requestJson(url) {
    const response = await fetch(url, { headers: authHeaders() });
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    return response.json();
  }

  function normalizeNotification(notification) {
    return {
      id: String(notification.ID || notification.id),
      type: notification.Type || notification.notification_type || "Event",
      message: notification.Message || notification.message || notification.body || "Notification details are available.",
      timestamp: notification.Timestamp || notification.created_at || new Date().toISOString()
    };
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(value));
  }

  function DataSourceChip({ source }) {
    return React.createElement(Chip, {
      size: "small",
      color: source === "fallback" ? "warning" : "success",
      label: source === "fallback" ? "Demo data" : "Live data"
    });
  }

  function TypeFilter({ value, onChange, label }) {
    return React.createElement(
      FormControl,
      { size: "small", sx: { minWidth: 180 } },
      React.createElement(InputLabel, { id: `${label}-label` }, "Type"),
      React.createElement(
        Select,
        {
          labelId: `${label}-label`,
          value,
          label: "Type",
          onChange: (event) => onChange(event.target.value)
        },
        TYPES.map((type) => React.createElement(MenuItem, { value: type, key: type }, type))
      )
    );
  }

  function NotificationCard({ notification, isRead, onToggleRead, rank }) {
    return React.createElement(
      Card,
      {
        variant: "outlined",
        sx: {
          borderLeft: isRead ? "1px solid #d7deea" : "5px solid #185abc",
          opacity: isRead ? 0.68 : 1
        }
      },
      React.createElement(
        CardContent,
        null,
        React.createElement(
          Stack,
          { direction: { xs: "column", sm: "row" }, spacing: 1.5, justifyContent: "space-between" },
          React.createElement(
            Box,
            { sx: { minWidth: 0 } },
            React.createElement(
              Stack,
              { direction: "row", spacing: 1, alignItems: "center", flexWrap: "wrap", useFlexGap: true },
              rank ? React.createElement(Chip, { size: "small", label: `#${rank}` }) : null,
              React.createElement(Chip, {
                size: "small",
                color: TYPE_COLORS[notification.type] || "default",
                label: notification.type
              }),
              React.createElement(Chip, {
                size: "small",
                variant: isRead ? "outlined" : "filled",
                color: isRead ? "default" : "error",
                label: isRead ? "Read" : "Unread"
              }),
              React.createElement(Typography, { variant: "caption", color: "text.secondary" }, formatDate(notification.timestamp))
            ),
            React.createElement(Typography, { component: "h3", variant: "h6", sx: { mt: 1, fontWeight: 800 } }, notification.message),
            React.createElement(Typography, { variant: "body2", color: "text.secondary", sx: { mt: 0.5 } }, `ID ${notification.id.slice(0, 8)}`)
          ),
          onToggleRead
            ? React.createElement(
                Button,
                {
                  variant: isRead ? "outlined" : "contained",
                  onClick: () => onToggleRead(notification.id),
                  sx: { alignSelf: { xs: "stretch", sm: "flex-start" } }
                },
                isRead ? "Mark unread" : "Mark read"
              )
            : null
        )
      )
    );
  }

  function AllNotificationsPage() {
    const [notifications, setNotifications] = useState([]);
    const [page, setPage] = useState(1);
    const [filter, setFilter] = useState("All");
    const [totalPages, setTotalPages] = useState(1);
    const [source, setSource] = useState("upstream");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [readIds, setReadIds] = useState(() => {
      try {
        return new Set(JSON.parse(window.localStorage.getItem("read_notification_ids") || "[]"));
      } catch (error) {
        loggingMiddleware.record("read_state.restore.failed", { message: error.message });
        return new Set();
      }
    });

    useEffect(() => {
      let isCurrent = true;
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (filter !== "All") params.set("notification_type", filter);

      setIsLoading(true);
      setError("");
      loggingMiddleware.record("all_notifications.fetch.started", { page, filter });

      requestJson(`/api/notifications?${params.toString()}`)
        .then((payload) => {
          if (!isCurrent) return;
          setNotifications((payload.notifications || []).map(normalizeNotification));
          setTotalPages(payload.pagination ? payload.pagination.total_pages : 1);
          setSource(payload.source || "upstream");
          loggingMiddleware.record("all_notifications.fetch.completed", {
            count: (payload.notifications || []).length
          });
        })
        .catch((fetchError) => {
          if (!isCurrent) return;
          setError("Notifications could not be loaded. Please try again.");
          loggingMiddleware.record("all_notifications.fetch.failed", { message: fetchError.message });
        })
        .finally(() => {
          if (isCurrent) setIsLoading(false);
        });

      return () => {
        isCurrent = false;
      };
    }, [page, filter]);

    function handleTypeChange(nextType) {
      setFilter(nextType);
      setPage(1);
    }

    function handleToggleRead(id) {
      const nextReadIds = new Set(readIds);
      if (nextReadIds.has(id)) {
        nextReadIds.delete(id);
      } else {
        nextReadIds.add(id);
      }
      setReadIds(nextReadIds);
      window.localStorage.setItem("read_notification_ids", JSON.stringify([...nextReadIds]));
      loggingMiddleware.record("notification.read_state.toggled", { id });
    }

    const unreadCount = notifications.filter((notification) => !readIds.has(notification.id)).length;

    return React.createElement(
      Stack,
      { spacing: 2.5 },
      React.createElement(
        Paper,
        { variant: "outlined", sx: { p: 2 } },
        React.createElement(
          Stack,
          { direction: { xs: "column", sm: "row" }, spacing: 2, justifyContent: "space-between", alignItems: { xs: "stretch", sm: "center" } },
          React.createElement(
            Box,
            null,
            React.createElement(Typography, { variant: "h2" }, "All Notifications"),
            React.createElement(Typography, { color: "text.secondary" }, `${unreadCount} unread on this page`)
          ),
          React.createElement(
            Stack,
            { direction: "row", spacing: 1, alignItems: "center", flexWrap: "wrap", useFlexGap: true },
            React.createElement(DataSourceChip, { source }),
            React.createElement(TypeFilter, { value: filter, onChange: handleTypeChange, label: "all-type" })
          )
        )
      ),
      error ? React.createElement(Alert, { severity: "error" }, error) : null,
      isLoading
        ? React.createElement(Box, { sx: { display: "grid", placeItems: "center", py: 8 } }, React.createElement(CircularProgress))
        : React.createElement(
            Stack,
            { spacing: 1.5 },
            notifications.map((notification) =>
              React.createElement(NotificationCard, {
                key: notification.id,
                notification,
                isRead: readIds.has(notification.id),
                onToggleRead: handleToggleRead
              })
            )
          ),
      React.createElement(
        Stack,
        { direction: "row", spacing: 1.5, justifyContent: "flex-end", alignItems: "center" },
        React.createElement(Button, { disabled: page <= 1 || isLoading, onClick: () => setPage((value) => Math.max(1, value - 1)) }, "Previous"),
        React.createElement(Typography, { fontWeight: 800 }, `${page} / ${totalPages}`),
        React.createElement(Button, { disabled: page >= totalPages || isLoading, onClick: () => setPage((value) => value + 1) }, "Next")
      )
    );
  }

  function PriorityInboxPage() {
    const [notifications, setNotifications] = useState([]);
    const [limit, setLimit] = useState(10);
    const [filter, setFilter] = useState("All");
    const [source, setSource] = useState("upstream");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
      let isCurrent = true;
      const params = new URLSearchParams({ limit: String(limit) });
      if (filter !== "All") params.set("notification_type", filter);

      setIsLoading(true);
      setError("");
      loggingMiddleware.record("priority.fetch.started", { limit, filter });

      requestJson(`/api/priority?${params.toString()}`)
        .then((payload) => {
          if (!isCurrent) return;
          setNotifications((payload.notifications || []).map(normalizeNotification));
          setSource(payload.source || "upstream");
          loggingMiddleware.record("priority.fetch.completed", {
            count: (payload.notifications || []).length
          });
        })
        .catch((fetchError) => {
          if (!isCurrent) return;
          setError("Priority inbox could not be loaded. Please try again.");
          loggingMiddleware.record("priority.fetch.failed", { message: fetchError.message });
        })
        .finally(() => {
          if (isCurrent) setIsLoading(false);
        });

      return () => {
        isCurrent = false;
      };
    }, [limit, filter]);

    return React.createElement(
      Stack,
      { spacing: 2.5 },
      React.createElement(
        Paper,
        { variant: "outlined", sx: { p: 2 } },
        React.createElement(
          Grid,
          { container: true, spacing: 2, alignItems: "center" },
          React.createElement(
            Grid,
            { item: true, xs: 12, md: 5 },
            React.createElement(Typography, { variant: "h2" }, "Priority Inbox"),
            React.createElement(Typography, { color: "text.secondary" }, "Placement first, then Result, then Event. Newer items win ties.")
          ),
          React.createElement(
            Grid,
            { item: true, xs: 12, md: 3 },
            React.createElement(TypeFilter, { value: filter, onChange: setFilter, label: "priority-type" })
          ),
          React.createElement(
            Grid,
            { item: true, xs: 12, md: 3 },
            React.createElement(Typography, { gutterBottom: true, fontWeight: 700 }, `Top ${limit}`),
            React.createElement(Slider, {
              value: limit,
              min: 10,
              max: 20,
              step: 5,
              marks: true,
              valueLabelDisplay: "auto",
              onChange: (event, value) => setLimit(value)
            })
          ),
          React.createElement(Grid, { item: true, xs: 12, md: 1 }, React.createElement(DataSourceChip, { source }))
        )
      ),
      error ? React.createElement(Alert, { severity: "error" }, error) : null,
      isLoading
        ? React.createElement(Box, { sx: { display: "grid", placeItems: "center", py: 8 } }, React.createElement(CircularProgress))
        : React.createElement(
            Stack,
            { spacing: 1.5 },
            notifications.map((notification, index) =>
              React.createElement(NotificationCard, {
                key: notification.id,
                notification,
                isRead: false,
                rank: index + 1
              })
            )
          )
    );
  }

  function App() {
    const [page, setPage] = useState(0);
    const title = useMemo(() => (page === 0 ? "Campus Notifications" : "Priority Inbox"), [page]);

    return React.createElement(
      ThemeProvider,
      { theme },
      React.createElement(CssBaseline),
      React.createElement(
        AppBar,
        { position: "sticky", color: "inherit", elevation: 0, sx: { borderBottom: "1px solid #dbe3ef" } },
        React.createElement(
          Toolbar,
          { sx: { gap: 2, justifyContent: "space-between" } },
          React.createElement(
            Stack,
            { direction: "row", spacing: 1.5, alignItems: "center" },
            React.createElement(Badge, { color: "primary", variant: "dot" }, React.createElement(Chip, { label: "CN", color: "primary" })),
            React.createElement(Box, null, React.createElement(Typography, { fontWeight: 900 }, "CampusNotify"), React.createElement(Typography, { variant: "caption", color: "text.secondary" }, "localhost:3000"))
          ),
          React.createElement(Typography, { sx: { display: { xs: "none", sm: "block" }, fontWeight: 800 } }, title)
        )
      ),
      React.createElement(
        Container,
        { maxWidth: "lg", sx: { py: { xs: 2, md: 4 } } },
        React.createElement(
          Stack,
          { spacing: 3 },
          React.createElement(
            Box,
            null,
            React.createElement(Typography, { component: "h1", variant: "h1" }, "Campus Notification Platform"),
            React.createElement(Typography, { color: "text.secondary", sx: { mt: 1 } }, "Real-time updates for placements, events, and results.")
          ),
          React.createElement(
            Paper,
            { variant: "outlined" },
            React.createElement(
              Tabs,
              {
                value: page,
                onChange: (event, value) => setPage(value),
                variant: "fullWidth",
                textColor: "primary",
                indicatorColor: "primary"
              },
              React.createElement(Tab, { label: "All Notifications" }),
              React.createElement(Tab, { label: "Priority Inbox" })
            )
          ),
          React.createElement(Divider),
          page === 0 ? React.createElement(AllNotificationsPage) : React.createElement(PriorityInboxPage)
        )
      )
    );
  }

  ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(App));
})();
