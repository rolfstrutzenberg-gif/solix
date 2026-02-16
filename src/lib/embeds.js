import { EmbedBuilder } from "discord.js";

export function infoEmbed({ title, description }) {
  return new EmbedBuilder()
    .setColor(0x2b90d9)
    .setTitle(title ?? null)
    .setDescription(description ?? null);
}

export function errorEmbed({ title, description }) {
  return new EmbedBuilder()
    .setColor(0xd9534f)
    .setTitle(title ?? "Error")
    .setDescription(description ?? "Something went wrong.");
}

