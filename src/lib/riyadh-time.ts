/**
 * The university's own clock (Riyadh), whatever time zone the server runs in.
 * The server runs in UTC, so new Date().getDay() would flip to the wrong day after 9 pm in Riyadh.
 */
export function riyadhNow(at: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Riyadh", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { weekday, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

/** "08:00" → 480 */
export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.trim().split(":").map(Number);
  return h * 60 + m;
};
