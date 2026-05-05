class LoggingMiddleware {
  constructor({ sink } = {}) {
    this.events = [];
    this.sink = typeof sink === "function" ? sink : null;
  }

  record(eventName, details = {}) {
    const event = {
      eventName,
      details,
      timestamp: new Date().toISOString()
    };

    this.events.push(event);

    if (this.sink) {
      this.sink(event);
    }

    return event;
  }

  list() {
    return [...this.events];
  }

  clear() {
    this.events = [];
  }
}

module.exports = {
  LoggingMiddleware
};
