const { LoggingMiddleware } = require("../logging_middleware");

const API_URL = "http://20.207.122.201/evaluation-service/notifications";
const PRIORITY_WEIGHT = { Placement: 3, Result: 2, Event: 1 };

class MinHeap {
  constructor(compare) {
    this.items = [];
    this.compare = compare;
  }

  size() {
    return this.items.length;
  }

  peek() {
    return this.items[0];
  }

  push(item) {
    this.items.push(item);
    this.bubbleUp(this.items.length - 1);
  }

  replaceTop(item) {
    this.items[0] = item;
    this.bubbleDown(0);
  }

  toSortedArray() {
    return [...this.items].sort((a, b) => this.compare(b, a));
  }

  bubbleUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.compare(this.items[index], this.items[parent]) >= 0) break;
      [this.items[index], this.items[parent]] = [this.items[parent], this.items[index]];
      index = parent;
    }
  }

  bubbleDown(index) {
    while (true) {
      const left = index * 2 + 1;
      const right = index * 2 + 2;
      let smallest = index;

      if (left < this.items.length && this.compare(this.items[left], this.items[smallest]) < 0) {
        smallest = left;
      }

      if (right < this.items.length && this.compare(this.items[right], this.items[smallest]) < 0) {
        smallest = right;
      }

      if (smallest === index) break;
      [this.items[index], this.items[smallest]] = [this.items[smallest], this.items[index]];
      index = smallest;
    }
  }
}

class PriorityInbox {
  constructor(limit = 10) {
    this.limit = limit;
    this.heap = new MinHeap(comparePriority);
    this.seen = new Set();
  }

  add(notification) {
    const normalized = normalizeNotification(notification);
    if (this.seen.has(normalized.ID)) return;
    this.seen.add(normalized.ID);

    if (this.heap.size() < this.limit) {
      this.heap.push(normalized);
      return;
    }

    if (comparePriority(normalized, this.heap.peek()) > 0) {
      this.heap.replaceTop(normalized);
    }
  }

  addMany(notifications) {
    notifications.forEach((notification) => this.add(notification));
  }

  top() {
    return this.heap.toSortedArray();
  }
}

function normalizeNotification(notification) {
  const type = notification.Type || notification.notification_type || notification.type || notification.category || "Event";
  const timestamp =
    notification.Timestamp ||
    notification.created_at ||
    notification.createdAt ||
    notification.timestamp ||
    notification.date ||
    new Date(0).toISOString();
  const message =
    notification.Message ||
    notification.message ||
    notification.body ||
    notification.description ||
    "Notification details are available.";

  return {
    ID: String(notification.ID || notification.id || notification.notification_id || `${type}-${timestamp}-${message}`),
    Type: type,
    Message: message,
    Timestamp: timestamp
  };
}

function getCreatedAtMs(notification) {
  const parsed = Date.parse(notification.Timestamp);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function comparePriority(a, b) {
  const typeDiff = (PRIORITY_WEIGHT[a.Type] || 0) - (PRIORITY_WEIGHT[b.Type] || 0);
  if (typeDiff !== 0) return typeDiff;
  return getCreatedAtMs(a) - getCreatedAtMs(b);
}

function extractNotifications(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.notifications)) return payload.notifications;
  return [];
}

async function fetchNotifications({ token, signal, loggingMiddleware = new LoggingMiddleware() } = {}) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  loggingMiddleware.record("notifications.fetch.started", { apiUrl: API_URL });

  const response = await fetch(API_URL, { headers, signal });
  if (!response.ok) {
    throw new Error(`Notification API failed with status ${response.status}`);
  }

  const payload = await response.json();
  const notifications = extractNotifications(payload).map(normalizeNotification);
  loggingMiddleware.record("notifications.fetch.completed", { count: notifications.length });
  return notifications;
}

function topNotifications(notifications, limit = 10) {
  const inbox = new PriorityInbox(limit);
  inbox.addMany(notifications);
  return inbox.top();
}

module.exports = {
  API_URL,
  PRIORITY_WEIGHT,
  MinHeap,
  PriorityInbox,
  normalizeNotification,
  comparePriority,
  extractNotifications,
  fetchNotifications,
  topNotifications
};
