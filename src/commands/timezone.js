import { SlashCommandBuilder } from "discord.js";
import { DateTime } from "luxon";
import { db } from "../db/db.js";
import { infoEmbed, errorEmbed } from "../lib/embeds.js";

function isValidZone(zone) {
  if (!zone) return false;
  return DateTime.now().setZone(zone).isValid;
}

function getZone(userId) {
  const row = db.prepare("SELECT timezone FROM user_settings WHERE user_id = ?").get(userId);
  return row?.timezone || "UTC";
}

function setZone(userId, zone) {
  const now = Date.now();
  db.prepare(
    `
      INSERT INTO user_settings(user_id, timezone, created_at, updated_at)
      VALUES(?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        timezone = excluded.timezone,
        updated_at = excluded.updated_at
    `
  ).run(userId, zone, now, now);
}

export default {
  data: new SlashCommandBuilder()
    .setName("timezone")
    .setDescription("View or set your timezone for reminders.")
    .addSubcommand((s) => s.setName("show").setDescription("Show your current timezone."))
    .addSubcommand((s) =>
      s
        .setName("set")
        .setDescription("Set your timezone (IANA name).")
        .addStringOption((o) =>
          o
            .setName("zone")
            .setDescription("Example: America/New_York")
            .setRequired(true)
            .setMinLength(3)
            .setMaxLength(64)
        )
    ),
  cooldownMs: 2_000,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const userId = interaction.user.id;

    if (sub === "show") {
      const zone = getZone(userId);
      await interaction.reply({
        ephemeral: true,
        embeds: [infoEmbed({ title: "Timezone", description: `Current: \`${zone}\`` })]
      });
      return;
    }

    const zone = interaction.options.getString("zone", true).trim();
    if (!isValidZone(zone)) {
      await interaction.reply({
        ephemeral: true,
        embeds: [
          errorEmbed({
            title: "Invalid Timezone",
            description: "Use an IANA timezone like `America/New_York` or `Europe/Berlin`."
          })
        ]
      });
      return;
    }

    setZone(userId, zone);
    await interaction.reply({
      ephemeral: true,
      embeds: [infoEmbed({ title: "Timezone Updated", description: `Set to \`${zone}\`` })]
    });
  }
};

