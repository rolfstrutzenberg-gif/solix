import { SlashCommandBuilder } from "discord.js";
import { DateTime } from "luxon";
import { db } from "../db/db.js";
import { errorEmbed, infoEmbed } from "../lib/embeds.js";
import { formatAbs, parseWhen } from "../lib/time.js";

function getZone(userId) {
  const row = db.prepare("SELECT timezone FROM user_settings WHERE user_id = ?").get(userId);
  return row?.timezone || "UTC";
}

function insertReminder({ userId, guildId, channelId, remindAt, message }) {
  const now = Date.now();
  const res = db
    .prepare(
      `
      INSERT INTO reminders(user_id, guild_id, channel_id, remind_at, message, created_at)
      VALUES(?, ?, ?, ?, ?, ?)
    `
    )
    .run(userId, guildId, channelId, remindAt, message, now);
  return res.lastInsertRowid;
}

function listReminders(userId, limit = 10) {
  return db
    .prepare(
      `
      SELECT id, remind_at, message
      FROM reminders
      WHERE user_id = ? AND delivered_at IS NULL
      ORDER BY remind_at ASC
      LIMIT ?
    `
    )
    .all(userId, limit);
}

function deleteReminder(userId, id) {
  const res = db
    .prepare("DELETE FROM reminders WHERE user_id = ? AND id = ? AND delivered_at IS NULL")
    .run(userId, id);
  return res.changes;
}

export default {
  data: new SlashCommandBuilder()
    .setName("remind")
    .setDescription("Create and manage reminders.")
    .addSubcommand((s) =>
      s
        .setName("create")
        .setDescription("Create a reminder.")
        .addStringOption((o) =>
          o
            .setName("when")
            .setDescription("Examples: 10m, 2h, 2026-02-15T18:00")
            .setRequired(true)
            .setMinLength(2)
            .setMaxLength(64)
        )
        .addStringOption((o) =>
          o
            .setName("message")
            .setDescription("What to remind you about.")
            .setRequired(true)
            .setMinLength(1)
            .setMaxLength(500)
        )
    )
    .addSubcommand((s) => s.setName("list").setDescription("List your upcoming reminders."))
    .addSubcommand((s) =>
      s
        .setName("delete")
        .setDescription("Delete an upcoming reminder.")
        .addIntegerOption((o) =>
          o.setName("id").setDescription("Reminder id from /remind list").setRequired(true).setMinValue(1)
        )
    ),
  cooldownMs: 1_000,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const userId = interaction.user.id;

    if (sub === "list") {
      const zone = getZone(userId);
      const rows = listReminders(userId, 10);
      const desc =
        rows
          .map((r) => {
            const dt = DateTime.fromMillis(r.remind_at, { zone });
            const ts = Math.floor(dt.toSeconds());
            return `• \`${r.id}\` <t:${ts}:F> (<t:${ts}:R>) - ${r.message}`;
          })
          .join("\n") || "No upcoming reminders.";

      await interaction.reply({
        ephemeral: true,
        embeds: [infoEmbed({ title: "Upcoming Reminders", description: desc })]
      });
      return;
    }

    if (sub === "delete") {
      const id = interaction.options.getInteger("id", true);
      const changes = deleteReminder(userId, id);
      if (!changes) {
        await interaction.reply({
          ephemeral: true,
          embeds: [
            errorEmbed({
              title: "Not Found",
              description: "No upcoming reminder with that id (or it already fired)."
            })
          ]
        });
        return;
      }
      await interaction.reply({
        ephemeral: true,
        embeds: [infoEmbed({ title: "Deleted", description: `Deleted reminder \`${id}\`.` })]
      });
      return;
    }

    // create
    const zone = getZone(userId);
    const when = interaction.options.getString("when", true);
    const message = interaction.options.getString("message", true);
    const parsed = parseWhen(when, { zone });
    if (!parsed.ok) {
      await interaction.reply({
        ephemeral: true,
        embeds: [errorEmbed({ title: "Invalid Time", description: parsed.error })]
      });
      return;
    }

    const minDelayMs = 10_000;
    if (parsed.atMs < Date.now() + minDelayMs) {
      await interaction.reply({
        ephemeral: true,
        embeds: [
          errorEmbed({
            title: "Too Soon",
            description: "Reminders must be at least 10 seconds in the future."
          })
        ]
      });
      return;
    }

    const id = insertReminder({
      userId,
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      remindAt: parsed.atMs,
      message
    });

    const ts = Math.floor(parsed.atMs / 1000);
      await interaction.reply({
        ephemeral: true,
        embeds: [
          infoEmbed({
            title: "Reminder Created",
            description: `Saved as \`${id}\` for <t:${ts}:F> (<t:${ts}:R>)\nZone: \`${zone}\`\nAbsolute: \`${formatAbs(
              parsed.atMs,
              zone
            )}\``
          })
        ]
      });
  }
};
