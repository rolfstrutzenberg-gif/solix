# Solix Discord Bot (JavaScript)

Slash-command bot scaffold with:
- Command loader + error handling
- SQLite persistence
- Reminder automation (cron job)
- `/timezone` per-user setting
- Command deploy script

## Setup

1. Create a Discord application + bot, then invite it with `applications.commands`.
2. Copy `.env.example` to `.env` and fill in values.
3. Install deps and migrate DB:
   - `npm i`
   - `npm run db:migrate`
4. Register slash commands:
   - Dev server only (recommended): set `DISCORD_GUILD_ID` then `npm run deploy:commands`
   - Global: leave `DISCORD_GUILD_ID` empty then `npm run deploy:commands`
5. Run:
   - `npm run dev`

## Commands

- `/ping` basic health check
- `/help` list commands
- `/timezone set` set your IANA timezone (e.g. `America/New_York`)
- `/remind create` create a reminder (supports `10m`, `2h`, `2026-02-15T18:00`)
- `/remind list` list upcoming reminders
- `/remind delete` delete a reminder

## Optional Website

This repo includes a tiny website in `web/public/` that can be served by the bot process.

1. In your `.env` set:
   - `WEB_ENABLED=true`
   - `WEB_PORT=3000` (or any port)
   - Optional: `WEB_ADMIN_TOKEN=...` to protect `/api/*` endpoints.
2. Run `npm run dev`
3. Open `http://localhost:3000`
