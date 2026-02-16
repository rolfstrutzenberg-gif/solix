import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { REST, Routes } from "discord.js";
import { config } from "../src/config.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function loadCommandJson() {
  const commandsDir = path.join(__dirname, "..", "src", "commands");
  const files = fs
    .readdirSync(commandsDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".js") && !d.name.startsWith("_") && !d.name.startsWith("."))
    .map((d) => d.name);

  const out = [];
  for (const file of files) {
    const fileUrl = pathToFileURL(path.join(commandsDir, file));
    const mod = await import(fileUrl);
    const cmd = mod?.default ?? mod;
    out.push(cmd.data.toJSON());
  }
  return out;
}

const rest = new REST({ version: "10" }).setToken(config.token);

const commands = await loadCommandJson();
const route = config.guildId
  ? Routes.applicationGuildCommands(config.clientId, config.guildId)
  : Routes.applicationCommands(config.clientId);

await rest.put(route, { body: commands });
console.log(
  `Deployed ${commands.length} commands to ${config.guildId ? `guild ${config.guildId}` : "global"}.`
);
