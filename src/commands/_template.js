import { SlashCommandBuilder } from "discord.js";

export default {
  data: new SlashCommandBuilder().setName("example").setDescription("Describe what this does."),
  cooldownMs: 1_000,
  async execute(interaction, ctx) {
    void ctx;
    await interaction.reply({ content: "Implement me.", ephemeral: true });
  }
};

