import "dotenv/config";

function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const config = {
  token: requireEnv("DISCORD_TOKEN"),
  clientId: requireEnv("DISCORD_CLIENT_ID"),
  guildId: process.env.DISCORD_GUILD_ID || null,
  logLevel: process.env.LOG_LEVEL || "info",
  databasePath: process.env.DATABASE_PATH || "./data/solix.sqlite"
};

