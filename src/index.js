import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client, GatewayIntentBits, Partials } from "discord.js";
import { config } from "./config.js";
import { log } from "./log.js";
import { migrate } from "./db/migrate.js";
import { loadCommands } from "./lib/commands.js";
import { errorEmbed } from "./lib/embeds.js";
import { startReminderJob } from "./jobs/reminders.js";
import { startWebServer } from "./web/server.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

migrate();

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.DirectMessages],
  partials: [Partials.Channel]
});

const commandsDir = path.join(__dirname, "commands");
const commands = await loadCommands(commandsDir);

const cooldowns = new Map(); // key -> lastUsedMs

function isOnCooldown(interaction, command) {
  const cd = command.cooldownMs || 0;
  if (cd <= 0) return false;

  const key = `${interaction.user.id}:${command.data.name}`;
  const now = Date.now();
  const last = cooldowns.get(key) || 0;
  if (now - last < cd) return true;
  cooldowns.set(key, now);
  return false;
}

client.once("ready", () => {
  log.info({ user: client.user?.tag, guilds: client.guilds.cache.size }, "Bot ready");
  startReminderJob(client);
  startWebServer(client);
});

client.on("interactionCreate", async (interaction) => {
  try {
    if (!interaction.isChatInputCommand()) return;
    const command = commands.get(interaction.commandName);
    if (!command) return;

    if (isOnCooldown(interaction, command)) {
      await interaction.reply({
        ephemeral: true,
        embeds: [
          errorEmbed({
            title: "Cooldown",
            description: "You're using that command too fast. Try again in a moment."
          })
        ]
      });
      return;
    }

    await command.execute(interaction, { client, commands, log, config });
  } catch (err) {
    log.error({ err }, "Command failed");

    const payload = {
      ephemeral: true,
      embeds: [errorEmbed({ title: "Command Failed", description: "Check logs for details." })]
    };

    if (interaction?.deferred || interaction?.replied) {
      await interaction.followUp(payload).catch(() => {});
    } else {
      await interaction.reply(payload).catch(() => {});
    }
  }
});

process.on("unhandledRejection", (err) => log.error({ err }, "unhandledRejection"));
process.on("uncaughtException", (err) => log.error({ err }, "uncaughtException"));

await client.login(config.token);
