import { SlashCommandBuilder } from "discord.js";

export default {
  data: new SlashCommandBuilder().setName("ping").setDescription("Check bot latency."),
  cooldownMs: 2_000,
  async execute(interaction) {
    const sent = await interaction.reply({ content: "Pinging...", ephemeral: true, fetchReply: true });
    const rtt = sent.createdTimestamp - interaction.createdTimestamp;
    await interaction.editReply(`Pong. RTT: ${rtt}ms`);
  }
};

