import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Collection } from "discord.js";

export async function loadCommands(commandsDirAbs) {
  const commands = new Collection();

  const files = fs
    .readdirSync(commandsDirAbs, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".js") && !d.name.startsWith("_") && !d.name.startsWith("."))
    .map((d) => d.name);

  for (const file of files) {
    const fileUrl = pathToFileURL(path.join(commandsDirAbs, file));
    const mod = await import(fileUrl);
    const cmd = mod?.default ?? mod;

    if (!cmd?.data?.name || typeof cmd.execute !== "function") {
      throw new Error(`Invalid command module: ${file}`);
    }
    commands.set(cmd.data.name, cmd);
  }

  return commands;
}
