import cron from "node-cron";
import { db } from "../db/db.js";
import { log } from "../log.js";

const BATCH_LIMIT = 25;

function fetchDue(now) {
  return db
    .prepare(
      `
      SELECT id, user_id, guild_id, channel_id, remind_at, message
      FROM reminders
      WHERE delivered_at IS NULL AND remind_at <= ?
      ORDER BY remind_at ASC
      LIMIT ?
    `
    )
    .all(now, BATCH_LIMIT);
}

function markDelivered(id, { deliveredAt, failReason }) {
  db.prepare(
    `
      UPDATE reminders
      SET delivered_at = ?, fail_reason = ?
      WHERE id = ?
    `
  ).run(deliveredAt, failReason || null, id);
}

async function deliverOne(client, r) {
  const deliveredAt = Date.now();

  try {
    if (r.channel_id) {
      const channel = await client.channels.fetch(r.channel_id).catch(() => null);
      if (channel?.isTextBased?.()) {
        await channel.send({
          content: `<@${r.user_id}> [REMINDER] ${r.message}`
        });
        markDelivered(r.id, { deliveredAt });
        return;
      }
    }

    const user = await client.users.fetch(r.user_id);
    await user.send({ content: `[REMINDER] ${r.message}` });
    markDelivered(r.id, { deliveredAt });
  } catch (err) {
    log.warn({ err, reminderId: r.id }, "Failed to deliver reminder");
    markDelivered(r.id, { deliveredAt, failReason: String(err?.message || err) });
  }
}

export function startReminderJob(client) {
  // Every minute. If you want tighter cadence, drop to "*/15 * * * * *" (seconds),
  // but keep rate limits in mind.
  const task = cron.schedule("* * * * *", async () => {
    const now = Date.now();
    const due = fetchDue(now);
    if (!due.length) return;

    for (const r of due) {
      // sequential to avoid spamming / rate-limit issues
      // eslint-disable-next-line no-await-in-loop
      await deliverOne(client, r);
    }
  });

  task.start();
  return task;
}
