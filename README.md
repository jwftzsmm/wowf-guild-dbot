# WoW Forever Guild Bot

Discord bot for guild management on WoW Forever servers. Built with Node.js, discord.js v14, and SQLite.

## Features

### Guild Crafting
- `/profession add` — sign up a profession (Alchemy, Blacksmithing, etc.) with skill level
- `/profession channel` — create a dedicated crafting channel for your profession (read-only for the guild, you can post)
- `/profession list` — see who offers what
- `/craft request` — request an item from any signed-up crafter; the request appears in their crafting channel with Accept / Complete / Cancel buttons
- `/craft mine` — view your crafting queue

### Raid Signups & Consumables
- `/raid signup` — sign up with role (Tank / Healer / DPS / Member)
- `/raid roster` — view the roster grouped by role
- `/raid consumables` — the bot calculates best-in-slot consumable totals for the current roster
- `/consumable ticket` — open a work ticket for the guild master (auto-fills BIS totals from the roster)
- `/consumable list` / `/consumable close` — manage tickets

### Character & Item Lookups (requires Blizzard API credentials)
- `/character profile` — view character profile (level, class, race, guild)
- `/character inventory` — view character inventory with Wowhead links
- `/character professions` — view character professions and skill levels
- `/item search` — search for items by name with Wowhead links
- `/item price` — get auction house prices for an item (via Umbral Market)

## Setup

1. **Install dependencies**

   ```powershell
   npm install
   ```

2. **Configure environment** — copy `.env.example` to `.env` and fill in:
   - `DISCORD_TOKEN` — from the [Discord Developer Portal](https://discord.com/developers/applications) → your app → Bot
   - `CLIENT_ID` — your application ID (General Information page)
   - `GUILD_ID` — (optional) your guild's ID for instant command registration; leave blank for global
   - `BLIZZARD_CLIENT_ID` / `BLIZZARD_CLIENT_SECRET` — (optional) from [develop.battle.net](https://develop.battle.net) for character/item lookups
   - `BLIZZARD_REGION` — (optional) `us`, `eu`, `kr`, or `tw` (default: `us`)

3. **Register slash commands**

   ```powershell
   npm run deploy
   ```

4. **Start the bot**

   ```powershell
   npm start
   ```

## Project structure

```
src/
  index.js              # Bot entry point, command loader, interaction router
  deploy-commands.js    # Registers slash commands with Discord
  db.js                 # SQLite schema (better-sqlite3)
  professions.js        # Profession list
  commands/
    profession.js       # Profession signup & channel management
    craft.js            # Crafting requests
    raid.js             # Raid signups & consumable calculations
    consumable.js       # Work tickets
  services/
    consumables.js      # BIS consumable data & roster aggregation
    buttons.js          # Button handlers (accept/complete/cancel/fulfill)
data/
  guild.sqlite          # Created automatically at runtime
```

## Extending

- **Consumable data**: edit `src/services/consumables.js` to match your server's meta (flasks, elixirs, potions per role).
- **New commands**: add a file in `src/commands/` exporting `data` (SlashCommandBuilder) and `execute(interaction, db)` — it's picked up automatically. Re-run `npm run deploy` after adding commands.
- **Roles/permissions**: the bot currently lets any member manage tickets; tighten with `setDefaultMemberPermissions` or checks in the command handlers.