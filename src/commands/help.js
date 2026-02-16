import { SlashCommandBuilder } from "discord.js";
import { infoEmbed } from "../lib/embeds.js";

export default {
  data: new SlashCommandBuilder().setName("help").setDescription("List commands."),
  cooldownMs: 2_000,
  async execute(interaction, ctx) {
    const lines = [...ctx.commands.values()]
      .map((c) => `• \`/${c.data.name}\` - ${c.data.description}`)
      .sort((a, b) => a.localeCompare(b));

    await interaction.reply({
      ephemeral: true,
      embeds: [
        infoEmbed({
          title: "Commands",
          description: lines.join("\n") || "No commands loaded."
        })
      ]
    });
  }
};

