const { LoggingMiddleware } = require("../logging_middleware");
const { fetchNotifications, topNotifications } = require("./priorityInbox");

async function main() {
  const loggingMiddleware = new LoggingMiddleware();
  const token = process.env.NOTIFICATION_API_TOKEN || process.argv[2];

  try {
    const notifications = await fetchNotifications({ token, loggingMiddleware });
    const topTen = topNotifications(notifications, 10);
    process.stdout.write(`${JSON.stringify(topTen, null, 2)}\n`);
  } catch (error) {
    loggingMiddleware.record("stage6.priority_inbox.failed", { message: error.message });
    process.stderr.write(`${JSON.stringify({ error: error.message }, null, 2)}\n`);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  main
};
