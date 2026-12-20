// Token numbers restart every day. "Today" is worked out in the
// queue's own time zone (default India), not the server's, so the
// reset happens at local midnight even when the server runs in UTC.
const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

// Returns e.g. "2026-12-20"
const dayKey = (date = new Date()) => formatter.format(date);

const minutesBetween = (start, end) => {
  if (!start || !end) return 0;
  const diff = (new Date(end) - new Date(start)) / 60000;
  return diff > 0 ? Math.round(diff * 10) / 10 : 0;
};

module.exports = {
  APP_TIMEZONE,
  dayKey,
  minutesBetween
};
