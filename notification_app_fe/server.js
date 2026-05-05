const http = require("http");
const fs = require("fs");
const path = require("path");
const { LoggingMiddleware } = require("../logging_middleware");
const { fetchNotifications, topNotifications } = require("../notification_app_be/priorityInbox");

const PORT = 3000;
const HOST = "127.0.0.1";
const PUBLIC_DIR = __dirname;
const loggingMiddleware = new LoggingMiddleware();

const fallbackNotifications = [
  { ID: "d146095a-0d86-4a34-9e69-3900a14576bc", Type: "Result", Message: "mid-sem marks published", Timestamp: "2026-04-22 17:51:30" },
  { ID: "b283218f-ea5a-4b7c-93a9-1f2f240d64b0", Type: "Placement", Message: "CSX Corporation hiring drive", Timestamp: "2026-04-22 17:51:18" },
  { ID: "81589ada-0ad3-4f77-9554-f52fb558e004", Type: "Event", Message: "farewell ceremony reminder", Timestamp: "2026-04-22 17:51:06" },
  { ID: "0005513a-142b-4bbc-8678-eefcc65e1ede", Type: "Result", Message: "project review scores released", Timestamp: "2026-04-22 17:50:54" },
  { ID: "ea836726-c25e-4f21-a72f-544a6af8a37f", Type: "Result", Message: "external exam timetable result", Timestamp: "2026-04-22 17:50:42" },
  { ID: "003cb427-8fc6-47f7-bb00-be228f6b0d2c", Type: "Result", Message: "internal assessment marks updated", Timestamp: "2026-04-22 17:50:30" },
  { ID: "e5c4ff20-31bf-4d40-8f02-72fda59e8918", Type: "Result", Message: "lab evaluation result available", Timestamp: "2026-04-22 17:50:18" },
  { ID: "1cfcfe5e-ad37-4894-8946-d707627176a5", Type: "Event", Message: "tech-fest registrations open", Timestamp: "2026-04-22 17:50:06" },
  { ID: "cf2885a6-45ac-4ba0-b548-6e9e9d4c52c8", Type: "Result", Message: "semester revaluation update", Timestamp: "2026-04-22 17:49:54" },
  { ID: "8a7412bd-6065-4d09-8501-a37f11cc848b", Type: "Placement", Message: "Advanced Micro Devices Inc. hiring", Timestamp: "2026-04-22 17:49:42" },
  { ID: "7f10990e-ec41-49df-a037-5c4f33bb418d", Type: "Placement", Message: "Infosys eligibility list published", Timestamp: "2026-04-22 17:49:30" },
  { ID: "c8381f07-7c5a-4916-8fa6-2fcf455e2d25", Type: "Event", Message: "coding contest registrations open", Timestamp: "2026-04-22 17:49:18" },
  { ID: "3ab292d8-62b0-4272-a8d0-93a477bd02fb", Type: "Result", Message: "internal marks correction window", Timestamp: "2026-04-22 17:49:06" },
  { ID: "d8c1c112-f569-4bc8-bf5f-f0638f286674", Type: "Placement", Message: "TCS National Qualifier Test update", Timestamp: "2026-04-22 17:48:54" },
  { ID: "a76a4870-86ef-4d88-8776-7fcbf05b1738", Type: "Event", Message: "alumni meet auditorium schedule", Timestamp: "2026-04-22 17:48:42" },
  { ID: "b3a8834d-df49-4c40-9737-953a0b7a0d1c", Type: "Result", Message: "lab result retest notice", Timestamp: "2026-04-22 17:48:30" },
  { ID: "a8bb1f9b-d71a-4df1-b553-a4a9af3a71cc", Type: "Placement", Message: "Deloitte pre-placement talk", Timestamp: "2026-04-22 17:48:18" },
  { ID: "c22744a6-2e1a-4430-aadf-d5e1a7a9a519", Type: "Event", Message: "sports day team announcements", Timestamp: "2026-04-22 17:48:06" }
];

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function getBearerToken(request) {
  const authorization = request.headers.authorization || "";
  return authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
}

function filterByType(notifications, type) {
  if (!type || type === "All") return notifications;
  return notifications.filter((notification) => notification.Type === type);
}

function paginate(items, page, limit) {
  const safePage = Math.max(1, Number.parseInt(page || "1", 10));
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit || "10", 10)));
  const start = (safePage - 1) * safeLimit;

  return {
    notifications: items.slice(start, start + safeLimit),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: items.length,
      total_pages: Math.max(1, Math.ceil(items.length / safeLimit))
    }
  };
}

async function loadNotifications(request) {
  try {
    const notifications = await fetchNotifications({
      token: getBearerToken(request),
      loggingMiddleware
    });
    return { notifications, source: "upstream" };
  } catch (error) {
    loggingMiddleware.record("notifications.upstream.unavailable", { message: error.message });
    return { notifications: fallbackNotifications, source: "fallback" };
  }
}

async function handleNotifications(request, response, requestUrl) {
  const { notifications, source } = await loadNotifications(request);
  const typed = filterByType(notifications, requestUrl.searchParams.get("notification_type"));
  const payload = paginate(
    typed,
    requestUrl.searchParams.get("page"),
    requestUrl.searchParams.get("limit")
  );

  sendJson(response, 200, { ...payload, source });
  loggingMiddleware.record("api.notifications.completed", {
    source,
    count: payload.notifications.length
  });
}

async function handlePriority(request, response, requestUrl) {
  const { notifications, source } = await loadNotifications(request);
  const typed = filterByType(notifications, requestUrl.searchParams.get("notification_type"));
  const limit = Math.min(50, Math.max(1, Number.parseInt(requestUrl.searchParams.get("limit") || "10", 10)));

  sendJson(response, 200, {
    notifications: topNotifications(typed, limit),
    source,
    limit
  });
  loggingMiddleware.record("api.priority.completed", { source, limit });
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function resolveAssetPath(url) {
  const cleanUrl = url.split("?")[0];
  if (cleanUrl === "/" || cleanUrl === "/index.html") {
    return path.join(PUBLIC_DIR, "index.html");
  }

  return path.resolve(PUBLIC_DIR, `.${cleanUrl}`);
}

function handleStatic(request, response) {
  const assetPath = resolveAssetPath(request.url);
  const publicRoot = path.resolve(PUBLIC_DIR);

  if (!assetPath.startsWith(publicRoot)) {
    sendJson(response, 403, { error: "Forbidden" });
    return;
  }

  fs.readFile(assetPath, (error, content) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      response.end("<!doctype html><title>Not found</title><h1>Not found</h1>");
      loggingMiddleware.record("http.static.not_found", { url: request.url });
      return;
    }

    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(assetPath)] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    response.end(content);
  });
}

function handleRequest(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  loggingMiddleware.record("http.request.received", {
    method: request.method,
    pathname: requestUrl.pathname
  });

  if (requestUrl.pathname === "/api/notifications") {
    handleNotifications(request, response, requestUrl);
    return;
  }

  if (requestUrl.pathname === "/api/priority") {
    handlePriority(request, response, requestUrl);
    return;
  }

  if (requestUrl.pathname === "/api/logs") {
    sendJson(response, 200, { events: loggingMiddleware.list() });
    return;
  }

  handleStatic(request, response);
}

function startServer(port = PORT) {
  return http.createServer(handleRequest).listen(port, HOST, () => {
    loggingMiddleware.record("server.started", { host: HOST, port });
  });
}

if (require.main === module) {
  startServer();
}

module.exports = {
  startServer,
  handleRequest,
  filterByType,
  paginate
};
