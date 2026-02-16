import { DateTime } from "luxon";

const DURATION_RE = /^(\d+)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks)$/i;

function unitToMs(unit) {
  switch (unit) {
    case "s":
    case "sec":
    case "secs":
    case "second":
    case "seconds":
      return 1000;
    case "m":
    case "min":
    case "mins":
    case "minute":
    case "minutes":
      return 60_000;
    case "h":
    case "hr":
    case "hrs":
    case "hour":
    case "hours":
      return 3_600_000;
    case "d":
    case "day":
    case "days":
      return 86_400_000;
    case "w":
    case "wk":
    case "wks":
    case "week":
    case "weeks":
      return 604_800_000;
    default:
      return null;
  }
}

export function parseWhen(input, { zone }) {
  const raw = (input ?? "").trim();
  if (!raw) return { ok: false, error: "Missing time." };

  const m = raw.match(DURATION_RE);
  if (m) {
    const amount = Number(m[1]);
    const unit = m[2].toLowerCase();
    const ms = unitToMs(unit);
    if (!ms || !Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Invalid duration." };
    }
    const at = Date.now() + amount * ms;
    return { ok: true, atMs: at };
  }

  // ISO 8601: 2026-02-15T18:00 or 2026-02-15 18:00
  const iso = raw.includes(" ") && !raw.includes("T") ? raw.replace(" ", "T") : raw;
  const dt = DateTime.fromISO(iso, { zone: zone || "UTC" });
  if (!dt.isValid) {
    return {
      ok: false,
      error: "Unsupported time format. Use `10m`, `2h`, or ISO like `2026-02-15T18:00`."
    };
  }

  return { ok: true, atMs: dt.toMillis() };
}

export function formatAbs(ms, zone) {
  return DateTime.fromMillis(ms, { zone: zone || "UTC" }).toFormat("yyyy-LL-dd HH:mm ZZZZ");
}

